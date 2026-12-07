-- 11_token_and_team_scope.test.sql
-- 検証対象: マイグレーション 20261210100000_team_mode.sql の節 E・F・G のうち、運営トークンとチーム分離。
--   team_login（成否・応答の形・チーム別ロック・入力検証）、team_logout（冪等）、再設定（dev_reset_operator_pin）での全トークン失効、
--   運営RPC（admin_*）のトークン認可とチーム越えの拒否、拡張関数の修飾（M-5）。
--   AC-004・AC-005・AC-023・AC-024・AC-028・AC-029・AC-030・AC-096・AC-097・AC-111〜114・AC-136。設計: delta-design-tests.md 2章 S2。
-- チーム越えの拒否は、pg_proc から列挙した全 admin_* を、2チームのシードでループして検証する。関数ごとの呼び出し SQL の表を
--   この試験の中に持ち、表の関数名の集合が pg_proc の admin_* の集合と一致することも検証する。
--   新しい admin_* を足して試験を忘れると、この試験が失敗する（m-8）。
-- 変更WF 202612071524-team-mode-redesign（T-035）。試験用PINはこの試験内だけの仮の値。トランザクション内で作り、最後に rollback する。
-- plan の数は Temp の機械カウンタ（複数行を出す検査の直前の「-- [+N]」の規約）で突き合わせた。
begin;
select plan(67);
set local timezone = 'UTC';

create function pg_temp.state_hash() returns text language sql as $$
  select md5(coalesce(string_agg(t, '|' order by t), '')) from (
    select e::text as t from public.events e
    union all select r::text from public.roster_members r
    union all select m::text from public.matches m
    union all select a::text from public.app_state a) x
$$;
-- 動的 SQL の1文を実行し、jsonb の結果を返す（呼び出し SQL の表をループするために使う）
create function pg_temp.run(p_sql text) returns jsonb language plpgsql as $$
declare v jsonb;
begin
  execute p_sql into v;
  return v;
end $$;

insert into public.teams (id, display_name) values ('pgtap-a', '試験チームA'), ('pgtap-b', '試験チームB');
insert into public.app_state (team_id) values ('pgtap-a'), ('pgtap-b');
select private.set_team_pin('pgtap-a', 'pgtap-Test-PIN-0A');
select private.set_team_pin('pgtap-b', 'pgtap-Test-PIN-0B');
select private.set_dev_pin_hash(extensions.crypt('pgtap-Dev-PIN-01', extensions.gen_salt('bf', 4)));
insert into public.events (id, name, team_id) values
  ('00000000-0000-4000-8000-0000000000a1', 'チームAのイベント', 'pgtap-a'),
  ('00000000-0000-4000-8000-0000000000b1', 'チームBのイベント', 'pgtap-b');

-- ---------------------------------------------------------------- team_login: 成功と応答の形
create temp table login_a as select public.team_login('pgtap-a', 'pgtap-Test-PIN-0A') as r;
select is((select r->>'ok' from login_a), 'true', 'team_login: 正しい PIN で成功');
select is((select array_agg(k order by k) from login_a, jsonb_object_keys(r) as k),
          array['display_name', 'mode', 'ok', 'team_id', 'token'], 'team_login: 応答の項目は ok・token・team_id・display_name・mode だけ');
select is((select r->>'team_id' from login_a), 'pgtap-a', 'team_login: team_id が返る');
select is((select r->>'display_name' from login_a), '試験チームA', 'team_login: display_name が返る');
select matches((select r->>'token' from login_a), '^[0-9a-f]{64}$', 'team_login: トークンは64桁の16進');
select is((select count(*) from private.admin_token where token_hash = (select r->>'token' from login_a)), 0::bigint,
          'トークンの平文は保存されない');
select is((select count(*) from private.admin_token
            where token_hash = encode(extensions.digest((select r->>'token' from login_a), 'sha256'), 'hex') and team_id = 'pgtap-a'), 1::bigint,
          'トークンの SHA-256 ハッシュが、そのチームに紐づいて保存される');
select is(private.check_token((select r->>'token' from login_a)), 'pgtap-a', 'check_token: トークンからチームが分かる');
select is(private.check_token('bad-token'), null, 'check_token: 不正なトークンは NULL');
select is((select count(*) from (select distinct r->>'token' from (select public.team_login('pgtap-a', 'pgtap-Test-PIN-0A') as r
                                                                   from generate_series(1, 3)) x) y), 3::bigint,
          'ログインのたびに別のトークンが発行される');

