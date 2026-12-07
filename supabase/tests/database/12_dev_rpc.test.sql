-- 12_dev_rpc.test.sql
-- 検証対象: マイグレーション 20261210100000_team_mode.sql の節 H（開発者 RPC）と、開発者PINの設定（private.set_dev_pin_hash）。
--   dev_login / dev_list_teams / dev_create_team / dev_rename_team / dev_reset_operator_pin / dev_delete_team。
--   AC-084・AC-086〜090・AC-092・AC-093・AC-115・AC-116・AC-133。設計: delta-design-tests.md 2章 S3。
-- 観点: 運営トークン・運営PINでは dev_* を使えない／5回の誤りで10分ロック（全 dev_* に共通）／DEV_PIN_NOT_SET／
--       チーム作成・改名・削除（cascade）・CONFIRM_MISMATCH／set_dev_pin_hash の形式検査と anon の実行拒否／
--       dev_login が crypt 互換のハッシュで成功すること／RPC の引数名に禁止語（admin_pin・dev_pin・team_pin）がないこと。
-- 変更WF 202612071524-team-mode-redesign（T-036）。試験用PINはこの試験内だけの仮の値。トランザクション内で作り、最後に rollback する。
-- plan の数は Temp の機械カウンタ（複数行を出す検査の直前の「-- [+N]」の規約）で突き合わせた。
begin;
select plan(93);
set local timezone = 'UTC';

create function pg_temp.run(p_sql text) returns jsonb language plpgsql as $$
declare v jsonb;
begin
  execute p_sql into v;
  return v;
end $$;

-- ---------------------------------------------------------------- 開発者PINの設定（set_dev_pin_hash）
select is(public.dev_login('pgtap-Dev-PIN-01')->>'code', 'DEV_PIN_NOT_SET', '開発者PINが未設定なら DEV_PIN_NOT_SET');
select throws_ok($$select private.set_dev_pin_hash('plain-text-is-not-a-hash')$$, '22023', null, 'set_dev_pin_hash: ハッシュでない値は拒否');
select throws_ok($$select private.set_dev_pin_hash(null)$$, '22023', null, 'set_dev_pin_hash: NULL は拒否');
select throws_ok($$select private.set_dev_pin_hash('$2b$10$' || repeat('a', 53))$$, '22023', null, 'set_dev_pin_hash: $2b$ は拒否（crypt と互換のある $2a$・$2y$ だけ）');
select throws_ok($$select private.set_dev_pin_hash('$2a$03$' || repeat('a', 53))$$, '22023', null, 'set_dev_pin_hash: コスト03は拒否');
select throws_ok($$select private.set_dev_pin_hash('$2a$10$' || repeat('a', 52))$$, '22023', null, 'set_dev_pin_hash: 長さ不足は拒否');
select is((select count(*) from private.dev_pin), 0::bigint, '拒否された形式では dev_pin の行は作られない');
set local role anon;
select throws_ok($$select private.set_dev_pin_hash('$2a$10$' || repeat('a', 53))$$, '42501', null, 'anon: set_dev_pin_hash を実行できない');
reset role;
-- crypt が作る bcrypt のハッシュ（$2a$）を設定すると、dev_login が成功する（M-3）
select lives_ok($$select private.set_dev_pin_hash(extensions.crypt('pgtap-Dev-PIN-01', extensions.gen_salt('bf', 4)))$$, 'set_dev_pin_hash: crypt のハッシュを設定できる');
select is((select left(pin_hash, 4) from private.dev_pin), '$2a$', '保存されたハッシュは $2a$ 形式');
select is(public.dev_login('pgtap-Dev-PIN-01'), '{"ok": true}'::jsonb, 'dev_login: 正しい開発者PINで成功');
select is(public.dev_login('pgtap-other-PIN-9')->>'code', 'DEV_PIN_INVALID', 'dev_login: 誤りは DEV_PIN_INVALID');
select is(public.dev_login(null)->>'code', 'DEV_PIN_INVALID', 'dev_login: NULL は DEV_PIN_INVALID');
select is((select failed_count from private.dev_pin), 2::smallint, '誤りの回数が数えられる');
select is(public.dev_login('pgtap-Dev-PIN-01')->>'ok', 'true', '成功すると失敗回数が戻る');
select is((select failed_count from private.dev_pin), 0::smallint, '成功で失敗回数が0に戻る');

