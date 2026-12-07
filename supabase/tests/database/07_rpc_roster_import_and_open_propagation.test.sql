-- 07_rpc_roster_import_and_open_propagation.test.sql
-- 検証対象: マイグレーション8（rpc_import_and_open_propagation）と、マイグレーション7の列 absent_from_round。
--   admin_import_match_table / admin_open_slot_from_round / admin_restore_open_slots と、補助関数
--   private.match_table_issues / private.roster_names_of_matches。
--   設計: changes/202612021415-ui-roster-open-propagation/delta-design-db-schema-rpc.md 変更対象2〜4。
-- 観点: 許可と拒否（不正トークン・別チームのトークンは書かない）／NOT_FOUND／検証失敗で何も変わらない／名簿の人数・並び・保存区画／
--       p_roster の「指定なし」3通り・復元／起点以降の同名の枠だけ OPEN／欠席の開始ラウンド（least）／
--       取り消し（OPEN の枠だけ戻す）／往復／原子性／冪等性／補助関数の規則。
-- 変更WF 202612071524-team-mode-redesign（T-042・T-041の残り）: p_pin → p_token、events に team_id、get_snapshot(チーム, イベント)。
--   PIN・ロックの検査は 02_pin_and_lock と 11_token_and_team_scope に移した。05 から除いた旧 admin_replace_match_table の異常系（範囲・
--   重複・欠番・予約語・上限など）は、admin_import_match_table の検査として「試合表の検証失敗」の節に置き換えた。
-- 注意: 本ファイルは作成とレビューまで（実行は後日、ローカル Supabase で。PENDING-001）。
begin;
select plan(126);
set local timezone = 'UTC';

-- 状態の指紋（revision・更新時刻を含む）。「何も変わらない」の確認に使う
create function pg_temp.state_hash() returns text language sql as $$
  select md5(coalesce(string_agg(t, '|' order by t), '')) from (
    select e::text as t from public.events e
    union all select r::text from public.roster_members r
    union all select m::text from public.matches m
    union all select a::text from public.app_state a) x
$$;

-- チームと運営トークン（試験用PINはこの試験内だけの仮の値）。a: チーム q1（試験対象）、b: チーム q2（別チーム）
insert into public.teams (id, display_name) values ('pgtap-q1', '運営試験1'), ('pgtap-q2', '運営試験2');
insert into public.app_state (team_id) values ('pgtap-q1'), ('pgtap-q2');
select private.set_team_pin('pgtap-q1', 'pgtap-Test-PIN-01');
select private.set_team_pin('pgtap-q2', 'pgtap-Test-PIN-01');
create temp table tokens as
  select 'a'::text as k, (public.team_login('pgtap-q1', 'pgtap-Test-PIN-01') ->> 'token') as t
  union all select 'b', (public.team_login('pgtap-q2', 'pgtap-Test-PIN-01') ->> 'token');
grant select on tokens to public;
create function pg_temp.tok(p_key text) returns text language sql as $$ select t from tokens where k = p_key $$;

-- ---------------------------------------------------------------- 定義
select has_function('public', 'admin_import_match_table', array['text', 'uuid', 'jsonb', 'jsonb'], 'admin_import_match_table がある');
select has_function('public', 'admin_open_slot_from_round', array['text', 'uuid', 'integer', 'text', 'integer'], 'admin_open_slot_from_round がある');
select has_function('public', 'admin_restore_open_slots', array['text', 'uuid', 'text', 'jsonb', 'integer'], 'admin_restore_open_slots がある');

-- ================================================================ admin_import_match_table
-- e1: 4コート。旧い名簿（欠席者つき）と旧い試合表がある
insert into public.events (id, name, court_count, team_id) values ('00000000-0000-4000-8000-0000000000e1', '取込A', 4, 'pgtap-q1');
insert into public.roster_members (event_id, team, position, name, absent_from_round) values
  ('00000000-0000-4000-8000-0000000000e1', 1, 0, '旧名簿A', 3),
  ('00000000-0000-4000-8000-0000000000e1', 2, 0, '旧名簿B', null);
insert into public.matches (event_id, round, court, slot_p1a, slot_p1b, slot_p2a, slot_p2b)
  values ('00000000-0000-4000-8000-0000000000e1', 1, 'A', '旧名簿A', '旧名簿B', null, null);
update public.events set round_count = 1 where id = '00000000-0000-4000-8000-0000000000e1';
-- e2: 他イベント（取込の影響を受けないことの確認用）
insert into public.events (id, name, team_id) values ('00000000-0000-4000-8000-0000000000e2', '取込B', 'pgtap-q1');
insert into public.roster_members (event_id, team, position, name) values ('00000000-0000-4000-8000-0000000000e2', 1, 0, '他の人');
create temp table e2_before as
select md5(coalesce(string_agg(r::text, '|' order by r.position), '')) as h
  from public.roster_members r where r.event_id = '00000000-0000-4000-8000-0000000000e2';

-- 入力の試合表（順不同。名簿は ラウンド→コート→位置 の初出順になる）
create temp table input_matches as select
  '[{"round": 2, "court": "B", "slots": ["中村", "伊藤", "渡辺", null]},
    {"round": 1, "court": "B", "slots": ["田中", "伊藤", null, "渡辺"]},
    {"round": 2, "court": "A", "slots": ["山田", "田中", "佐藤", "鈴木"]},
    {"round": 1, "court": "A", "slots": ["山田", "佐藤", "鈴木", "高橋"]}]'::jsonb as doc;

-- 許可と拒否: 不正トークン・別チームのトークン・存在しないイベントでは何も書かない
create temp table h_import_before as select pg_temp.state_hash() as h;
select is(public.admin_import_match_table('bad-token', '00000000-0000-4000-8000-0000000000e1', (select doc from input_matches))->>'code',
          'TOKEN_INVALID', 'import: 不正トークンは TOKEN_INVALID');
