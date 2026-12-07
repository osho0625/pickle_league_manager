-- 01_rls_and_grants.test.sql
-- 検証対象: マイグレーション2（rls_and_grants）。infra-interface-design.md 2.4。
-- 方針: 許可と拒否の両方を実DBで検証する（ダミー・スキップなし）。
--   (1) 構造: RLS有効・SELECTポリシーのみ・権限は SELECT のみ・private は到達不能
--   (2) 既定権限: 今後作られるオブジェクトが anon に公開されない
--   (3) 振る舞い: anon / authenticated で SELECT は成功、INSERT/UPDATE/DELETE/TRUNCATE は拒否
--   (4) RLS 単独の防御: 権限を付与してもポリシーがないため書き込めない
--   (5) 名簿の欠席列（absent_from_round）と新RPC3本の権限（変更WF ui-roster-open-propagation の D-054）。
--       変更WF 202612042124-rename-member-propagation（D-018）のマイグレーション9: 新RPC2本の権限・PUBLIC 非付与・
--       private.rewrite_roster の権限と呼び出し拒否を追加（plan 140→150）
--   (6) 変更WF 202612051511-practice-pairing（D-003）: マイグレーション10の practice_sessions の RLS・権限・関数の実行権限・
--       private 補助関数3本の拒否を追加（plan 150→195）
-- テストデータはこのトランザクション内で作り、最後に rollback する。
begin;
select plan(195);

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
    ('roster_members UPDATE absent_from_round', $q$update public.roster_members set absent_from_round = 1$q$),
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
    ('roster_members UPDATE absent_from_round', $q$update public.roster_members set absent_from_round = 1$q$),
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
    ('roster_members absent_from_round', $q$update public.roster_members set absent_from_round = 1$q$),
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
select is((select count(*) from public.roster_members where event_id = '00000000-0000-4000-8000-0000000000e1' and absent_from_round is not null), 0::bigint, 'RLS単独: absent_from_round は UPDATE で変わらない');
select is((select slot_p1a from public.matches where event_id = '00000000-0000-4000-8000-0000000000e1' and round = 1 and court = 'A'), '山田', 'RLS単独: matches は変わらない');
select is((select current_event_id from public.app_state), '00000000-0000-4000-8000-0000000000e1'::uuid, 'RLS単独: app_state は変わらない');

-- ---------------------------------------------------------------- (5) 欠席列と新RPCの権限
-- 列（マイグレーション7）: NULL 可・既定なし・smallint・CHECK は 1〜30（NULL は欠席でない）
select has_column('public', 'roster_members', 'absent_from_round', 'roster_members に absent_from_round がある');
select col_type_is('public', 'roster_members', 'absent_from_round', 'smallint', 'absent_from_round は smallint');
select col_is_null('public', 'roster_members', 'absent_from_round', 'absent_from_round は NULL を許す');
select col_hasnt_default('public', 'roster_members', 'absent_from_round', 'absent_from_round に既定値はない（既存行は欠席でない）');
select throws_ok($q$update public.roster_members set absent_from_round = 0$q$, '23514', null, 'absent_from_round: 0 は範囲外（CHECK）');
select throws_ok($q$update public.roster_members set absent_from_round = 31$q$, '23514', null, 'absent_from_round: 31 は範囲外（CHECK）');
select lives_ok($q$update public.roster_members set absent_from_round = 1$q$, 'absent_from_round: 1（下限）は許される');
select lives_ok($q$update public.roster_members set absent_from_round = 30$q$, 'absent_from_round: 30（上限）は許される');
select lives_ok($q$update public.roster_members set absent_from_round = null$q$, 'absent_from_round: NULL に戻せる');

-- 新RPC3本: anon・authenticated は実行でき、PUBLIC（全員）には付いていない
select function_privs_are('public', v.name, v.args, r, array['EXECUTE'], r || ': ' || v.name || ' を実行できる')
  from (values
    ('admin_import_match_table', array['text', 'uuid', 'jsonb', 'jsonb']),
    ('admin_open_slot_from_round', array['text', 'uuid', 'integer', 'text', 'integer']),
    ('admin_restore_open_slots', array['text', 'uuid', 'text', 'jsonb', 'integer']),
    ('admin_rename_member', array['text', 'uuid', 'integer', 'text', 'integer', 'text', 'text']),
    ('admin_restore_rename_member', array['text', 'uuid', 'text', 'text', 'jsonb', 'text', 'integer', 'boolean', 'integer'])
  ) as v(name, args),
  unnest(array['anon', 'authenticated']) as r
 order by v.name, r;