-- ---------------------------------------------------------------- 運営のトークン・運営PINでは使えない
insert into public.teams (id, display_name) values ('pgtap-op', '運営試験');
insert into public.app_state (team_id) values ('pgtap-op');
select private.set_team_pin('pgtap-op', 'pgtap-Operator-PIN-1');
create temp table op_token as select public.team_login('pgtap-op', 'pgtap-Operator-PIN-1') ->> 'token' as t;
create temp table dev_calls (fn text primary key, call_sql text not null);
insert into dev_calls (fn, call_sql) values
  ('dev_login',              $q$select public.dev_login(%1$L)$q$),
  ('dev_list_teams',         $q$select public.dev_list_teams(%1$L)$q$),
  ('dev_create_team',        $q$select public.dev_create_team(%1$L, 'pgtap-new1', '新', 'pgtap-Operator-PIN-2')$q$),
  ('dev_rename_team',        $q$select public.dev_rename_team(%1$L, 'pgtap-op', '改')$q$),
  ('dev_reset_operator_pin', $q$select public.dev_reset_operator_pin(%1$L, 'pgtap-op', 'pgtap-Operator-PIN-3')$q$),
  ('dev_delete_team',        $q$select public.dev_delete_team(%1$L, 'pgtap-op', 'pgtap-op')$q$);
select is((select array_agg(fn order by fn) from dev_calls),
          (select array_agg(proname::text order by proname) from pg_proc where pronamespace = 'public'::regnamespace and proname like 'dev\_%'),
          '呼び出し SQL の表の関数名の集合が、pg_proc の dev_* の集合と一致する');
-- 運営トークンを開発者PINとして渡しても通らない（誤りの回数は4回までにとどめ、ロックの試験と分ける）
-- [+3]
select is(pg_temp.run(format(c.call_sql, (select t from op_token)))->>'code', 'DEV_PIN_INVALID', c.fn || ': 運営トークンでは使えない')
  from dev_calls c where c.fn in ('dev_create_team', 'dev_delete_team', 'dev_login') order by c.fn;
update private.dev_pin set failed_count = 0;
-- [+3]
select is(pg_temp.run(format(c.call_sql, 'pgtap-Operator-PIN-1'))->>'code', 'DEV_PIN_INVALID', c.fn || ': 運営PINでは使えない')
  from dev_calls c where c.fn in ('dev_list_teams', 'dev_rename_team', 'dev_reset_operator_pin') order by c.fn;
update private.dev_pin set failed_count = 0;
select is((select count(*) from public.teams where id in ('pgtap-new1')), 0::bigint, '拒否された dev_create_team ではチームが作られない');
select is((select display_name from public.teams where id = 'pgtap-op'), '運営試験', '拒否された dev_rename_team では表示名が変わらない');
select is(private.check_token((select t from op_token)), 'pgtap-op', '拒否された dev_reset_operator_pin ではトークンが失効しない');

-- ---------------------------------------------------------------- ロック（5回の誤りで10分。全 dev_* に共通）
-- [+4]
select is(public.dev_login('pgtap-wrong-dev-' || g)->>'code', 'DEV_PIN_INVALID', 'ロック前の誤り ' || g || ' 回目は DEV_PIN_INVALID')
  from generate_series(1, 4) as g;
select is(public.dev_login('pgtap-wrong-dev-5'), '{"ok": false, "code": "DEV_LOCKED", "retry_after_seconds": 600}'::jsonb, '5回目の誤りで10分（600秒）ロック');
select is(public.dev_login('pgtap-Dev-PIN-01')->>'code', 'DEV_LOCKED', 'ロック中は正しい PIN でも DEV_LOCKED');
select is(public.dev_list_teams('pgtap-Dev-PIN-01')->>'code', 'DEV_LOCKED', 'ロックは dev_list_teams にも効く');
select is(public.dev_create_team('pgtap-Dev-PIN-01', 'pgtap-new1', '新', 'pgtap-Operator-PIN-2')->>'code', 'DEV_LOCKED', 'ロックは dev_create_team にも効く');
select is(public.dev_delete_team('pgtap-Dev-PIN-01', 'pgtap-op', 'pgtap-op')->>'code', 'DEV_LOCKED', 'ロックは dev_delete_team にも効く');
select is((select count(*) from public.teams where id = 'pgtap-op'), 1::bigint, 'ロック中の dev_delete_team ではチームが消えない');
update private.dev_pin set locked_until = now() - interval '1 second';
select is(public.dev_login('pgtap-Dev-PIN-01')->>'ok', 'true', 'ロック時刻を過ぎると正しい PIN で成功する');

