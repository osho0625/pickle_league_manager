-- 02_pin_and_lock.test.sql
-- 検証対象: マイグレーション3（private_pin_functions）。function-spec-supabase-schema-and-rpc.md 1〜4。
--   private.set_admin_pin / private.check_pin（PINと失敗ロック）/ private.touch_event / private.name_issue
-- 方針: 実DBで許可と拒否の両方を検証する。ロック解除（60秒経過）は、同一トランザクション内では
--       now() が進まないため locked_until を過去へ書き換えて再現する。
-- 試験用PINは pgTAP 内だけの仮の値。トランザクション内で設定し、最後に rollback される
-- （試験用DBに利用者が登録した PIN も、rollback により元のまま残る）。
begin;
select plan(105);

-- ---------------------------------------------------------------- 権限（private の関数は到達不能）
select ok(not has_function_privilege(r, f, 'EXECUTE'), r || ' は ' || f || ' を実行できない')
  from unnest(array['anon', 'authenticated']) as r,
       unnest(array['private.check_pin(text)', 'private.set_admin_pin(text)',
                    'private.touch_event(uuid, boolean)', 'private.name_issue(text, int, text)']) as f
 order by r, f;
set local role anon;
select throws_ok($$select private.check_pin('x')$$, '42501', null, 'anon: private.check_pin を呼べない');
select throws_ok($$select private.set_admin_pin('abcdefgh')$$, '42501', null, 'anon: private.set_admin_pin を呼べない');
select throws_ok($$select private.touch_event(gen_random_uuid(), false)$$, '42501', null, 'anon: private.touch_event を呼べない');
select throws_ok($$select private.name_issue('x', 20, 'player')$$, '42501', null, 'anon: private.name_issue を呼べない');
reset role;

-- ---------------------------------------------------------------- private.set_admin_pin
select throws_ok($$select private.set_admin_pin('short77')$$, '22023', 'PIN の長さは 8〜64 文字にしてください', '7文字は拒否（メッセージにPINを含まない）');
select throws_ok($$select private.set_admin_pin(null)$$, '22023', 'PIN の長さは 8〜64 文字にしてください', 'NULL は拒否');
select throws_ok($$select private.set_admin_pin(repeat('a', 65))$$, '22023', 'PIN の長さは 8〜64 文字にしてください', '65文字は拒否');
select throws_ok($$select private.set_admin_pin('abcdefg' || chr(9))$$, '22023', 'PIN に制御文字は使えません', '制御文字を含むPINは拒否');
select lives_ok($$select private.set_admin_pin('abcdefgh')$$, '8文字（下限）は受理');
select lives_ok($$select private.set_admin_pin(repeat('b', 64))$$, '64文字（上限）は受理');

-- 以降の検証用PIN（pgTAP内だけの仮の値）
select lives_ok($$select private.set_admin_pin('pgtap-Test-PIN-01')$$, '試験用PINを設定');
select is((select count(*) from private.admin_pin), 1::bigint, '何度設定しても行は1つだけ');
select alike((select pin_hash from private.admin_pin), '$2_$10$%', 'ハッシュは bcrypt（コスト10）');
select isnt((select pin_hash from private.admin_pin), 'pgtap-Test-PIN-01', 'PINの平文は保存されない');
update private.admin_pin set failed_count = 3, locked_until = now() + interval '30 seconds';
select lives_ok($$select private.set_admin_pin('pgtap-Test-PIN-01')$$, '再設定できる');
select is((select failed_count from private.admin_pin), 0::smallint, '再設定で失敗回数が0に戻る');
select is((select locked_until from private.admin_pin), null, '再設定でロックが解除される');

-- ---------------------------------------------------------------- private.check_pin
-- 正しいPIN・誤ったPIN
select is(private.check_pin('pgtap-Test-PIN-01'), null::jsonb, '正しいPINは NULL（成功）');
select is(private.check_pin('wrong-pin-0001'),
          '{"ok": false, "code": "PIN_INVALID", "remaining_attempts": 4}'::jsonb, '誤りは PIN_INVALID・残り4回');
select is((select failed_count from private.admin_pin), 1::smallint, '失敗回数が1になる');
select is(private.check_pin('wrong-pin-0002'),
          '{"ok": false, "code": "PIN_INVALID", "remaining_attempts": 3}'::jsonb, '2回目の誤りは残り3回');
select is(private.check_pin('wrong-pin-0003'),
          '{"ok": false, "code": "PIN_INVALID", "remaining_attempts": 2}'::jsonb, '3回目の誤りは残り2回');
