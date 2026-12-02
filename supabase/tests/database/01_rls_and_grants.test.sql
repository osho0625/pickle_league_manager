-- 01_rls_and_grants.test.sql
-- 検証対象: マイグレーション2（rls_and_grants）。infra-interface-design.md 2.4。
-- 方針: 許可と拒否の両方を実DBで検証する（ダミー・スキップなし）。
--   (1) 構造: RLS有効・SELECTポリシーのみ・権限は SELECT のみ・private は到達不能
--   (2) 既定権限: 今後作られるオブジェクトが anon に公開されない
--   (3) 振る舞い: anon / authenticated で SELECT は成功、INSERT/UPDATE/DELETE/TRUNCATE は拒否
--   (4) RLS 単独の防御: 権限を付与してもポリシーがないため書き込めない
-- テストデータはこのトランザクション内で作り、最後に rollback する。
begin;
select plan(110);

-- ---------------------------------------------------------------- (1) 構造
select has_schema('private', 'private スキーマが存在する');
select has_table('public', t, 'テーブルが存在する: public.' || t)
  from unnest(array['events', 'roster_members', 'matches', 'app_state']) as t;
select has_table('private', 'admin_pin', 'テーブルが存在する: private.admin_pin');

select ok(c.relrowsecurity, 'RLS有効: ' || c.oid::regclass::text)
  from pg_class c
 where c.oid in ('public.events'::regclass, 'public.roster_members'::regclass,
                 'public.matches'::regclass, 'public.app_state'::regclass,
                 'private.admin_pin'::regclass)
 order by c.oid::regclass::text;

select policies_are('public', 'events', array['events_select_all'], 'events のポリシーは SELECT 用のみ');
select policies_are('public', 'roster_members', array['roster_members_select_all'], 'roster_members のポリシーは SELECT 用のみ');
select policies_are('public', 'matches', array['matches_select_all'], 'matches のポリシーは SELECT 用のみ');
select policies_are('public', 'app_state', array['app_state_select_all'], 'app_state のポリシーは SELECT 用のみ');
select policies_are('private', 'admin_pin', array[]::name[], 'admin_pin にはポリシーがない（全拒否）');

select policy_cmd_is('public', 'events', 'events_select_all', 'SELECT', 'events ポリシーは SELECT');
select policy_cmd_is('public', 'roster_members', 'roster_members_select_all', 'SELECT', 'roster_members ポリシーは SELECT');
select policy_cmd_is('public', 'matches', 'matches_select_all', 'SELECT', 'matches ポリシーは SELECT');
select policy_cmd_is('public', 'app_state', 'app_state_select_all', 'SELECT', 'app_state ポリシーは SELECT');

select policy_roles_are('public', 'events', 'events_select_all', array['anon', 'authenticated'], 'events ポリシーの対象ロール');
select policy_roles_are('public', 'roster_members', 'roster_members_select_all', array['anon', 'authenticated'], 'roster_members ポリシーの対象ロール');
select policy_roles_are('public', 'matches', 'matches_select_all', array['anon', 'authenticated'], 'matches ポリシーの対象ロール');
select policy_roles_are('public', 'app_state', 'app_state_select_all', array['anon', 'authenticated'], 'app_state ポリシーの対象ロール');

-- テーブル権限: anon / authenticated は SELECT のみ
select table_privs_are('public', t, r, array['SELECT'], r || ' の権限は SELECT のみ: public.' || t)
  from unnest(array['events', 'roster_members', 'matches', 'app_state']) as t,
       unnest(array['anon', 'authenticated']) as r
 order by t, r;
select table_privs_are('private', 'admin_pin', r, array[]::text[], r || ' は private.admin_pin に権限なし')
  from unnest(array['anon', 'authenticated']) as r
 order by r;

-- スキーマ権限: private は到達不能、public は利用可能のまま
select schema_privs_are('private', r, array[]::text[], r || ' は private スキーマに権限なし')
  from unnest(array['anon', 'authenticated']) as r
 order by r;
select ok(has_schema_privilege(r, 'public', 'USAGE'), r || ' は public スキーマを利用できる（API が動く前提）')
  from unnest(array['anon', 'authenticated']) as r
 order by r;

-- ---------------------------------------------------------------- (2) 既定権限（実際に作って確かめる）
-- 今後 postgres が作るオブジェクトが anon・authenticated に自動で公開されないこと。
create table public._probe_table (id int);
create sequence public._probe_seq;
create function public._probe_fn() returns int language sql as 'select 1';
create table private._probe_table (id int);
create function private._probe_fn() returns int language sql as 'select 1';