-- ---------------------------------------------------------------- dev_create_team
select is(public.dev_create_team('pgtap-Dev-PIN-01', 'pgtap-new1', '新チーム', 'pgtap-Operator-PIN-2'), '{"ok": true, "team_id": "pgtap-new1"}'::jsonb, 'dev_create_team: 作成できる');
select is((select display_name from public.teams where id = 'pgtap-new1'), '新チーム', 'dev_create_team: teams に作られる');
select is((select count(*) from public.app_state where team_id = 'pgtap-new1' and mode is null), 1::bigint, 'dev_create_team: app_state が mode なしで作られる');
select is((select count(*) from private.team_pin where team_id = 'pgtap-new1'), 1::bigint, 'dev_create_team: 運営PINが保存される');
select is((select pin_hash <> 'pgtap-Operator-PIN-2' and pin_hash like '$2%' from private.team_pin where team_id = 'pgtap-new1'), true, 'dev_create_team: 運営PINは bcrypt のハッシュで保存される');
select is(public.team_login('pgtap-new1', 'pgtap-Operator-PIN-2')->>'ok', 'true', 'dev_create_team: 作った運営PINでログインできる');
select is(public.dev_create_team('pgtap-Dev-PIN-01', 'pgtap-new1', '重複', 'pgtap-Operator-PIN-2')->>'code', 'TEAM_ID_TAKEN', 'dev_create_team: ID の重複は TEAM_ID_TAKEN');
select is(public.dev_create_team('pgtap-Dev-PIN-01', 'admin', '予約', 'pgtap-Operator-PIN-2')->>'code', 'TEAM_ID_RESERVED', 'dev_create_team: 予約語は TEAM_ID_RESERVED');
select is(public.dev_create_team('pgtap-Dev-PIN-01', 'test', '予約', 'pgtap-Operator-PIN-2')->>'code', 'TEAM_ID_RESERVED', 'dev_create_team: test も予約語');
select is(public.dev_create_team('pgtap-Dev-PIN-01', 'Bad_ID', '形式', 'pgtap-Operator-PIN-2')->'issues'->0->>'field', 'teamId', 'dev_create_team: ID の形式不正は VALIDATION（teamId）');
select is(public.dev_create_team('pgtap-Dev-PIN-01', 'pgtap-new2', '   ', 'pgtap-Operator-PIN-2')->'issues'->0->>'field', 'displayName', 'dev_create_team: 表示名が空白だけは VALIDATION（displayName）');
select is(public.dev_create_team('pgtap-Dev-PIN-01', 'pgtap-new2', repeat('あ', 21), 'pgtap-Operator-PIN-2')->'issues'->0->>'field', 'displayName', 'dev_create_team: 表示名が21文字は VALIDATION（displayName）');
select is(public.dev_create_team('pgtap-Dev-PIN-01', 'pgtap-new2', '新2', 'short')->'issues'->0, '{"field": "newPin", "code": "OUT_OF_RANGE"}'::jsonb, 'dev_create_team: 運営PINが短いと VALIDATION（newPin・OUT_OF_RANGE）');
select is(public.dev_create_team('pgtap-Dev-PIN-01', 'pgtap-new2', '新2', null)->'issues'->0, '{"field": "newPin", "code": "REQUIRED"}'::jsonb, 'dev_create_team: 運営PINが NULL は VALIDATION（newPin・REQUIRED）');
select is((select count(*) from public.teams where id = 'pgtap-new2'), 0::bigint, '検証に失敗した dev_create_team ではチームが作られない');
select is(public.dev_create_team('pgtap-Dev-PIN-01', 'pgtap-new1', 'x', 'pgtap-Operator-PIN-2') ? 'newPin', false, '応答に運営PINの値が含まれない');

