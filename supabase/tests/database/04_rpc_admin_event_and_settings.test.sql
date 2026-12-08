-- 04_rpc_admin_event_and_settings.test.sql
-- 検証対象: マイグレーション 20261210100000_team_mode.sql の節 G のうち、トークン認可とイベント・設定・ラウンド・モード系の RPC。
--   admin_create_event / admin_set_current_event / admin_set_mode / admin_update_event_settings / admin_set_current_round
--   （第1引数は p_token。チーム分離はトークンのチームで行う）。function-spec-supabase-schema-and-rpc.md 6〜11 と delta-design-db-migration.md 3章。
-- 変更WF 202612071524-team-mode-redesign（T-041）: p_pin → p_token。admin_verify_pin・admin_replace_roster は削除済みのため、
--   該当ケース（PIN認可・ロック・名簿の置き換え）を除去。PIN認可とロックは 02_pin_and_lock、トークン認可は 11_token_and_team_scope、
--   名簿は admin_import_match_table（05・07）で扱う。モードの設定とチーム越えの拒否を追加した。
--   （delta-task-list の T-041 は 04_rpc_admin_basic・05_rpc_admin_roster と記載しているが、実在のファイル名は
--    04_rpc_admin_event_and_settings・05_rpc_admin_match_table。実在側に合わせた。DS候補）
-- 観点: (a) 公開キー相当(anon)で書き込めない・RPC は呼べる (b) 不正トークンで何も書き込まない (c) 正トークンで成功し revision が+1
--       (d) 別チームのイベントは NOT_FOUND で何も変わらない (e) 競合・検証失敗で何も変わらない。
-- 試験用PINは pgTAP 内だけの仮の値。トランザクション内で設定し、最後に rollback される。
-- plan の数は Temp の機械カウンタ（複数行を出す検査の直前の「-- [+N]」の規約）で突き合わせた。
begin;
select plan(109);
set local timezone = 'UTC';

-- 画面と同じ「状態の指紋」: 公開テーブル全行のハッシュ。失敗した呼び出しで何も変わらないことの確認に使う。
create function pg_temp.state_hash() returns text language sql as $$
  select md5(coalesce(string_agg(t, '|' order by t), '')) from (
    select e::text as t from public.events e
    union all select r::text from public.roster_members r
    union all select m::text from public.matches m
    union all select a::text from public.app_state a) x
$$;

insert into public.teams (id, display_name) values ('pgtap-q1', '運営試験1'), ('pgtap-q2', '運営試験2');
insert into public.app_state (team_id) values ('pgtap-q1'), ('pgtap-q2');
select private.set_team_pin('pgtap-q1', 'pgtap-Test-PIN-01');
select private.set_team_pin('pgtap-q2', 'pgtap-Test-PIN-01');
create temp table tokens as
  select 'a'::text as k, (public.team_login('pgtap-q1', 'pgtap-Test-PIN-01') ->> 'token') as t
  union all select 'b', (public.team_login('pgtap-q2', 'pgtap-Test-PIN-01') ->> 'token');
grant select on tokens to public;
create function pg_temp.tok(p_key text) returns text language sql as $$ select t from tokens where k = p_key $$;

insert into public.events (id, name, round_count, current_round, team_id) values
  ('00000000-0000-4000-8000-0000000000e1', '試験A', 3, 2, 'pgtap-q1');
insert into public.matches (event_id, round, court, slot_p1a, slot_p1b, slot_p2a, slot_p2b) values
  ('00000000-0000-4000-8000-0000000000e1', 1, 'A', '山田', '田中', '佐藤', '鈴木'),
  ('00000000-0000-4000-8000-0000000000e1', 2, 'D', '山田', null, '佐藤', '鈴木'),
  ('00000000-0000-4000-8000-0000000000e1', 3, 'A', null, null, null, null);
insert into public.roster_members (event_id, team, position, name) values
  ('00000000-0000-4000-8000-0000000000e1', 1, 0, '山田'), ('00000000-0000-4000-8000-0000000000e1', 1, 1, '田中'),
  ('00000000-0000-4000-8000-0000000000e1', 2, 0, '佐藤'), ('00000000-0000-4000-8000-0000000000e1', 2, 1, '鈴木');