select is(private.check_pin('wrong-pin-0004'),
          '{"ok": false, "code": "PIN_INVALID", "remaining_attempts": 1}'::jsonb, '4回目の誤りは残り1回');
select is((select failed_count from private.admin_pin), 4::smallint, '4回失敗した状態');
select is(private.check_pin('pgtap-Test-PIN-01'), null::jsonb, '4回失敗後でも正しいPINなら成功');
select is((select failed_count from private.admin_pin), 0::smallint, '成功で失敗回数が0に戻る');

-- 5回連続の失敗でロック
select is(private.check_pin('wrong-pin-0001')->>'code', 'PIN_INVALID', '1回目の誤り');
select is(private.check_pin('wrong-pin-0002')->>'code', 'PIN_INVALID', '2回目の誤り');
select is(private.check_pin('wrong-pin-0003')->>'code', 'PIN_INVALID', '3回目の誤り');
select is(private.check_pin('wrong-pin-0004')->>'code', 'PIN_INVALID', '4回目の誤り');
select is(private.check_pin('wrong-pin-0005'),
          '{"ok": false, "code": "LOCKED", "retry_after_seconds": 60}'::jsonb, '5回目の誤りでロック（60秒）');
select is((select failed_count from private.admin_pin), 0::smallint, 'ロック時に失敗回数は0に戻る');
select is((select locked_until from private.admin_pin), now() + interval '60 seconds', 'ロック解除時刻は60秒後');

-- ロック中は正しいPINでも拒否（残り秒は切り上げ）
update private.admin_pin set locked_until = now() + interval '30.5 seconds';
select is(private.check_pin('pgtap-Test-PIN-01'),
          '{"ok": false, "code": "LOCKED", "retry_after_seconds": 31}'::jsonb, 'ロック中は正しいPINでも LOCKED（30.5秒を切り上げて31秒）');
select is(private.check_pin('wrong-pin-0001')->>'code', 'LOCKED', 'ロック中の誤りも LOCKED');
select is((select failed_count from private.admin_pin), 0::smallint, 'ロック中の試行は失敗回数を増やさない');
select is((select locked_until from private.admin_pin), now() + interval '30.5 seconds', 'ロック中の試行はロックを延長しない');

-- 60秒経過後の復帰（locked_until を過去へ書き換えて再現）
update private.admin_pin set locked_until = now() - interval '1 second';
select is(private.check_pin('wrong-pin-0001'),
          '{"ok": false, "code": "PIN_INVALID", "remaining_attempts": 4}'::jsonb, 'ロック解除後の誤りは残り4回から数え直す');
update private.admin_pin set locked_until = now() - interval '1 second';
select is(private.check_pin('pgtap-Test-PIN-01'), null::jsonb, 'ロック解除後は正しいPINで成功');

-- NULL・空文字は検証失敗（失敗回数に数える）
update private.admin_pin set failed_count = 0, locked_until = null;
select is(private.check_pin(null)->>'code', 'PIN_INVALID', 'NULL の PIN は PIN_INVALID');
select is(private.check_pin('')->>'code', 'PIN_INVALID', '空文字の PIN は PIN_INVALID');
select is((select failed_count from private.admin_pin), 2::smallint, 'NULL・空文字も失敗回数に数える');

-- ハッシュは検証で変わらない（平文を保存しない）
select is((select pin_hash = extensions.crypt('pgtap-Test-PIN-01', pin_hash) from private.admin_pin), true, '検証を繰り返してもハッシュは同じPINを表す');

-- 行が無い場合（PIN未設定）
delete from private.admin_pin;
select is(private.check_pin('pgtap-Test-PIN-01'),
          '{"ok": false, "code": "PIN_NOT_SET"}'::jsonb, 'PIN未設定は PIN_NOT_SET');
select is(private.check_pin(null)->>'code', 'PIN_NOT_SET', '未設定で NULL を渡しても PIN_NOT_SET');
select lives_ok($$select private.set_admin_pin('pgtap-Test-PIN-01')$$, 'PINを設定し直す');
select is(private.check_pin('pgtap-Test-PIN-01'), null::jsonb, '設定後は成功する');

-- 連続試行を直列化するための行ロックを使っている（並列を実際に試すのは scripts/verify-db-concurrency.mjs）
select matches(pg_get_functiondef('private.check_pin(text)'::regprocedure), 'where id for update', 'check_pin は PIN 行を FOR UPDATE でロックする');

-- ---------------------------------------------------------------- private.touch_event
insert into public.events (id, name) values
  ('00000000-0000-4000-8000-0000000000e1', '試験A'),
  ('00000000-0000-4000-8000-0000000000e2', '試験B');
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