-- ---------------------------------------------------------------- dev_list_teams・dev_rename_team
select is((select jsonb_path_exists(public.dev_list_teams('pgtap-Dev-PIN-01'), '$.teams[*] ? (@.id == "pgtap-new1")')), true, 'dev_list_teams: 作ったチームが一覧にある');
select is((select jsonb_path_exists(public.dev_list_teams('pgtap-Dev-PIN-01'), '$.teams[*] ? (@.id == "kpc-yokohama")')), true, 'dev_list_teams: 既存の kpc-yokohama が一覧にある');
select is(public.dev_list_teams('pgtap-Dev-PIN-01')->'teams'->0 ? 'pin_hash', false, 'dev_list_teams: 一覧に PIN の情報は含まれない');
create temp table rev_before as select revision from public.app_state where team_id = 'pgtap-new1';
select is(public.dev_rename_team('pgtap-Dev-PIN-01', 'pgtap-new1', '改名後'), '{"ok": true}'::jsonb, 'dev_rename_team: 改名できる');
select is((select display_name from public.teams where id = 'pgtap-new1'), '改名後', 'dev_rename_team: 表示名が変わる');
select is((select revision from public.app_state where team_id = 'pgtap-new1'), (select revision + 1 from rev_before), 'dev_rename_team: app_state.revision が+1される');
select is(public.dev_rename_team('pgtap-Dev-PIN-01', 'pgtap-nothing', '改名')->>'code', 'TEAM_NOT_FOUND', 'dev_rename_team: 存在しないチームは TEAM_NOT_FOUND');
select is(public.dev_rename_team('pgtap-Dev-PIN-01', 'pgtap-new1', '')->'issues'->0->>'field', 'displayName', 'dev_rename_team: 表示名が空は VALIDATION（displayName）');
select is((select display_name from public.teams where id = 'pgtap-new1'), '改名後', '検証に失敗した dev_rename_team では表示名が変わらない');

-- ---------------------------------------------------------------- dev_reset_operator_pin
select is(public.dev_reset_operator_pin('pgtap-Dev-PIN-01', 'pgtap-nothing', 'pgtap-Operator-PIN-4')->>'code', 'TEAM_NOT_FOUND', 'dev_reset_operator_pin: 存在しないチームは TEAM_NOT_FOUND');
select is(public.dev_reset_operator_pin('pgtap-Dev-PIN-01', 'pgtap-op', 'short')->'issues'->0->>'field', 'newPin', 'dev_reset_operator_pin: 短い PIN は VALIDATION（newPin）');
select is(private.check_token((select t from op_token)), 'pgtap-op', '検証に失敗した dev_reset_operator_pin ではトークンが失効しない');
select is(public.dev_reset_operator_pin('pgtap-Dev-PIN-01', 'pgtap-op', 'pgtap-Operator-PIN-4'), '{"ok": true}'::jsonb, 'dev_reset_operator_pin: 再設定できる');
select is(private.check_token((select t from op_token)), null, 'dev_reset_operator_pin: そのチームのトークンが失効する');
select is(public.team_login('pgtap-op', 'pgtap-Operator-PIN-4')->>'ok', 'true', 'dev_reset_operator_pin: 新しい PIN でログインできる');

-- ---------------------------------------------------------------- dev_delete_team（確認入力・cascade）
insert into public.events (id, name, team_id) values ('00000000-0000-4000-8000-0000000000d1', '削除対象のイベント', 'pgtap-new1');
insert into public.matches (event_id, round, court, slot_p1a, slot_p1b, slot_p2a, slot_p2b)
  values ('00000000-0000-4000-8000-0000000000d1', 1, 'A', '甲', '乙', '丙', '丁');
