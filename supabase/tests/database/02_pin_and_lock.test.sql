-- 02_pin_and_lock.test.sql
-- 検証対象: マイグレーション 20261210100000_team_mode.sql の節 E・F（チームPIN・開発者PIN・トークン）と、
--   既存の private.touch_event / private.name_issue（変更なし）。
--   private.check_team_pin / set_team_pin / check_dev_pin / set_dev_pin_hash / check_token、team_login / team_logout。
-- 方針: 実DBで許可と拒否の両方を検証する。ロック解除（60秒・10分経過）は、同一トランザクション内では
--       now() が進まないため locked_until を過去へ書き換えて再現する。
-- 変更WF 202612071524-team-mode-redesign（T-039）: 旧 private.check_pin / set_admin_pin の試験を、チームPIN・開発者PIN・トークンへ書き換え。
--   PIN_INVALID は remaining_attempts を含まない（チームの存在を漏らさない。M-4）。
-- 試験用PINは pgTAP 内だけの仮の値。トランザクション内で設定し、最後に rollback される。
-- plan の数は scripts 配下ではなく Temp の機械カウンタ（「-- [+N]」の規約）で突き合わせた。
begin;
select plan(141);

insert into public.teams (id, display_name) values ('pgtap-t1', '試験チーム1'), ('pgtap-t2', '試験チーム2');
insert into public.app_state (team_id) values ('pgtap-t1'), ('pgtap-t2');

-- ---------------------------------------------------------------- 権限（private の関数は到達不能）
-- [+16]
select ok(not has_function_privilege(r, f, 'EXECUTE'), r || ' は ' || f || ' を実行できない')
  from unnest(array['anon', 'authenticated']) as r,
       unnest(array['private.check_team_pin(text, text)', 'private.check_dev_pin(text)', 'private.set_team_pin(text, text)',
                    'private.set_dev_pin_hash(text)', 'private.check_token(text)',
                    'private.set_team_pin_hash(text, text)',
                    'private.touch_event(uuid, boolean)', 'private.name_issue(text, int, text)']) as f
 order by r, f;
set local role anon;
select throws_ok($$select private.check_team_pin('pgtap-t1', 'x')$$, '42501', null, 'anon: private.check_team_pin を呼べない');
select throws_ok($$select private.set_team_pin('pgtap-t1', 'abcdefgh')$$, '42501', null, 'anon: private.set_team_pin を呼べない');
select throws_ok($$select private.check_dev_pin('x')$$, '42501', null, 'anon: private.check_dev_pin を呼べない');
select throws_ok($$select private.check_token('x')$$, '42501', null, 'anon: private.check_token を呼べない');
select throws_ok($$select private.touch_event(gen_random_uuid(), false)$$, '42501', null, 'anon: private.touch_event を呼べない');
select throws_ok($$select private.name_issue('x', 20, 'player')$$, '42501', null, 'anon: private.name_issue を呼べない');
reset role;

-- ---------------------------------------------------------------- private.set_team_pin
select throws_ok($$select private.set_team_pin('pgtap-t1', 'short77')$$, '22023', 'PIN の長さは 8〜64 文字にしてください', '7文字は拒否（メッセージにPINを含まない）');
select throws_ok($$select private.set_team_pin('pgtap-t1', null)$$, '22023', 'PIN の長さは 8〜64 文字にしてください', 'NULL は拒否');
select throws_ok($$select private.set_team_pin('pgtap-t1', repeat('a', 65))$$, '22023', 'PIN の長さは 8〜64 文字にしてください', '65文字は拒否');
select throws_ok($$select private.set_team_pin('pgtap-t1', 'abcdefg' || chr(9))$$, '22023', 'PIN に制御文字は使えません', '制御文字を含むPINは拒否');
select lives_ok($$select private.set_team_pin('pgtap-t1', 'abcdefgh')$$, '8文字（下限）は受理');
select lives_ok($$select private.set_team_pin('pgtap-t1', repeat('b', 64))$$, '64文字（上限）は受理');