-- 別チーム q2 のイベント（チーム越えの拒否の対象）
insert into public.events (id, name, round_count, current_round, team_id) values
  ('00000000-0000-4000-8000-0000000000f2', '別チームのイベント', 3, 1, 'pgtap-q2');

-- ---------------------------------------------------------------- 権限（RPC は公開キーで呼べる。表には書けない）
-- [+14]
select ok(has_function_privilege(r, f, 'EXECUTE'), r || ' は ' || f || ' を実行できる')
  from unnest(array['anon', 'authenticated']) as r,
       unnest(array['public.admin_create_event(text, uuid, text)',
                    'public.admin_set_current_event(text, uuid)',
                    'public.admin_set_mode(text, text)',
                    'public.admin_update_event_settings(text, uuid, text, text, text, text, int, int)',
                    'public.admin_set_current_round(text, uuid, int)',
                    'public.team_login(text, text)', 'public.team_logout(text)']) as f
 order by r, f;
select ok(not exists (select 1 from pg_proc p, aclexplode(p.proacl) a
                       where p.pronamespace = 'public'::regnamespace and a.grantee = 0),
          'public スキーマの関数に PUBLIC（全員）への実行権限は付いていない');
select ok((select bool_and(prosecdef and proconfig = array['search_path=""'])
             from pg_proc where pronamespace = 'public'::regnamespace and proname like 'admin\_%'),
          'admin_* はすべて SECURITY DEFINER かつ search_path が空');
select is((select count(*) from pg_proc where pronamespace = 'public'::regnamespace and proname like 'admin\_%'),
          11::bigint, 'admin_* は11関数（トークン化後。admin_replace_roster・replace_match_table・rename_slot・open_slot は削除済み）');

-- anon（公開キー）から RPC を呼ぶと、トークンが正しければ書き込める。表への直接の書き込みは拒否される
set local role anon;
select is(public.admin_create_event((select t from tokens where k = 'a'), '00000000-0000-4000-8000-0000000000c0', 'anon から作成')->>'ok', 'true', 'anon: 正しいトークンで運営RPCを呼べる');
select throws_ok($$update public.events set name = 'hack'$$, '42501', null, 'anon: 表への直接の書き込みは拒否される');
reset role;

-- ---------------------------------------------------------------- (b) 不正トークンで全RPCが何も書き込まない
create temp table before_state as select pg_temp.state_hash() as h;
grant select on before_state to public;
select is(public.admin_create_event('bad', gen_random_uuid(), '新規')->>'code', 'TOKEN_INVALID', '不正トークン: admin_create_event');
select is(public.admin_set_current_event('bad', '00000000-0000-4000-8000-0000000000e1')->>'code', 'TOKEN_INVALID', '不正トークン: admin_set_current_event');
select is(public.admin_set_mode('bad', 'match')->>'code', 'TOKEN_INVALID', '不正トークン: admin_set_mode');
select is(public.admin_update_event_settings('bad', '00000000-0000-4000-8000-0000000000e1', 'x', 'a', 'b', '10:00', 8, 6)->>'code', 'TOKEN_INVALID', '不正トークン: admin_update_event_settings');
select is(public.admin_set_current_round('bad', '00000000-0000-4000-8000-0000000000e1', 1)->>'code', 'TOKEN_INVALID', '不正トークン: admin_set_current_round');
select is(public.admin_assign_rest_player('bad', '00000000-0000-4000-8000-0000000000e1', 3, 'A', 0, '山田')->>'code', 'TOKEN_INVALID', '不正トークン: admin_assign_rest_player');
select is(public.admin_create_event(null, gen_random_uuid(), '新規')->>'code', 'TOKEN_INVALID', 'トークンが NULL: TOKEN_INVALID');
select is(public.admin_create_event('', gen_random_uuid(), '新規')->>'code', 'TOKEN_INVALID', 'トークンが空文字: TOKEN_INVALID');
select is(public.admin_create_event('pgtap-Test-PIN-01', gen_random_uuid(), '新規')->>'code', 'TOKEN_INVALID', 'PIN をトークンとして渡しても拒否（PIN認可は廃止）');
select is(pg_temp.state_hash(), (select h from before_state), '不正トークンの呼び出しでは公開テーブルが一切変わらない');