insert into public.roster_members (event_id, team, position, name) values ('00000000-0000-4000-8000-0000000000d1', 1, 0, '甲');
insert into public.practice_members (team_id, id, name, gender, position) values ('pgtap-new1', '00000000-0000-4000-8000-0000000000d2', '甲', 'M', 0);
create temp table tok_new1 as select public.team_login('pgtap-new1', 'pgtap-Operator-PIN-2') ->> 'token' as t;
select is(public.dev_delete_team('pgtap-Dev-PIN-01', 'pgtap-new1', 'pgtap-op')->>'code', 'CONFIRM_MISMATCH', 'dev_delete_team: 確認のチームIDが違うと CONFIRM_MISMATCH');
select is(public.dev_delete_team('pgtap-Dev-PIN-01', 'pgtap-new1', null)->>'code', 'CONFIRM_MISMATCH', 'dev_delete_team: 確認が NULL でも CONFIRM_MISMATCH');
select is((select count(*) from public.teams where id = 'pgtap-new1'), 1::bigint, 'CONFIRM_MISMATCH ではチームが消えない');
select is(public.dev_delete_team('pgtap-Dev-PIN-01', 'pgtap-nothing', 'pgtap-nothing')->>'code', 'TEAM_NOT_FOUND', 'dev_delete_team: 存在しないチームは TEAM_NOT_FOUND');
select is(public.dev_delete_team('pgtap-Dev-PIN-01', 'pgtap-new1', 'pgtap-new1'), '{"ok": true}'::jsonb, 'dev_delete_team: 確認が一致すれば削除できる');
select is((select count(*) from public.teams where id = 'pgtap-new1'), 0::bigint, 'dev_delete_team: teams の行が消える');
select is((select count(*) from public.app_state where team_id = 'pgtap-new1'), 0::bigint, 'dev_delete_team: app_state の行が消える');
select is((select count(*) from public.events where team_id = 'pgtap-new1'), 0::bigint, 'dev_delete_team: events の行が消える');
select is((select count(*) from public.matches where event_id = '00000000-0000-4000-8000-0000000000d1'), 0::bigint, 'dev_delete_team: 試合の行も消える');
select is((select count(*) from public.roster_members where event_id = '00000000-0000-4000-8000-0000000000d1'), 0::bigint, 'dev_delete_team: 名簿の行も消える');
select is((select count(*) from public.practice_members where team_id = 'pgtap-new1'), 0::bigint, 'dev_delete_team: 練習の名簿の行も消える');
select is((select count(*) from private.team_pin where team_id = 'pgtap-new1'), 0::bigint, 'dev_delete_team: 運営PINの行も消える');
select is(private.check_token((select t from tok_new1)), null, 'dev_delete_team: トークンも無効になる');
select is((select count(*) from public.teams where id = 'pgtap-op'), 1::bigint, 'dev_delete_team: 他のチームは消えない');

-- ---------------------------------------------------------------- 実行権限と引数名
-- [+6]
select ok(has_function_privilege(r, 'public.' || f, 'EXECUTE'), r || ' は ' || f || ' を実行できる')
  from unnest(array['anon', 'authenticated']) as r,
       unnest(array['dev_login(text)', 'dev_list_teams(text)', 'dev_create_team(text, text, text, text)']) as f
 order by r, f;
select ok(not has_function_privilege('anon', 'private.set_dev_pin_hash(text)', 'EXECUTE'), 'anon は private.set_dev_pin_hash を実行できない');
select ok(not exists (select 1 from pg_proc p, aclexplode(p.proacl) a
                       where p.pronamespace = 'public'::regnamespace and p.proname like 'dev\_%' and a.grantee = 0),
          'dev_* に PUBLIC（全員）への実行権限は付いていない');
select is((select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'dev\_%'
              and not (p.prosecdef and p.proconfig = array['search_path=""'])),
          0::bigint, 'dev_* はすべて SECURITY DEFINER かつ search_path が空');
-- RPC の引数名に禁止語（admin_pin・dev_pin・team_pin）がない（配信物の禁止語検査との整合。M-1）
select is((select count(*) from pg_proc p, unnest(p.proargnames) as n
            where p.pronamespace = 'public'::regnamespace and n ~* '(admin_pin|dev_pin|team_pin)'),
          0::bigint, 'public の関数の引数名に admin_pin・dev_pin・team_pin を含むものはない');
select is((select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname ~* '(admin_pin|dev_pin|team_pin)'),
          0::bigint, 'public の関数名に admin_pin・dev_pin・team_pin を含むものはない');

select * from finish();
rollback;