-- 入力検証（形式不正は VALIDATION）
select is(public.team_login('ABC', 'pgtap-Test-PIN-0A')->>'code', 'VALIDATION', 'team_login: チームIDの形式不正は VALIDATION');
select is(public.team_login(null, 'pgtap-Test-PIN-0A')->>'code', 'VALIDATION', 'team_login: チームIDが NULL は VALIDATION');
select is(public.team_login('pgtap-a', null)->>'code', 'VALIDATION', 'team_login: PIN が NULL は VALIDATION');
select is(public.team_login('pgtap-a', '')->>'code', 'VALIDATION', 'team_login: PIN が空は VALIDATION');
select is(public.team_login('pgtap-a', repeat('x', 65))->>'code', 'VALIDATION', 'team_login: PIN が65文字は VALIDATION（重い検証をさせない）');

-- ---------------------------------------------------------------- チーム別のロック
-- [+4]
select is(public.team_login('pgtap-a', 'pgtap-wrong-PIN-' || g)->>'code', 'PIN_INVALID', 'ロック前の誤り ' || g || ' 回目は PIN_INVALID')
  from generate_series(1, 4) as g;
select is(public.team_login('pgtap-a', 'pgtap-wrong-PIN-5')->>'code', 'LOCKED', '5回目の誤りでロックされる');
select is(public.team_login('pgtap-a', 'pgtap-Test-PIN-0A')->>'code', 'LOCKED', 'ロック中は正しい PIN でも LOCKED');
select is(public.team_login('pgtap-b', 'pgtap-Test-PIN-0B')->>'ok', 'true', 'ロックはチーム別: 別チームは影響を受けない');
select is(private.check_token((select r->>'token' from login_a)), 'pgtap-a', 'ロック中でも発行済みのトークンは使える');

-- ---------------------------------------------------------------- team_logout
create temp table login_b as select public.team_login('pgtap-b', 'pgtap-Test-PIN-0B') as r;
select is(public.team_logout((select r->>'token' from login_b)), '{"ok": true}'::jsonb, 'team_logout: 成功');
select is(private.check_token((select r->>'token' from login_b)), null, 'team_logout: ログアウト後のトークンは無効');
select is(public.team_logout((select r->>'token' from login_b)), '{"ok": true}'::jsonb, 'team_logout: 2回目も成功（冪等）');
select is(public.team_logout('bad-token'), '{"ok": true}'::jsonb, 'team_logout: 存在しないトークンでも成功');
select is(public.team_logout(null), '{"ok": true}'::jsonb, 'team_logout: NULL でも成功');
select is(private.check_token((select r->>'token' from login_a)), 'pgtap-a', 'team_logout: 他のトークンには影響しない');

-- ---------------------------------------------------------------- 再設定で、そのチームの全トークンが失効する
update private.team_pin set failed_count = 0, locked_until = null where team_id = 'pgtap-a';
create temp table login_a2 as select public.team_login('pgtap-a', 'pgtap-Test-PIN-0A') as r;
create temp table login_b2 as select public.team_login('pgtap-b', 'pgtap-Test-PIN-0B') as r;
select is(public.dev_reset_operator_pin('pgtap-Dev-PIN-01', 'pgtap-a', 'pgtap-New-PIN-0A')->>'ok', 'true', '再設定: 運営PINを変更できる');
select is(private.check_token((select r->>'token' from login_a)), null, '再設定: 以前のトークン（1つ目）は失効');
select is(private.check_token((select r->>'token' from login_a2)), null, '再設定: 以前のトークン（2つ目）は失効');
select is(private.check_token((select r->>'token' from login_b2)), 'pgtap-b', '再設定: 他チームのトークンは失効しない');
select is(public.team_login('pgtap-a', 'pgtap-Test-PIN-0A')->>'code', 'PIN_INVALID', '再設定: 古い PIN ではログインできない');
select is(public.team_login('pgtap-a', 'pgtap-New-PIN-0A')->>'ok', 'true', '再設定: 新しい PIN でログインできる');

