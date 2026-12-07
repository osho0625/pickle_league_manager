-- 03_rpc_read.test.sql
-- 検証対象: マイグレーション 20261210100000_team_mode.sql の節 F = public.get_snapshot(p_team_id, p_event_id) と public.get_team(p_team_id)。
--   変更WF 202612071524-team-mode-redesign（T-040）: チーム引数・team_id 項目・チーム越えの拒否・get_team を追加。
--   旧: マイグレーション4（rpc_read）。
--   function-spec-supabase-schema-and-rpc.md 5・infra-interface-design.md 2.5（JSON契約）。
-- 観点: 現在イベント未選択・試合表なし・名簿なし・整列順・公開キー（anon）で呼べること・権限を広げないこと。
begin;
select plan(54);
set local timezone = 'UTC';

insert into public.teams (id, display_name) values ('pgtap-r1', '読取チーム1'), ('pgtap-r2', '読取チーム2');
insert into public.app_state (team_id) values ('pgtap-r1'), ('pgtap-r2');

-- ---------------------------------------------------------------- 定義
select has_function('public', 'get_snapshot', array['text', 'uuid'], 'get_snapshot がある');
select function_lang_is('public', 'get_snapshot', array['text', 'uuid'], 'sql', '単一の SQL 文で読む');
select volatility_is('public', 'get_snapshot', array['text', 'uuid'], 'stable', 'STABLE（読み取り専用）');
select isnt_definer('public', 'get_snapshot', array['text', 'uuid'], 'SECURITY INVOKER（権限を広げない）');
select function_privs_are('public', 'get_snapshot', array['text', 'uuid'], 'anon', array['EXECUTE'], 'anon は実行できる');
select function_privs_are('public', 'get_snapshot', array['text', 'uuid'], 'authenticated', array['EXECUTE'], 'authenticated は実行できる');
select ok((select not exists (select 1 from aclexplode(p.proacl) a where a.grantee = 0)
             from pg_proc p where p.oid = 'public.get_snapshot(text, uuid)'::regprocedure),
          'PUBLIC（全員）への実行権限は付いていない');

-- ---------------------------------------------------------------- 現在イベント未選択・該当なし
update public.app_state set current_event_id = null where team_id = 'pgtap-r1';
select is(public.get_snapshot('pgtap-r1'),
          '{"api_version": 1, "team_id": "pgtap-r1", "current_event_id": null, "event": null,
            "roster": {"team1": [], "team2": [], "members": [], "absent": []}, "matches": []}'::jsonb,
          '現在イベント未選択: event は null・名簿と試合は空');
select is(public.get_snapshot('pgtap-r1', '00000000-0000-4000-8000-00000000ffff'),
          '{"api_version": 1, "team_id": "pgtap-r1", "current_event_id": null, "event": null,
            "roster": {"team1": [], "team2": [], "members": [], "absent": []}, "matches": []}'::jsonb,
          '存在しないイベントID: event は null・名簿と試合は空');

-- ---------------------------------------------------------------- 試験データ（このトランザクション内のみ）
insert into public.events (id, name, team1_name, team2_name, start_time, match_minutes, court_count,
                           current_round, round_count, revision, created_at, updated_at, matches_updated_at, team_id)
values ('00000000-0000-4000-8000-0000000000e1', '2026秋 交流戦', 'BAY', 'KPC', '19:25', 8, 6,
        1, 2, 27, '2026-11-30 10:00:00+00', '2026-11-30 10:41:08.123456+00', '2026-11-30 10:12:00+00', 'pgtap-r1');
-- 名簿は登録順（position）と逆の順で入れて、整列を確かめる
insert into public.roster_members (event_id, team, position, name, absent_from_round) values
  ('00000000-0000-4000-8000-0000000000e1', 1, 1, '田中', 3),
  ('00000000-0000-4000-8000-0000000000e1', 2, 1, '鈴木', null),
  ('00000000-0000-4000-8000-0000000000e1', 1, 0, '山田', null),
  ('00000000-0000-4000-8000-0000000000e1', 2, 0, '佐藤', null);
-- 試合も表示順（ラウンド・コート）と逆の順で入れる。OPEN（NULL）の枠を含む
insert into public.matches (event_id, round, court, slot_p1a, slot_p1b, slot_p2a, slot_p2b) values
  ('00000000-0000-4000-8000-0000000000e1', 2, 'B', '田中', '山田', null, '鈴木'),
  ('00000000-0000-4000-8000-0000000000e1', 1, 'B', null, null, null, null),
  ('00000000-0000-4000-8000-0000000000e1', 2, 'A', '山田', '田中', '佐藤', '鈴木'),
  ('00000000-0000-4000-8000-0000000000e1', 1, 'A', '山田', '田中', '佐藤', null);