select ok((select not exists (select 1 from aclexplode(p.proacl) a where a.grantee = 0)
             from pg_proc p where p.oid = v.fn::regprocedure),
          v.fn || ': PUBLIC（全員）への実行権限は付いていない')
  from (values
    ('public.admin_import_match_table(text, uuid, jsonb, jsonb)'),
    ('public.admin_open_slot_from_round(text, uuid, integer, text, integer)'),
    ('public.admin_restore_open_slots(text, uuid, text, jsonb, integer)'),
    ('public.admin_rename_member(text, uuid, integer, text, integer, text, text)'),
    ('public.admin_restore_rename_member(text, uuid, text, text, jsonb, text, integer, boolean, integer)')
  ) as v(fn);

-- private の補助関数: anon・authenticated は実行権限を持たず、呼び出しも拒否される
select function_privs_are('private', v.name, v.args, r, array[]::text[], r || ': private.' || v.name || ' を実行できない')
  from (values
    ('match_table_issues', array['jsonb', 'integer']),
    ('roster_names_of_matches', array['jsonb']),
    ('rewrite_roster', array['uuid', 'jsonb'])
  ) as v(name, args),
  unnest(array['anon', 'authenticated']) as r
 order by v.name, r;
set local role anon;
select throws_ok(v.sql, '42501', null, 'anon: 拒否 ' || v.label)
  from (values
    ('private.match_table_issues', $q$select private.match_table_issues('[]'::jsonb, 3)$q$),
    ('private.roster_names_of_matches', $q$select private.roster_names_of_matches('[]'::jsonb)$q$),
    ('private.rewrite_roster', $q$select private.rewrite_roster('00000000-0000-4000-8000-0000000000e1', '[]'::jsonb)$q$)
  ) as v(label, sql);
reset role;
set local role authenticated;
select throws_ok(v.sql, '42501', null, 'authenticated: 拒否 ' || v.label)
  from (values
    ('private.match_table_issues', $q$select private.match_table_issues('[]'::jsonb, 3)$q$),
    ('private.roster_names_of_matches', $q$select private.roster_names_of_matches('[]'::jsonb)$q$),
    ('private.rewrite_roster', $q$select private.rewrite_roster('00000000-0000-4000-8000-0000000000e1', '[]'::jsonb)$q$)
  ) as v(label, sql);
reset role;

-- ---------------------------------------------------------------- (6) 練習会（マイグレーション10。変更WF 202612051511-practice-pairing の D-003）
-- 構造: 表・RLS・SELECT のみのポリシー・権限は SELECT のみ。振る舞い: 読めるが書けない。関数: 公開5本は実行でき PUBLIC には付かない、private 3本は実行不可。
select has_table('public', 'practice_sessions', 'テーブルが存在する: public.practice_sessions');
select ok((select relrowsecurity from pg_class where oid = 'public.practice_sessions'::regclass), 'RLS有効: public.practice_sessions');
select policies_are('public', 'practice_sessions', array['practice_sessions_select_all'], 'practice_sessions のポリシーは SELECT 用のみ');
select policy_cmd_is('public', 'practice_sessions', 'practice_sessions_select_all', 'SELECT', 'practice_sessions ポリシーは SELECT');
select policy_roles_are('public', 'practice_sessions', 'practice_sessions_select_all', array['anon', 'authenticated'], 'practice_sessions ポリシーの対象ロール');
select table_privs_are('public', 'practice_sessions', r, array['SELECT'], r || ' の権限は SELECT のみ: public.practice_sessions')
  from unnest(array['anon', 'authenticated']) as r
 order by r;

insert into public.practice_sessions (id, name, session_date, payload, member_count, round_count)
  values ('00000000-0000-4000-8000-0000000000f1', '試験の練習会', '2026-12-05', '{}'::jsonb, 0, 0);