-- 以降の検証用PIN（pgTAP内だけの仮の値）
select lives_ok($$select private.set_team_pin('pgtap-t1', 'pgtap-Test-PIN-01')$$, '試験用PINを設定');
select is((select count(*) from private.team_pin where team_id = 'pgtap-t1'), 1::bigint, '何度設定してもチームごとに行は1つだけ');
select alike((select pin_hash from private.team_pin where team_id = 'pgtap-t1'), '$2_$10$%', 'ハッシュは bcrypt（コスト10）');
select isnt((select pin_hash from private.team_pin where team_id = 'pgtap-t1'), 'pgtap-Test-PIN-01', 'PINの平文は保存されない');
update private.team_pin set failed_count = 3, locked_until = now() + interval '30 seconds' where team_id = 'pgtap-t1';
select lives_ok($$select private.set_team_pin('pgtap-t1', 'pgtap-Test-PIN-01')$$, '再設定できる');
select is((select failed_count from private.team_pin where team_id = 'pgtap-t1'), 0::smallint, '再設定で失敗回数が0に戻る');
select is((select locked_until from private.team_pin where team_id = 'pgtap-t1'), null, '再設定でロックが解除される');

-- ---------------------------------------------------------------- private.check_team_pin
select is(private.check_team_pin('pgtap-t1', 'pgtap-Test-PIN-01'), null::jsonb, '正しいPINは NULL（成功）');
select is(private.check_team_pin('pgtap-t1', 'wrong-pin-0001'),
          '{"ok": false, "code": "PIN_INVALID"}'::jsonb, '誤りは PIN_INVALID（remaining_attempts を含まない）');
select is((select failed_count from private.team_pin where team_id = 'pgtap-t1'), 1::smallint, '失敗回数が1になる');
select is(private.check_team_pin('pgtap-t1', 'wrong-pin-0002') ->> 'code', 'PIN_INVALID', '2回目の誤り');
select is(private.check_team_pin('pgtap-t1', 'wrong-pin-0003') ->> 'code', 'PIN_INVALID', '3回目の誤り');
select is(private.check_team_pin('pgtap-t1', 'wrong-pin-0004') ->> 'code', 'PIN_INVALID', '4回目の誤り');
select is((select failed_count from private.team_pin where team_id = 'pgtap-t1'), 4::smallint, '4回失敗した状態');
select is(private.check_team_pin('pgtap-t1', 'pgtap-Test-PIN-01'), null::jsonb, '4回失敗後でも正しいPINなら成功');
select is((select failed_count from private.team_pin where team_id = 'pgtap-t1'), 0::smallint, '成功で失敗回数が0に戻る');
select is(private.check_team_pin('pgtap-t1', 'pgtap-Test-PIN-01') is null and private.check_team_pin('pgtap-t1', 'wrong-pin-0001') is not null, true, '成功と失敗が交互でも判定が変わらない（成功で0に戻る）');

-- 5回連続の失敗でロック
update private.team_pin set failed_count = 0, locked_until = null where team_id = 'pgtap-t1';
select is(private.check_team_pin('pgtap-t1', 'wrong-pin-0001') ->> 'code', 'PIN_INVALID', '1回目の誤り');
select is(private.check_team_pin('pgtap-t1', 'wrong-pin-0002') ->> 'code', 'PIN_INVALID', '2回目の誤り');
select is(private.check_team_pin('pgtap-t1', 'wrong-pin-0003') ->> 'code', 'PIN_INVALID', '3回目の誤り');
select is(private.check_team_pin('pgtap-t1', 'wrong-pin-0004') ->> 'code', 'PIN_INVALID', '4回目の誤り');
select is(private.check_team_pin('pgtap-t1', 'wrong-pin-0005'),
          '{"ok": false, "code": "LOCKED", "retry_after_seconds": 60}'::jsonb, '5回目の誤りでロック（60秒）');
select is((select failed_count from private.team_pin where team_id = 'pgtap-t1'), 0::smallint, 'ロック時に失敗回数は0に戻る');
select is((select locked_until from private.team_pin where team_id = 'pgtap-t1'), now() + interval '60 seconds', 'ロック解除時刻は60秒後');

-- ロック中は正しいPINでも拒否（残り秒は切り上げ）
update private.team_pin set locked_until = now() + interval '30.5 seconds' where team_id = 'pgtap-t1';
select is(private.check_team_pin('pgtap-t1', 'pgtap-Test-PIN-01'),
          '{"ok": false, "code": "LOCKED", "retry_after_seconds": 31}'::jsonb, 'ロック中は正しいPINでも LOCKED（30.5秒を切り上げて31秒）');
select is(private.check_team_pin('pgtap-t1', 'wrong-pin-0001') ->> 'code', 'LOCKED', 'ロック中の誤りも LOCKED');
select is((select failed_count from private.team_pin where team_id = 'pgtap-t1'), 0::smallint, 'ロック中の試行は失敗回数を増やさない');
select is((select locked_until from private.team_pin where team_id = 'pgtap-t1'), now() + interval '30.5 seconds', 'ロック中の試行はロックを延長しない');

