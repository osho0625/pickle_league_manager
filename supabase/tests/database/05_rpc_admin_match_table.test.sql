-- 05_rpc_admin_match_table.test.sql
-- 検証対象: マイグレーション5（rpc_admin）のうち、試合表・枠の RPC。
--   admin_replace_match_table / admin_rename_slot / admin_open_slot / admin_assign_rest_player。
--   function-spec-supabase-schema-and-rpc.md 12〜15。
-- 観点: 正PINで成功し revision が+1・matches_updated_at が更新される／検証失敗・競合で何も変わらない／
--       冪等（再送で結果が変わらない）／枠の位置（0〜3）と列の対応。
-- 変更WF ui-roster-open-propagation（D-056）: マイグレーション8の admin_assign_rest_player の再定義に合わせ、
--   欠席者（absent_from_round が NULL でない）の割当拒否を追加した。既存の期待値は変えていない。
begin;
select plan(113);
set local timezone = 'UTC';

create function pg_temp.state_hash() returns text language sql as $$
  select md5(coalesce(string_agg(t, '|' order by t), '')) from (
    select e::text as t from public.events e
    union all select r::text from public.roster_members r
    union all select m::text from public.matches m
    union all select a::text from public.app_state a) x
$$;
create function pg_temp.match_hash(p_event uuid) returns text language sql as $$
  select md5(coalesce(string_agg(m::text, '|' order by m.round, m.court), '')) from public.matches m where m.event_id = p_event $$;

do $$ begin perform private.set_admin_pin('pgtap-Test-PIN-01'); end $$;
-- e1: 4コート。名簿は 山田・田中・中村（チーム1）と 佐藤・鈴木・高橋（チーム2）
insert into public.events (id, name, court_count) values ('00000000-0000-4000-8000-0000000000e1', '試験A', 4);
insert into public.roster_members (event_id, team, position, name) values
  ('00000000-0000-4000-8000-0000000000e1', 1, 0, '山田'), ('00000000-0000-4000-8000-0000000000e1', 1, 1, '田中'),
  ('00000000-0000-4000-8000-0000000000e1', 1, 2, '中村'), ('00000000-0000-4000-8000-0000000000e1', 2, 0, '佐藤'),
  ('00000000-0000-4000-8000-0000000000e1', 2, 1, '鈴木'), ('00000000-0000-4000-8000-0000000000e1', 2, 2, '高橋');
-- e2: 別イベント（e1 の操作で影響を受けないことの確認用）
insert into public.events (id, name) values ('00000000-0000-4000-8000-0000000000e2', '試験B');
insert into public.matches (event_id, round, court, slot_p1a, slot_p1b, slot_p2a, slot_p2b)
  values ('00000000-0000-4000-8000-0000000000e2', 1, 'A', '山田', '田中', '佐藤', '鈴木');
create temp table e2_before as select pg_temp.match_hash('00000000-0000-4000-8000-0000000000e2') as h;

-- ---------------------------------------------------------------- admin_replace_match_table: 成功
create temp table e1_rev0 as select revision from public.events where id = '00000000-0000-4000-8000-0000000000e1';
select is(public.admin_replace_match_table('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1',
            '[{"round": 1, "court": "A", "slots": ["山田", "田中", "佐藤", "鈴木"]},
              {"round": 1, "court": "B", "slots": ["中村", null, "高橋", null]},
              {"round": 2, "court": "A", "slots": ["山田", "中村", "佐藤", "高橋"]}]'),
          '{"ok": true, "round_count": 2, "current_round_reset": false}'::jsonb, '試合表を置き換えられる');
select results_eq($$select round::int, court::text, slot_p1a, slot_p1b, slot_p2a, slot_p2b from public.matches
                     where event_id = '00000000-0000-4000-8000-0000000000e1' order by round, court$$,
                  $$values (1, 'A', '山田', '田中', '佐藤', '鈴木'), (1, 'B', '中村', null, '高橋', null),
                           (2, 'A', '山田', '中村', '佐藤', '高橋')$$,
                  '試合が保存される（位置0〜3は ペア1の1・2人目、ペア2の1・2人目。null は OPEN）');