-- 試合表のない別イベント（既定値のまま）
insert into public.events (id, name, created_at, updated_at, team_id)
values ('00000000-0000-4000-8000-0000000000e2', '空のイベント', '2026-11-30 09:00:00+00', '2026-11-30 09:00:00+00', 'pgtap-r1');

create temp table expected_e1 as
select '{
  "api_version": 1,
  "team_id": "pgtap-r1",
  "current_event_id": "00000000-0000-4000-8000-0000000000e1",
  "event": {
    "id": "00000000-0000-4000-8000-0000000000e1", "name": "2026秋 交流戦",
    "team1_name": "BAY", "team2_name": "KPC", "start_time": "19:25:00",
    "match_minutes": 8, "court_count": 6, "current_round": 1, "round_count": 2, "revision": 27,
    "updated_at": "2026-11-30T10:41:08.123456+00:00", "matches_updated_at": "2026-11-30T10:12:00+00:00"},
  "roster": {"team1": ["山田", "田中"], "team2": ["佐藤", "鈴木"],
             "members": ["山田", "田中", "佐藤", "鈴木"], "absent": [{"name": "田中", "from_round": 3}]},
  "matches": [
    {"round": 1, "court": "A", "slots": ["山田", "田中", "佐藤", null]},
    {"round": 1, "court": "B", "slots": [null, null, null, null]},
    {"round": 2, "court": "A", "slots": ["山田", "田中", "佐藤", "鈴木"]},
    {"round": 2, "court": "B", "slots": ["田中", "山田", null, "鈴木"]}]
}'::jsonb as doc;
grant select on expected_e1 to public;

-- ---------------------------------------------------------------- 契約どおりの内容（現在イベント以外を指定）
select is(public.get_snapshot('pgtap-r1', '00000000-0000-4000-8000-0000000000e1') - 'current_event_id',
          (select doc - 'current_event_id' from expected_e1),
          'イベントID指定: 契約どおり（名簿は登録順・試合はラウンド→コート順・OPEN は null）');
select is(public.get_snapshot('pgtap-r1', '00000000-0000-4000-8000-0000000000e1')->'current_event_id', 'null'::jsonb,
          'イベントID指定でも current_event_id は現在イベント（未選択なら null）');

-- 現在イベントを選ぶと、引数なしで同じ内容が返る
update public.app_state set current_event_id = '00000000-0000-4000-8000-0000000000e1' where team_id = 'pgtap-r1';
select is(public.get_snapshot('pgtap-r1'), (select doc from expected_e1), 'イベント指定なし: 現在イベントの内容が契約どおりに返る');
select is(public.get_snapshot('pgtap-r1', null), (select doc from expected_e1), 'NULL を明示しても同じ');
select is(public.get_snapshot('pgtap-r1', '00000000-0000-4000-8000-0000000000e1'), (select doc from expected_e1), 'イベントID指定でも同じ');

-- 試合表・名簿のないイベント
select is(public.get_snapshot('pgtap-r1', '00000000-0000-4000-8000-0000000000e2'),
          '{"api_version": 1, "team_id": "pgtap-r1", "current_event_id": "00000000-0000-4000-8000-0000000000e1",
            "event": {"id": "00000000-0000-4000-8000-0000000000e2", "name": "空のイベント",
                      "team1_name": "チームA", "team2_name": "チームB", "start_time": "19:25:00",
                      "match_minutes": 8, "court_count": 6, "current_round": 0, "round_count": 0, "revision": 1,
                      "updated_at": "2026-11-30T09:00:00+00:00", "matches_updated_at": null},
            "roster": {"team1": [], "team2": [], "members": [], "absent": []}, "matches": []}'::jsonb,
          '名簿・試合表がないイベント: 空配列・matches_updated_at は null・既定値');

-- 型（クライアントの SnapshotMapper が前提とする JSON の型）
select is(jsonb_typeof(public.get_snapshot('pgtap-r1')->'event'->'revision'), 'number', 'revision は JSON の数値');
select is(jsonb_typeof(public.get_snapshot('pgtap-r1')->'event'->'match_minutes'), 'number', 'match_minutes は JSON の数値');
select is(jsonb_typeof(public.get_snapshot('pgtap-r1')->'matches'->0->'slots'->3), 'null', 'OPEN の枠は JSON の null');