-- チーム別のロック: t1 がロック中でも t2 は影響を受けない
select lives_ok($$select private.set_team_pin('pgtap-t2', 'pgtap-Test-PIN-02')$$, '別チームのPINを設定');
select is(private.check_team_pin('pgtap-t2', 'pgtap-Test-PIN-02'), null::jsonb, 't1 のロック中でも t2 は成功する（ロックはチーム別）');
select is(private.check_team_pin('pgtap-t2', 'pgtap-Test-PIN-01') ->> 'code', 'PIN_INVALID', '別チームのPINでは通らない');

-- 60秒経過後の復帰（locked_until を過去へ書き換えて再現）
update private.team_pin set locked_until = now() - interval '1 second' where team_id = 'pgtap-t1';
select is(private.check_team_pin('pgtap-t1', 'wrong-pin-0001'),
          '{"ok": false, "code": "PIN_INVALID"}'::jsonb, 'ロック解除後の誤りは PIN_INVALID（数え直す）');
update private.team_pin set locked_until = now() - interval '1 second' where team_id = 'pgtap-t1';
select is(private.check_team_pin('pgtap-t1', 'pgtap-Test-PIN-01'), null::jsonb, 'ロック解除後は正しいPINで成功');

-- NULL・空文字は検証失敗（失敗回数に数える）
update private.team_pin set failed_count = 0, locked_until = null where team_id = 'pgtap-t1';
select is(private.check_team_pin('pgtap-t1', null) ->> 'code', 'PIN_INVALID', 'NULL の PIN は PIN_INVALID');
select is(private.check_team_pin('pgtap-t1', '') ->> 'code', 'PIN_INVALID', '空文字の PIN は PIN_INVALID');
select is((select failed_count from private.team_pin where team_id = 'pgtap-t1'), 2::smallint, 'NULL・空文字も失敗回数に数える');

-- ハッシュは検証で変わらない（平文を保存しない）
select is((select pin_hash = extensions.crypt('pgtap-Test-PIN-01', pin_hash) from private.team_pin where team_id = 'pgtap-t1'), true, '検証を繰り返してもハッシュは同じPINを表す');

-- 存在しないチーム・PINの行が無いチームは、PIN誤りと同じ形（M-4。チームの存在を漏らさない）
select is(private.check_team_pin('pgtap-nonexistent', 'pgtap-Test-PIN-01'),
          '{"ok": false, "code": "PIN_INVALID"}'::jsonb, '存在しないチームは PIN_INVALID（PIN誤りと同形）');
delete from private.team_pin where team_id = 'pgtap-t1';
select is(private.check_team_pin('pgtap-t1', 'pgtap-Test-PIN-01'),
          '{"ok": false, "code": "PIN_INVALID"}'::jsonb, 'PINの行が無いチームも PIN_INVALID（PIN_NOT_SET を返さない）');
select lives_ok($$select private.set_team_pin('pgtap-t1', 'pgtap-Test-PIN-01')$$, 'PINを設定し直す');
select is(private.check_team_pin('pgtap-t1', 'pgtap-Test-PIN-01'), null::jsonb, '設定後は成功する');

-- 連続試行を直列化するための行ロックを使っている（並列を実際に試すのは scripts/verify-db-concurrency.mjs）
select matches(pg_get_functiondef('private.check_team_pin(text, text)'::regprocedure), 'for update', 'check_team_pin は PIN 行を FOR UPDATE でロックする');

-- ---------------------------------------------------------------- 開発者PIN（check_dev_pin・set_dev_pin_hash）
delete from private.dev_pin;
select is(private.check_dev_pin('pgtap-Dev-PIN-01'), '{"ok": false, "code": "DEV_PIN_NOT_SET"}'::jsonb, '開発者PIN未設定は DEV_PIN_NOT_SET');
select throws_ok($$select private.set_dev_pin_hash('not-a-bcrypt-hash')$$, '22023', 'ハッシュの形式が不正です', '形式不正のハッシュは拒否（値を含めない）');
select throws_ok($$select private.set_dev_pin_hash('$2b$10$' || repeat('a', 53))$$, '22023', 'ハッシュの形式が不正です', '$2b$ は拒否（crypt との互換が未確認のため）');
select lives_ok($$select private.set_dev_pin_hash(extensions.crypt('pgtap-Dev-PIN-01', extensions.gen_salt('bf', 10)))$$, '$2a$ のハッシュを設定できる');
select is(private.check_dev_pin('pgtap-Dev-PIN-01'), null::jsonb, '正しい開発者PINは NULL（成功）');
select is(private.check_dev_pin('wrong-dev-0001'), '{"ok": false, "code": "DEV_PIN_INVALID"}'::jsonb, '誤りは DEV_PIN_INVALID（残り回数を返さない）');
update private.dev_pin set failed_count = 0, locked_until = null;
select is(private.check_dev_pin('wrong-dev-0001') ->> 'code', 'DEV_PIN_INVALID', '1回目の誤り');
select is(private.check_dev_pin('wrong-dev-0002') ->> 'code', 'DEV_PIN_INVALID', '2回目の誤り');
select is(private.check_dev_pin('wrong-dev-0003') ->> 'code', 'DEV_PIN_INVALID', '3回目の誤り');
select is(private.check_dev_pin('wrong-dev-0004') ->> 'code', 'DEV_PIN_INVALID', '4回目の誤り');
select is(private.check_dev_pin('wrong-dev-0005'),
          '{"ok": false, "code": "DEV_LOCKED", "retry_after_seconds": 600}'::jsonb, '5回目の誤りで10分ロック');