-- ログアウトしたトークンは使えない
create temp table tok_out as select (public.team_login('pgtap-q1', 'pgtap-Test-PIN-01') ->> 'token') as t;
select is(public.admin_set_mode((select t from tok_out), 'match')->>'ok', 'true', 'ログイン直後のトークンで操作できる');
select is(public.team_logout((select t from tok_out)), '{"ok": true}'::jsonb, 'ログアウトする');
select is(public.admin_set_mode((select t from tok_out), 'match')->>'code', 'TOKEN_INVALID', 'ログアウト後のトークンは TOKEN_INVALID');

-- ---------------------------------------------------------------- admin_set_mode
select is(public.admin_set_mode(pg_temp.tok('a'), 'practice'), '{"ok": true, "mode": "practice"}'::jsonb, 'モードを practice にできる');
select is((select mode from public.app_state where team_id = 'pgtap-q1'), 'practice', 'app_state.mode が変わる');
create temp table mode_before as select revision from public.app_state where team_id = 'pgtap-q1';
select is(public.admin_set_mode(pg_temp.tok('a'), 'practice'), '{"ok": true, "mode": "practice"}'::jsonb, '同じモードの再送は成功（冪等）');
select is((select revision from public.app_state where team_id = 'pgtap-q1'), (select revision from mode_before), '同じモードの再送では revision が増えない');
select is(public.admin_set_mode(pg_temp.tok('a'), 'match')->>'mode', 'match', 'match に切り替えられる');
select is((select revision from public.app_state where team_id = 'pgtap-q1'), (select revision + 1 from mode_before), '切り替えで revision が+1される');
select is(public.admin_set_mode(pg_temp.tok('a'), 'bad')->>'code', 'VALIDATION', '不正なモードは VALIDATION');
select is(public.admin_set_mode(pg_temp.tok('a'), null)->>'code', 'VALIDATION', 'NULL のモードは VALIDATION');
select is((select mode from public.app_state where team_id = 'pgtap-q2'), null, '他チームのモードは変わらない');