-- ---------------------------------------------------------------- 運営RPCのトークン認可とチーム越えの拒否（全 admin_*）
create temp table admin_calls (fn text primary key, call_sql text not null);
insert into admin_calls (fn, call_sql) values
  ('admin_create_event',          $q$select public.admin_create_event(%1$L, %2$L, 'x')$q$),
  ('admin_set_current_event',     $q$select public.admin_set_current_event(%1$L, %2$L)$q$),
  ('admin_set_mode',              $q$select public.admin_set_mode(%1$L, 'practice')$q$),
  ('admin_update_event_settings', $q$select public.admin_update_event_settings(%1$L, %2$L, 'x', 'a', 'b', '19:25', 8, 4)$q$),
  ('admin_set_current_round',     $q$select public.admin_set_current_round(%1$L, %2$L, 1)$q$),
  ('admin_import_match_table',    $q$select public.admin_import_match_table(%1$L, %2$L, '[{"round": 1, "court": "A", "slots": ["甲", "乙", "丙", "丁"]}]'::jsonb)$q$),
  ('admin_open_slot_from_round',  $q$select public.admin_open_slot_from_round(%1$L, %2$L, 1, 'A', 0)$q$),
  ('admin_restore_open_slots',    $q$select public.admin_restore_open_slots(%1$L, %2$L, '甲', '[]'::jsonb, null)$q$),
  ('admin_assign_rest_player',    $q$select public.admin_assign_rest_player(%1$L, %2$L, 1, 'A', 0, '甲')$q$),
  ('admin_rename_member',         $q$select public.admin_rename_member(%1$L, %2$L, 1, 'A', 0, '新人', 'SLOT')$q$),
  ('admin_restore_rename_member', $q$select public.admin_restore_rename_member(%1$L, %2$L, '甲', '新人', '[]'::jsonb, 'SLOT', null, false, null)$q$);
-- 表の関数名の集合が pg_proc の admin_* と一致する（新しい admin_* を足して試験を忘れると失敗する）
select is((select array_agg(fn order by fn) from admin_calls),
          (select array_agg(proname::text order by proname) from pg_proc where pronamespace = 'public'::regnamespace and proname like 'admin\_%'),
          '呼び出し SQL の表の関数名の集合が、pg_proc の admin_* の集合と一致する');
-- 不正トークンは全 admin_* が TOKEN_INVALID で、何も変えない
create temp table hash_before as select pg_temp.state_hash() as h;
-- [+11]
select is(pg_temp.run(format(c.call_sql, 'bad-token', '00000000-0000-4000-8000-0000000000a1'))->>'code', 'TOKEN_INVALID', c.fn || ': 不正トークンは TOKEN_INVALID')
  from admin_calls c order by c.fn;
select is(pg_temp.state_hash(), (select h from hash_before), '不正トークンの呼び出しでは何も変わらない');
-- チームAのトークンで、チームBのイベントを指定すると NOT_FOUND（admin_set_mode はイベントを取らないので対象外）
create temp table tok_a as select public.team_login('pgtap-a', 'pgtap-New-PIN-0A') ->> 'token' as t;
create temp table hash_cross as select pg_temp.state_hash() as h;
-- [+10]
select is(pg_temp.run(format(c.call_sql, (select t from tok_a), '00000000-0000-4000-8000-0000000000b1'))->>'code', 'NOT_FOUND', c.fn || ': 別チームのイベントは NOT_FOUND')
  from admin_calls c where c.fn <> 'admin_set_mode' order by c.fn;
select is(pg_temp.state_hash(), (select h from hash_cross), '別チームのイベントへの呼び出しでは何も変わらない');
-- admin_set_mode は自チームのモードだけを変える
select is(public.admin_set_mode((select t from tok_a), 'practice')->>'ok', 'true', 'admin_set_mode: 自チームのモードを変えられる');
select is((select mode from public.app_state where team_id = 'pgtap-a'), 'practice', 'admin_set_mode: 自チームの mode が変わる');
select is((select mode from public.app_state where team_id = 'pgtap-b'), null, 'admin_set_mode: 別チームの mode は変わらない');
-- チームの削除でトークンも消える
select is(public.dev_delete_team('pgtap-Dev-PIN-01', 'pgtap-a', 'pgtap-a')->>'ok', 'true', 'dev_delete_team: チームを削除できる');
select is(private.check_token((select t from tok_a)), null, 'チームを削除すると、そのチームのトークンも無効になる');
select is((select count(*) from private.admin_token where team_id = 'pgtap-a'), 0::bigint, 'チームを削除すると、そのチームのトークン行も消える');

-- ---------------------------------------------------------------- 拡張関数の修飾（M-5）
select is((select count(*) from pg_proc p
            where p.pronamespace in ('public'::regnamespace, 'private'::regnamespace)
              and p.prosrc ~ '(^|[^.a-z_])(digest|crypt|gen_salt|gen_random_bytes)\('),
          0::bigint, 'public・private の関数に、修飾なし（extensions. なし）の digest(・crypt(・gen_salt(・gen_random_bytes( がない');
select is((select count(*) from pg_proc p
            where p.pronamespace = 'public'::regnamespace and p.prosecdef and p.proname ~ '^(admin|dev)_' and p.proconfig is distinct from array['search_path=""']),
          0::bigint, 'admin_*・dev_* は SECURITY DEFINER かつ search_path が空');

select * from finish();
rollback;
