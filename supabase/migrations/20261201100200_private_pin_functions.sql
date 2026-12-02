-- マイグレーション3: private_pin_functions
-- 設計: function-spec-supabase-schema-and-rpc.md 1〜4（private.check_pin / set_admin_pin / touch_event / name_issue）
--       infra-interface-design.md 1.4（PIN・失敗ロック）・2.3
-- 注意: テーブル private.admin_pin はマイグレーション1で作成済み（行は set_admin_pin が作る。PINをリポジトリに含めない）。
-- 注意: 関数は search_path='' で作り、拡張・スキーマは名前を明示する（関数ハイジャック対策）。
-- 注意: private スキーマの関数は anon・authenticated に実行権限を与えない（API非公開）。
--       運営RPC（SECURITY DEFINER、マイグレーション5）経由でのみ呼ばれる。

-- ---------------------------------------------------------------------
-- 4. private.name_issue: 名称の検証結果（問題コード）を返す。問題なしは NULL。
--    object-design-shared-logic-domain.md「共通の制約値」と同じ規則（二重防御）。
--    正規化（NFKC・空白畳み込み）はクライアントの責務。ここでは検証のみ行う。
--    禁止文字: 制御文字(Cc)・書式文字(Cf)・行区切り(Zl)・段落区切り(Zp)・<・>
--    （PostgreSQL の正規表現は Unicode カテゴリ指定を持たないため、該当範囲を列挙する。）
-- ---------------------------------------------------------------------
create function private.name_issue(p_text text, p_max int, p_kind text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  -- Cc: U+0001-001F（NULは文字列に入らない）・U+007F-009F / Zl: U+2028 / Zp: U+2029 / < >
  -- Cf: U+00AD・U+0600-0605・U+061C・U+06DD・U+070F・U+08E2・U+180E・U+200B-200F・U+202A-202E・
  --     U+2060-2064・U+2066-206F・U+FEFF・U+FFF9-FFFB・U+110BD・U+110CD・U+1D173-1D17A・U+E0001・U+E0020-E007F
  c_forbidden constant text :=
    '[\u0001-\u001F\u007F-\u009F\u00AD\u0600-\u0605\u061C\u06DD\u070F\u08E2\u180E\u200B-\u200F\u2028-\u202E\u2060-\u2064\u2066-\u206F\uFEFF\uFFF9-\uFFFB\U000110BD\U000110CD\U0001D173-\U0001D17A\U000E0001\U000E0020-\U000E007F<>]';
  c_separator constant text := '[・/,、]';
  c_reserved_word constant text := 'OPEN';
begin
  if p_text is null or btrim(p_text) = '' then
    return 'REQUIRED';
  end if;
  if char_length(p_text) > p_max then
    return 'TOO_LONG';
  end if;
  if p_text ~ c_forbidden then
    return 'INVALID_CHAR';
  end if;
  if p_kind = 'player' then
    if p_text ~ c_separator then
      return 'INVALID_CHAR';
    end if;
    if upper(normalize(btrim(p_text), nfkc)) = c_reserved_word then
      return 'RESERVED_WORD';
    end if;
  end if;
  return null;
end;
$$;

comment on function private.name_issue(text, int, text) is
  '名称の検証。p_kind は player / team / event。問題なしは NULL、あれば REQUIRED / TOO_LONG / INVALID_CHAR / RESERVED_WORD。';

-- ---------------------------------------------------------------------
-- 3. private.touch_event: イベントの版数（revision）と更新日時を進める（Realtime の通知源）。
-- ---------------------------------------------------------------------
create function private.touch_event(p_event_id uuid, p_matches_changed boolean)
returns void
language sql
set search_path = ''
as $$
  update public.events
     set revision = revision + 1,
         updated_at = now(),
         matches_updated_at = case when p_matches_changed then now() else matches_updated_at end
   where id = p_event_id;
$$;

comment on function private.touch_event(uuid, boolean) is
  'events.revision を+1し updated_at を更新する。p_matches_changed が真なら matches_updated_at も更新する。';

-- ---------------------------------------------------------------------
-- 2. private.set_admin_pin: 運営PINのハッシュを設定・変更する（SQL Editor で開発者が手動実行）。
--    PINもこの関数を呼ぶSQLもリポジトリに入れない。エラーメッセージにPINを含めない。
--    再設定で失敗回数とロックも解除する。bcrypt コスト10（検証1回 約0.1秒）。
-- ---------------------------------------------------------------------
create function private.set_admin_pin(p_pin text)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if p_pin is null or char_length(p_pin) not between 8 and 64 then
    raise exception 'PIN の長さは 8〜64 文字にしてください' using errcode = '22023';
  end if;
  if p_pin ~ '[\u0001-\u001F\u007F-\u009F]' then
    raise exception 'PIN に制御文字は使えません' using errcode = '22023';
  end if;

  insert into private.admin_pin (id, pin_hash, failed_count, locked_until, updated_at)
  values (true, extensions.crypt(p_pin, extensions.gen_salt('bf', 10)), 0, null, now())
  on conflict (id) do update
    set pin_hash = excluded.pin_hash,
        failed_count = 0,
        locked_until = null,
        updated_at = now();
end;
$$;

comment on function private.set_admin_pin(text) is
  '運営PINの設定・変更（8〜64文字）。SQL Editor で開発者が実行する。PINをリポジトリに含めない。';

-- ---------------------------------------------------------------------
-- 1. private.check_pin: PIN検証と総当たり対策。成功は NULL、失敗は失敗コードのエンベロープ。
--    失敗回数・ロックを更新するため、失敗時も例外を投げず戻り値で返す（例外だと更新が巻き戻る）。
--    設定値: 連続5回失敗で60秒ロック（system-requirements.md 4.1）。
-- ---------------------------------------------------------------------
create function private.check_pin(p_pin text)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  c_max_failures constant smallint := 5;
  c_lock_seconds constant int := 60;
  v_row private.admin_pin%rowtype;
  v_failed smallint;
begin
  -- 同時実行を直列化する（並列リクエストで失敗回数のカウントを回避されないようにする）
  select * into v_row from private.admin_pin where id for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'PIN_NOT_SET');
  end if;

  if v_row.locked_until is not null and v_row.locked_until > now() then
    return jsonb_build_object(
      'ok', false, 'code', 'LOCKED',
      'retry_after_seconds', ceil(extract(epoch from (v_row.locked_until - now())))::int);
  end if;

  -- NULL・空文字は検証失敗として扱う（NULL で結果が NULL になる性質を悪用させない）
  if v_row.pin_hash = extensions.crypt(coalesce(p_pin, ''), v_row.pin_hash) then
    update private.admin_pin set failed_count = 0, updated_at = now() where id;
    return null;
  end if;

  v_failed := v_row.failed_count + 1;
  if v_failed >= c_max_failures then
    update private.admin_pin
       set failed_count = 0,
           locked_until = now() + make_interval(secs => c_lock_seconds),
           updated_at = now()
     where id;
    return jsonb_build_object('ok', false, 'code', 'LOCKED', 'retry_after_seconds', c_lock_seconds);
  end if;

  update private.admin_pin set failed_count = v_failed, updated_at = now() where id;
  return jsonb_build_object(
    'ok', false, 'code', 'PIN_INVALID', 'remaining_attempts', c_max_failures - v_failed);
end;
$$;

comment on function private.check_pin(text) is
  'PIN検証。成功は NULL、失敗は PIN_INVALID / LOCKED / PIN_NOT_SET のエンベロープ。5回失敗で60秒ロック。';

-- ---------------------------------------------------------------------
-- 実行権限: private の関数は anon・authenticated・PUBLIC に付けない（API非公開）。
-- ---------------------------------------------------------------------
revoke all on function private.name_issue(text, int, text) from public, anon, authenticated;
revoke all on function private.touch_event(uuid, boolean) from public, anon, authenticated;
revoke all on function private.set_admin_pin(text) from public, anon, authenticated;
revoke all on function private.check_pin(text) from public, anon, authenticated;