select is((select round_count from public.events where id = '00000000-0000-4000-8000-0000000000e1'), 2::smallint, 'round_count が最大ラウンドになる');
select is((select revision from public.events where id = '00000000-0000-4000-8000-0000000000e1'), (select revision + 1 from e1_rev0), '成功で revision が+1される');
select isnt((select matches_updated_at from public.events where id = '00000000-0000-4000-8000-0000000000e1'), null, 'matches_updated_at が更新される');
select is(pg_temp.match_hash('00000000-0000-4000-8000-0000000000e2'), (select h from e2_before), '他イベントの試合表は変わらない');
create temp table e1_table_a as select pg_temp.match_hash('00000000-0000-4000-8000-0000000000e1') as mh;
select is(public.admin_replace_match_table('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1',
            '[{"round": 1, "court": "A", "slots": ["山田", "田中", "佐藤", "鈴木"]},
              {"round": 1, "court": "B", "slots": ["中村", null, "高橋", null]},
              {"round": 2, "court": "A", "slots": ["山田", "中村", "佐藤", "高橋"]}]')->>'ok', 'true', '同じ試合表の再送も成功（冪等）');
select is(pg_temp.match_hash('00000000-0000-4000-8000-0000000000e1'), (select mh from e1_table_a), '再送後も試合の内容は変わらない');
select is((select count(*) from public.matches where event_id = '00000000-0000-4000-8000-0000000000e1'), 3::bigint, '再送で試合が重複しない');

-- 現在ラウンドが新しい最大ラウンドを超える場合は 0 に戻る
update public.events set current_round = 2 where id = '00000000-0000-4000-8000-0000000000e1';
select is(public.admin_replace_match_table('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1',
            '[{"round": 1, "court": "A", "slots": ["山田", "田中", "佐藤", "鈴木"]}]'),
          '{"ok": true, "round_count": 1, "current_round_reset": true}'::jsonb, '現在ラウンド2 > 新しい最大1: current_round_reset=true');
select is((select current_round from public.events where id = '00000000-0000-4000-8000-0000000000e1'), 0::smallint, '現在ラウンドは 0（未開始）に戻る');
select is((select count(*) from public.matches where event_id = '00000000-0000-4000-8000-0000000000e1'), 1::bigint, '古い試合は消える');
update public.events set current_round = 1 where id = '00000000-0000-4000-8000-0000000000e1';
select is(public.admin_replace_match_table('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1',
            '[{"round": 1, "court": "A", "slots": ["山田", "田中", "佐藤", "鈴木"]}, {"round": 2, "court": "A", "slots": [null, null, null, null]}]')->'current_round_reset',
          'false'::jsonb, '現在ラウンド1 <= 新しい最大2: そのまま');
select is((select current_round from public.events where id = '00000000-0000-4000-8000-0000000000e1'), 1::smallint, '現在ラウンドは維持される');
-- 最大規模（30ラウンド × 6コート = 180件）。コート数 6 のイベントで確認
insert into public.events (id, name, court_count) values ('00000000-0000-4000-8000-0000000000e3', '最大', 6);
select is(public.admin_replace_match_table('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e3',
            (select jsonb_agg(jsonb_build_object('round', r, 'court', chr(64 + c), 'slots', jsonb_build_array(null, null, null, null)))
               from generate_series(1, 30) r, generate_series(1, 6) c)),
          '{"ok": true, "round_count": 30, "current_round_reset": false}'::jsonb, '180件（上限）は成功');
select is((select count(*) from public.matches where event_id = '00000000-0000-4000-8000-0000000000e3'), 180::bigint, '180件が保存される');

-- ---------------------------------------------------------------- admin_replace_match_table: 検証失敗（何も変わらない）
create temp table e1_table_ok as select pg_temp.state_hash() as h;
select is(public.admin_replace_match_table('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1', '[]'),
          '{"ok": false, "code": "VALIDATION", "issues": [{"field": "matches", "code": "REQUIRED"}]}'::jsonb, '0件は拒否: REQUIRED');
select is(public.admin_replace_match_table('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1', null)->'issues',
          '[{"field": "matches", "code": "REQUIRED"}]'::jsonb, 'NULL は拒否: REQUIRED');
select is(public.admin_replace_match_table('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1', '{"round": 1}')->'issues',
          '[{"field": "matches", "code": "REQUIRED"}]'::jsonb, '配列でない JSON は拒否');
select is(public.admin_replace_match_table('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1',
            (select jsonb_agg(jsonb_build_object('round', 1 + (g % 30), 'court', 'A', 'slots', jsonb_build_array(null, null, null, null)))
               from generate_series(1, 181) g))->'issues',
          '[{"field": "matches", "code": "TOO_LONG", "params": {"max": 180}}]'::jsonb, '181件は拒否: TOO_LONG');
select is(public.admin_replace_match_table('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1',
            '[{"round": 0, "court": "A", "slots": [null, null, null, null]}]')->'issues',
          '[{"field": "matches", "code": "OUT_OF_RANGE", "params": {"index": 0, "column": "round"}}]'::jsonb, 'ラウンド0: OUT_OF_RANGE');
select is(public.admin_replace_match_table('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1',
            '[{"round": 31, "court": "A", "slots": [null, null, null, null]}]')->'issues'->0->>'code', 'OUT_OF_RANGE', 'ラウンド31: OUT_OF_RANGE');
select is(public.admin_replace_match_table('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1',
            '[{"round": 1.5, "court": "A", "slots": [null, null, null, null]}]')->'issues'->0->>'code', 'INVALID_FORMAT', 'ラウンドが小数: INVALID_FORMAT');
select is(public.admin_replace_match_table('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1',
            '[{"round": "1", "court": "A", "slots": [null, null, null, null]}]')->'issues'->0->>'code', 'INVALID_FORMAT', 'ラウンドが文字列: INVALID_FORMAT');
select is(public.admin_replace_match_table('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1',
            '[{"court": "A", "slots": [null, null, null, null]}]')->'issues'->0->>'code', 'INVALID_FORMAT', 'ラウンドがない: INVALID_FORMAT');
select is(public.admin_replace_match_table('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1',
            '[{"round": 1, "court": "G", "slots": [null, null, null, null]}]')->'issues'->0->>'code', 'INVALID_FORMAT', 'コート G: INVALID_FORMAT');
select is(public.admin_replace_match_table('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1',
            '[{"round": 1, "court": "a", "slots": [null, null, null, null]}]')->'issues'->0->>'code', 'INVALID_FORMAT', 'コートが小文字: INVALID_FORMAT');
select is(public.admin_replace_match_table('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1',
            '[{"round": 1, "court": "E", "slots": [null, null, null, null]}]')->'issues',
          '[{"field": "matches", "code": "OUT_OF_RANGE", "params": {"index": 0, "column": "court", "courtCount": 4}}]'::jsonb, 'コート数4のイベントでコート E: OUT_OF_RANGE');
select is(public.admin_replace_match_table('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1',
            '[{"round": 1, "court": "A", "slots": [null, null, null, null]}, {"round": 1, "court": "A", "slots": [null, null, null, null]}]')->'issues',
          '[{"field": "matches", "code": "DUPLICATE", "params": {"index": 1, "round": 1, "court": "A"}}]'::jsonb, '同一ラウンドのコート重複: DUPLICATE');
select is(public.admin_replace_match_table('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1',
            '[{"round": 1, "court": "A", "slots": [null, null, null, null]}, {"round": 3, "court": "A", "slots": [null, null, null, null]}]')->'issues',
          '[{"field": "matches", "code": "OUT_OF_RANGE", "params": {"missingRound": 2}}]'::jsonb, 'ラウンドの欠番: OUT_OF_RANGE（欠番を報告）');
select is(public.admin_replace_match_table('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1',
            '[{"round": 2, "court": "A", "slots": [null, null, null, null]}]')->'issues'->0->'params'->>'missingRound', '1', 'ラウンドが1から始まらない: 1 が欠番');
select is(public.admin_replace_match_table('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1',
            '[{"round": 1, "court": "A", "slots": [null, null, null]}]')->'issues'->0->>'code', 'INVALID_FORMAT', 'slots が3つ: INVALID_FORMAT');
select is(public.admin_replace_match_table('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1',
            '[{"round": 1, "court": "A", "slots": [null, null, null, null, null]}]')->'issues'->0->>'code', 'INVALID_FORMAT', 'slots が5つ: INVALID_FORMAT');
select is(public.admin_replace_match_table('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1',
            '[{"round": 1, "court": "A"}]')->'issues'->0->>'code', 'INVALID_FORMAT', 'slots がない: INVALID_FORMAT');
select is(public.admin_replace_match_table('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1',
            '[{"round": 1, "court": "A", "slots": ["OPEN", null, null, null]}]')->'issues',
          '[{"field": "matches", "code": "RESERVED_WORD", "params": {"index": 0, "column": "slots", "position": 0}}]'::jsonb, '枠に予約語 OPEN: RESERVED_WORD');
select is(public.admin_replace_match_table('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1',
            jsonb_build_array(jsonb_build_object('round', 1, 'court', 'A', 'slots', jsonb_build_array(null, repeat('あ', 21), null, null))))->'issues'->0->>'code', 'TOO_LONG', '枠の名前21文字: TOO_LONG');
select is(public.admin_replace_match_table('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1',
            '[{"round": 1, "court": "A", "slots": [null, null, "a・b", null]}]')->'issues'->0->>'code', 'INVALID_CHAR', '枠の名前に区切り文字: INVALID_CHAR');
select is(public.admin_replace_match_table('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1',
            '[{"round": 1, "court": "A", "slots": [null, null, null, 5]}]')->'issues'->0->>'code', 'INVALID_FORMAT', '枠が数値: INVALID_FORMAT');
select is(public.admin_replace_match_table('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1',
            '[{"round": 1, "court": "A", "slots": [null, null, null, ""]}]')->'issues'->0->>'code', 'REQUIRED', '枠が空文字: REQUIRED');
select is(public.admin_replace_match_table('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1', '[1, "a"]')->'issues',
          '[{"field": "matches", "code": "INVALID_FORMAT", "params": {"index": 0}}, {"field": "matches", "code": "INVALID_FORMAT", "params": {"index": 1}}]'::jsonb,
          '要素がオブジェクトでない: INVALID_FORMAT');
select is(jsonb_array_length(public.admin_replace_match_table('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1',
            (select jsonb_agg(jsonb_build_object('round', 0, 'court', 'Z', 'slots', jsonb_build_array(1, 2, 3, 4))) from generate_series(1, 100)))->'issues'),
          50, '問題が大量でも最大50件で打ち切る（巨大な応答を作らせない）');
select is(public.admin_replace_match_table('pgtap-Test-PIN-01', '00000000-0000-4000-8000-00000000ffff', '[{"round": 1, "court": "A", "slots": [null, null, null, null]}]'),
          '{"ok": false, "code": "NOT_FOUND"}'::jsonb, '存在しないイベント: NOT_FOUND');
select is(pg_temp.state_hash(), (select h from e1_table_ok), '検証失敗・NOT_FOUND では何も書き込まれない（旧データが残る）');

-- ---------------------------------------------------------------- admin_rename_slot / admin_open_slot
select is(public.admin_replace_match_table('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1',
            '[{"round": 1, "court": "A", "slots": ["山田", "田中", "佐藤", "鈴木"]},
              {"round": 1, "court": "B", "slots": ["中村", null, "高橋", null]},
              {"round": 2, "court": "A", "slots": ["山田", null, "佐藤", "高橋"]}]')->>'ok', 'true', '枠操作の試験用に試合表を設定');
update public.events set matches_updated_at = null, revision = 10 where id = '00000000-0000-4000-8000-0000000000e1';
select is(public.admin_rename_slot('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1', 1, 'A', 0, '新1'), '{"ok": true}'::jsonb, '位置0の名前を変更できる');
select is(public.admin_rename_slot('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1', 1, 'A', 1, '新2')->>'ok', 'true', '位置1の名前を変更できる');
select is(public.admin_rename_slot('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1', 1, 'A', 2, '新3')->>'ok', 'true', '位置2の名前を変更できる');
select is(public.admin_rename_slot('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1', 1, 'A', 3, '新4')->>'ok', 'true', '位置3の名前を変更できる');
select results_eq($$select slot_p1a, slot_p1b, slot_p2a, slot_p2b from public.matches
                     where event_id = '00000000-0000-4000-8000-0000000000e1' and round = 1 and court = 'A'$$,
                  $$values ('新1', '新2', '新3', '新4')$$, '4つの位置がそれぞれ正しい列（ペア1の1・2人目、ペア2の1・2人目）に対応する'::text);
select is((select revision from public.events where id = '00000000-0000-4000-8000-0000000000e1'), 14::bigint, '成功4回で revision が10から14になる（1回ごとに+1）');
select isnt((select matches_updated_at from public.events where id = '00000000-0000-4000-8000-0000000000e1'), null, '名前変更で matches_updated_at が更新される');
select is(public.admin_rename_slot('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1', 1, 'A', 0, '新1'), '{"ok": true}'::jsonb, '同じ名前への再送も成功（冕等）');
select is((select slot_p1a from public.matches where event_id = '00000000-0000-4000-8000-0000000000e1' and round = 1 and court = 'A'), '新1', '再送で結果は変わらない');
select is(public.admin_rename_slot('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1', 1, 'B', 1, '助っ人')->>'ok', 'true', 'OPEN の枠を名前にできる（名簿外の名前も可）');
create temp table e1_slots_ok as select pg_temp.state_hash() as h;
select is(public.admin_rename_slot('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1', 1, 'A', 4, 'x')->'issues',
          '[{"field": "position", "code": "OUT_OF_RANGE", "params": {"min": 0, "max": 3}}]'::jsonb, '位置4: VALIDATION');
select is(public.admin_rename_slot('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1', 1, 'A', -1, 'x')->>'code', 'VALIDATION', '位置-1: VALIDATION');
select is(public.admin_rename_slot('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1', 1, 'A', null, 'x')->>'code', 'VALIDATION', '位置 NULL: VALIDATION');
select is(public.admin_rename_slot('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1', 1, 'A', 0, '')->'issues', '[{"field": "name", "code": "REQUIRED"}]'::jsonb, '名前が空: REQUIRED');
select is(public.admin_rename_slot('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1', 1, 'A', 0, null)->'issues', '[{"field": "name", "code": "REQUIRED"}]'::jsonb, '名前が NULL: REQUIRED');
select is(public.admin_rename_slot('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1', 1, 'A', 0, 'open')->'issues', '[{"field": "name", "code": "RESERVED_WORD"}]'::jsonb, '名前が OPEN: RESERVED_WORD');
select is(public.admin_rename_slot('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1', 1, 'A', 0, repeat('あ', 21))->'issues', '[{"field": "name", "code": "TOO_LONG"}]'::jsonb, '名前21文字: TOO_LONG');
select is(public.admin_rename_slot('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1', 1, 'A', 0, 'a/b')->'issues', '[{"field": "name", "code": "INVALID_CHAR"}]'::jsonb, '名前に区切り文字: INVALID_CHAR');
select is(public.admin_rename_slot('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1', 9, 'A', 0, 'x'), '{"ok": false, "code": "NOT_FOUND"}'::jsonb, '存在しないラウンド: NOT_FOUND');
select is(public.admin_rename_slot('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1', 1, 'F', 0, 'x')->>'code', 'NOT_FOUND', '存在しないコート: NOT_FOUND');
select is(public.admin_rename_slot('pgtap-Test-PIN-01', '00000000-0000-4000-8000-00000000ffff', 1, 'A', 0, 'x')->>'code', 'NOT_FOUND', '存在しないイベント: NOT_FOUND');
select is(public.admin_rename_slot('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e2', 2, 'A', 0, 'x')->>'code', 'NOT_FOUND', '他イベントのラウンドは存在しない: NOT_FOUND');
select is(pg_temp.state_hash(), (select h from e1_slots_ok), '失敗した呼び出しでは何も変わらない（rename）');

-- open_slot
select is(public.admin_open_slot('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1', 1, 'A', 2), '{"ok": true}'::jsonb, '枠を OPEN にできる');
select is((select slot_p2a from public.matches where event_id = '00000000-0000-4000-8000-0000000000e1' and round = 1 and court = 'A'), null, '位置2が null（OPEN）になる');
select results_eq($$select slot_p1a, slot_p1b, slot_p2b from public.matches
                     where event_id = '00000000-0000-4000-8000-0000000000e1' and round = 1 and court = 'A'$$,
                  $$values ('新1', '新2', '新4')$$, '他の位置は変わらない');
select is(public.admin_open_slot('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1', 1, 'A', 2), '{"ok": true}'::jsonb, 'すでに OPEN の枠を OPEN にしても成功（冕等）');
select is(public.admin_open_slot('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1', 1, 'A', 0)->>'ok', 'true', '位置0を OPEN にできる');
select is(public.admin_open_slot('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1', 1, 'A', 1)->>'ok', 'true', '位置1を OPEN にできる');
select is(public.admin_open_slot('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1', 1, 'A', 3)->>'ok', 'true', '位置3を OPEN にできる');
select results_eq($$select slot_p1a, slot_p1b, slot_p2a, slot_p2b from public.matches
                     where event_id = '00000000-0000-4000-8000-0000000000e1' and round = 1 and court = 'A'$$,
                  $$values (null::text, null::text, null::text, null::text)$$, '4つすべて OPEN にできる');
create temp table e1_open_ok as select pg_temp.state_hash() as h;
select is(public.admin_open_slot('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1', 1, 'A', 4)->>'code', 'VALIDATION', '位置4: VALIDATION（open）');
select is(public.admin_open_slot('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1', 9, 'A', 0)->>'code', 'NOT_FOUND', '存在しない枝: NOT_FOUND（open）');
select is(public.admin_open_slot('pgtap-Test-PIN-01', '00000000-0000-4000-8000-00000000ffff', 1, 'A', 0)->>'code', 'NOT_FOUND', '存在しないイベント: NOT_FOUND（open）');
select is(pg_temp.state_hash(), (select h from e1_open_ok), '失敗した呼び出しでは何も変わらない（open）');

-- ---------------------------------------------------------------- admin_assign_rest_player
-- e4: 名簿8名（小林・渡辺はラウンド1の休憩者）
insert into public.events (id, name, court_count) values ('00000000-0000-4000-8000-0000000000e4', '割当試験', 2);
insert into public.roster_members (event_id, team, position, name) values
  ('00000000-0000-4000-8000-0000000000e4', 1, 0, '山田'), ('00000000-0000-4000-8000-0000000000e4', 1, 1, '田中'),
  ('00000000-0000-4000-8000-0000000000e4', 1, 2, '中村'), ('00000000-0000-4000-8000-0000000000e4', 1, 3, '小林'),
  ('00000000-0000-4000-8000-0000000000e4', 2, 0, '佐藤'), ('00000000-0000-4000-8000-0000000000e4', 2, 1, '鈴木'),
  ('00000000-0000-4000-8000-0000000000e4', 2, 2, '高橋'), ('00000000-0000-4000-8000-0000000000e4', 2, 3, '渡辺');
select is(public.admin_replace_match_table('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e4',
            '[{"round": 1, "court": "A", "slots": ["山田", "田中", "佐藤", "鈴木"]},
              {"round": 1, "court": "B", "slots": ["中村", null, "高橋", null]},
              {"round": 2, "court": "A", "slots": ["山田", null, "佐藤", "高橋"]}]')->>'ok', 'true', '割当試験用の試合表を設定');
update public.events set matches_updated_at = null, revision = 20 where id = '00000000-0000-4000-8000-0000000000e4';
select is(public.admin_assign_rest_player('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e4', 1, 'B', 1, '小林'), '{"ok": true}'::jsonb, 'OPEN 枠に休憩者を割り当てられる');
select is((select slot_p1b from public.matches where event_id = '00000000-0000-4000-8000-0000000000e4' and round = 1 and court = 'B'), '小林', '指定した位置（1）に入る');
select is((select revision from public.events where id = '00000000-0000-4000-8000-0000000000e4'), 21::bigint, '成功で revision が+1される');
select isnt((select matches_updated_at from public.events where id = '00000000-0000-4000-8000-0000000000e4'), null, '成功で matches_updated_at が更新される');
select is(public.admin_assign_rest_player('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e4', 1, 'B', 1, '小林'), '{"ok": true}'::jsonb, '既に同じ名前の枠への再送は成功（冕等）');
select is((select revision from public.events where id = '00000000-0000-4000-8000-0000000000e4'), 21::bigint, '冗等な再送では revision を進めない');
create temp table e4_assign_ok as select pg_temp.state_hash() as h;
select is(public.admin_assign_rest_player('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e4', 1, 'B', 1, '渡辺'),
          '{"ok": false, "code": "SLOT_NOT_OPEN"}'::jsonb, '先に割り当てられた枠への別人の割当: SLOT_NOT_OPEN');
select is(public.admin_assign_rest_player('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e4', 1, 'B', 0, '渡辺')->>'code', 'SLOT_NOT_OPEN', '元から埋まっている枠への割当: SLOT_NOT_OPEN');
select is(public.admin_assign_rest_player('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e4', 1, 'B', 3, 'ゲスト'),
          '{"ok": false, "code": "NOT_REST_PLAYER"}'::jsonb, '名簿に無い名前: NOT_REST_PLAYER');
select is(public.admin_assign_rest_player('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e4', 1, 'B', 3, '山田')->>'code', 'NOT_REST_PLAYER', '同じラウンドの他の枠にいる人（山田）: NOT_REST_PLAYER');
select is(public.admin_assign_rest_player('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e4', 1, 'B', 3, '小林')->>'code', 'NOT_REST_PLAYER', '同じラウンドの別の枠に割り当て済みの人（小林）: NOT_REST_PLAYER');
select is(public.admin_assign_rest_player('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e4', 1, 'B', 3, '')->'issues', '[{"field": "name", "code": "REQUIRED"}]'::jsonb, '名前が空: VALIDATION');
select is(public.admin_assign_rest_player('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e4', 1, 'B', 3, 'OPEN')->'issues', '[{"field": "name", "code": "RESERVED_WORD"}]'::jsonb, '名前が OPEN: VALIDATION');
select is(public.admin_assign_rest_player('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e4', 1, 'B', 4, '渡辺')->>'code', 'VALIDATION', '位置4: VALIDATION');
select is(public.admin_assign_rest_player('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e4', 9, 'A', 0, '渡辺')->>'code', 'NOT_FOUND', '存在しない枝: NOT_FOUND');
select is(public.admin_assign_rest_player('pgtap-Test-PIN-01', '00000000-0000-4000-8000-00000000ffff', 1, 'B', 3, '渡辺')->>'code', 'NOT_FOUND', '存在しないイベント: NOT_FOUND');
select is(pg_temp.state_hash(), (select h from e4_assign_ok), '失敗した呼び出しでは何も変わらない（assign）');
select is(public.admin_assign_rest_player('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e4', 2, 'A', 1, '小林'), '{"ok": true}'::jsonb, '同じ名前でも別ラウンドの枠には割り当てられる');
select is(public.admin_assign_rest_player('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e4', 1, 'B', 3, '渡辺'), '{"ok": true}'::jsonb, 'もう一人の休憩者（渡辺）を別の OPEN 枠に割り当てられる');
select results_eq($$select slot_p1a, slot_p1b, slot_p2a, slot_p2b from public.matches
                     where event_id = '00000000-0000-4000-8000-0000000000e4' and round = 1 and court = 'B'$$,
                  $$values ('中村', '小林', '高橋', '渡辺')$$, '割り当て後の枠の状態');
-- 欠席者の拒否（e5: 山田は R2 から・田中は R3 から・佐藤は R1 から欠席。中村は欠席でない）
insert into public.events (id, name, court_count, round_count) values ('00000000-0000-4000-8000-0000000000e5', '欠席試験', 2, 3);
insert into public.roster_members (event_id, team, position, name, absent_from_round) values
  ('00000000-0000-4000-8000-0000000000e5', 1, 0, '山田', 2), ('00000000-0000-4000-8000-0000000000e5', 1, 1, '田中', 3), ('00000000-0000-4000-8000-0000000000e5', 1, 2, '中村', null), ('00000000-0000-4000-8000-0000000000e5', 2, 0, '佐藤', 1);
select is(public.admin_replace_match_table('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e5',
            '[{"round": 1, "court": "A", "slots": [null, null, null, null]},
              {"round": 2, "court": "A", "slots": [null, null, null, null]},
              {"round": 3, "court": "A", "slots": [null, null, null, null]}]')->>'ok', 'true', '欠席試験用の試合表（全枠 OPEN）を設定');
select is(public.admin_assign_rest_player('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e5', 2, 'A', 0, '山田'),
          '{"ok": false, "code": "NOT_REST_PLAYER"}'::jsonb, '欠席の開始ラウンドちょうど（R2）の割当: NOT_REST_PLAYER');
select is(public.admin_assign_rest_player('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e5', 3, 'A', 0, '山田')->>'code', 'NOT_REST_PLAYER', '欠席の開始ラウンドより後（R3）の割当: NOT_REST_PLAYER');
select is(public.admin_assign_rest_player('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e5', 1, 'A', 0, '山田'), '{"ok": true}'::jsonb, '欠席の開始ラウンドより前（R1）の割当はできる');
select is((select slot_p1a from public.matches where event_id = '00000000-0000-4000-8000-0000000000e5' and round = 1 and court = 'A'), '山田', '開始ラウンドより前の割当は指定した位置に入る');
select is(public.admin_assign_rest_player('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e5', 2, 'A', 1, '田中'), '{"ok": true}'::jsonb, '別の欠席者（田中は R3 から）も開始ラウンドの前（R2）なら割当できる');
select is(public.admin_assign_rest_player('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e5', 3, 'A', 1, '田中')->>'code', 'NOT_REST_PLAYER', '田中の開始ラウンド（R3）の割当: NOT_REST_PLAYER');
select is(public.admin_assign_rest_player('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e5', 3, 'A', 2, '中村'), '{"ok": true}'::jsonb, '欠席でない人は従来どおり割当できる');
select is(public.admin_assign_rest_player('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e5', 1, 'A', 3, '佐藤')->>'code', 'NOT_REST_PLAYER', '開始ラウンドが R1 の欠席者は R1 から割当できない');
select is(public.admin_assign_rest_player('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e5', 1, 'A', 0, '山田'), '{"ok": true}'::jsonb, '割当済みの欠席前の枠への再送は成功（冪等）');
create temp table e5_assign_ok as select pg_temp.state_hash() as h;
select is(public.admin_assign_rest_player('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e5', 3, 'A', 3, '山田')->>'code', 'NOT_REST_PLAYER', '欠席者の拒否（状態確認用の呼び出し）');
select is(pg_temp.state_hash(), (select h from e5_assign_ok), '欠席者の拒否では何も変わらない');
select is(pg_temp.match_hash('00000000-0000-4000-8000-0000000000e2'), (select h from e2_before), '他イベント e2 の試合表は最後まで変わらない');

select * from finish();
rollback;