select ok(not has_table_privilege(r, 'public._probe_table', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER'),
          r || ' に新規 public テーブルの権限が付かない')
  from unnest(array['anon', 'authenticated']) as r order by r;
select ok(not has_sequence_privilege(r, 'public._probe_seq', 'USAGE,SELECT,UPDATE'),
          r || ' に新規 public シーケンスの権限が付かない')
  from unnest(array['anon', 'authenticated']) as r order by r;
select ok(not has_function_privilege(r, 'public._probe_fn()', 'EXECUTE'),
          r || ' に新規 public 関数の実行権限が付かない')
  from unnest(array['anon', 'authenticated']) as r order by r;
select ok(not has_table_privilege(r, 'private._probe_table', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER'),
          r || ' に新規 private テーブルの権限が付かない')
  from unnest(array['anon', 'authenticated']) as r order by r;
select ok(not has_function_privilege(r, 'private._probe_fn()', 'EXECUTE'),
          r || ' に新規 private 関数の実行権限が付かない')
  from unnest(array['anon', 'authenticated']) as r order by r;

-- ---------------------------------------------------------------- (3) 振る舞い（実データで許可と拒否）
-- テスト用データ（このトランザクション内のみ。最後に rollback される）
insert into public.events (id, name) values ('00000000-0000-4000-8000-0000000000e1', '試験イベント');
insert into public.roster_members (event_id, team, position, name)
  values ('00000000-0000-4000-8000-0000000000e1', 1, 0, '山田');
insert into public.matches (event_id, round, court, slot_p1a)
  values ('00000000-0000-4000-8000-0000000000e1', 1, 'A', '山田');
update public.app_state set current_event_id = '00000000-0000-4000-8000-0000000000e1';

-- anon: SELECT はでき、書き込み（INSERT/UPDATE/DELETE/TRUNCATE）と private は拒否される
set local role anon;
select is((select count(*) from public.events where id = '00000000-0000-4000-8000-0000000000e1'), 1::bigint, 'anon: events を読める');
select is((select count(*) from public.roster_members where event_id = '00000000-0000-4000-8000-0000000000e1'), 1::bigint, 'anon: roster_members を読める');
select is((select count(*) from public.matches where event_id = '00000000-0000-4000-8000-0000000000e1'), 1::bigint, 'anon: matches を読める');
select is((select current_event_id from public.app_state), '00000000-0000-4000-8000-0000000000e1'::uuid, 'anon: app_state を読める');
select throws_ok('select * from private.admin_pin', '42501', null, 'anon: private.admin_pin は読めない（スキーマも使えない）');
select throws_ok(v.sql, '42501', null, 'anon: 拒否 ' || v.label)
  from (values
    ('events INSERT', $q$insert into public.events (id, name) values (gen_random_uuid(), 'x')$q$),
    ('events UPDATE', $q$update public.events set name = 'x'$q$),
    ('events DELETE', $q$delete from public.events$q$),
    ('events TRUNCATE', $q$truncate public.events$q$),
    ('roster_members INSERT', $q$insert into public.roster_members (event_id, team, position, name) values ('00000000-0000-4000-8000-0000000000e1', 1, 5, 'x')$q$),
    ('roster_members UPDATE', $q$update public.roster_members set name = 'x'$q$),
    ('roster_members DELETE', $q$delete from public.roster_members$q$),
    ('roster_members TRUNCATE', $q$truncate public.roster_members$q$),
    ('matches INSERT', $q$insert into public.matches (event_id, round, court) values ('00000000-0000-4000-8000-0000000000e1', 2, 'B')$q$),
    ('matches UPDATE', $q$update public.matches set slot_p1a = 'x'$q$),
    ('matches DELETE', $q$delete from public.matches$q$),
    ('matches TRUNCATE', $q$truncate public.matches$q$),
    ('app_state INSERT', $q$insert into public.app_state (id) values (true)$q$),
    ('app_state UPDATE', $q$update public.app_state set current_event_id = null$q$),
    ('app_state DELETE', $q$delete from public.app_state$q$),
    ('app_state TRUNCATE', $q$truncate public.app_state$q$)
  ) as v(label, sql);
reset role;

-- authenticated: 同じ結果（ログイン済みでも書き込めない）
set local role authenticated;
select is((select count(*) from public.events where id = '00000000-0000-4000-8000-0000000000e1'), 1::bigint, 'authenticated: events を読める');
select is((select count(*) from public.roster_members where event_id = '00000000-0000-4000-8000-0000000000e1'), 1::bigint, 'authenticated: roster_members を読める');
select is((select count(*) from public.matches where event_id = '00000000-0000-4000-8000-0000000000e1'), 1::bigint, 'authenticated: matches を読める');
select is((select current_event_id from public.app_state), '00000000-0000-4000-8000-0000000000e1'::uuid, 'authenticated: app_state を読める');
select throws_ok('select * from private.admin_pin', '42501', null, 'authenticated: private.admin_pin は読めない（スキーマも使えない）');
select throws_ok(v.sql, '42501', null, 'authenticated: 拒否 ' || v.label)
  from (values
    ('events INSERT', $q$insert into public.events (id, name) values (gen_random_uuid(), 'x')$q$),
    ('events UPDATE', $q$update public.events set name = 'x'$q$),
    ('events DELETE', $q$delete from public.events$q$),
    ('events TRUNCATE', $q$truncate public.events$q$),
    ('roster_members INSERT', $q$insert into public.roster_members (event_id, team, position, name) values ('00000000-0000-4000-8000-0000000000e1', 1, 5, 'x')$q$),
    ('roster_members UPDATE', $q$update public.roster_members set name = 'x'$q$),
    ('roster_members DELETE', $q$delete from public.roster_members$q$),
    ('roster_members TRUNCATE', $q$truncate public.roster_members$q$),
    ('matches INSERT', $q$insert into public.matches (event_id, round, court) values ('00000000-0000-4000-8000-0000000000e1', 2, 'B')$q$),
    ('matches UPDATE', $q$update public.matches set slot_p1a = 'x'$q$),
    ('matches DELETE', $q$delete from public.matches$q$),
    ('matches TRUNCATE', $q$truncate public.matches$q$),
    ('app_state INSERT', $q$insert into public.app_state (id) values (true)$q$),
    ('app_state UPDATE', $q$update public.app_state set current_event_id = null$q$),
    ('app_state DELETE', $q$delete from public.app_state$q$),
    ('app_state TRUNCATE', $q$truncate public.app_state$q$)
  ) as v(label, sql);
reset role;

-- 拒否された操作でデータが変わっていないこと（postgres で確認）
select is((select name from public.events where id = '00000000-0000-4000-8000-0000000000e1'), '試験イベント', '拒否後も events は変わらない');
select is((select count(*) from public.roster_members where event_id = '00000000-0000-4000-8000-0000000000e1'), 1::bigint, '拒否後も roster_members は変わらない');
select is((select slot_p1a from public.matches where event_id = '00000000-0000-4000-8000-0000000000e1' and round = 1 and court = 'A'), '山田', '拒否後も matches は変わらない');
select is((select current_event_id from public.app_state), '00000000-0000-4000-8000-0000000000e1'::uuid, '拒否後も app_state は変わらない');

-- ---------------------------------------------------------------- (4) RLS 単独の防御
-- GRANT をあえて戻しても、INSERT/UPDATE/DELETE のポリシーが無いため書き込めないこと。
grant insert, update, delete on public.events, public.roster_members, public.matches, public.app_state to anon;
set local role anon;
select throws_ok(v.sql, '42501', null, 'RLS単独: INSERT 拒否 ' || v.label)
  from (values
    ('events', $q$insert into public.events (id, name) values (gen_random_uuid(), 'x')$q$),
    ('roster_members', $q$insert into public.roster_members (event_id, team, position, name) values ('00000000-0000-4000-8000-0000000000e1', 1, 5, 'x')$q$),
    ('matches', $q$insert into public.matches (event_id, round, court) values ('00000000-0000-4000-8000-0000000000e1', 2, 'B')$q$),
    ('app_state', $q$insert into public.app_state (id) values (true)$q$)
  ) as v(label, sql);
-- UPDATE/DELETE はエラーにはならず「0件」になる（行が見えない扱い）。後でデータ不変を確認する。
select lives_ok(v.sql, 'RLS単独: UPDATE はエラーなく0件 ' || v.label)
  from (values
    ('events', $q$update public.events set name = 'hack'$q$),
    ('roster_members', $q$update public.roster_members set name = 'hack'$q$),
    ('matches', $q$update public.matches set slot_p1a = 'hack'$q$),
    ('app_state', $q$update public.app_state set current_event_id = null$q$)
  ) as v(label, sql);
select lives_ok(v.sql, 'RLS単独: DELETE はエラーなく0件 ' || v.label)
  from (values
    ('events', $q$delete from public.events$q$),
    ('roster_members', $q$delete from public.roster_members$q$),
    ('matches', $q$delete from public.matches$q$),
    ('app_state', $q$delete from public.app_state$q$)
  ) as v(label, sql);
reset role;
select is((select name from public.events where id = '00000000-0000-4000-8000-0000000000e1'), '試験イベント', 'RLS単独: events は UPDATE/DELETE で変わらない');
select is((select count(*) from public.roster_members where event_id = '00000000-0000-4000-8000-0000000000e1' and name = '山田'), 1::bigint, 'RLS単独: roster_members は変わらない');
select is((select slot_p1a from public.matches where event_id = '00000000-0000-4000-8000-0000000000e1' and round = 1 and court = 'A'), '山田', 'RLS単独: matches は変わらない');
select is((select current_event_id from public.app_state), '00000000-0000-4000-8000-0000000000e1'::uuid, 'RLS単独: app_state は変わらない');

select * from finish();
rollback;