set local role anon;
select is((select count(*) from public.practice_sessions where id = '00000000-0000-4000-8000-0000000000f1'), 1::bigint, 'anon: practice_sessions を読める');
select throws_ok(v.sql, '42501', null, 'anon: 拒否 ' || v.label)
  from (values
    ('practice_sessions INSERT', $q$insert into public.practice_sessions (id, name, session_date, payload, member_count, round_count) values (gen_random_uuid(), 'x', '2026-12-05', '{}'::jsonb, 0, 0)$q$),
    ('practice_sessions UPDATE', $q$update public.practice_sessions set name = 'x'$q$),
    ('practice_sessions DELETE', $q$delete from public.practice_sessions$q$),
    ('practice_sessions TRUNCATE', $q$truncate public.practice_sessions$q$)
  ) as v(label, sql);
reset role;
set local role authenticated;
select is((select count(*) from public.practice_sessions where id = '00000000-0000-4000-8000-0000000000f1'), 1::bigint, 'authenticated: practice_sessions を読める');
select throws_ok(v.sql, '42501', null, 'authenticated: 拒否 ' || v.label)
  from (values
    ('practice_sessions INSERT', $q$insert into public.practice_sessions (id, name, session_date, payload, member_count, round_count) values (gen_random_uuid(), 'x', '2026-12-05', '{}'::jsonb, 0, 0)$q$),
    ('practice_sessions UPDATE', $q$update public.practice_sessions set name = 'x'$q$),
    ('practice_sessions DELETE', $q$delete from public.practice_sessions$q$),
    ('practice_sessions TRUNCATE', $q$truncate public.practice_sessions$q$)
  ) as v(label, sql);
reset role;
select is((select name from public.practice_sessions where id = '00000000-0000-4000-8000-0000000000f1'), '試験の練習会', '拒否後も practice_sessions は変わらない');

-- 公開5本: anon・authenticated は実行でき、PUBLIC（全員）には付いていない
select function_privs_are('public', v.name, v.args, r, array['EXECUTE'], r || ': ' || v.name || ' を実行できる')
  from (values
    ('list_practice_sessions', array[]::text[]),
    ('get_practice_session', array['uuid']),
    ('get_practice_records', array[]::text[]),
    ('admin_upload_practice_session', array['text', 'uuid', 'jsonb']),
    ('admin_delete_practice_session', array['text', 'uuid'])
  ) as v(name, args),
  unnest(array['anon', 'authenticated']) as r
 order by v.name, r;
select ok((select not exists (select 1 from aclexplode(p.proacl) a where a.grantee = 0)
             from pg_proc p where p.oid = v.fn::regprocedure),
          v.fn || ': PUBLIC（全員）への実行権限は付いていない')
  from (values
    ('public.list_practice_sessions()'),
    ('public.get_practice_session(uuid)'),
    ('public.get_practice_records()'),
    ('public.admin_upload_practice_session(text, uuid, jsonb)'),
    ('public.admin_delete_practice_session(text, uuid)')
  ) as v(fn);

-- private の補助関数3本: anon・authenticated は実行権限を持たず、呼び出しも拒否される
select function_privs_are('private', v.name, v.args, r, array[]::text[], r || ': private.' || v.name || ' を実行できない')
  from (values
    ('practice_payload_issue', array['uuid', 'jsonb']),
    ('practice_member_name', array['jsonb', 'integer']),
    ('practice_score_records', array['jsonb'])
  ) as v(name, args),
  unnest(array['anon', 'authenticated']) as r
 order by v.name, r;
set local role anon;
select throws_ok(v.sql, '42501', null, 'anon: 拒否 ' || v.label)
  from (values
    ('private.practice_payload_issue', $q$select private.practice_payload_issue('00000000-0000-4000-8000-0000000000f1', '{}'::jsonb)$q$),
    ('private.practice_member_name', $q$select private.practice_member_name('{}'::jsonb, 1)$q$),
    ('private.practice_score_records', $q$select private.practice_score_records('{}'::jsonb)$q$)
  ) as v(label, sql);
reset role;
set local role authenticated;
select throws_ok(v.sql, '42501', null, 'authenticated: 拒否 ' || v.label)
  from (values
    ('private.practice_payload_issue', $q$select private.practice_payload_issue('00000000-0000-4000-8000-0000000000f1', '{}'::jsonb)$q$),
    ('private.practice_member_name', $q$select private.practice_member_name('{}'::jsonb, 1)$q$),
    ('private.practice_score_records', $q$select private.practice_score_records('{}'::jsonb)$q$)
  ) as v(label, sql);
reset role;

select * from finish();
rollback;