select is(private.check_dev_pin('pgtap-Dev-PIN-01') ->> 'code', 'DEV_LOCKED', 'ロック中は正しいPINでも DEV_LOCKED');
update private.dev_pin set locked_until = now() - interval '1 second';
select is(private.check_dev_pin('pgtap-Dev-PIN-01'), null::jsonb, 'ロック解除後は正しいPINで成功');

-- ---------------------------------------------------------------- トークン（team_login・check_token・team_logout）
create temp table s02_tok as select (public.team_login('pgtap-t1', 'pgtap-Test-PIN-01') ->> 'token') as t;
select matches((select t from s02_tok), '^[0-9a-f]{64}$', 'team_login のトークンは 64 桁の16進');
select is((select count(*) from private.admin_token where team_id = 'pgtap-t1'), 1::bigint, 'トークンのハッシュが1行保存される');
select is((select count(*) from private.admin_token where token_hash = (select t from s02_tok)), 0::bigint, 'トークンの平文は保存されない（SHA-256 のハッシュだけ）');
select is(private.check_token((select t from s02_tok)), 'pgtap-t1', 'check_token は有効なトークンのチームIDを返す');
select is(private.check_token('invalid-token'), null, '不正なトークンは NULL');
select is(private.check_token(null), null, 'NULL のトークンは NULL');
select is(public.team_logout((select t from s02_tok)), '{"ok": true}'::jsonb, 'team_logout は成功');
select is(private.check_token((select t from s02_tok)), null, 'ログアウト後のトークンは無効');
select is(public.team_logout((select t from s02_tok)), '{"ok": true}'::jsonb, '2回目の team_logout も成功（冪等）');

-- ---------------------------------------------------------------- private.touch_event
insert into public.events (id, name, team_id) values
  ('00000000-0000-4000-8000-0000000000e1', '試験A', 'pgtap-t1'),
  ('00000000-0000-4000-8000-0000000000e2', '試験B', 'pgtap-t1');
update public.events set updated_at = timestamptz '2000-01-01 00:00:00+00', matches_updated_at = null;
select lives_ok($$select private.touch_event('00000000-0000-4000-8000-0000000000e1', false)$$, 'touch_event(試合表変更なし)を実行できる');
select is((select revision from public.events where id = '00000000-0000-4000-8000-0000000000e1'), 2::bigint, 'revision が+1される');
select ok((select updated_at > timestamptz '2000-01-01 00:00:00+00' from public.events where id = '00000000-0000-4000-8000-0000000000e1'), 'updated_at が更新される');
select is((select matches_updated_at from public.events where id = '00000000-0000-4000-8000-0000000000e1'), null, '試合表変更なしなら matches_updated_at は変わらない');
select lives_ok($$select private.touch_event('00000000-0000-4000-8000-0000000000e1', true)$$, 'touch_event(試合表変更あり)を実行できる');
select is((select revision from public.events where id = '00000000-0000-4000-8000-0000000000e1'), 3::bigint, '2回目も revision が+1される');
select isnt((select matches_updated_at from public.events where id = '00000000-0000-4000-8000-0000000000e1'), null, '試合表変更ありなら matches_updated_at が更新される');
select is((select revision from public.events where id = '00000000-0000-4000-8000-0000000000e2'), 1::bigint, '他のイベントは変わらない');
select lives_ok($$select private.touch_event('00000000-0000-4000-8000-00000000ffff', true)$$, '存在しないイベントは何もしない（エラーにしない）');