-- ---------------------------------------------------------------- チーム越えの拒否（q1 のトークンで q2 のイベントを操作）
create temp table cross_before as select pg_temp.state_hash() as h;
select is(public.admin_set_current_event(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000f2')->>'code', 'NOT_FOUND', '別チームのイベントは選べない: NOT_FOUND');
select is(public.admin_update_event_settings(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000f2', 'x', 'a', 'b', '19:25', 8, 4)->>'code', 'NOT_FOUND', '別チームのイベントの設定は保存できない: NOT_FOUND');
select is(public.admin_set_current_round(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000f2', 1)->>'code', 'NOT_FOUND', '別チームのイベントのラウンドは変えられない: NOT_FOUND');
select is(public.admin_create_event(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000f2', '横取り')->>'code', 'NOT_FOUND', '別チームと同じIDでの作成は NOT_FOUND（横取りできない）');
select is(pg_temp.state_hash(), (select h from cross_before), 'チーム越えの呼び出しでは何も変わらない');

-- ---------------------------------------------------------------- admin_create_event
select is(public.admin_create_event(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000c1', '新しいイベント'),
          '{"ok": true, "event_id": "00000000-0000-4000-8000-0000000000c1"}'::jsonb, 'イベントを作成できる');
select results_eq($$select name, team1_name, team2_name, start_time::text, match_minutes::int, court_count::int,
                           current_round::int, round_count::int, revision from public.events
                     where id = '00000000-0000-4000-8000-0000000000c1'$$,
                  $$values ('新しいイベント', 'チームA', 'チームB', '19:25:00', 8, 6, 0, 0, 1::bigint)$$,
                  '作成直後の値は既定値（チームA/B・19:25・8分・6面・ラウンド0・revision=1）');
select is((select current_event_id from public.app_state where team_id = 'pgtap-q1'), null, '作成しても現在イベントは変わらない');
select is(public.admin_create_event(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000c1', '別の名前'),
          '{"ok": true, "event_id": "00000000-0000-4000-8000-0000000000c1"}'::jsonb, '同じIDの再送は成功（冕等）');
select is((select name from public.events where id = '00000000-0000-4000-8000-0000000000c1'), '新しいイベント', '再送で名前は上書きされない');
select is((select count(*) from public.events where id = '00000000-0000-4000-8000-0000000000c1'), 1::bigint, '再送でイベントは重複しない');
create temp table event_count_before as select count(*) as n from public.events;
select is(public.admin_create_event(pg_temp.tok('a'), gen_random_uuid(), ''),
          '{"ok": false, "code": "VALIDATION", "issues": [{"field": "eventName", "code": "REQUIRED"}]}'::jsonb, '名前が空: REQUIRED');
select is(public.admin_create_event(pg_temp.tok('a'), gen_random_uuid(), repeat('あ', 41))->'issues', '[{"field": "eventName", "code": "TOO_LONG"}]'::jsonb, '名前41文字: TOO_LONG');
select is(public.admin_create_event(pg_temp.tok('a'), gen_random_uuid(), 'a<b')->'issues', '[{"field": "eventName", "code": "INVALID_CHAR"}]'::jsonb, '名前に < : INVALID_CHAR');
select is(public.admin_create_event(pg_temp.tok('a'), gen_random_uuid(), repeat('あ', 40))->>'ok', 'true', '名前40文字（上限）は成功');
select throws_ok($$select public.admin_create_event(pg_temp.tok('a'), null, '名前')$$, '22004', null, 'イベントIDがNULLは想定外の異常（例外）');
select is((select count(*) from public.events), (select n + 1 from event_count_before), '検証失敗ではイベントが作られない（作られたのは名前40文字の1件だけ）');

-- ---------------------------------------------------------------- admin_set_current_event
select is(public.admin_set_current_event(pg_temp.tok('a'), '00000000-0000-4000-8000-00000000ffff'),
          '{"ok": false, "code": "NOT_FOUND"}'::jsonb, '存在しないイベント: NOT_FOUND');
select is((select current_event_id from public.app_state where team_id = 'pgtap-q1'), null, 'NOT_FOUND では現在イベントは変わらない');
create temp table app_before as select revision, updated_at from public.app_state where team_id = 'pgtap-q1';
update public.app_state set updated_at = timestamptz '2000-01-01 00:00:00+00' where team_id = 'pgtap-q1';
select is(public.admin_set_current_event(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1'), '{"ok": true}'::jsonb, '現在イベントを選べる');
select is((select current_event_id from public.app_state where team_id = 'pgtap-q1'), '00000000-0000-4000-8000-0000000000e1'::uuid, '現在イベントが切り替わる');
select is((select revision from public.app_state where team_id = 'pgtap-q1'), (select revision + 1 from app_before), 'app_state.revision が+1される');
select ok((select updated_at > timestamptz '2000-01-01 00:00:00+00' from public.app_state where team_id = 'pgtap-q1'), 'app_state.updated_at が更新される');
select is((select revision from public.events where id = '00000000-0000-4000-8000-0000000000e1'), 1::bigint, 'イベント自体の revision は変わらない');
select is(public.admin_set_current_event(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1'), '{"ok": true}'::jsonb, '同じイベントを再選択しても成功（冕等）');
select is((select current_event_id from public.app_state where team_id = 'pgtap-q1'), '00000000-0000-4000-8000-0000000000e1'::uuid, '再選択後も同じイベント');
select is(public.admin_set_current_event(pg_temp.tok('a'), null)->>'code', 'NOT_FOUND', 'イベントIDがNULL: NOT_FOUND');

-- ---------------------------------------------------------------- admin_update_event_settings
-- e1 の試合表ではコート D が使われている
create temp table e1_before as select revision, updated_at from public.events where id = '00000000-0000-4000-8000-0000000000e1';
update public.events set updated_at = timestamptz '2000-01-01 00:00:00+00' where id = '00000000-0000-4000-8000-0000000000e1';
select is(public.admin_update_event_settings(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1',
            '2026秋 交流戦', 'BAY', 'KPC', '18:30', 10, 4), '{"ok": true}'::jsonb, '設定を保存できる（コート数 4 は使用中の D を含むので可）');
select results_eq($$select name, team1_name, team2_name, start_time::text, match_minutes::int, court_count::int from public.events
                     where id = '00000000-0000-4000-8000-0000000000e1'$$,
                  $$values ('2026秋 交流戦', 'BAY', 'KPC', '18:30:00', 10, 4)$$, '設定が保存される');
select is((select revision from public.events where id = '00000000-0000-4000-8000-0000000000e1'), (select revision + 1 from e1_before), '成功で revision が+1される');
select ok((select updated_at > timestamptz '2000-01-01 00:00:00+00' from public.events where id = '00000000-0000-4000-8000-0000000000e1'), '成功で updated_at が更新される');
select is(public.admin_update_event_settings(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1',
            '2026秋 交流戦', 'BAY', 'KPC', '18:30', 10, 4), '{"ok": true}'::jsonb, '同じ内容の再送も成功（冕等）');
select results_eq($$select name, team1_name, team2_name, start_time::text, match_minutes::int, court_count::int from public.events
                     where id = '00000000-0000-4000-8000-0000000000e1'$$,
                  $$values ('2026秋 交流戦', 'BAY', 'KPC', '18:30:00', 10, 4)$$, '再送で設定は変わらない');
create temp table e1_settings_ok as select pg_temp.state_hash() as h;
-- 境界値（上下限は成功）
select is(public.admin_update_event_settings(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1',
            repeat('あ', 40), repeat('b', 20), repeat('c', 20), '00:00', 1, 4)->>'ok', 'true', '下限・上限（名前40・チーム名20・00:00・1分）');
select is(public.admin_update_event_settings(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1',
            'x', 'a', 'b', '23:59', 60, 6)->>'ok', 'true', '上限（23:59・60分・6面）');
-- 検証エラー（全欄の問題をまとめて返す）
create temp table e1_settings_bounds as select pg_temp.state_hash() as h;
select is(public.admin_update_event_settings(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1',
            '', 'a<b', repeat('x', 21), '9:30', 0, 7),
          '{"ok": false, "code": "VALIDATION", "issues": [
             {"field": "eventName", "code": "REQUIRED"},
             {"field": "team1Name", "code": "INVALID_CHAR"},
             {"field": "team2Name", "code": "TOO_LONG"},
             {"field": "startTime", "code": "INVALID_FORMAT"},
             {"field": "matchMinutes", "code": "OUT_OF_RANGE", "params": {"min": 1, "max": 60}},
             {"field": "courtCount", "code": "OUT_OF_RANGE", "params": {"min": 1, "max": 6}}]}'::jsonb,
          '複数欄の問題をすべて issues に列挙する');
select is(public.admin_update_event_settings(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1',
            null, null, null, null, null, null)->'issues',
          '[{"field": "eventName", "code": "REQUIRED"}, {"field": "team1Name", "code": "REQUIRED"},
            {"field": "team2Name", "code": "REQUIRED"}, {"field": "startTime", "code": "REQUIRED"},
            {"field": "matchMinutes", "code": "REQUIRED"}, {"field": "courtCount", "code": "REQUIRED"}]'::jsonb,
          '全欄が NULL: すべて REQUIRED');
-- [+8]
select is(public.admin_update_event_settings(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1', 'x', 'a', 'b', v.t, 8, 6)->'issues',
          '[{"field": "startTime", "code": "INVALID_FORMAT"}]'::jsonb, '開始時刻の形式違反: ' || v.t)
  from (values ('24:00'), ('9:30'), ('19:5'), ('19:25:00'), ('19-25'), ('1925'), ('aa:bb'), (' 19:25')) as v(t);
-- [+3]
select is(public.admin_update_event_settings(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1', 'x', 'a', 'b', '19:25', v.m, 6)->'issues'->0->>'field',
          'matchMinutes', '試合の長さの範囲外: ' || v.m)
  from (values (0), (61), (-5)) as v(m);
-- [+3]
select is(public.admin_update_event_settings(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1', 'x', 'a', 'b', '19:25', 8, v.c)->'issues'->0->>'field',
          'courtCount', 'コート数の範囲外: ' || v.c)
  from (values (0), (7), (-1)) as v(c);
select is(pg_temp.state_hash(), (select h from e1_settings_bounds), '検証失敗では何も書き込まれない');
-- コート使用中・存在しないイベント
select is(public.admin_update_event_settings(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1', 'x', 'a', 'b', '19:25', 8, 3),
          '{"ok": false, "code": "COURT_IN_USE", "highest_used_court": "D"}'::jsonb, '使用中のコート D が入らないコート数 3: COURT_IN_USE');
select is(pg_temp.state_hash(), (select h from e1_settings_bounds), 'COURT_IN_USE では何も書き込まれない');
select is(public.admin_update_event_settings(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1', 'x', 'a', 'b', '19:25', 8, 4)->>'ok', 'true', '使用中の最大コートちょうどのコート数 4 は成功');
select is(public.admin_update_event_settings(pg_temp.tok('a'), '00000000-0000-4000-8000-00000000ffff', 'x', 'a', 'b', '19:25', 8, 4),
          '{"ok": false, "code": "NOT_FOUND"}'::jsonb, '存在しないイベント: NOT_FOUND');
select is(public.admin_update_event_settings(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000c1', 'x', 'a', 'b', '19:25', 8, 1)->>'ok', 'true', '試合表が無いイベントはコート数1も可');

-- ---------------------------------------------------------------- admin_set_current_round
create temp table round_before as select revision from public.events where id = '00000000-0000-4000-8000-0000000000e1';
select is(public.admin_set_current_round(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1', 3), '{"ok": true}'::jsonb, '最大ラウンドを設定できる');
select is((select current_round from public.events where id = '00000000-0000-4000-8000-0000000000e1'), 3::smallint, '現在ラウンドが変わる');
select is((select revision from public.events where id = '00000000-0000-4000-8000-0000000000e1'), (select revision + 1 from round_before), '成功で revision が+1される');
select is(public.admin_set_current_round(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1', 3), '{"ok": true}'::jsonb, '同じ値の再送も成功（冕等）');
select is(public.admin_set_current_round(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1', 0), '{"ok": true}'::jsonb, '0（未開始）を設定できる');
create temp table round_zero as select pg_temp.state_hash() as h;
select is(public.admin_set_current_round(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1', 4),
          '{"ok": false, "code": "ROUND_OUT_OF_RANGE", "round_count": 3}'::jsonb, '最大ラウンド超過: ROUND_OUT_OF_RANGE（round_count 付き）');
select is(public.admin_set_current_round(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1', -1)->>'code', 'ROUND_OUT_OF_RANGE', '負のラウンド: ROUND_OUT_OF_RANGE');
select is(public.admin_set_current_round(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1', null)->>'code', 'ROUND_OUT_OF_RANGE', 'NULL: ROUND_OUT_OF_RANGE');
select is(public.admin_set_current_round(pg_temp.tok('a'), '00000000-0000-4000-8000-00000000ffff', 1)->>'code', 'NOT_FOUND', '存在しないイベント: NOT_FOUND');
select is(pg_temp.state_hash(), (select h from round_zero), '失敗した呼び出しでは何も変わらない');
select is(public.admin_set_current_round(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000c1', 1)->>'code', 'ROUND_OUT_OF_RANGE', '試合表が無いイベント（round_count=0）で 1 は範囲外');

select * from finish();
rollback;