select is(pg_temp.state_hash(), (select h from h_import_before), 'import: 不正トークンでは試合表も名簿も変わらない');
select is(public.admin_import_match_table(pg_temp.tok('b'), '00000000-0000-4000-8000-0000000000e1', (select doc from input_matches)),
          '{"ok": false, "code": "NOT_FOUND"}'::jsonb, 'import: 別チームのトークンは NOT_FOUND（存在しないのと同じ）');
select is(pg_temp.state_hash(), (select h from h_import_before), 'import: 別チームのトークンでは何も変わらない');
select is(public.admin_import_match_table(pg_temp.tok('a'), '00000000-0000-4000-8000-00000000ffff', (select doc from input_matches)),
          '{"ok": false, "code": "NOT_FOUND"}'::jsonb, 'import: 存在しないイベントは NOT_FOUND');

-- 試合表の検証失敗: 何も変わらない。旧 admin_replace_match_table の異常系（範囲・重複・欠番・予約語・上限など）は、
-- 同じ規則の private.match_table_issues を使う admin_import_match_table の検査としてここで置き換える（T-041 の残り）
select is(public.admin_import_match_table(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1', '[{"round": 1, "court": "G", "slots": [null, null, null, null]}]')->'issues',
          '[{"field": "matches", "code": "INVALID_FORMAT", "params": {"index": 0, "column": "court"}}]'::jsonb,
          'import: 試合表の検証失敗は VALIDATION（field: matches）');
select is(public.admin_import_match_table(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1', '[]')->'issues', '[{"field": "matches", "code": "REQUIRED"}]'::jsonb, 'import: 0件は REQUIRED');
select is(public.admin_import_match_table(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1', null)->'issues', '[{"field": "matches", "code": "REQUIRED"}]'::jsonb, 'import: SQL の NULL も REQUIRED');
select is(public.admin_import_match_table(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1', '[{"round": 0, "court": "A", "slots": [null, null, null, null]}]')->'issues',
          '[{"field": "matches", "code": "OUT_OF_RANGE", "params": {"index": 0, "column": "round"}}]'::jsonb, 'import: ラウンド0は OUT_OF_RANGE');
select is(public.admin_import_match_table(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1', '[{"round": 31, "court": "A", "slots": [null, null, null, null]}]')->'issues',
          '[{"field": "matches", "code": "OUT_OF_RANGE", "params": {"index": 0, "column": "round"}}]'::jsonb, 'import: ラウンド31は OUT_OF_RANGE');
select is(public.admin_import_match_table(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1', '[{"round": 1, "court": "E", "slots": [null, null, null, null]}]')->'issues',
          '[{"field": "matches", "code": "OUT_OF_RANGE", "params": {"index": 0, "column": "court", "courtCount": 4}}]'::jsonb,
          'import: イベントのコート数（4）を超えるコートは OUT_OF_RANGE');
select is(public.admin_import_match_table(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1', '[{"round": 1, "court": "A", "slots": [null, null, null, null]}, {"round": 1, "court": "A", "slots": [null, null, null, null]}]')->'issues',
          '[{"field": "matches", "code": "DUPLICATE", "params": {"index": 1, "round": 1, "court": "A"}}]'::jsonb, 'import: 同じラウンドのコート重複は DUPLICATE');
select is(public.admin_import_match_table(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1', '[{"round": 1, "court": "A", "slots": [null, null, null, null]}, {"round": 3, "court": "A", "slots": [null, null, null, null]}]')->'issues',
          '[{"field": "matches", "code": "OUT_OF_RANGE", "params": {"missingRound": 2}}]'::jsonb, 'import: ラウンドの欠番は OUT_OF_RANGE（missingRound）');
select is(public.admin_import_match_table(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1', '[{"round": 1, "court": "A", "slots": ["OPEN", null, null, null]}]')->'issues',
          '[{"field": "matches", "code": "RESERVED_WORD", "params": {"index": 0, "column": "slots", "position": 0}}]'::jsonb, 'import: 枠の名前が予約語 OPEN は RESERVED_WORD');
select is(public.admin_import_match_table(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1', '[{"round": 1, "court": "A", "slots": [null, null, null]}]')->'issues',
          '[{"field": "matches", "code": "INVALID_FORMAT", "params": {"index": 0, "column": "slots"}}]'::jsonb, 'import: 枠が4つでないと INVALID_FORMAT');
select is(public.admin_import_match_table(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1', '[1]')->'issues', '[{"field": "matches", "code": "INVALID_FORMAT", "params": {"index": 0}}]'::jsonb, 'import: オブジェクトでない要素は INVALID_FORMAT');
select is(public.admin_import_match_table(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1', (select jsonb_agg(jsonb_build_object('round', 1, 'court', 'A', 'slots', jsonb_build_array(null, null, null, null))) from generate_series(1, 181)))->'issues',
          '[{"field": "matches", "code": "TOO_LONG", "params": {"max": 180}}]'::jsonb, 'import: 181件は TOO_LONG（上限180）');
select is(pg_temp.state_hash(), (select h from h_import_before), 'import: 検証失敗では試合表・名簿とも旧データが残る');

-- 成功: 名簿は試合表から作られる（登場順・重複なし・OPEN なし）
select is(public.admin_import_match_table(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1', (select doc from input_matches)),
          '{"ok": true, "round_count": 2, "current_round_reset": false, "roster_count": 8}'::jsonb,
          'import: 成功。ラウンド数・名簿人数が返る');
select results_eq($$select team::int, position::int, name, absent_from_round::int from public.roster_members
                     where event_id = '00000000-0000-4000-8000-0000000000e1' order by team, position$$,
                  $$values (1, 0, '山田', null::int), (1, 1, '佐藤', null), (1, 2, '鈴木', null), (1, 3, '高橋', null),
                           (1, 4, '田中', null), (1, 5, '伊藤', null), (1, 6, '渡辺', null), (1, 7, '中村', null)$$,
                  'import: 名簿はラウンド→コート→位置の初出順（入力が順不同でも同じ）・重複と OPEN は入らない・欠席者は消える');
select is((select count(*) from public.roster_members where event_id = '00000000-0000-4000-8000-0000000000e1' and name like '旧名簿%'),
          0::bigint, 'import: 旧い名簿は全て置き換わる');
select results_eq($$select round::int, court::text, slot_p1a, slot_p1b, slot_p2a, slot_p2b from public.matches
                     where event_id = '00000000-0000-4000-8000-0000000000e1' order by round, court$$,
                  $$values (1, 'A', '山田', '佐藤', '鈴木', '高橋'), (1, 'B', '田中', '伊藤', null, '渡辺'),
                           (2, 'A', '山田', '田中', '佐藤', '鈴木'), (2, 'B', '中村', '伊藤', '渡辺', null)$$,
                  'import: 試合表が置き換わる（位置0〜3とOPENの対応）');
select is((select round_count from public.events where id = '00000000-0000-4000-8000-0000000000e1'), 2::smallint, 'import: round_count が最大ラウンドになる');
select is((select jsonb_array_length(public.get_snapshot('pgtap-q1', '00000000-0000-4000-8000-0000000000e1')->'roster'->'members')), 8,
          'import: get_snapshot の members が名簿と一致する（人数）');
select is(public.get_snapshot('pgtap-q1', '00000000-0000-4000-8000-0000000000e1')->'roster'->'absent', '[]'::jsonb, 'import: 再取込で欠席者の記録は消える');
select is(public.get_snapshot('pgtap-q1', '00000000-0000-4000-8000-0000000000e2')->'roster'->'members', '["他の人"]'::jsonb,
          'import: 他イベントの名簿は変わらない');
select is((select md5(coalesce(string_agg(r::text, '|' order by r.position), '')) from public.roster_members r
            where r.event_id = '00000000-0000-4000-8000-0000000000e2'), (select h from e2_before), 'import: 他イベントの名簿行は変わらない（指紋）');

-- revision・更新時刻・冪等性
create temp table e1_after_import as select pg_temp.state_hash() as h;
select is((select revision from public.events where id = '00000000-0000-4000-8000-0000000000e1'), 2::bigint, 'import: 成功で revision が+1される');
select isnt((select matches_updated_at from public.events where id = '00000000-0000-4000-8000-0000000000e1'), null, 'import: matches_updated_at が更新される');
select is(public.admin_import_match_table(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1', (select doc from input_matches))->>'roster_count',
          '8', 'import: 同じ入力の再送も同じ結果（冪等）');
select is((select count(*) from public.roster_members where event_id = '00000000-0000-4000-8000-0000000000e1'), 8::bigint, 'import: 再送で名簿が重複しない');
select is((select count(*) from public.matches where event_id = '00000000-0000-4000-8000-0000000000e1'), 4::bigint, 'import: 再送で試合が重複しない');

-- p_roster の「指定なし」3通り（省略・SQL の NULL・JSON の null）はどれも試合表から名簿を作る
select is(public.admin_import_match_table(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1', (select doc from input_matches), null)->>'roster_count',
          '8', 'import: p_roster が SQL の NULL でも「指定なし」');
select is(public.admin_import_match_table(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1', (select doc from input_matches), 'null'::jsonb)->>'roster_count',
          '8', 'import: p_roster が JSON の null でも VALIDATION にならず「指定なし」');

-- 名簿の人数: 100名ちょうどは成功。先頭50名が team=1、51人目以降が team=2（position は 0〜49）
create temp table matches_100 as select
  (select jsonb_agg(jsonb_build_object('round', r, 'court', 'A',
            'slots', jsonb_build_array('選手' || ((r - 1) * 4 + 1), '選手' || ((r - 1) * 4 + 2), '選手' || ((r - 1) * 4 + 3), '選手' || ((r - 1) * 4 + 4)))
          order by r) from generate_series(1, 25) as r) as doc;
select is(public.admin_import_match_table(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1', (select doc from matches_100))->>'roster_count',
          '100', 'import: 名簿100名ちょうどは成功');
select results_eq($$select team::int, count(*)::int, min(position)::int, max(position)::int from public.roster_members
                     where event_id = '00000000-0000-4000-8000-0000000000e1' group by team order by team$$,
                  $$values (1, 50, 0, 49), (2, 50, 0, 49)$$, 'import: 先頭50名は team=1、51人目以降は team=2（position は各 0〜49）');
select results_eq($$select team::int, position::int, name from public.roster_members
                     where event_id = '00000000-0000-4000-8000-0000000000e1' and ((team = 1 and position = 49) or (team = 2 and position in (0, 49)))
                     order by team, position$$,
                  $$values (1, 49, '選手50'), (2, 0, '選手51'), (2, 49, '選手100')$$, 'import: 50人目・51人目・100人目の保存位置');
select is((select jsonb_array_length(public.get_snapshot('pgtap-q1', '00000000-0000-4000-8000-0000000000e1')->'roster'->'members')), 100, 'import: get_snapshot の members は100名');
create temp table e1_after_100 as select pg_temp.state_hash() as h;
-- 101名は拒否（何も変わらない）
select is(public.admin_import_match_table(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1',
            (select doc || jsonb_build_array(jsonb_build_object('round', 26, 'court', 'A', 'slots', jsonb_build_array('選手101', null, null, null)))
               from matches_100))->'issues',
          '[{"field": "roster", "code": "TOO_LONG", "params": {"max": 100, "count": 101}}]'::jsonb, 'import: 名簿101名は VALIDATION（TOO_LONG）');
select is(pg_temp.state_hash(), (select h from e1_after_100), 'import: 101名の拒否では試合表も名簿も変わらない');

-- p_roster を指定（取込の Undo の復元）: 名簿・欠席者がそのまま戻る
select is(public.admin_import_match_table(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1', (select doc from input_matches),
            '{"members": ["甲", "乙", "丙"], "absent": [{"name": "乙", "from_round": 2}]}'::jsonb)->>'roster_count',
          '3', 'import: p_roster の指定で名簿が復元される');
select results_eq($$select team::int, position::int, name, absent_from_round::int from public.roster_members
                     where event_id = '00000000-0000-4000-8000-0000000000e1' order by team, position$$,
                  $$values (1, 0, '甲', null::int), (1, 1, '乙', 2), (1, 2, '丙', null)$$, 'import: 復元された名簿と欠席者の開始ラウンド');
select is((select count(*) from public.matches where event_id = '00000000-0000-4000-8000-0000000000e1'), 4::bigint, 'import: p_roster 指定でも試合表は置き換わる');
select is(public.admin_import_match_table(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1', (select doc from input_matches),
            '{"members": [], "absent": []}'::jsonb)->>'roster_count',
          '0', 'import: members が空配列でも「指定あり」として空の名簿を復元できる');
select is((select count(*) from public.roster_members where event_id = '00000000-0000-4000-8000-0000000000e1'), 0::bigint, 'import: 空の名簿が復元される');
create temp table e1_after_restore as select pg_temp.state_hash() as h;

-- p_roster の不正: 何も変わらない
select is(public.admin_import_match_table(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1', (select doc from input_matches),
            jsonb_build_object('members', (select jsonb_agg('OPEN'::text) from generate_series(1, 101)), 'absent', '[]'::jsonb))->'issues',
          '[{"field": "roster", "code": "TOO_LONG", "params": {"max": 100, "count": 101}}]'::jsonb,
          'import: 100名超の p_roster は名前を1件ずつ検証せず TOO_LONG だけを返す');
select is(public.admin_import_match_table(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1', (select doc from input_matches),
            '{"members": ["甲", "乙", "甲"], "absent": []}'::jsonb)->'issues',
          '[{"field": "roster", "code": "DUPLICATE", "params": {"name": "甲"}}]'::jsonb, 'import: p_roster の名前の重複は DUPLICATE');
select is(public.admin_import_match_table(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1', (select doc from input_matches),
            '{"members": ["甲"], "absent": [{"name": "乙", "from_round": 2}]}'::jsonb)->'issues',
          '[{"field": "roster", "code": "INVALID_FORMAT"}]'::jsonb, 'import: 欠席者の名前が members に無いと INVALID_FORMAT');
select is(public.admin_import_match_table(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1', (select doc from input_matches),
            '{"members": ["甲"], "absent": [{"name": "甲", "from_round": 31}]}'::jsonb)->'issues',
          '[{"field": "roster", "code": "INVALID_FORMAT"}]'::jsonb, 'import: 欠席の開始ラウンドが範囲外（31）は INVALID_FORMAT');
select is(public.admin_import_match_table(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1', (select doc from input_matches),
            '{"members": ["甲", "OPEN"], "absent": []}'::jsonb)->'issues'->0->>'code',
          'RESERVED_WORD', 'import: p_roster の名前が予約語 OPEN なら名前の指摘コード');
select is(public.admin_import_match_table(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1', (select doc from input_matches),
            '{"absent": []}'::jsonb)->'issues',
          '[{"field": "roster", "code": "INVALID_FORMAT"}]'::jsonb, 'import: members が無い p_roster は INVALID_FORMAT');
select is(pg_temp.state_hash(), (select h from e1_after_restore), 'import: p_roster の不正では何も変わらない');

-- 現在ラウンドが新しいラウンド数を超えると未開始（0）へ戻る
insert into public.events (id, name, court_count, current_round, round_count, team_id) values ('00000000-0000-4000-8000-0000000000e5', '取込C', 4, 2, 2, 'pgtap-q1');
select is(public.admin_import_match_table(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e5',
            '[{"round": 1, "court": "A", "slots": ["山田", "佐藤", "鈴木", "高橋"]}]'),
          '{"ok": true, "round_count": 1, "current_round_reset": true, "roster_count": 4}'::jsonb, 'import: 現在ラウンド2 > 新しい最大1 は current_round_reset=true');
select is((select current_round from public.events where id = '00000000-0000-4000-8000-0000000000e5'), 0::smallint, 'import: 現在ラウンドは 0（未開始）に戻る');

-- 原子性: 名簿の挿入が失敗したら、先に置き換えた試合表も取り消される
create function public._pgtap_fail_marker() returns trigger language plpgsql as $$
begin
  raise exception 'forced failure for atomicity test' using errcode = 'P0001';
end $$;
create trigger pgtap_roster_fail before insert on public.roster_members
  for each row when (new.name = 'FAIL') execute function public._pgtap_fail_marker();
create temp table e1_atomic_before as select pg_temp.state_hash() as h;
select throws_ok($$select public.admin_import_match_table(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1',
                     '[{"round": 1, "court": "A", "slots": ["山田", "FAIL", "鈴木", "高橋"]}]')$$,
                 'P0001', 'forced failure for atomicity test', 'import: 名簿の挿入が途中で失敗した');
select is(pg_temp.state_hash(), (select h from e1_atomic_before), 'import: 途中で失敗しても試合表・名簿・イベントのいずれも変わらない');
drop trigger pgtap_roster_fail on public.roster_members;

-- ================================================================ admin_open_slot_from_round
-- e6: 2コート・5ラウンド。山田は R1・R2・R3（同じラウンドに2枠）・R5 に出る（R4 は休憩）
insert into public.events (id, name, court_count, round_count, team_id) values ('00000000-0000-4000-8000-0000000000e6', '伝播', 2, 5, 'pgtap-q1');
insert into public.roster_members (event_id, team, position, name) values
  ('00000000-0000-4000-8000-0000000000e6', 1, 0, '山田'), ('00000000-0000-4000-8000-0000000000e6', 1, 1, '佐藤'),
  ('00000000-0000-4000-8000-0000000000e6', 1, 2, '鈴木'), ('00000000-0000-4000-8000-0000000000e6', 1, 3, '高橋'),
  ('00000000-0000-4000-8000-0000000000e6', 2, 0, '田中'), ('00000000-0000-4000-8000-0000000000e6', 2, 1, '伊藤');
insert into public.matches (event_id, round, court, slot_p1a, slot_p1b, slot_p2a, slot_p2b) values
  ('00000000-0000-4000-8000-0000000000e6', 1, 'A', '山田', '佐藤', '鈴木', '高橋'),
  ('00000000-0000-4000-8000-0000000000e6', 2, 'A', '山田', '田中', '鈴木', '伊藤'),
  ('00000000-0000-4000-8000-0000000000e6', 3, 'A', '山田', '佐藤', '山田', '鈴木'),
  ('00000000-0000-4000-8000-0000000000e6', 3, 'B', '田中', '伊藤', '佐藤', '高橋'),
  ('00000000-0000-4000-8000-0000000000e6', 4, 'A', '佐藤', '鈴木', '田中', '伊藤'),
  ('00000000-0000-4000-8000-0000000000e6', 5, 'A', '山田', null, '高橋', '鈴木');
create temp table snap_e6_before as select public.get_snapshot('pgtap-q1', '00000000-0000-4000-8000-0000000000e6') as doc;
create temp table h_open_before as select pg_temp.state_hash() as h;

-- 許可と拒否
select is(public.admin_open_slot_from_round('bad-token', '00000000-0000-4000-8000-0000000000e6', 2, 'A', 0)->>'code', 'TOKEN_INVALID', 'open: 不正トークンは TOKEN_INVALID');
select is(public.admin_open_slot_from_round(pg_temp.tok('a'), '00000000-0000-4000-8000-00000000ffff', 2, 'A', 0), '{"ok": false, "code": "NOT_FOUND"}'::jsonb, 'open: 存在しないイベントは NOT_FOUND');
select is(public.admin_open_slot_from_round(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e6', 9, 'A', 0), '{"ok": false, "code": "NOT_FOUND"}'::jsonb, 'open: 存在しない起点（ラウンド）は NOT_FOUND');
select is(public.admin_open_slot_from_round(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e6', 2, 'B', 0)->>'code', 'NOT_FOUND', 'open: 存在しない起点（コート）は NOT_FOUND');
select is(public.admin_open_slot_from_round(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e6', 2, 'A', 4)->'issues',
          '[{"field": "position", "code": "OUT_OF_RANGE", "params": {"min": 0, "max": 3}}]'::jsonb, 'open: 位置が範囲外は VALIDATION（position）');
select is(public.admin_open_slot_from_round(pg_temp.tok('b'), '00000000-0000-4000-8000-0000000000e6', 2, 'A', 0), '{"ok": false, "code": "NOT_FOUND"}'::jsonb, 'open: 別チームのトークンは NOT_FOUND');
select is(pg_temp.state_hash(), (select h from h_open_before), 'open: 拒否・失敗では何も変わらない');

-- 起点（R2・コートA・位置0＝山田）以降の同名の枠だけ OPEN になる
select is(public.admin_open_slot_from_round(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e6', 2, 'A', 0),
          '{"ok": true, "name": "山田",
            "slots": [{"round": 2, "court": "A", "position": 0}, {"round": 3, "court": "A", "position": 0},
                      {"round": 3, "court": "A", "position": 2}, {"round": 5, "court": "A", "position": 0}],
            "previous_absent_from_round": null}'::jsonb,
          'open: 起点を含む R2 以降の同名の枠（同じラウンドの2枠・休憩の R4 はスキップ）が昇順で返る');
select results_eq($$select round::int, court::text, slot_p1a, slot_p1b, slot_p2a, slot_p2b from public.matches
                     where event_id = '00000000-0000-4000-8000-0000000000e6' order by round, court$$,
                  $$values (1, 'A', '山田', '佐藤', '鈴木', '高橋'), (2, 'A', null, '田中', '鈴木', '伊藤'),
                           (3, 'A', null, '佐藤', null, '鈴木'), (3, 'B', '田中', '伊藤', '佐藤', '高橋'),
                           (4, 'A', '佐藤', '鈴木', '田中', '伊藤'), (5, 'A', null, null, '高橋', '鈴木')$$,
                  'open: 起点より前（R1）と他の人の枠は変わらない。起点以降の山田の枠だけが OPEN');
select is((select absent_from_round from public.roster_members where event_id = '00000000-0000-4000-8000-0000000000e6' and name = '山田'),
          2::smallint, 'open: 欠席の開始ラウンドは起点のラウンド');
select is((select absent_from_round from public.roster_members where event_id = '00000000-0000-4000-8000-0000000000e6' and name = '佐藤'),
          null, 'open: 他の人の欠席の記録は変わらない');
select is((select revision from public.events where id = '00000000-0000-4000-8000-0000000000e6'), 2::bigint, 'open: 成功で revision が+1される');
select isnt((select matches_updated_at from public.events where id = '00000000-0000-4000-8000-0000000000e6'), null, 'open: matches_updated_at が更新される');
select is(public.get_snapshot('pgtap-q1', '00000000-0000-4000-8000-0000000000e6')->'roster'->'absent', '[{"name": "山田", "from_round": 2}]'::jsonb,
          'open: get_snapshot の absent に反映される');

-- 起点がすでに OPEN: 何も書かない（revision も進めない。再送の冪等）
create temp table h_open_done as select pg_temp.state_hash() as h;
select is(public.admin_open_slot_from_round(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e6', 2, 'A', 0),
          '{"ok": true, "name": null, "slots": [], "previous_absent_from_round": null}'::jsonb, 'open: 起点がすでに OPEN なら変更なしで成功');
select is(pg_temp.state_hash(), (select h from h_open_done), 'open: 変更なしでは revision も進まず何も変わらない（再送の冪等）');

-- 往復: OPEN 化の結果を使って復元すると、試合表と名簿が元に戻る
select is(public.admin_restore_open_slots(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e6', '山田',
            '[{"round": 2, "court": "A", "position": 0}, {"round": 3, "court": "A", "position": 0},
              {"round": 3, "court": "A", "position": 2}, {"round": 5, "court": "A", "position": 0}]'::jsonb, null),
          '{"ok": true, "restored_count": 4, "skipped_count": 0}'::jsonb, 'restore: OPEN 化で返った枠をすべて戻せる（往復）');
select is(public.get_snapshot('pgtap-q1', '00000000-0000-4000-8000-0000000000e6')->'matches', (select doc->'matches' from snap_e6_before), 'restore: 往復で試合表が元と同じ');
select is(public.get_snapshot('pgtap-q1', '00000000-0000-4000-8000-0000000000e6')->'roster', (select doc->'roster' from snap_e6_before), 'restore: 往復で名簿と欠席者が元と同じ');

-- 欠席の開始ラウンドは小さい方を保つ（least）。田中は R3 から欠席済み・鈴木は R6 から欠席済みとする
update public.roster_members set absent_from_round = 3 where event_id = '00000000-0000-4000-8000-0000000000e6' and name = '田中';
update public.roster_members set absent_from_round = 6 where event_id = '00000000-0000-4000-8000-0000000000e6' and name = '鈴木';
select is(public.admin_open_slot_from_round(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e6', 4, 'A', 2)->'previous_absent_from_round',
          '3'::jsonb, 'open: 戻りの previous_absent_from_round は更新前の値（田中=3）');
select is((select absent_from_round from public.roster_members where event_id = '00000000-0000-4000-8000-0000000000e6' and name = '田中'),
          3::smallint, 'open: すでに R3 から欠席の人を R4 で OPEN にしても開始ラウンドは小さい方（3）のまま');
select is(public.admin_open_slot_from_round(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e6', 2, 'A', 2)->'previous_absent_from_round',
          '6'::jsonb, 'open: 戻りの previous_absent_from_round は更新前の値（鈴木=6）');
select is((select absent_from_round from public.roster_members where event_id = '00000000-0000-4000-8000-0000000000e6' and name = '鈴木'),
          2::smallint, 'open: R6 から欠席の人を R2 で OPEN にすると開始ラウンドは小さい方（2）になる');

-- 別の人に置き換え済みの枠・すでに OPEN の枠は対象外。名簿に無い名前でも結果を返す
update public.matches set slot_p2b = '助っ人' where event_id = '00000000-0000-4000-8000-0000000000e6' and round = 5 and court = 'A';
select is(public.admin_open_slot_from_round(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e6', 5, 'A', 3),
          '{"ok": true, "name": "助っ人", "slots": [{"round": 5, "court": "A", "position": 3}], "previous_absent_from_round": null}'::jsonb,
          'open: 名簿に無い名前でも結果を返す（欠席の記録は作らない）');
select is((select count(*) from public.roster_members where event_id = '00000000-0000-4000-8000-0000000000e6' and name = '助っ人'), 0::bigint,
          'open: 名簿に無い名前の行は作られない');
select is((select slot_p1a from public.matches where event_id = '00000000-0000-4000-8000-0000000000e6' and round = 1 and court = 'A'), '山田',
          'open: 起点より前のラウンドの枠は変わらない（R1 の山田）');

-- 原子性: 欠席の記録（最後の手順）が失敗したら、先に OPEN にした枠も取り消される
create function pg_temp.content_hash() returns text language sql as $$
  select md5(coalesce(string_agg(t, '|' order by t), '')) from (
    select (e.id, e.name, e.team1_name, e.team2_name, e.start_time, e.match_minutes, e.court_count,
            e.current_round, e.round_count)::text as t from public.events e
    union all select r::text from public.roster_members r
    union all select m::text from public.matches m
    union all select a.current_event_id::text from public.app_state a) x
$$;
create trigger pgtap_roster_update_fail before update on public.roster_members
  for each row when (new.absent_from_round is distinct from old.absent_from_round) execute function public._pgtap_fail_marker();
create temp table e6_atomic_before as select pg_temp.state_hash() as h;
select throws_ok($$select public.admin_open_slot_from_round(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e6', 1, 'A', 3)$$,
                 'P0001', 'forced failure for atomicity test', 'open: 欠席の記録が途中で失敗した');
select is(pg_temp.state_hash(), (select h from e6_atomic_before), 'open: 途中で失敗しても枠も欠席者も revision も変わらない（原子性）');
drop trigger pgtap_roster_update_fail on public.roster_members;

-- ================================================================ admin_restore_open_slots
-- e7: R1 の山田の枠は OPEN、R2 は山田のまま、R3 は別の名前（助っ人）に置き換わっている。山田は R2 から欠席の記録がある
insert into public.events (id, name, court_count, round_count, team_id) values ('00000000-0000-4000-8000-0000000000e7', '復元', 2, 3, 'pgtap-q1');
insert into public.roster_members (event_id, team, position, name, absent_from_round) values
  ('00000000-0000-4000-8000-0000000000e7', 1, 0, '山田', 2), ('00000000-0000-4000-8000-0000000000e7', 1, 1, '佐藤', null),
  ('00000000-0000-4000-8000-0000000000e7', 1, 2, '鈴木', null), ('00000000-0000-4000-8000-0000000000e7', 1, 3, '高橋', null);
insert into public.matches (event_id, round, court, slot_p1a, slot_p1b, slot_p2a, slot_p2b) values
  ('00000000-0000-4000-8000-0000000000e7', 1, 'A', null, '佐藤', '鈴木', '高橋'),
  ('00000000-0000-4000-8000-0000000000e7', 2, 'A', '山田', '佐藤', '鈴木', '高橋'),
  ('00000000-0000-4000-8000-0000000000e7', 3, 'A', '助っ人', '佐藤', '鈴木', '高橋');
create temp table restore_slots as select
  '[{"round": 1, "court": "A", "position": 0}, {"round": 2, "court": "A", "position": 0},
    {"round": 3, "court": "A", "position": 0}, {"round": 9, "court": "A", "position": 0}]'::jsonb as doc;
create temp table h_restore_before as select pg_temp.content_hash() as h;

-- 許可と拒否・検証失敗: 何も変わらない
select is(public.admin_restore_open_slots('bad-token', '00000000-0000-4000-8000-0000000000e7', '山田', (select doc from restore_slots), null)->>'code',
          'TOKEN_INVALID', 'restore: 不正トークンは TOKEN_INVALID');
select is(public.admin_restore_open_slots(pg_temp.tok('a'), '00000000-0000-4000-8000-00000000ffff', '山田', (select doc from restore_slots), null),
          '{"ok": false, "code": "NOT_FOUND"}'::jsonb, 'restore: 存在しないイベントは NOT_FOUND');
select is(public.admin_restore_open_slots(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e7', 'OPEN', (select doc from restore_slots), null)->'issues',
          '[{"field": "name", "code": "RESERVED_WORD"}]'::jsonb, 'restore: 名前が予約語は VALIDATION（name）');
select is(public.admin_restore_open_slots(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e7', '山田', '{}'::jsonb, null)->'issues',
          '[{"field": "slots", "code": "INVALID_FORMAT"}]'::jsonb, 'restore: 枠の一覧が配列でないと VALIDATION（slots）');
select is(public.admin_restore_open_slots(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e7', '山田',
            '[{"round": 1, "court": "A", "position": 4}]'::jsonb, null)->'issues',
          '[{"field": "slots", "code": "INVALID_FORMAT", "params": {"index": 0}}]'::jsonb, 'restore: 枠の位置が範囲外は VALIDATION（slots・index）');
select is(public.admin_restore_open_slots(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e7', '山田',
            (select jsonb_agg(jsonb_build_object('round', 1, 'court', 'A', 'position', 0)) from generate_series(1, 721)), null)->'issues',
          '[{"field": "slots", "code": "TOO_LONG", "params": {"max": 720}}]'::jsonb, 'restore: 枠が721件は VALIDATION（TOO_LONG）');
select is(public.admin_restore_open_slots(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e7', '山田', (select doc from restore_slots), 0)->'issues',
          '[{"field": "previousAbsentFromRound", "code": "OUT_OF_RANGE", "params": {"min": 1, "max": 30}}]'::jsonb,
          'restore: 欠席の開始ラウンドが範囲外は VALIDATION（previousAbsentFromRound）');
select is(public.admin_restore_open_slots(pg_temp.tok('b'), '00000000-0000-4000-8000-0000000000e7', '山田', (select doc from restore_slots), null), '{"ok": false, "code": "NOT_FOUND"}'::jsonb,
          'restore: 別チームのトークンは NOT_FOUND');
select is(pg_temp.content_hash(), (select h from h_restore_before), 'restore: 拒否・検証失敗では何も変わらない');

-- 成功: OPEN の枠だけ戻す。すでに元の名前なら restored、別の名前・無い試合は skipped
select is(public.admin_restore_open_slots(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e7', '山田', (select doc from restore_slots), null),
          '{"ok": true, "restored_count": 2, "skipped_count": 2}'::jsonb, 'restore: OPEN の枠と元の名前の枠は restored、別の名前の枠と無い試合は skipped');
select results_eq($$select round::int, slot_p1a from public.matches where event_id = '00000000-0000-4000-8000-0000000000e7' order by round$$,
                  $$values (1, '山田'), (2, '山田'), (3, '助っ人')$$, 'restore: OPEN の枠は名前に戻り、別の名前が入った枠は上書きされない');
select is((select absent_from_round from public.roster_members where event_id = '00000000-0000-4000-8000-0000000000e7' and name = '山田'),
          null, 'restore: 前の欠席の開始ラウンドが NULL なら欠席の記録が消える');
select is(public.admin_restore_open_slots(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e7', '山田', (select doc from restore_slots), 4)->>'ok',
          'true', 'restore: 前の欠席の開始ラウンドを指定して再送しても成功');
select is((select absent_from_round from public.roster_members where event_id = '00000000-0000-4000-8000-0000000000e7' and name = '山田'),
          4::smallint, 'restore: 欠席の記録が previous（4）に戻る');
create temp table h_restore_done as select pg_temp.content_hash() as h;
select is(public.admin_restore_open_slots(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e7', '山田', (select doc from restore_slots), 4),
          '{"ok": true, "restored_count": 2, "skipped_count": 2}'::jsonb, 'restore: 同じ引数の再送は同じ結果（冪等）');
select is(pg_temp.content_hash(), (select h from h_restore_done), 'restore: 再送で内容は変わらない');
select is(public.admin_restore_open_slots(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e7', '新人',
            '[{"round": 9, "court": "A", "position": 0}]'::jsonb, 3)->>'skipped_count',
          '1', 'restore: 名簿に無い名前でも成功し、名簿の行は作らない');
select is((select count(*) from public.roster_members where event_id = '00000000-0000-4000-8000-0000000000e7' and name = '新人'), 0::bigint,
          'restore: 名簿に無い名前の行は作られない');

-- 原子性: 欠席の記録の更新が失敗したら、先に戻した枠も取り消される
update public.matches set slot_p1a = null where event_id = '00000000-0000-4000-8000-0000000000e7' and round = 1;
create trigger pgtap_roster_update_fail before update on public.roster_members
  for each row when (new.absent_from_round is distinct from old.absent_from_round) execute function public._pgtap_fail_marker();
create temp table e7_atomic_before as select pg_temp.state_hash() as h;
select throws_ok($$select public.admin_restore_open_slots(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e7', '山田',
                     '[{"round": 1, "court": "A", "position": 0}]'::jsonb, 5)$$,
                 'P0001', 'forced failure for atomicity test', 'restore: 欠席の記録の更新が途中で失敗した');
select is(pg_temp.state_hash(), (select h from e7_atomic_before), 'restore: 途中で失敗しても枠も欠席者も revision も変わらない（原子性）');
drop trigger pgtap_roster_update_fail on public.roster_members;

-- ================================================================ admin_assign_rest_player の再定義（欠席者の拒否）と実行権限
-- 詳しい検証は 05（欠席者の拒否）・01（権限）で行う。ここでは再定義と権限の変更点を最小限で確かめる
-- e9: 山田は R2 から欠席（R1 は出られる）。田中は欠席でない
insert into public.events (id, name, court_count, round_count, team_id) values ('00000000-0000-4000-8000-0000000000e9', '割当', 2, 2, 'pgtap-q1');
insert into public.roster_members (event_id, team, position, name, absent_from_round) values
  ('00000000-0000-4000-8000-0000000000e9', 1, 0, '山田', 2), ('00000000-0000-4000-8000-0000000000e9', 1, 1, '田中', null);
insert into public.matches (event_id, round, court, slot_p1a, slot_p1b, slot_p2a, slot_p2b) values
  ('00000000-0000-4000-8000-0000000000e9', 1, 'A', null, null, null, null),
  ('00000000-0000-4000-8000-0000000000e9', 2, 'A', null, null, null, null);
select is(public.admin_assign_rest_player(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e9', 2, 'A', 0, '山田'),
          '{"ok": false, "code": "NOT_REST_PLAYER"}'::jsonb, 'assign: 欠席の開始ラウンド以降（R2）の割当は NOT_REST_PLAYER');
select is(public.admin_assign_rest_player(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e9', 1, 'A', 0, '山田'),
          '{"ok": true}'::jsonb, 'assign: 欠席の開始ラウンドより前（R1）の割当はできる');
select is(public.admin_assign_rest_player(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e9', 2, 'A', 0, '田中'),
          '{"ok": true}'::jsonb, 'assign: 欠席でない人の割当は従来どおりできる');
select function_privs_are('public', 'admin_import_match_table', array['text', 'uuid', 'jsonb', 'jsonb'], 'anon', array['EXECUTE'], 'import: anon は実行できる');
select function_privs_are('public', 'admin_open_slot_from_round', array['text', 'uuid', 'integer', 'text', 'integer'], 'anon', array['EXECUTE'], 'open: anon は実行できる');
select function_privs_are('public', 'admin_restore_open_slots', array['text', 'uuid', 'text', 'jsonb', 'integer'], 'anon', array['EXECUTE'], 'restore: anon は実行できる');
select ok((select not exists (select 1 from aclexplode(p.proacl) a where a.grantee = 0)
             from pg_proc p where p.oid = 'public.admin_import_match_table(text, uuid, jsonb, jsonb)'::regprocedure),
          'import: PUBLIC（全員）への実行権限は付いていない');
select ok((select not exists (select 1 from aclexplode(p.proacl) a where a.grantee = 0)
             from pg_proc p where p.oid = 'public.admin_open_slot_from_round(text, uuid, integer, text, integer)'::regprocedure),
          'open: PUBLIC（全員）への実行権限は付いていない');
select ok((select not exists (select 1 from aclexplode(p.proacl) a where a.grantee = 0)
             from pg_proc p where p.oid = 'public.admin_restore_open_slots(text, uuid, text, jsonb, integer)'::regprocedure),
          'restore: PUBLIC（全員）への実行権限は付いていない');
select function_privs_are('private', 'match_table_issues', array['jsonb', 'integer'], 'anon', array[]::text[], 'private.match_table_issues: anon は実行できない');
select function_privs_are('private', 'roster_names_of_matches', array['jsonb'], 'anon', array[]::text[], 'private.roster_names_of_matches: anon は実行できない');

-- ================================================================ 補助関数（private）
insert into public.events (id, name, court_count, team_id) values ('00000000-0000-4000-8000-0000000000e8', '補助関数', 4, 'pgtap-q1');
select is(private.match_table_issues('[{"round": 1, "court": "G", "slots": [null, null, null, null]},
                                       {"round": 1, "court": "A", "slots": ["OPEN", null, null, null]}]'::jsonb, 4),
          public.admin_import_match_table(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e8',
            '[{"round": 1, "court": "G", "slots": [null, null, null, null]},
              {"round": 1, "court": "A", "slots": ["OPEN", null, null, null]}]'::jsonb)->'issues',
          'match_table_issues: コート不正・予約語は admin_import_match_table と同じ指摘');
select is(private.match_table_issues('[{"round": 1, "court": "A", "slots": [null, null, null, null]},
                                       {"round": 3, "court": "A", "slots": [null, null, null, null]}]'::jsonb, 4),
          public.admin_import_match_table(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e8',
            '[{"round": 1, "court": "A", "slots": [null, null, null, null]},
              {"round": 3, "court": "A", "slots": [null, null, null, null]}]'::jsonb)->'issues',
          'match_table_issues: ラウンドの欠番は admin_import_match_table と同じ指摘');
select is(private.match_table_issues('[1, "a"]'::jsonb, 4),
          public.admin_import_match_table(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e8', '[1, "a"]'::jsonb)->'issues',
          'match_table_issues: オブジェクトでない要素は admin_import_match_table と同じ指摘');
select is(private.match_table_issues('[]'::jsonb, 4), '[{"field": "matches", "code": "REQUIRED"}]'::jsonb, 'match_table_issues: 0件は REQUIRED');
select is(private.match_table_issues((select doc from input_matches), 4), '[]'::jsonb, 'match_table_issues: 正しい試合表は空配列');
select is(private.match_table_issues('[{"round": 1, "court": "E", "slots": [null, null, null, null]}]'::jsonb, 4)->0->>'code', 'OUT_OF_RANGE',
          'match_table_issues: 引数のコート数を超えるコートは OUT_OF_RANGE');
select is(private.roster_names_of_matches((select doc from input_matches)),
          array['山田', '佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '中村'],
          'roster_names_of_matches: 入力が順不同でも ラウンド→コート→位置 の初出順で、重複と OPEN を除く');
select is(private.roster_names_of_matches('[{"round": 1, "court": "A", "slots": [null, null, null, null]}]'::jsonb), array[]::text[],
          'roster_names_of_matches: すべて OPEN なら空配列');

select * from finish();
rollback;