-- ---------------------------------------------------------------- 公開キー（anon）・認証済みで呼べる
set local role anon;
select is(public.get_snapshot('pgtap-r1'), (select doc from expected_e1), 'anon: get_snapshot(チーム) で現在イベントを読める');
select is(public.get_snapshot('pgtap-r1', '00000000-0000-4000-8000-0000000000e1'), (select doc from expected_e1), 'anon: イベントID指定で読める');
reset role;
set local role authenticated;
select is(public.get_snapshot('pgtap-r1'), (select doc from expected_e1), 'authenticated: get_snapshot(チーム) で現在イベントを読める');
reset role;

-- SECURITY INVOKER の実証: 呼び出し元にテーブルを読む権限が無ければ、get_snapshot を通しても読めない
revoke select on public.matches from anon;
set local role anon;
select throws_ok($$select public.get_snapshot('pgtap-r1')$$, '42501', null, 'anon に matches の読取権限が無ければ get_snapshot でも読めない（権限を広げない）');
reset role;
grant select on public.matches to anon;

-- RLS の実証: SELECT ポリシーを外すと、get_snapshot でも行が見えない（RLS を迂回しない）
drop policy matches_select_all on public.matches;
set local role anon;
select is(jsonb_array_length(public.get_snapshot('pgtap-r1')->'matches'), 0, 'SELECT ポリシーが無ければ get_snapshot でも試合は見えない（RLS を迂回しない）');
reset role;
create policy matches_select_all on public.matches for select to anon, authenticated using (true);

-- ---------------------------------------------------------------- 容量の目安（最大: 30ラウンド×6コート×名簿50名×2）
insert into public.events (id, name, court_count, round_count, team_id) values ('00000000-0000-4000-8000-0000000000e3', '最大規模', 6, 30, 'pgtap-r1');
insert into public.roster_members (event_id, team, position, name)
  select '00000000-0000-4000-8000-0000000000e3', t, p, '選手' || t || '-' || lpad(p::text, 2, '0')
    from generate_series(1, 2) as t, generate_series(0, 49) as p;
insert into public.matches (event_id, round, court, slot_p1a, slot_p1b, slot_p2a, slot_p2b)
  select '00000000-0000-4000-8000-0000000000e3', r, chr(64 + c), '選手1-' || lpad(((r + c) % 50)::text, 2, '0'),
         '選手1-' || lpad(((r + c + 1) % 50)::text, 2, '0'), '選手2-' || lpad(((r + c) % 50)::text, 2, '0'),
         '選手2-' || lpad(((r + c + 1) % 50)::text, 2, '0')
    from generate_series(1, 30) as r, generate_series(1, 6) as c;
select is(jsonb_array_length(public.get_snapshot('pgtap-r1', '00000000-0000-4000-8000-0000000000e3')->'matches'), 180, '最大規模: 試合180件');
select is(jsonb_array_length(public.get_snapshot('pgtap-r1', '00000000-0000-4000-8000-0000000000e3')->'roster'->'team1'), 50, '最大規模: 名簿チーム150名');
select is(public.get_snapshot('pgtap-r1', '00000000-0000-4000-8000-0000000000e3')->'matches'->179->>'court', 'F', '最大規模: 最後はラウンド30・コートF');
select cmp_ok(octet_length(public.get_snapshot('pgtap-r1', '00000000-0000-4000-8000-0000000000e3')::text), '<', 30000, '最大規模でも容量は目安（約15KB）を大きく超えない（名前が長い試験データのため 30KB 未満で判定）');

-- ---------------------------------------------------------------- 名簿の新しい形（members・absent）と新しい列（マイグレーション7）
-- 最大規模のイベントに欠席者を2名設定する（absent は team→position 順に並ぶ）
update public.roster_members set absent_from_round = 5 where event_id = '00000000-0000-4000-8000-0000000000e3' and name = '選手2-03';
update public.roster_members set absent_from_round = 2 where event_id = '00000000-0000-4000-8000-0000000000e3' and name = '選手1-10';
select is(jsonb_array_length(public.get_snapshot('pgtap-r1', '00000000-0000-4000-8000-0000000000e3')->'roster'->'members'), 100,
          'members は名簿全体（100名）');
select is(public.get_snapshot('pgtap-r1', '00000000-0000-4000-8000-0000000000e3')->'roster'->'members'->>50, '選手2-00',
          'members は team 昇順→position 昇順（51人目は team=2 の先頭）');
select is(public.get_snapshot('pgtap-r1', '00000000-0000-4000-8000-0000000000e3')->'roster'->'absent',
          '[{"name": "選手1-10", "from_round": 2}, {"name": "選手2-03", "from_round": 5}]'::jsonb,
          'absent は absent_from_round が NULL でない行だけを team→position 順に {name, from_round} で返す');