-- ---------------------------------------------------------------- private.name_issue
select is(provolatile::text, 'i', 'name_issue は IMMUTABLE')
  from pg_proc where oid = 'private.name_issue(text, int, text)'::regprocedure;
-- [+39]
select is(private.name_issue(v.t, v.max, v.kind), v.expected, v.label)
  from (values
    ('空文字は REQUIRED', '', 20, 'player', 'REQUIRED'),
    ('NULL は REQUIRED', null, 20, 'player', 'REQUIRED'),
    ('空白のみは REQUIRED', '   ', 20, 'team', 'REQUIRED'),
    ('イベント名の空文字も REQUIRED', '', 40, 'event', 'REQUIRED'),
    ('参加者名 20文字（上限）は問題なし', repeat('あ', 20), 20, 'player', null),
    ('参加者名 21文字は TOO_LONG', repeat('あ', 21), 20, 'player', 'TOO_LONG'),
    ('イベント名 40文字（上限）は問題なし', repeat('a', 40), 40, 'event', null),
    ('イベント名 41文字は TOO_LONG', repeat('a', 41), 40, 'event', 'TOO_LONG'),
    ('絵文字はコードポイント数で数える: 20個は問題なし', repeat(chr(128512), 20), 20, 'player', null),
    ('絵文字 21個は TOO_LONG', repeat(chr(128512), 21), 20, 'player', 'TOO_LONG'),
    ('長さ超過は禁止文字より先に判定', repeat('<', 21), 20, 'player', 'TOO_LONG'),
    ('通常の日本語名', '山田太郎', 20, 'player', null),
    ('半角空白を含む名前', 'John Smith', 20, 'player', null),
    ('不等号 < を含む', 'a<b', 20, 'player', 'INVALID_CHAR'),
    ('不等号 > を含む', 'a>b', 20, 'team', 'INVALID_CHAR'),
    ('全角の＜はここでは検査しない（クライアントが NFKC で < に正規化する）', 'a＜b', 20, 'player', null),
    ('タブ文字', 'a' || chr(9) || 'b', 20, 'player', 'INVALID_CHAR'),
    ('改行', 'a' || chr(10) || 'b', 20, 'event', 'INVALID_CHAR'),
    ('DEL(U+007F)', 'a' || chr(127) || 'b', 20, 'team', 'INVALID_CHAR'),
    ('C1制御文字(U+0085)', 'a' || chr(133) || 'b', 20, 'player', 'INVALID_CHAR'),
    ('ゼロ幅スペース(U+200B)', 'a' || chr(8203) || 'b', 20, 'player', 'INVALID_CHAR'),
    ('右から左への上書き(U+202E)', 'a' || chr(8238) || 'b', 20, 'player', 'INVALID_CHAR'),
    ('BOM(U+FEFF)', 'a' || chr(65279) || 'b', 20, 'team', 'INVALID_CHAR'),
    ('行区切り(U+2028)', 'a' || chr(8232) || 'b', 20, 'event', 'INVALID_CHAR'),
    ('段落区切り(U+2029)', 'a' || chr(8233) || 'b', 20, 'event', 'INVALID_CHAR'),
    ('タグ文字(U+E0001)', 'a' || chr(917505) || 'b', 20, 'player', 'INVALID_CHAR'),
    ('参加者名の区切り ・', '山田・太郎', 20, 'player', 'INVALID_CHAR'),
    ('参加者名の区切り /', 'a/b', 20, 'player', 'INVALID_CHAR'),
    ('参加者名の区切り ,', 'a,b', 20, 'player', 'INVALID_CHAR'),
    ('参加者名の区切り 、', '山田、太郎', 20, 'player', 'INVALID_CHAR'),
    ('チーム名では区切り文字を許可', 'A/B・チーム', 20, 'team', null),
    ('イベント名では区切り文字を許可', '秋、交流戦', 40, 'event', null),
    ('予約語 OPEN', 'OPEN', 20, 'player', 'RESERVED_WORD'),
    ('予約語 open（小文字）', 'open', 20, 'player', 'RESERVED_WORD'),
    ('予約語 Open', 'Open', 20, 'player', 'RESERVED_WORD'),
    ('予約語 前後空白付き', ' open ', 20, 'player', 'RESERVED_WORD'),
    ('予約語 全角ＯＰＥＮ（NFKCで同一）', 'ＯＰＥＮ', 20, 'player', 'RESERVED_WORD'),
    ('OPENS は予約語ではない', 'OPENS', 20, 'player', null),
    ('チーム名 OPEN は予約語ではない', 'OPEN', 20, 'team', null)
  ) as v(label, t, max, kind, expected);

select * from finish();
rollback;