-- 列 absent_from_round の定義（NULL 可・既定なし・1〜30 の範囲）
select has_column('public', 'roster_members', 'absent_from_round', 'roster_members に absent_from_round がある');
select col_type_is('public', 'roster_members', 'absent_from_round', 'smallint', 'absent_from_round は smallint');
select col_is_null('public', 'roster_members', 'absent_from_round', 'absent_from_round は NULL 可');
select col_hasnt_default('public', 'roster_members', 'absent_from_round', 'absent_from_round に既定値はない（既存行は NULL＝欠席でない）');
insert into public.events (id, name, team_id) values ('00000000-0000-4000-8000-0000000000e4', '列の範囲', 'pgtap-r1');
select throws_ok($$insert into public.roster_members (event_id, team, position, name, absent_from_round)
                   values ('00000000-0000-4000-8000-0000000000e4', 1, 0, '境界0', 0)$$,
                 '23514', null, 'absent_from_round が 0 は CHECK 違反');
select throws_ok($$insert into public.roster_members (event_id, team, position, name, absent_from_round)
                   values ('00000000-0000-4000-8000-0000000000e4', 1, 1, '境界31', 31)$$,
                 '23514', null, 'absent_from_round が 31 は CHECK 違反');
select lives_ok($$insert into public.roster_members (event_id, team, position, name, absent_from_round)
                  values ('00000000-0000-4000-8000-0000000000e4', 1, 2, '境界1', 1)$$,
                'absent_from_round が 1（下限）は保存できる');
select lives_ok($$insert into public.roster_members (event_id, team, position, name, absent_from_round)
                  values ('00000000-0000-4000-8000-0000000000e4', 1, 3, '境界30', 30)$$,
                'absent_from_round が 30（上限）は保存できる');

-- ---------------------------------------------------------------- チーム越えの拒否（AC-100・101。T-040）
insert into public.events (id, name, team_id) values ('00000000-0000-4000-8000-0000000000e5', '別チームのイベント', 'pgtap-r2');
select is(public.get_snapshot('pgtap-r2', '00000000-0000-4000-8000-0000000000e1') -> 'event', 'null'::jsonb, '別チームのイベントIDを指定しても event は null（チーム越えを読めない）');
select is(jsonb_array_length(public.get_snapshot('pgtap-r2', '00000000-0000-4000-8000-0000000000e1') -> 'roster' -> 'members'), 0, '別チームのイベントの名簿は空');
select is(jsonb_array_length(public.get_snapshot('pgtap-r2', '00000000-0000-4000-8000-0000000000e1') -> 'matches'), 0, '別チームのイベントの試合は空');
select is(public.get_snapshot('pgtap-r2', '00000000-0000-4000-8000-0000000000e5') -> 'event' ->> 'name', '別チームのイベント', '自チームのイベントは読める');
select is(public.get_snapshot('pgtap-r2') -> 'current_event_id', 'null'::jsonb, 'チームごとに現在イベントが分かれる（r2 は未選択）');
select is(public.get_snapshot('pgtap-r2') ->> 'team_id', 'pgtap-r2', 'team_id が応答に含まれる');
select is(public.get_snapshot('pgtap-nonexistent'),
          '{"api_version": 1, "team_id": "pgtap-nonexistent", "current_event_id": null, "event": null,
            "roster": {"team1": [], "team2": [], "members": [], "absent": []}, "matches": []}'::jsonb,
          '存在しないチームは空の形で返る（エラーにしない）');

-- ---------------------------------------------------------------- get_team
select has_function('public', 'get_team', array['text'], 'get_team がある');
select is_definer('public', 'get_team', array['text'], 'get_team は SECURITY DEFINER（teams に anon の権限がないため）');
select function_privs_are('public', 'get_team', array['text'], 'anon', array['EXECUTE'], 'anon は get_team を実行できる');
select is(public.get_team('pgtap-r1') -> 'team' ->> 'display_name', '読取チーム1', 'get_team: 表示名を返す');
select is(public.get_team('pgtap-r1') -> 'team' ->> 'current_event_id', '00000000-0000-4000-8000-0000000000e1', 'get_team: 現在イベントを返す');
select is(public.get_team('pgtap-nonexistent'), '{"ok": true, "team": null}'::jsonb, 'get_team: 存在しないチームは team: null');
select is(public.get_team('不正な形式 !!') -> 'team', 'null'::jsonb, 'get_team: 不正な形式の引数は存在しない扱い（エラーにしない）');
set local role anon;
select is(public.get_team('pgtap-r1') -> 'team' ->> 'id', 'pgtap-r1', 'anon: get_team でチームの公開情報を読める');
select throws_ok($$select * from public.teams$$, '42501', null, 'anon: teams を直接 SELECT できない');
reset role;

select * from finish();
rollback;
