-- マイグレーション: team_mode（チーム制・トークン認可・開発者PIN・練習v2への切替。1ファイル・1トランザクション）
-- 設計: .aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign/delta-design-db-migration.md
-- 節: A 前提検査 / B teams / C private の表 / D 既存データの移行 / E private の関数 /
--     F 読み取り・ログイン RPC / G 運営 RPC / H 開発者 RPC / I 練習v2のテーブル / J 練習 RPC / K 末尾検査
-- 注意: 既存マイグレーションは編集しない。前進のみ（ダウンマイグレーションは作らない）。
-- 注意: 開発者PIN・運営PINの値はここにもリポジトリのどこにも書かない。
-- 注意: 関数は set search_path = '' で作り、拡張関数は extensions. で修飾する（M-5）。
-- 注意: RPC・引数・応答の名前に check:dist の禁止語（admin_pin・dev_pin・team_pin など）を含めない（private.* は対象外）。

begin;

-- =====================================================================
-- 節 A: 前提検査と移行前の保存（M-2・m-7）
--   破壊的な処理の前に検査する。例外のメッセージに行の内容を含めない。
-- =====================================================================
do $$
declare
  v_pin_rows bigint;
begin
  if exists (select 1 from public.practice_sessions) then
    raise exception '移行を中断しました: practice_sessions に行があります（人が判断してください）' using errcode = '55000';
  end if;

  select count(*) into v_pin_rows from private.admin_pin;
  if v_pin_rows > 1 then
    raise exception '移行を中断しました: 運営PINの行が2行以上あります' using errcode = '55000';
  end if;
  -- 既存データ（events に行がある）のときは、運営PINの行がちょうど1行であること。
  -- 空のDB（CI の db reset など）で運営PINが0行なら中断しない。
  if exists (select 1 from public.events) and v_pin_rows <> 1 then
    raise exception '移行を中断しました: 運営PINの行がちょうど1行ではありません' using errcode = '55000';
  end if;
end;
$$;

-- 移行前の件数・ハッシュを保存する（節 K が比較する。コミットで消える）。
create temp table _mig_before on commit drop as
select
  (select count(*) from public.events) as events_count,
  (select count(*) from public.roster_members) as roster_count,
  (select count(*) from public.matches) as matches_count,
  (select current_event_id from public.app_state where id) as current_event_id,
  (select pin_hash from private.admin_pin where id) as admin_pin_hash,
  (select count(*) from private.admin_pin) as admin_pin_rows;

-- =====================================================================
-- 節 B: teams（AC-003・106〜110）
--   チームIDは秘密ではないが、予約語（34語）と形式を DB でも検査する（二重防御。D-T02）。
--   予約語の一覧は src/domain/team/reserved-team-ids.ts と同じ（tests/domain/team/reserved-team-ids-migration.test.ts が一致を検証する）。
-- =====================================================================
create table public.teams (
  id           text primary key
                 check (id ~ '^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$')
                 check (id <> all (array[
                   -- reserved-team-ids:begin
                   'admin', 'administrator', 'dev', 'developer', 'api', 'app', 'www',
                   'login', 'logout', 'signin', 'signout', 'team', 'teams', 'new',
                   'index', 'public', 'private', 'static', 'assets', 'null', 'undefined',
                   'test', 'root', 'system', 'supabase', 'practice', 'match', 'event',
                   'events', 'help', 'status', 'docs', 'icons', 'vendor'
                   -- reserved-team-ids:end
                 ])),
  display_name text not null
                 check (char_length(btrim(display_name)) between 1 and 20),
  created_at   timestamptz not null default now()
);

comment on table public.teams is 'チーム。id は作成後に変更できない（トリガー）。直接の SELECT は不可（get_team 経由）。';

-- id の変更を拒否する（AC-109）。
create function private.teams_id_immutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.id is distinct from old.id then
    raise exception 'チームIDは変更できません' using errcode = '55000';
  end if;
  return new;
end;
$$;

create trigger teams_id_immutable
  before update on public.teams
  for each row execute function private.teams_id_immutable();

-- 直接の SELECT を許さない（M-4・m-3）。RLS 有効・ポリシーなし・権限なし。読み取りは SECURITY DEFINER の get_team だけ。
alter table public.teams enable row level security;
revoke all on table public.teams from public, anon, authenticated;

-- 既存データの帰属先（AC-006）。
insert into public.teams (id, display_name) values ('kpc-yokohama', 'KPC');

-- =====================================================================
-- 節 C: private の表（team_pin・dev_pin・admin_token）。team_pin の作成・列・RLS はここだけ（M-1）。
--   RLS 有効・ポリシーなし・権限なし（API 非公開）。
-- =====================================================================
create table private.team_pin (
  team_id      text primary key references public.teams (id) on delete cascade,
  pin_hash     text not null,
  failed_count smallint not null default 0,
  locked_until timestamptz,
  updated_at   timestamptz not null default now()
);

comment on table private.team_pin is 'チームごとの運営PINのbcryptハッシュと失敗ロック状態。API非公開。';

-- 開発者PIN（全体で1行）。マイグレーションは行を作らない（set_dev_pin_hash が作る）。
create table private.dev_pin (
  id           boolean primary key default true check (id),
  pin_hash     text not null,
  failed_count smallint not null default 0,
  locked_until timestamptz,
  updated_at   timestamptz not null default now()
);

comment on table private.dev_pin is '開発者PINのbcryptハッシュと失敗ロック状態。行は set_dev_pin_hash が作る。API非公開。';

-- 運営トークン（SHA-256 のハッシュだけを保存する。期限なし。ログアウト・PIN再設定・チーム削除で消える）。
create table private.admin_token (
  token_hash text primary key,
  team_id    text not null references public.teams (id) on delete cascade,
  created_at timestamptz not null default now()
);

create index admin_token_team_id_idx on private.admin_token (team_id);

comment on table private.admin_token is '運営トークンのSHA-256ハッシュ。API非公開。';

alter table private.team_pin    enable row level security;
alter table private.dev_pin     enable row level security;
alter table private.admin_token enable row level security;
revoke all on table private.team_pin    from public, anon, authenticated;
revoke all on table private.dev_pin     from public, anon, authenticated;
revoke all on table private.admin_token from public, anon, authenticated;

-- =====================================================================
-- 節 D: 既存データの移行（順序固定。AC-007〜010）
-- =====================================================================

-- D-1. events.team_id: null 許容で追加 → 既存の全イベントを kpc-yokohama へ → not null・外部キー・索引。
alter table public.events add column team_id text;
update public.events set team_id = 'kpc-yokohama';
alter table public.events alter column team_id set not null;
alter table public.events
  add constraint events_team_id_fkey foreign key (team_id) references public.teams (id) on delete cascade;
create index events_team_id_idx on public.events (team_id, created_at);

-- D-2. app_state の作り替え（チームごとに1行）。
create table public.app_state_v2 (
  team_id           text primary key references public.teams (id) on delete cascade,
  current_event_id  uuid references public.events (id) on delete set null,
  mode              text check (mode in ('practice', 'match')),
  revision          bigint not null default 1,
  practice_revision bigint not null default 1,
  updated_at        timestamptz not null default now()
);

comment on table public.app_state_v2 is 'チームごとの状態（現在イベント・表示モード・版数）。revision は交流戦、practice_revision は練習の変更通知源。';

-- 現在イベントが同じチームのイベントであることを保証する（チーム越えの選択を拒否）。
create function private.app_state_event_same_team()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.current_event_id is not null
     and not exists (
       select 1 from public.events e
        where e.id = new.current_event_id and e.team_id = new.team_id) then
    raise exception '現在のイベントが別のチームに属しています' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger app_state_event_same_team
  before insert or update of current_event_id, team_id on public.app_state_v2
  for each row execute function private.app_state_event_same_team();

-- 移行直後の kpc-yokohama の mode は 'match'（交流戦。公開ページが「まだ公開されていません」にならない。m-6）。
insert into public.app_state_v2 (team_id, current_event_id, mode, revision, practice_revision, updated_at)
select 'kpc-yokohama', current_event_id, 'match', revision, 1, now()
  from public.app_state
 where id;

drop table public.app_state;
alter table public.app_state_v2 rename to app_state;
alter table public.app_state rename constraint app_state_v2_pkey to app_state_pkey;

-- 公開の形は現行と同じ（RLS + SELECT ポリシー + SELECT の grant）。
alter table public.app_state enable row level security;
create policy app_state_select_all on public.app_state
  for select to anon, authenticated using (true);
revoke all on table public.app_state from public, anon, authenticated;
grant select on table public.app_state to anon, authenticated;

-- テーブルを作り直すと publication から外れるため、冪等に追加し直す（teams と練習のテーブルは入れない）。
do $$
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  if not exists (
    select 1 from pg_publication_tables
     where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'app_state'
  ) then
    alter publication supabase_realtime add table public.app_state;
  end if;
end;
$$;

-- D-3. 運営PINのハッシュを team_pin へ移送する（ハッシュのまま。平文を経由しない。AC-008）。
--      events が空で admin_pin が0行なら0行のまま何も作らない。
insert into private.team_pin (team_id, pin_hash, failed_count, locked_until)
select 'kpc-yokohama', pin_hash, failed_count, locked_until
  from private.admin_pin;

-- D-4. 旧物の削除。
drop function public.admin_verify_pin(text);
drop function private.check_pin(text);
drop function private.set_admin_pin(text);
drop table private.admin_pin;

-- =====================================================================
-- 節 E: private の関数（API 非公開。security definer ではなく呼び出し元の RPC が definer）
--   拡張関数は extensions. で修飾する（M-5）。
-- =====================================================================

-- E-1. トークンの検証。SHA-256 で admin_token を主キー検索し、team_id を返す（なければ NULL）。
--      トークンの更新・延長はしない（期限なし。AC-113）。
create function private.check_token(p_token text)
returns text
language sql
stable
set search_path = ''
as $$
  select t.team_id
    from private.admin_token t
   where t.token_hash = encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex');
$$;

comment on function private.check_token(text) is
  '運営トークンの検証。有効なら team_id、なければ NULL。';

-- E-2. チームの運営PIN検証と総当たり対策。成功は NULL、失敗はエンベロープ。
--      失敗回数の更新を残すため、失敗時も例外でなく戻り値で返す。連続5回の失敗で60秒ロック。
--      PIN の行がなくても bcrypt の計算を1回行い、応答時間を揃える（I-9）。
--      PIN_INVALID に remaining_attempts を含めない（存在するチームと存在しないチームで応答の形を同じにする。M-4）。
create function private.check_team_pin(p_team_id text, p_pin text)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  c_max_failures constant smallint := 5;
  c_lock_seconds constant int := 60;
  v_row private.team_pin%rowtype;
  v_failed smallint;
begin
  select * into v_row from private.team_pin where team_id = p_team_id for update;
  if not found then
    perform extensions.crypt(coalesce(p_pin, ''), extensions.gen_salt('bf', 10));
    return jsonb_build_object('ok', false, 'code', 'PIN_INVALID');
  end if;

  if v_row.locked_until is not null and v_row.locked_until > now() then
    return jsonb_build_object(
      'ok', false, 'code', 'LOCKED',
      'retry_after_seconds', ceil(extract(epoch from (v_row.locked_until - now())))::int);
  end if;

  -- NULL・空文字は検証失敗として扱う（NULL で結果が NULL になる性質を悪用させない）
  if v_row.pin_hash = extensions.crypt(coalesce(p_pin, ''), v_row.pin_hash) then
    update private.team_pin set failed_count = 0, updated_at = now() where team_id = p_team_id;
    return null;
  end if;

  v_failed := v_row.failed_count + 1;
  if v_failed >= c_max_failures then
    update private.team_pin
       set failed_count = 0,
           locked_until = now() + make_interval(secs => c_lock_seconds),
           updated_at = now()
     where team_id = p_team_id;
    return jsonb_build_object('ok', false, 'code', 'LOCKED', 'retry_after_seconds', c_lock_seconds);
  end if;

  update private.team_pin set failed_count = v_failed, updated_at = now() where team_id = p_team_id;
  return jsonb_build_object('ok', false, 'code', 'PIN_INVALID');
end;
$$;

comment on function private.check_team_pin(text, text) is
  'チームの運営PIN検証。成功は NULL、失敗は PIN_INVALID / LOCKED。5回失敗で60秒ロック。残り回数は返さない。';

-- E-3. 開発者PIN検証。同形。5回失敗で10分ロック。失敗時は残り回数を返さない。
create function private.check_dev_pin(p_pin text)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  c_max_failures constant smallint := 5;
  c_lock_seconds constant int := 600;
  v_row private.dev_pin%rowtype;
  v_failed smallint;
begin
  select * into v_row from private.dev_pin where id for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'DEV_PIN_NOT_SET');
  end if;

  if v_row.locked_until is not null and v_row.locked_until > now() then
    return jsonb_build_object(
      'ok', false, 'code', 'DEV_LOCKED',
      'retry_after_seconds', ceil(extract(epoch from (v_row.locked_until - now())))::int);
  end if;

  if v_row.pin_hash = extensions.crypt(coalesce(p_pin, ''), v_row.pin_hash) then
    update private.dev_pin set failed_count = 0, updated_at = now() where id;
    return null;
  end if;

  v_failed := v_row.failed_count + 1;
  if v_failed >= c_max_failures then
    update private.dev_pin
       set failed_count = 0,
           locked_until = now() + make_interval(secs => c_lock_seconds),
           updated_at = now()
     where id;
    return jsonb_build_object('ok', false, 'code', 'DEV_LOCKED', 'retry_after_seconds', c_lock_seconds);
  end if;

  update private.dev_pin set failed_count = v_failed, updated_at = now() where id;
  return jsonb_build_object('ok', false, 'code', 'DEV_PIN_INVALID');
end;
$$;

comment on function private.check_dev_pin(text) is
  '開発者PIN検証。成功は NULL、失敗は DEV_PIN_NOT_SET / DEV_PIN_INVALID / DEV_LOCKED。5回失敗で10分ロック。';

-- E-4. チームの運営PINを設定する（平文を受けて bcrypt 化。dev_create_team・dev_reset_operator_pin が呼ぶ）。
--      失敗回数・ロックをリセットする。例外のメッセージに PIN を含めない。
create function private.set_team_pin(p_team_id text, p_pin text)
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

  insert into private.team_pin (team_id, pin_hash, failed_count, locked_until, updated_at)
  values (p_team_id, extensions.crypt(p_pin, extensions.gen_salt('bf', 10)), 0, null, now())
  on conflict (team_id) do update
    set pin_hash = excluded.pin_hash,
        failed_count = 0,
        locked_until = null,
        updated_at = now();
end;
$$;

comment on function private.set_team_pin(text, text) is
  'チームの運営PINの設定・変更（8〜64文字）。失敗回数・ロックをリセットする。';

-- E-5. 運営PINのハッシュを直接設定する（SQL だけの再設定用。A8）。
--      bcrypt の形式（$2a$・$2y$）でなければ、値を含めずに例外にする。
--      トークンの削除は呼び出し側が行う（delta-design-release.md 7章）。
create function private.set_team_pin_hash(p_team_id text, p_hash text)
returns void
language plpgsql
set search_path = ''
as $fn$
begin
  if p_hash is null or p_hash !~ '^\$2[ay]\$(0[4-9]|[12][0-9]|3[01])\$[./A-Za-z0-9]{53}$' then
    raise exception 'ハッシュの形式が不正です' using errcode = '22023';
  end if;

  insert into private.team_pin (team_id, pin_hash, failed_count, locked_until, updated_at)
  values (p_team_id, p_hash, 0, null, now())
  on conflict (team_id) do update
    set pin_hash = excluded.pin_hash,
        failed_count = 0,
        locked_until = null,
        updated_at = now();
end;
$fn$;

comment on function private.set_team_pin_hash(text, text) is
  '運営PINのハッシュの直接設定（SQL Editor のみ）。平文は受け取らない。失敗回数・ロックをリセットする。';

-- E-6. 開発者PINのハッシュを設定する（平文を受け取らない。M-3）。ロックの復旧にも使える。
--      $2b$ は pgcrypto の crypt との互換が未確認のため受け付けない（スクリプトは $2a$ を出す）。
create function private.set_dev_pin_hash(p_hash text)
returns void
language plpgsql
set search_path = ''
as $fn$
begin
  if p_hash is null or p_hash !~ '^\$2[ay]\$(0[4-9]|[12][0-9]|3[01])\$[./A-Za-z0-9]{53}$' then
    raise exception 'ハッシュの形式が不正です' using errcode = '22023';
  end if;

  insert into private.dev_pin (id, pin_hash, failed_count, locked_until, updated_at)
  values (true, p_hash, 0, null, now())
  on conflict (id) do update
    set pin_hash = excluded.pin_hash,
        failed_count = 0,
        locked_until = null,
        updated_at = now();
end;
$fn$;

comment on function private.set_dev_pin_hash(text) is
  '開発者PINのハッシュの設定（SQL Editor のみ）。平文は受け取らない。失敗回数・ロックをリセットする。';

-- E-7. イベントがそのチームに属するか（チーム越えの検査の共通化）。
create function private.event_of_team(p_event_id uuid, p_team_id text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (select 1 from public.events e where e.id = p_event_id and e.team_id = p_team_id);
$$;

comment on function private.event_of_team(uuid, text) is 'イベントが指定チームに属するか。';

-- 実行権限: private の関数は anon・authenticated・PUBLIC に付けない（API 非公開）。
revoke all on function private.check_token(text) from public, anon, authenticated;
revoke all on function private.check_team_pin(text, text) from public, anon, authenticated;
revoke all on function private.check_dev_pin(text) from public, anon, authenticated;
revoke all on function private.set_team_pin(text, text) from public, anon, authenticated;
revoke all on function private.set_team_pin_hash(text, text) from public, anon, authenticated;
revoke all on function private.set_dev_pin_hash(text) from public, anon, authenticated;
revoke all on function private.event_of_team(uuid, text) from public, anon, authenticated;
revoke all on function private.teams_id_immutable() from public, anon, authenticated;
revoke all on function private.app_state_event_same_team() from public, anon, authenticated;

-- =====================================================================
-- 節 F: 読み取り・ログイン RPC（AC-011〜018・123・124・142）
--   旧署名は先に drop する（create or replace では別関数になり旧署名が公開のまま残るため）。
-- =====================================================================
drop function public.get_snapshot(uuid);

-- F-1. get_snapshot: チームごとの読み取り。イベントがそのチームに属さなければ event: null。
create function public.get_snapshot(p_team_id text, p_event_id uuid default null)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with current_state as (
    select a.current_event_id
      from public.app_state a
     where a.team_id = p_team_id
  ),
  target as (
    -- p_event_id が指定されればそのイベント、なければ現在イベント。別チームのイベント・該当なしは 0 行。
    select e.*
      from public.events e
     where e.team_id = p_team_id
       and e.id = coalesce(p_event_id, (select cs.current_event_id from current_state cs))
  )
  select jsonb_build_object(
    'api_version', 1,
    'team_id', p_team_id,
    'current_event_id', (select cs.current_event_id from current_state cs),
    'event', (
      select jsonb_build_object(
        'id', t.id,
        'name', t.name,
        'team1_name', t.team1_name,
        'team2_name', t.team2_name,
        'start_time', t.start_time,
        'match_minutes', t.match_minutes,
        'court_count', t.court_count,
        'current_round', t.current_round,
        'round_count', t.round_count,
        'revision', t.revision,
        'updated_at', t.updated_at,
        'matches_updated_at', t.matches_updated_at)
        from target t),
    'roster', jsonb_build_object(
      'team1', coalesce((
        select jsonb_agg(r.name order by r.position)
          from public.roster_members r
         where r.event_id in (select t.id from target t) and r.team = 1), '[]'::jsonb),
      'team2', coalesce((
        select jsonb_agg(r.name order by r.position)
          from public.roster_members r
         where r.event_id in (select t.id from target t) and r.team = 2), '[]'::jsonb),
      'members', coalesce((
        select jsonb_agg(r.name order by r.team, r.position)
          from public.roster_members r
         where r.event_id in (select t.id from target t)), '[]'::jsonb),
      'absent', coalesce((
        select jsonb_agg(jsonb_build_object('name', r.name, 'from_round', r.absent_from_round) order by r.team, r.position)
          from public.roster_members r
         where r.event_id in (select t.id from target t) and r.absent_from_round is not null), '[]'::jsonb)),
    'matches', coalesce((
      select jsonb_agg(
               jsonb_build_object(
                 'round', m.round,
                 'court', m.court,
                 'slots', jsonb_build_array(m.slot_p1a, m.slot_p1b, m.slot_p2a, m.slot_p2b))
               order by m.round, m.court)
        from public.matches m
       where m.event_id in (select t.id from target t)), '[]'::jsonb));
$$;

comment on function public.get_snapshot(text, uuid) is
  'チームごとの閲覧・運営の整合した読み取り。p_event_id が null なら現在イベント。別チームのイベントは event: null。';

-- F-2. get_team: チームの公開情報。teams に anon の権限がないため SECURITY DEFINER（M-4）。
--      引数の形式検査は行わない（不正な形式は存在しない扱いで team: null）。
create function public.get_team(p_team_id text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'ok', true,
    'team', (
      select jsonb_build_object(
               'id', t.id,
               'display_name', t.display_name,
               'mode', a.mode,
               'current_event_id', a.current_event_id,
               'revision', coalesce(a.revision, 1),
               'practice_revision', coalesce(a.practice_revision, 1))
        from public.teams t
        left join public.app_state a on a.team_id = t.id
       where t.id = p_team_id));
$$;

comment on function public.get_team(text) is
  'チームの存在確認と公開情報（id・表示名・モード・現在イベント・版数）。存在しなければ team: null。';

-- F-3. team_login: チームの運営ログイン。成功でトークンを発行する（保存は SHA-256 のハッシュだけ）。
--      チーム不存在も PIN 誤りも同じ形の PIN_INVALID を返す（remaining_attempts を含めない）。
create function public.team_login(p_team_id text, p_pin text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_team_id_pattern constant text := '^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$';
  v_result jsonb;
  v_token text;
  v_display_name text;
  v_mode text;
begin
  if p_team_id is null or p_team_id !~ c_team_id_pattern then
    return jsonb_build_object('ok', false, 'code', 'VALIDATION',
      'issues', jsonb_build_array(jsonb_build_object('field', 'teamId', 'code', 'INVALID_FORMAT')));
  end if;
  -- 長すぎる入力で bcrypt や検証を重くさせない（短い誤 PIN は PIN_INVALID として扱う）
  if p_pin is null or char_length(p_pin) not between 1 and 64 then
    return jsonb_build_object('ok', false, 'code', 'VALIDATION',
      'issues', jsonb_build_array(jsonb_build_object('field', 'pin', 'code', 'INVALID_FORMAT')));
  end if;

  v_result := private.check_team_pin(p_team_id, p_pin);
  if v_result is not null then
    return v_result;
  end if;

  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  insert into private.admin_token (token_hash, team_id)
  values (encode(extensions.digest(v_token, 'sha256'), 'hex'), p_team_id);

  select t.display_name into v_display_name from public.teams t where t.id = p_team_id;
  select a.mode into v_mode from public.app_state a where a.team_id = p_team_id;

  return jsonb_build_object('ok', true, 'token', v_token, 'team_id', p_team_id,
    'display_name', v_display_name, 'mode', v_mode);
end;
$$;

-- F-4. team_logout: トークンを削除する。なくても成功（冪等）。
create function public.team_logout(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from private.admin_token
   where token_hash = encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex');
  return jsonb_build_object('ok', true);
end;
$$;

-- =====================================================================
-- 節 G: 運営 RPC（p_pin → p_token。AC-019〜、チーム分離）
--   先頭で check_token、event_id を受ける RPC は events.team_id = トークンのチームを検査（不一致は NOT_FOUND）。
--   ロック順序: events 行 → app_state 行（admin_set_mode は app_state 行のみ）。
-- =====================================================================
-- 旧署名の drop（新署名は引数の型が同じなので、先に drop しないと作れない）。I-2 の4本はここで drop のみ。
drop function public.admin_create_event(text, uuid, text);
drop function public.admin_set_current_event(text, uuid);
drop function public.admin_update_event_settings(text, uuid, text, text, text, text, int, int);
drop function public.admin_replace_roster(text, uuid, text[], text[]);
drop function public.admin_set_current_round(text, uuid, int);
drop function public.admin_replace_match_table(text, uuid, jsonb);
drop function public.admin_rename_slot(text, uuid, int, text, int, text);
drop function public.admin_open_slot(text, uuid, int, text, int);
drop function public.admin_assign_rest_player(text, uuid, int, text, int, text);
drop function public.admin_import_match_table(text, uuid, jsonb, jsonb);
drop function public.admin_open_slot_from_round(text, uuid, int, text, int);
drop function public.admin_restore_open_slots(text, uuid, text, jsonb, int);
drop function public.admin_rename_member(text, uuid, int, text, int, text, text);
drop function public.admin_restore_rename_member(text, uuid, text, text, jsonb, text, int, boolean, int);

-- G-1. admin_create_event: 同じ event_id の再送は何もせず成功。別チームの同 ID は NOT_FOUND。
create function public.admin_create_event(p_token text, p_event_id uuid, p_name text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_team text;
  v_issue text;
begin
  v_team := private.check_token(p_token);
  if v_team is null then
    return jsonb_build_object('ok', false, 'code', 'TOKEN_INVALID');
  end if;

  if p_event_id is null then
    raise exception 'p_event_id は必須です' using errcode = '22004';
  end if;
  v_issue := private.name_issue(p_name, 40, 'event');
  if v_issue is not null then
    return jsonb_build_object('ok', false, 'code', 'VALIDATION',
      'issues', jsonb_build_array(jsonb_build_object('field', 'eventName', 'code', v_issue)));
  end if;

  insert into public.events (id, name, team_id) values (p_event_id, p_name, v_team)
  on conflict (id) do nothing;
  if not private.event_of_team(p_event_id, v_team) then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
  end if;
  return jsonb_build_object('ok', true, 'event_id', p_event_id);
end;
$$;

-- G-2. admin_set_current_event: チームの現在イベントを選択する（通知源は app_state.revision）。
create function public.admin_set_current_event(p_token text, p_event_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_team text;
begin
  v_team := private.check_token(p_token);
  if v_team is null then
    return jsonb_build_object('ok', false, 'code', 'TOKEN_INVALID');
  end if;

  perform 1 from public.events where id = p_event_id and team_id = v_team for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
  end if;

  update public.app_state
     set current_event_id = p_event_id,
         revision = revision + 1,
         updated_at = now()
   where team_id = v_team;
  return jsonb_build_object('ok', true);
end;
$$;

-- G-3. admin_set_mode: 表示モードの設定。同値の再送は何もせず成功（AC-123）。
create function public.admin_set_mode(p_token text, p_mode text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_team text;
  v_current text;
begin
  v_team := private.check_token(p_token);
  if v_team is null then
    return jsonb_build_object('ok', false, 'code', 'TOKEN_INVALID');
  end if;
  if p_mode is null or p_mode not in ('practice', 'match') then
    return jsonb_build_object('ok', false, 'code', 'VALIDATION',
      'issues', jsonb_build_array(jsonb_build_object('field', 'mode', 'code', 'INVALID_FORMAT')));
  end if;

  select a.mode into v_current from public.app_state a where a.team_id = v_team for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
  end if;
  if v_current is not distinct from p_mode then
    return jsonb_build_object('ok', true, 'mode', p_mode);
  end if;

  update public.app_state
     set mode = p_mode, revision = revision + 1, updated_at = now()
   where team_id = v_team;
  return jsonb_build_object('ok', true, 'mode', p_mode);
end;
$$;

-- G-4. 既存の運営 RPC（本文は現行の定義のまま、認可を p_token・チーム検査に置き換えたもの）。

create function public.admin_update_event_settings(
  p_token text, p_event_id uuid, p_name text, p_team1_name text, p_team2_name text,
  p_start_time text, p_match_minutes int, p_court_count int)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_start_time_pattern constant text := '^([01][0-9]|2[0-3]):[0-5][0-9]$';
  v_team text;
  v_issues jsonb := '[]'::jsonb;
  v_issue text;
  v_highest_court text;
begin
  v_team := private.check_token(p_token);
  if v_team is null then
    return jsonb_build_object('ok', false, 'code', 'TOKEN_INVALID');
  end if;

  perform 1 from public.events where id = p_event_id and team_id = v_team for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
  end if;

  v_issue := private.name_issue(p_name, 40, 'event');
  if v_issue is not null then
    v_issues := v_issues || jsonb_build_object('field', 'eventName', 'code', v_issue);
  end if;
  v_issue := private.name_issue(p_team1_name, 20, 'team');
  if v_issue is not null then
    v_issues := v_issues || jsonb_build_object('field', 'team1Name', 'code', v_issue);
  end if;
  v_issue := private.name_issue(p_team2_name, 20, 'team');
  if v_issue is not null then
    v_issues := v_issues || jsonb_build_object('field', 'team2Name', 'code', v_issue);
  end if;

  if p_start_time is null or btrim(p_start_time) = '' then
    v_issues := v_issues || jsonb_build_object('field', 'startTime', 'code', 'REQUIRED');
  elsif p_start_time !~ c_start_time_pattern then
    v_issues := v_issues || jsonb_build_object('field', 'startTime', 'code', 'INVALID_FORMAT');
  end if;

  if p_match_minutes is null then
    v_issues := v_issues || jsonb_build_object('field', 'matchMinutes', 'code', 'REQUIRED');
  elsif p_match_minutes not between 1 and 60 then
    v_issues := v_issues || jsonb_build_object('field', 'matchMinutes', 'code', 'OUT_OF_RANGE',
      'params', jsonb_build_object('min', 1, 'max', 60));
  end if;

  if p_court_count is null then
    v_issues := v_issues || jsonb_build_object('field', 'courtCount', 'code', 'REQUIRED');
  elsif p_court_count not between 1 and 6 then
    v_issues := v_issues || jsonb_build_object('field', 'courtCount', 'code', 'OUT_OF_RANGE',
      'params', jsonb_build_object('min', 1, 'max', 6));
  end if;

  if jsonb_array_length(v_issues) > 0 then
    return jsonb_build_object('ok', false, 'code', 'VALIDATION', 'issues', v_issues);
  end if;

  -- 試合表で使用中のコートが、新しいコート数に収まらない場合は拒否する
  select max(m.court) into v_highest_court from public.matches m where m.event_id = p_event_id;
  if v_highest_court is not null and ascii(v_highest_court) > 64 + p_court_count then
    return jsonb_build_object('ok', false, 'code', 'COURT_IN_USE', 'highest_used_court', v_highest_court);
  end if;

  update public.events
     set name = p_name,
         team1_name = p_team1_name,
         team2_name = p_team2_name,
         start_time = p_start_time::time,
         match_minutes = p_match_minutes,
         court_count = p_court_count
   where id = p_event_id;
  perform private.touch_event(p_event_id, false);
  return jsonb_build_object('ok', true);
end;
$$;

create function public.admin_set_current_round(p_token text, p_event_id uuid, p_round int)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_team text;
  v_round_count smallint;
begin
  v_team := private.check_token(p_token);
  if v_team is null then
    return jsonb_build_object('ok', false, 'code', 'TOKEN_INVALID');
  end if;

  select e.round_count into v_round_count from public.events e where e.id = p_event_id and e.team_id = v_team for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
  end if;
  if p_round is null or p_round < 0 or p_round > v_round_count then
    return jsonb_build_object('ok', false, 'code', 'ROUND_OUT_OF_RANGE', 'round_count', v_round_count);
  end if;

  update public.events set current_round = p_round where id = p_event_id;
  perform private.touch_event(p_event_id, false);
  return jsonb_build_object('ok', true);
end;
$$;

create function public.admin_import_match_table(
  p_token text, p_event_id uuid, p_matches jsonb, p_roster jsonb default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_max_members constant int := 100;
  c_team_capacity constant int := 50;
  c_max_issues constant int := 50;
  v_team text;
  v_event public.events%rowtype;
  v_issues jsonb;
  v_members text[];
  v_absent jsonb := '[]'::jsonb;
  v_member jsonb;
  v_absent_item jsonb;
  v_index int;
  v_issue text;
  v_names text[] := array[]::text[];
  v_absent_names text[] := array[]::text[];
  v_name text;
  v_valid boolean;
  v_max_round int;
begin
  v_team := private.check_token(p_token);
  if v_team is null then
    return jsonb_build_object('ok', false, 'code', 'TOKEN_INVALID');
  end if;

  select * into v_event from public.events where id = p_event_id and team_id = v_team for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
  end if;

  -- 試合表の検証（失敗しても何も書かない）
  v_issues := private.match_table_issues(p_matches, v_event.court_count);
  if jsonb_array_length(v_issues) > 0 then
    return jsonb_build_object('ok', false, 'code', 'VALIDATION', 'issues', v_issues);
  end if;

  v_issues := '[]'::jsonb;
  if p_roster is null or jsonb_typeof(p_roster) = 'null' then
    -- 指定なし: 試合表から名簿を作る
    v_members := private.roster_names_of_matches(p_matches);
    if coalesce(array_length(v_members, 1), 0) > c_max_members then
      return jsonb_build_object('ok', false, 'code', 'VALIDATION', 'issues', jsonb_build_array(
        jsonb_build_object('field', 'roster', 'code', 'TOO_LONG',
          'params', jsonb_build_object('max', c_max_members, 'count', array_length(v_members, 1)))));
    end if;
  else
    -- 指定あり: 形式を検証する（空の members も指定扱い）
    if jsonb_typeof(p_roster) <> 'object'
       or coalesce(jsonb_typeof(p_roster -> 'members'), '') <> 'array'
       or coalesce(jsonb_typeof(p_roster -> 'absent'), 'null') not in ('array', 'null') then
      return jsonb_build_object('ok', false, 'code', 'VALIDATION', 'issues', jsonb_build_array(
        jsonb_build_object('field', 'roster', 'code', 'INVALID_FORMAT')));
    end if;
    -- 人数超過は名前を1件ずつ検証しない（巨大な入力で処理を重くさせない）
    if jsonb_array_length(p_roster -> 'members') > c_max_members then
      return jsonb_build_object('ok', false, 'code', 'VALIDATION', 'issues', jsonb_build_array(
        jsonb_build_object('field', 'roster', 'code', 'TOO_LONG',
          'params', jsonb_build_object('max', c_max_members, 'count', jsonb_array_length(p_roster -> 'members')))));
    end if;
    -- plpgsql の IF は最初の THEN で式を終えるため、CASE 式は括弧で囲む
    if (case when jsonb_typeof(p_roster -> 'absent') = 'array'
             then jsonb_array_length(p_roster -> 'absent') > c_max_members else false end) then
      return jsonb_build_object('ok', false, 'code', 'VALIDATION', 'issues', jsonb_build_array(
        jsonb_build_object('field', 'roster', 'code', 'INVALID_FORMAT')));
    end if;

    for v_member, v_index in
      select m.item, (m.pos - 1)::int from jsonb_array_elements(p_roster -> 'members') with ordinality as m(item, pos)
    loop
      if jsonb_typeof(v_member) <> 'string' then
        v_issues := v_issues || jsonb_build_object('field', 'roster', 'code', 'INVALID_FORMAT',
          'params', jsonb_build_object('index', v_index));
        continue;
      end if;
      v_name := v_member #>> '{}';
      v_issue := private.name_issue(v_name, 20, 'player');
      if v_issue is not null then
        v_issues := v_issues || jsonb_build_object('field', 'roster', 'code', v_issue,
          'params', jsonb_build_object('index', v_index));
      elsif v_name = any (v_names) then
        v_issues := v_issues || jsonb_build_object('field', 'roster', 'code', 'DUPLICATE',
          'params', jsonb_build_object('name', v_name));
      else
        v_names := v_names || v_name;
      end if;
      exit when jsonb_array_length(v_issues) >= c_max_issues;
    end loop;

    if jsonb_typeof(p_roster -> 'absent') = 'array' then
      for v_absent_item in select a.item from jsonb_array_elements(p_roster -> 'absent') as a(item) loop
        exit when jsonb_array_length(v_issues) >= c_max_issues;
        -- CASE は上から順に評価するため、数値への変換は形式の確認の後にだけ行われる
        v_valid := case
          when jsonb_typeof(v_absent_item) is distinct from 'object' then false
          when jsonb_typeof(v_absent_item -> 'name') is distinct from 'string' then false
          when jsonb_typeof(v_absent_item -> 'from_round') is distinct from 'number' then false
          when (v_absent_item ->> 'from_round') !~ '^[0-9]{1,4}$' then false
          when (v_absent_item ->> 'from_round')::int not between 1 and 30 then false
          when not ((v_absent_item ->> 'name') = any (v_names)) then false
          else true
        end;
        if not v_valid then
          v_issues := v_issues || jsonb_build_object('field', 'roster', 'code', 'INVALID_FORMAT');
        elsif (v_absent_item ->> 'name') = any (v_absent_names) then
          v_issues := v_issues || jsonb_build_object('field', 'roster', 'code', 'DUPLICATE',
            'params', jsonb_build_object('name', v_absent_item ->> 'name'));
        else
          v_absent_names := v_absent_names || (v_absent_item ->> 'name');
          v_absent := v_absent || jsonb_build_object('name', v_absent_item ->> 'name',
                                                     'from_round', (v_absent_item ->> 'from_round')::int);
        end if;
      end loop;
    end if;

    if jsonb_array_length(v_issues) > 0 then
      return jsonb_build_object('ok', false, 'code', 'VALIDATION', 'issues', v_issues);
    end if;
    v_members := v_names;
  end if;

  -- 書き込み（同一トランザクション）: 試合表 → イベントの集計 → 名簿
  delete from public.matches where event_id = p_event_id;
  insert into public.matches (event_id, round, court, slot_p1a, slot_p1b, slot_p2a, slot_p2b)
    select p_event_id,
           (e ->> 'round')::smallint,
           e ->> 'court',
           case jsonb_typeof(e -> 'slots' -> 0) when 'string' then e -> 'slots' ->> 0 end,
           case jsonb_typeof(e -> 'slots' -> 1) when 'string' then e -> 'slots' ->> 1 end,
           case jsonb_typeof(e -> 'slots' -> 2) when 'string' then e -> 'slots' ->> 2 end,
           case jsonb_typeof(e -> 'slots' -> 3) when 'string' then e -> 'slots' ->> 3 end
      from jsonb_array_elements(p_matches) as e;

  select max((e ->> 'round')::int) into v_max_round from jsonb_array_elements(p_matches) as e;
  -- 現在ラウンドが新しい最大ラウンドを超える場合は「未開始（0）」に戻す

  delete from public.roster_members where event_id = p_event_id;
  insert into public.roster_members (event_id, team, position, name, absent_from_round)
    select p_event_id,
           (1 + (t.o - 1) / c_team_capacity)::smallint,
           ((t.o - 1) % c_team_capacity)::smallint,
           t.n,
           (select (a.item ->> 'from_round')::smallint
              from jsonb_array_elements(v_absent) as a(item)
             where a.item ->> 'name' = t.n)
      from unnest(coalesce(v_members, array[]::text[])) with ordinality as t(n, o);

  -- 通知を1件にするため、ラウンド数・現在ラウンドの更新と版数の更新（touch_event と同じ内容）を1回の UPDATE にまとめる
  update public.events
     set round_count = v_max_round,
         current_round = case when current_round > v_max_round then 0 else current_round end,
         revision = revision + 1,
         updated_at = now(),
         matches_updated_at = now()
   where id = p_event_id;
  return jsonb_build_object('ok', true, 'round_count', v_max_round,
    'current_round_reset', v_event.current_round > v_max_round,
    'roster_count', coalesce(array_length(v_members, 1), 0));
end;
$$;

create function public.admin_open_slot_from_round(
  p_token text, p_event_id uuid, p_round int, p_court text, p_position int)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_team text;
  v_match public.matches%rowtype;
  v_name text;
  v_previous smallint;
  v_slots jsonb;
begin
  v_team := private.check_token(p_token);
  if v_team is null then
    return jsonb_build_object('ok', false, 'code', 'TOKEN_INVALID');
  end if;

  perform 1 from public.events where id = p_event_id and team_id = v_team for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
  end if;
  if p_position is null or p_position not between 0 and 3 then
    return jsonb_build_object('ok', false, 'code', 'VALIDATION', 'issues', jsonb_build_array(
      jsonb_build_object('field', 'position', 'code', 'OUT_OF_RANGE', 'params', jsonb_build_object('min', 0, 'max', 3))));
  end if;

  select * into v_match from public.matches
   where event_id = p_event_id and round = p_round and court = p_court;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
  end if;

  v_name := case p_position
    when 0 then v_match.slot_p1a when 1 then v_match.slot_p1b
    when 2 then v_match.slot_p2a else v_match.slot_p2b end;
  if v_name is null then
    return jsonb_build_object('ok', true, 'name', null, 'slots', '[]'::jsonb, 'previous_absent_from_round', null);
  end if;

  -- 名簿に無い名前（旧名簿）なら行が無く、v_previous は NULL のまま
  select r.absent_from_round into v_previous
    from public.roster_members r where r.event_id = p_event_id and r.name = v_name;

  -- 変更する枠（起点を含む。起点のラウンド以降で、名前が v_name と等しい枠だけ）を、更新の前に集める
  select coalesce(jsonb_agg(jsonb_build_object('round', c.round, 'court', c.court, 'position', c.pos)
                            order by c.round, c.court, c.pos), '[]'::jsonb)
    into v_slots
    from (
      select m.round, m.court, s.pos
        from public.matches m
       cross join lateral (values (0, m.slot_p1a), (1, m.slot_p1b), (2, m.slot_p2a), (3, m.slot_p2b)) as s(pos, slot_name)
       where m.event_id = p_event_id and m.round >= p_round and s.slot_name = v_name
    ) c;

  update public.matches m
     set slot_p1a = case when m.slot_p1a = v_name then null else m.slot_p1a end,
         slot_p1b = case when m.slot_p1b = v_name then null else m.slot_p1b end,
         slot_p2a = case when m.slot_p2a = v_name then null else m.slot_p2a end,
         slot_p2b = case when m.slot_p2b = v_name then null else m.slot_p2b end
   where m.event_id = p_event_id and m.round >= p_round
     and v_name in (m.slot_p1a, m.slot_p1b, m.slot_p2a, m.slot_p2b);

  update public.roster_members r
     set absent_from_round = least(coalesce(v_previous::int, p_round), p_round)::smallint
   where r.event_id = p_event_id and r.name = v_name;

  perform private.touch_event(p_event_id, true);
  return jsonb_build_object('ok', true, 'name', v_name, 'slots', v_slots, 'previous_absent_from_round', v_previous);
end;
$$;

create function public.admin_restore_open_slots(
  p_token text, p_event_id uuid, p_name text, p_slots jsonb, p_previous_absent_from_round int)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_max_slots constant int := 720;
  c_max_issues constant int := 50;
  v_team text;
  v_issues jsonb := '[]'::jsonb;
  v_issue text;
  v_item jsonb;
  v_index int;
  v_valid boolean;
  v_round int;
  v_court text;
  v_position int;
  v_match public.matches%rowtype;
  v_current text;
  v_restored int := 0;
  v_skipped int := 0;
begin
  v_team := private.check_token(p_token);
  if v_team is null then
    return jsonb_build_object('ok', false, 'code', 'TOKEN_INVALID');
  end if;

  perform 1 from public.events where id = p_event_id and team_id = v_team for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
  end if;

  -- 引数の検証
  v_issue := private.name_issue(p_name, 20, 'player');
  if v_issue is not null then
    v_issues := v_issues || jsonb_build_object('field', 'name', 'code', v_issue);
  end if;
  if p_slots is null or jsonb_typeof(p_slots) <> 'array' then
    v_issues := v_issues || jsonb_build_object('field', 'slots', 'code', 'INVALID_FORMAT');
  elsif jsonb_array_length(p_slots) > c_max_slots then
    v_issues := v_issues || jsonb_build_object('field', 'slots', 'code', 'TOO_LONG',
      'params', jsonb_build_object('max', c_max_slots));
  else
    for v_item, v_index in
      select s.item, (s.pos - 1)::int from jsonb_array_elements(p_slots) with ordinality as s(item, pos)
    loop
      exit when jsonb_array_length(v_issues) >= c_max_issues;
      -- CASE は上から順に評価するため、数値への変換は形式の確認の後にだけ行われる
      v_valid := case
        when jsonb_typeof(v_item) is distinct from 'object' then false
        when jsonb_typeof(v_item -> 'round') is distinct from 'number' then false
        when (v_item ->> 'round') !~ '^[0-9]{1,4}$' then false
        when (v_item ->> 'round')::int not between 1 and 30 then false
        when jsonb_typeof(v_item -> 'court') is distinct from 'string' then false
        when (v_item ->> 'court') !~ '^[A-F]$' then false
        when jsonb_typeof(v_item -> 'position') is distinct from 'number' then false
        when (v_item ->> 'position') !~ '^[0-3]$' then false
        else true
      end;
      if not v_valid then
        v_issues := v_issues || jsonb_build_object('field', 'slots', 'code', 'INVALID_FORMAT',
          'params', jsonb_build_object('index', v_index));
      end if;
    end loop;
  end if;
  if p_previous_absent_from_round is not null and p_previous_absent_from_round not between 1 and 30 then
    v_issues := v_issues || jsonb_build_object('field', 'previousAbsentFromRound', 'code', 'OUT_OF_RANGE',
      'params', jsonb_build_object('min', 1, 'max', 30));
  end if;
  if jsonb_array_length(v_issues) > 0 then
    return jsonb_build_object('ok', false, 'code', 'VALIDATION', 'issues', v_issues);
  end if;

  -- 枠ごとに戻す（OPEN の枠だけ。他の操作で埋まった枠は上書きしない）
  for v_item in select s.item from jsonb_array_elements(p_slots) as s(item) loop
    v_round := (v_item ->> 'round')::int;
    v_court := v_item ->> 'court';
    v_position := (v_item ->> 'position')::int;
    select * into v_match from public.matches
     where event_id = p_event_id and round = v_round and court = v_court for update;
    if not found then
      v_skipped := v_skipped + 1;
      continue;
    end if;
    v_current := case v_position
      when 0 then v_match.slot_p1a when 1 then v_match.slot_p1b
      when 2 then v_match.slot_p2a else v_match.slot_p2b end;
    if v_current is null then
      update public.matches
         set slot_p1a = case when v_position = 0 then p_name else slot_p1a end,
             slot_p1b = case when v_position = 1 then p_name else slot_p1b end,
             slot_p2a = case when v_position = 2 then p_name else slot_p2a end,
             slot_p2b = case when v_position = 3 then p_name else slot_p2b end
       where event_id = p_event_id and round = v_round and court = v_court;
      v_restored := v_restored + 1;
    elsif v_current = p_name then
      v_restored := v_restored + 1;
    else
      v_skipped := v_skipped + 1;
    end if;
  end loop;

  update public.roster_members
     set absent_from_round = p_previous_absent_from_round::smallint
   where event_id = p_event_id and name = p_name;

  perform private.touch_event(p_event_id, true);
  return jsonb_build_object('ok', true, 'restored_count', v_restored, 'skipped_count', v_skipped);
end;
$$;

create function public.admin_assign_rest_player(
  p_token text, p_event_id uuid, p_round int, p_court text, p_position int, p_name text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_team text;
  v_issue text;
  v_match public.matches%rowtype;
  v_current text;
begin
  v_team := private.check_token(p_token);
  if v_team is null then
    return jsonb_build_object('ok', false, 'code', 'TOKEN_INVALID');
  end if;

  perform 1 from public.events where id = p_event_id and team_id = v_team for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
  end if;
  if p_position is null or p_position not between 0 and 3 then
    return jsonb_build_object('ok', false, 'code', 'VALIDATION', 'issues', jsonb_build_array(
      jsonb_build_object('field', 'position', 'code', 'OUT_OF_RANGE', 'params', jsonb_build_object('min', 0, 'max', 3))));
  end if;
  v_issue := private.name_issue(p_name, 20, 'player');
  if v_issue is not null then
    return jsonb_build_object('ok', false, 'code', 'VALIDATION',
      'issues', jsonb_build_array(jsonb_build_object('field', 'name', 'code', v_issue)));
  end if;

  select * into v_match from public.matches
   where event_id = p_event_id and round = p_round and court = p_court for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
  end if;

  v_current := case p_position
    when 0 then v_match.slot_p1a when 1 then v_match.slot_p1b
    when 2 then v_match.slot_p2a else v_match.slot_p2b end;
  if v_current = p_name then
    return jsonb_build_object('ok', true);
  end if;
  if v_current is not null then
    return jsonb_build_object('ok', false, 'code', 'SLOT_NOT_OPEN');
  end if;

  if not exists (select 1 from public.roster_members r where r.event_id = p_event_id and r.name = p_name)
     or exists (select 1 from public.roster_members r
                 where r.event_id = p_event_id and r.name = p_name
                   and r.absent_from_round is not null and r.absent_from_round <= p_round)
     or exists (select 1 from public.matches m
                 where m.event_id = p_event_id and m.round = p_round
                   and p_name in (m.slot_p1a, m.slot_p1b, m.slot_p2a, m.slot_p2b)) then
    return jsonb_build_object('ok', false, 'code', 'NOT_REST_PLAYER');
  end if;

  update public.matches
     set slot_p1a = case when p_position = 0 then p_name else slot_p1a end,
         slot_p1b = case when p_position = 1 then p_name else slot_p1b end,
         slot_p2a = case when p_position = 2 then p_name else slot_p2a end,
         slot_p2b = case when p_position = 3 then p_name else slot_p2b end
   where event_id = p_event_id and round = p_round and court = p_court;
  perform private.touch_event(p_event_id, true);
  return jsonb_build_object('ok', true);
end;
$$;

create function public.admin_rename_member(
  p_token text, p_event_id uuid, p_round int, p_court text, p_position int, p_name text, p_scope text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_max_members constant int := 100;
  v_team text;
  v_issue text;
  v_match public.matches%rowtype;
  v_old text;
  v_scope text;
  v_slots jsonb;
  v_rounds int[];
  v_conflict_rounds jsonb;
  v_absent_from smallint;
  v_members jsonb;
  v_new_members jsonb;
  v_count int;
  v_old_index int;
  v_previous smallint;
  v_add boolean := false;
  v_remove boolean := false;
  v_record_absent boolean := false;
  v_item jsonb;
begin
  v_team := private.check_token(p_token);
  if v_team is null then
    return jsonb_build_object('ok', false, 'code', 'TOKEN_INVALID');
  end if;

  perform 1 from public.events where id = p_event_id and team_id = v_team for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
  end if;

  if p_scope is null or p_scope not in ('SLOT', 'FROM_ROUND', 'ALL') then
    return jsonb_build_object('ok', false, 'code', 'VALIDATION', 'issues', jsonb_build_array(
      jsonb_build_object('field', 'scope', 'code', 'INVALID_FORMAT')));
  end if;
  if p_position is null or p_position not between 0 and 3 then
    return jsonb_build_object('ok', false, 'code', 'VALIDATION', 'issues', jsonb_build_array(
      jsonb_build_object('field', 'position', 'code', 'OUT_OF_RANGE', 'params', jsonb_build_object('min', 0, 'max', 3))));
  end if;
  v_issue := private.name_issue(p_name, 20, 'player');
  if v_issue is not null then
    return jsonb_build_object('ok', false, 'code', 'VALIDATION',
      'issues', jsonb_build_array(jsonb_build_object('field', 'name', 'code', v_issue)));
  end if;

  select * into v_match from public.matches
   where event_id = p_event_id and round = p_round and court = p_court;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
  end if;

  v_old := case p_position
    when 0 then v_match.slot_p1a when 1 then v_match.slot_p1b
    when 2 then v_match.slot_p2a else v_match.slot_p2b end;

  -- 変更なし（再送・他端末が先に同じ変更を済ませた）: 何も書かず revision も進めない
  if v_old = p_name then
    return jsonb_build_object('ok', true, 'name', null, 'new_name', p_name, 'scope', p_scope, 'slots', '[]'::jsonb,
      'previous_absent_from_round', null, 'roster_added', false, 'roster_removed_index', null, 'absent_recorded', false);
  end if;

  v_scope := case when v_old is null then 'SLOT' else p_scope end;

  -- 変更する枠（起点を含む。ラウンド・コート・位置の昇順）を、更新の前に集める（取り消しの元データ）
  select coalesce(jsonb_agg(jsonb_build_object('round', c.round, 'court', c.court, 'position', c.pos)
                            order by c.round, c.court, c.pos), '[]'::jsonb)
    into v_slots
    from (
      select m.round, m.court, s.pos
        from public.matches m
       cross join lateral (values (0, m.slot_p1a), (1, m.slot_p1b), (2, m.slot_p2a), (3, m.slot_p2b)) as s(pos, slot_name)
       where m.event_id = p_event_id
         and case v_scope
               when 'SLOT' then m.round = p_round and m.court = p_court and s.pos = p_position
               when 'FROM_ROUND' then m.round >= p_round and s.slot_name = v_old
               else s.slot_name = v_old
             end
    ) c;

  select coalesce(array_agg(distinct (e.item ->> 'round')::int order by (e.item ->> 'round')::int), array[]::int[])
    into v_rounds
    from jsonb_array_elements(v_slots) as e(item);

  -- 衝突判定（FROM_ROUND・ALL のみ。SLOT は従来どおり警告のみで保存する）。「対象のラウンド」＝変更する枠のあるラウンド
  if v_scope in ('FROM_ROUND', 'ALL') then
    -- 1. 新しい名前が、対象のラウンドの「変更する枠以外」にいる
    select coalesce(jsonb_agg(r.round order by r.round), '[]'::jsonb)
      into v_conflict_rounds
      from (
        select distinct m.round
          from public.matches m
         cross join lateral (values (0, m.slot_p1a), (1, m.slot_p1b), (2, m.slot_p2a), (3, m.slot_p2b)) as s(pos, slot_name)
         where m.event_id = p_event_id
           and m.round = any (v_rounds)
           and s.slot_name = p_name
           and not exists (
             select 1 from jsonb_array_elements(v_slots) as e(item)
              where (e.item ->> 'round')::int = m.round
                and e.item ->> 'court' = m.court
                and (e.item ->> 'position')::int = s.pos)
      ) r;
    if jsonb_array_length(v_conflict_rounds) > 0 then
      return jsonb_build_object('ok', false, 'code', 'NAME_ALREADY_IN_ROUND', 'name', p_name, 'rounds', v_conflict_rounds);
    end if;

    -- 2. 新しい名前が名簿にあり、対象のラウンドで欠席（absent_from_round が対象のラウンド以下）
    select r.absent_from_round into v_absent_from
      from public.roster_members r where r.event_id = p_event_id and r.name = p_name;
    if v_absent_from is not null then
      select coalesce(jsonb_agg(t.round order by t.round), '[]'::jsonb)
        into v_conflict_rounds
        from unnest(v_rounds) as t(round)
       where t.round >= v_absent_from;
      if jsonb_array_length(v_conflict_rounds) > 0 then
        return jsonb_build_object('ok', false, 'code', 'NAME_ABSENT_IN_ROUND', 'name', p_name, 'rounds', v_conflict_rounds);
      end if;
    end if;
  end if;

  -- 名簿の計画。現在の名簿を team 昇順→position 昇順に並べる（0始まりの通し番号 i）。空の名簿には何もしない
  select coalesce(jsonb_agg(jsonb_build_object('name', r.name, 'absent_from_round', r.absent_from_round)
                            order by r.team, r.position), '[]'::jsonb)
    into v_members
    from public.roster_members r where r.event_id = p_event_id;
  v_count := jsonb_array_length(v_members);

  if v_count > 0 then
    select (m.o - 1)::int, case jsonb_typeof(m.item -> 'absent_from_round')
                             when 'number' then (m.item ->> 'absent_from_round')::smallint end
      into v_old_index, v_previous
      from jsonb_array_elements(v_members) with ordinality as m(item, o)
     where v_old is not null and m.item ->> 'name' = v_old;

    v_add := not exists (select 1 from jsonb_array_elements(v_members) as m(item) where m.item ->> 'name' = p_name);
    v_remove := v_scope = 'ALL' and v_old_index is not null;
    v_record_absent := v_scope = 'FROM_ROUND' and v_old_index is not null;

    -- 除外後の人数 + 追加の人数 > 100（書き込み前。試合表も名簿も変えない）
    if v_count - (case when v_remove then 1 else 0 end) + (case when v_add then 1 else 0 end) > c_max_members then
      return jsonb_build_object('ok', false, 'code', 'ROSTER_FULL', 'max', c_max_members);
    end if;
  end if;

  -- 書き込み（ここから失敗を返さない）: (a) 試合表の該当の枠を更新
  for v_item in select e.item from jsonb_array_elements(v_slots) as e(item) loop
    update public.matches
       set slot_p1a = case when (v_item ->> 'position')::int = 0 then p_name else slot_p1a end,
           slot_p1b = case when (v_item ->> 'position')::int = 1 then p_name else slot_p1b end,
           slot_p2a = case when (v_item ->> 'position')::int = 2 then p_name else slot_p2a end,
           slot_p2b = case when (v_item ->> 'position')::int = 3 then p_name else slot_p2b end
     where event_id = p_event_id
       and round = (v_item ->> 'round')::int
       and court = v_item ->> 'court';
  end loop;

  -- (b) 名簿に変更があるとき（追加・除外・欠席の記録）、計画した並びで再配置する
  if v_add or v_remove or v_record_absent then
    select coalesce(jsonb_agg(jsonb_build_object('name', x.name, 'absent_from_round', x.absent) order by x.ord), '[]'::jsonb)
      into v_new_members
      from (
        select m.item ->> 'name' as name,
               case
                 when v_record_absent and m.item ->> 'name' = v_old
                   then least(coalesce(v_previous::int, p_round), p_round)
                 when jsonb_typeof(m.item -> 'absent_from_round') = 'number'
                   then (m.item ->> 'absent_from_round')::int
               end as absent,
               m.o as ord
          from jsonb_array_elements(v_members) with ordinality as m(item, o)
         where not (v_remove and m.item ->> 'name' = v_old)
        union all
        select p_name, null::int, (v_count + 1)::bigint
         where v_add
      ) x;
    perform private.rewrite_roster(p_event_id, v_new_members);
  end if;

  -- (c) 更新の通知
  perform private.touch_event(p_event_id, true);
  return jsonb_build_object('ok', true, 'name', v_old, 'new_name', p_name, 'scope', v_scope, 'slots', v_slots,
    'previous_absent_from_round', v_previous,
    'roster_added', v_add,
    'roster_removed_index', case when v_remove then v_old_index end,
    'absent_recorded', v_record_absent);
end;
$$;

create function public.admin_restore_rename_member(
  p_token text, p_event_id uuid, p_old_name text, p_new_name text, p_slots jsonb, p_scope text,
  p_previous_absent_from_round int, p_roster_added boolean, p_roster_removed_index int)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_max_slots constant int := 720;
  c_max_issues constant int := 50;
  c_max_members constant int := 100;
  v_team text;
  v_issues jsonb := '[]'::jsonb;
  v_issue text;
  v_item jsonb;
  v_index int;
  v_valid boolean;
  v_round int;
  v_court text;
  v_position int;
  v_match public.matches%rowtype;
  v_current text;
  v_restored int := 0;
  v_skipped int := 0;
  v_members jsonb;
  v_count int;
  v_at int;
  v_changed boolean := false;
  v_roster_restored boolean := true;
  v_old_in_roster boolean;
  v_old_absent smallint;
begin
  v_team := private.check_token(p_token);
  if v_team is null then
    return jsonb_build_object('ok', false, 'code', 'TOKEN_INVALID');
  end if;

  perform 1 from public.events where id = p_event_id and team_id = v_team for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
  end if;

  -- 引数の検証（書き込みの前に終える）
  v_issue := private.name_issue(p_old_name, 20, 'player');
  if v_issue is not null then
    v_issues := v_issues || jsonb_build_object('field', 'oldName', 'code', v_issue);
  end if;
  v_issue := private.name_issue(p_new_name, 20, 'player');
  if v_issue is not null then
    v_issues := v_issues || jsonb_build_object('field', 'newName', 'code', v_issue);
  elsif p_old_name = p_new_name then
    v_issues := v_issues || jsonb_build_object('field', 'newName', 'code', 'DUPLICATE');
  end if;
  if p_scope is null or p_scope not in ('SLOT', 'FROM_ROUND', 'ALL') then
    v_issues := v_issues || jsonb_build_object('field', 'scope', 'code', 'INVALID_FORMAT');
  end if;
  if p_roster_added is null then
    v_issues := v_issues || jsonb_build_object('field', 'rosterAdded', 'code', 'INVALID_FORMAT');
  end if;
  if p_previous_absent_from_round is not null and p_previous_absent_from_round not between 1 and 30 then
    v_issues := v_issues || jsonb_build_object('field', 'previousAbsentFromRound', 'code', 'OUT_OF_RANGE',
      'params', jsonb_build_object('min', 1, 'max', 30));
  end if;
  if p_roster_removed_index is not null and p_roster_removed_index not between 0 and c_max_members - 1 then
    v_issues := v_issues || jsonb_build_object('field', 'rosterRemovedIndex', 'code', 'OUT_OF_RANGE',
      'params', jsonb_build_object('min', 0, 'max', c_max_members - 1));
  end if;
  if p_slots is null or jsonb_typeof(p_slots) <> 'array' then
    v_issues := v_issues || jsonb_build_object('field', 'slots', 'code', 'INVALID_FORMAT');
  elsif jsonb_array_length(p_slots) > c_max_slots then
    v_issues := v_issues || jsonb_build_object('field', 'slots', 'code', 'TOO_LONG',
      'params', jsonb_build_object('max', c_max_slots));
  else
    for v_item, v_index in
      select s.item, (s.pos - 1)::int from jsonb_array_elements(p_slots) with ordinality as s(item, pos)
    loop
      exit when jsonb_array_length(v_issues) >= c_max_issues;
      -- CASE は上から順に評価するため、数値への変換は形式の確認の後にだけ行われる
      v_valid := case
        when jsonb_typeof(v_item) is distinct from 'object' then false
        when jsonb_typeof(v_item -> 'round') is distinct from 'number' then false
        when (v_item ->> 'round') !~ '^[0-9]{1,4}$' then false
        when (v_item ->> 'round')::int not between 1 and 30 then false
        when jsonb_typeof(v_item -> 'court') is distinct from 'string' then false
        when (v_item ->> 'court') !~ '^[A-F]$' then false
        when jsonb_typeof(v_item -> 'position') is distinct from 'number' then false
        when (v_item ->> 'position') !~ '^[0-3]$' then false
        else true
      end;
      if not v_valid then
        v_issues := v_issues || jsonb_build_object('field', 'slots', 'code', 'INVALID_FORMAT',
          'params', jsonb_build_object('index', v_index));
      end if;
    end loop;
  end if;
  if jsonb_array_length(v_issues) > 0 then
    return jsonb_build_object('ok', false, 'code', 'VALIDATION', 'issues', v_issues);
  end if;

  -- 枠の戻し（p_new_name の枠だけ。他の操作で別の名前に変わった枠は上書きしない）
  for v_item in select s.item from jsonb_array_elements(p_slots) as s(item) loop
    v_round := (v_item ->> 'round')::int;
    v_court := v_item ->> 'court';
    v_position := (v_item ->> 'position')::int;
    select * into v_match from public.matches
     where event_id = p_event_id and round = v_round and court = v_court for update;
    if not found then
      v_skipped := v_skipped + 1;
      continue;
    end if;
    v_current := case v_position
      when 0 then v_match.slot_p1a when 1 then v_match.slot_p1b
      when 2 then v_match.slot_p2a else v_match.slot_p2b end;
    if v_current = p_new_name then
      update public.matches
         set slot_p1a = case when v_position = 0 then p_old_name else slot_p1a end,
             slot_p1b = case when v_position = 1 then p_old_name else slot_p1b end,
             slot_p2a = case when v_position = 2 then p_old_name else slot_p2a end,
             slot_p2b = case when v_position = 3 then p_old_name else slot_p2b end
       where event_id = p_event_id and round = v_round and court = v_court;
      v_restored := v_restored + 1;
    elsif v_current = p_old_name then
      v_restored := v_restored + 1;
    else
      v_skipped := v_skipped + 1;
    end if;
  end loop;

  -- 名簿の戻し: 現在の名簿を team 昇順→position 昇順に並べ、1つの並びを作って最後に1回だけ再配置する
  select coalesce(jsonb_agg(jsonb_build_object('name', r.name, 'absent_from_round', r.absent_from_round)
                            order by r.team, r.position), '[]'::jsonb)
    into v_members
    from public.roster_members r where r.event_id = p_event_id;

  -- 1. 追加した新しい名前を名簿から外す（別の操作で使い始めていたら外さない）
  if p_roster_added
     and exists (select 1 from jsonb_array_elements(v_members) as m(item) where m.item ->> 'name' = p_new_name)
     and not exists (select 1 from public.matches mt
                      where mt.event_id = p_event_id
                        and p_new_name in (mt.slot_p1a, mt.slot_p1b, mt.slot_p2a, mt.slot_p2b)) then
    select coalesce(jsonb_agg(m.item order by m.o), '[]'::jsonb)
      into v_members
      from jsonb_array_elements(v_members) with ordinality as m(item, o)
     where m.item ->> 'name' <> p_new_name;
    v_changed := true;
  end if;

  v_old_in_roster := exists (select 1 from jsonb_array_elements(v_members) as m(item) where m.item ->> 'name' = p_old_name);

  -- 2. 除外していた旧名を元の位置へ戻す（すでに名簿にあれば何もしない）
  if p_roster_removed_index is not null and not v_old_in_roster then
    v_count := jsonb_array_length(v_members);
    if v_count >= c_max_members then
      v_roster_restored := false;
    else
      v_at := least(p_roster_removed_index, v_count);
      select coalesce(jsonb_agg(x.item order by x.ord), '[]'::jsonb)
        into v_members
        from (
          select m.item, m.o * 2 as ord from jsonb_array_elements(v_members) with ordinality as m(item, o)
          union all
          select jsonb_build_object('name', p_old_name, 'absent_from_round', p_previous_absent_from_round),
                 (v_at * 2 + 1)::bigint
        ) x;
      v_changed := true;
    end if;
  -- 3. FROM_ROUND の欠席の記録を戻す（NULL なら記録を消す）
  elsif p_scope = 'FROM_ROUND' and p_roster_removed_index is null and v_old_in_roster then
    select case jsonb_typeof(m.item -> 'absent_from_round')
             when 'number' then (m.item ->> 'absent_from_round')::smallint end
      into v_old_absent
      from jsonb_array_elements(v_members) as m(item) where m.item ->> 'name' = p_old_name;
    if v_old_absent is distinct from p_previous_absent_from_round::smallint then
      select coalesce(jsonb_agg(
               case when m.item ->> 'name' = p_old_name
                    then jsonb_build_object('name', p_old_name, 'absent_from_round', p_previous_absent_from_round)
                    else m.item end
               order by m.o), '[]'::jsonb)
        into v_members
        from jsonb_array_elements(v_members) with ordinality as m(item, o);
      v_changed := true;
    end if;
  end if;

  -- 4. 並びに変更があったときだけ再配置する
  if v_changed then
    perform private.rewrite_roster(p_event_id, v_members);
  end if;

  perform private.touch_event(p_event_id, true);
  return jsonb_build_object('ok', true, 'restored_count', v_restored, 'skipped_count', v_skipped,
    'roster_restored', v_roster_restored);
end;
$$;

-- 実行権限（節 F・G）。PUBLIC から外し、anon・authenticated にだけ付与する。
revoke all on function public.get_snapshot(text, uuid) from public, anon, authenticated;
revoke all on function public.get_team(text) from public, anon, authenticated;
revoke all on function public.team_login(text, text) from public, anon, authenticated;
revoke all on function public.team_logout(text) from public, anon, authenticated;
revoke all on function public.admin_create_event(text, uuid, text) from public, anon, authenticated;
revoke all on function public.admin_set_current_event(text, uuid) from public, anon, authenticated;
revoke all on function public.admin_set_mode(text, text) from public, anon, authenticated;
revoke all on function public.admin_update_event_settings(text, uuid, text, text, text, text, int, int) from public, anon, authenticated;
revoke all on function public.admin_set_current_round(text, uuid, int) from public, anon, authenticated;
revoke all on function public.admin_import_match_table(text, uuid, jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.admin_open_slot_from_round(text, uuid, int, text, int) from public, anon, authenticated;
revoke all on function public.admin_restore_open_slots(text, uuid, text, jsonb, int) from public, anon, authenticated;
revoke all on function public.admin_assign_rest_player(text, uuid, int, text, int, text) from public, anon, authenticated;
revoke all on function public.admin_rename_member(text, uuid, int, text, int, text, text) from public, anon, authenticated;
revoke all on function public.admin_restore_rename_member(text, uuid, text, text, jsonb, text, int, boolean, int) from public, anon, authenticated;

grant execute on function public.get_snapshot(text, uuid) to anon, authenticated;
grant execute on function public.get_team(text) to anon, authenticated;
grant execute on function public.team_login(text, text) to anon, authenticated;
grant execute on function public.team_logout(text) to anon, authenticated;
grant execute on function public.admin_create_event(text, uuid, text) to anon, authenticated;
grant execute on function public.admin_set_current_event(text, uuid) to anon, authenticated;
grant execute on function public.admin_set_mode(text, text) to anon, authenticated;
grant execute on function public.admin_update_event_settings(text, uuid, text, text, text, text, int, int) to anon, authenticated;
grant execute on function public.admin_set_current_round(text, uuid, int) to anon, authenticated;
grant execute on function public.admin_import_match_table(text, uuid, jsonb, jsonb) to anon, authenticated;
grant execute on function public.admin_open_slot_from_round(text, uuid, int, text, int) to anon, authenticated;
grant execute on function public.admin_restore_open_slots(text, uuid, text, jsonb, int) to anon, authenticated;
grant execute on function public.admin_assign_rest_player(text, uuid, int, text, int, text) to anon, authenticated;
grant execute on function public.admin_rename_member(text, uuid, int, text, int, text, text) to anon, authenticated;
grant execute on function public.admin_restore_rename_member(text, uuid, text, text, jsonb, text, int, boolean, int) to anon, authenticated;

-- =====================================================================
-- 節 H: 開発者 RPC（AC-084〜093・133）
--   第1引数 p_pin（開発者PIN）は毎回検証する（トークンを発行しない）。応答・例外に入力値を含めない。
--   check_dev_pin が dev_pin 行を FOR UPDATE するため、失敗回数は同時実行でも5回を超えない。
--   ロック順序: dev_pin 行 →（dev_delete_team は）そのチームの events 行（id 昇順）→ app_state 行。
-- =====================================================================

-- H-0. 運営PINの形式検査（set_team_pin と同じ条件。VALIDATION で返すため事前に使う）。問題なしは NULL。
create function private.operator_pin_issue(p_pin text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p_pin is null or p_pin = '' then 'REQUIRED'
    when char_length(p_pin) not between 8 and 64 then 'OUT_OF_RANGE'
    when p_pin ~ '[\u0001-\u001F\u007F-\u009F]' then 'INVALID_CHAR'
    else null
  end;
$$;

comment on function private.operator_pin_issue(text) is
  '運営PINの形式検査（8〜64文字・制御文字なし）。問題なしは NULL、あれば REQUIRED / OUT_OF_RANGE / INVALID_CHAR。';

revoke all on function private.operator_pin_issue(text) from public, anon, authenticated;

-- H-1. dev_login: 開発者PINの検証（状態は持たない）。
create function public.dev_login(p_pin text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pin_result jsonb;
begin
  v_pin_result := private.check_dev_pin(p_pin);
  if v_pin_result is not null then
    return v_pin_result;
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

-- H-2. dev_list_teams: チームの一覧（作成日時の昇順）。
create function public.dev_list_teams(p_pin text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pin_result jsonb;
begin
  v_pin_result := private.check_dev_pin(p_pin);
  if v_pin_result is not null then
    return v_pin_result;
  end if;
  return jsonb_build_object('ok', true, 'teams', coalesce((
    select jsonb_agg(jsonb_build_object('id', t.id, 'display_name', t.display_name, 'created_at', t.created_at)
                     order by t.created_at, t.id)
      from public.teams t), '[]'::jsonb));
end;
$$;

-- H-3. dev_create_team: teams・app_state（mode は NULL）・team_pin を1トランザクションで作る。
--      検査の順序: チームID（形式 → 予約語 → 重複）→ 表示名 → 運営PIN。
create function public.dev_create_team(p_pin text, p_team_id text, p_display_name text, p_new_pin text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_team_id_pattern constant text := '^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$';
  -- 予約語は teams の CHECK と同じ34語（tests/domain/team/reserved-team-ids-migration.test.ts は teams 側の一覧を検証する）
  c_reserved constant text[] := array[
    'admin', 'administrator', 'dev', 'developer', 'api', 'app', 'www',
    'login', 'logout', 'signin', 'signout', 'team', 'teams', 'new',
    'index', 'public', 'private', 'static', 'assets', 'null', 'undefined',
    'test', 'root', 'system', 'supabase', 'practice', 'match', 'event',
    'events', 'help', 'status', 'docs', 'icons', 'vendor'];
  v_pin_result jsonb;
  v_issue text;
begin
  v_pin_result := private.check_dev_pin(p_pin);
  if v_pin_result is not null then
    return v_pin_result;
  end if;

  if p_team_id is null or p_team_id !~ c_team_id_pattern then
    return jsonb_build_object('ok', false, 'code', 'VALIDATION',
      'issues', jsonb_build_array(jsonb_build_object('field', 'teamId', 'code', 'INVALID_FORMAT')));
  end if;
  if p_team_id = any (c_reserved) then
    return jsonb_build_object('ok', false, 'code', 'TEAM_ID_RESERVED');
  end if;
  if exists (select 1 from public.teams t where t.id = p_team_id) then
    return jsonb_build_object('ok', false, 'code', 'TEAM_ID_TAKEN');
  end if;

  v_issue := private.name_issue(p_display_name, 20, 'team');
  if v_issue is not null then
    return jsonb_build_object('ok', false, 'code', 'VALIDATION',
      'issues', jsonb_build_array(jsonb_build_object('field', 'displayName', 'code', v_issue)));
  end if;
  v_issue := private.operator_pin_issue(p_new_pin);
  if v_issue is not null then
    return jsonb_build_object('ok', false, 'code', 'VALIDATION',
      'issues', jsonb_build_array(jsonb_build_object('field', 'newPin', 'code', v_issue)));
  end if;

  insert into public.teams (id, display_name) values (p_team_id, p_display_name);
  insert into public.app_state (team_id) values (p_team_id);
  perform private.set_team_pin(p_team_id, p_new_pin);
  return jsonb_build_object('ok', true, 'team_id', p_team_id);
end;
$$;

-- H-4. dev_rename_team: 表示名だけ変更し、app_state.revision を +1 する（公開ページが取得し直す）。
create function public.dev_rename_team(p_pin text, p_team_id text, p_display_name text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pin_result jsonb;
  v_issue text;
begin
  v_pin_result := private.check_dev_pin(p_pin);
  if v_pin_result is not null then
    return v_pin_result;
  end if;

  if not exists (select 1 from public.teams t where t.id = p_team_id) then
    return jsonb_build_object('ok', false, 'code', 'TEAM_NOT_FOUND');
  end if;
  v_issue := private.name_issue(p_display_name, 20, 'team');
  if v_issue is not null then
    return jsonb_build_object('ok', false, 'code', 'VALIDATION',
      'issues', jsonb_build_array(jsonb_build_object('field', 'displayName', 'code', v_issue)));
  end if;

  -- app_state 行を先にロックする（admin_set_mode と同じ順序）
  perform 1 from public.app_state a where a.team_id = p_team_id for update;
  update public.teams set display_name = p_display_name where id = p_team_id;
  update public.app_state set revision = revision + 1, updated_at = now() where team_id = p_team_id;
  return jsonb_build_object('ok', true);
end;
$$;

-- H-5. dev_reset_operator_pin: 運営PINを再設定し、そのチームの全トークンを削除する。
create function public.dev_reset_operator_pin(p_pin text, p_team_id text, p_new_pin text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pin_result jsonb;
  v_issue text;
begin
  v_pin_result := private.check_dev_pin(p_pin);
  if v_pin_result is not null then
    return v_pin_result;
  end if;

  if not exists (select 1 from public.teams t where t.id = p_team_id) then
    return jsonb_build_object('ok', false, 'code', 'TEAM_NOT_FOUND');
  end if;
  v_issue := private.operator_pin_issue(p_new_pin);
  if v_issue is not null then
    return jsonb_build_object('ok', false, 'code', 'VALIDATION',
      'issues', jsonb_build_array(jsonb_build_object('field', 'newPin', 'code', v_issue)));
  end if;

  perform private.set_team_pin(p_team_id, p_new_pin);
  delete from private.admin_token where team_id = p_team_id;
  return jsonb_build_object('ok', true);
end;
$$;

-- H-6. dev_delete_team: 確認用のチームIDが一致したときだけ削除する（cascade）。
--      cascade の暗黙のロックが admin_* の順序と逆にならないよう、先に events 行（id 昇順）→ app_state 行を明示ロックする。
create function public.dev_delete_team(p_pin text, p_team_id text, p_confirm_team_id text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pin_result jsonb;
begin
  v_pin_result := private.check_dev_pin(p_pin);
  if v_pin_result is not null then
    return v_pin_result;
  end if;

  if p_confirm_team_id is distinct from p_team_id then
    return jsonb_build_object('ok', false, 'code', 'CONFIRM_MISMATCH');
  end if;
  if not exists (select 1 from public.teams t where t.id = p_team_id) then
    return jsonb_build_object('ok', false, 'code', 'TEAM_NOT_FOUND');
  end if;

  perform 1 from public.events e where e.team_id = p_team_id order by e.id for update;
  perform 1 from public.app_state a where a.team_id = p_team_id for update;
  delete from public.teams where id = p_team_id;
  return jsonb_build_object('ok', true);
end;
$$;

-- 実行権限（節 H）。
revoke all on function public.dev_login(text) from public, anon, authenticated;
revoke all on function public.dev_list_teams(text) from public, anon, authenticated;
revoke all on function public.dev_create_team(text, text, text, text) from public, anon, authenticated;
revoke all on function public.dev_rename_team(text, text, text) from public, anon, authenticated;
revoke all on function public.dev_reset_operator_pin(text, text, text) from public, anon, authenticated;
revoke all on function public.dev_delete_team(text, text, text) from public, anon, authenticated;

grant execute on function public.dev_login(text) to anon, authenticated;
grant execute on function public.dev_list_teams(text) to anon, authenticated;
grant execute on function public.dev_create_team(text, text, text, text) to anon, authenticated;
grant execute on function public.dev_rename_team(text, text, text) to anon, authenticated;
grant execute on function public.dev_reset_operator_pin(text, text, text) to anon, authenticated;
grant execute on function public.dev_delete_team(text, text, text) to anon, authenticated;

-- =====================================================================
-- 節 I: 練習 v2 のテーブルと旧物の削除（AC-003・007〜009・036・129）
--   practice_sessions は空であることを節 A で検査済み。4テーブルとも RLS 有効・ポリシーなし・権限なし
--   （読み取りは SECURITY DEFINER の RPC だけ。I-7）。publication には入れない（変更通知は app_state.practice_revision）。
-- =====================================================================

-- I-1. 旧物の削除（練習会の JSON と、それを扱う関数）。
drop function public.list_practice_sessions();
drop function public.get_practice_session(uuid);
drop function public.get_practice_records();
drop function public.admin_upload_practice_session(text, uuid, jsonb);
drop function public.admin_delete_practice_session(text, uuid);
drop function private.practice_payload_issue(uuid, jsonb);
drop function private.practice_member_name(jsonb, int);
drop function private.practice_score_records(jsonb);
drop table public.practice_sessions;

-- I-2. practice_members: 名簿（参加状態と人ごとの設定を持つ）。
create table public.practice_members (
  team_id       text not null references public.teams (id) on delete cascade,
  id            uuid not null,
  name          text not null check (char_length(name) between 1 and 20),
  gender        char(1) not null check (gender in ('M', 'F', 'U')),
  participating boolean not null default false,
  settings      jsonb not null default
                  '{"allowed_pair_kinds": ["MM", "FF", "MX"], "avoid_partners": [], "avoid_opponents": [], "fixed_partner": null}'::jsonb,
  position      integer not null check (position between 0 and 99),
  primary key (team_id, id),
  unique (team_id, name)
);

comment on table public.practice_members is '練習の名簿。名簿は100名まで（RPC で検査）。直接の読み書きは不可（RPC 経由）。';

-- I-3. practice_settings: 試合全体の対戦種類の許可/禁止（6キー。初期値は全て許可）。
create table public.practice_settings (
  team_id    text primary key references public.teams (id) on delete cascade,
  matchups   jsonb not null default
               '{"MM_MM": true, "FF_FF": true, "MX_MX": true, "MM_FF": true, "MM_MX": true, "FF_MX": true}'::jsonb,
  updated_at timestamptz not null default now()
);

comment on table public.practice_settings is '練習の対戦種類6通りの許可/禁止。チームに1行（RPC が作る）。';

-- I-4. practice_rounds: 日付・番号つきのラウンド。
create table public.practice_rounds (
  team_id     text not null references public.teams (id) on delete cascade,
  play_date   date not null,
  round_no    smallint not null check (round_no between 1 and 200),
  court_count smallint not null check (court_count between 1 and 25),
  rest_names  text[] not null default array[]::text[] check (cardinality(rest_names) <= 100),
  created_at  timestamptz not null default now(),
  primary key (team_id, play_date, round_no)
);

comment on table public.practice_rounds is '練習のラウンド。休みの人は名前のスナップショット。';

-- I-5. practice_matches: ラウンド内の試合。結果は両方 NULL か、両方 0〜30。
create table public.practice_matches (
  team_id   text not null references public.teams (id) on delete cascade,
  id        uuid not null,
  play_date date not null,
  round_no  smallint not null,
  court_no  smallint not null check (court_no between 1 and 25),
  p1a       text not null,
  p1b       text not null,
  p2a       text not null,
  p2b       text not null,
  score1    smallint,
  score2    smallint,
  primary key (team_id, id),
  foreign key (team_id, play_date, round_no)
    references public.practice_rounds (team_id, play_date, round_no) on delete cascade,
  unique (team_id, play_date, round_no, court_no),
  check ((score1 is null and score2 is null)
         or (score1 between 0 and 30 and score2 between 0 and 30))
);

create index practice_matches_order_idx on public.practice_matches (team_id, play_date, round_no);

comment on table public.practice_matches is '練習の試合。4名は名前のスナップショット（人を削除しても残る）。';

alter table public.practice_members  enable row level security;
alter table public.practice_settings enable row level security;
alter table public.practice_rounds   enable row level security;
alter table public.practice_matches  enable row level security;
revoke all on table public.practice_members  from public, anon, authenticated;
revoke all on table public.practice_settings from public, anon, authenticated;
revoke all on table public.practice_rounds   from public, anon, authenticated;
revoke all on table public.practice_matches  from public, anon, authenticated;

-- I-6. private.practice_settings_issue: 人ごとの設定の検査。問題なしは NULL。
--      p_members は名簿の人の id（uuid 文字列）の jsonb 配列。コード: INVALID_FORMAT / UNKNOWN_MEMBER /
--      SELF_REFERENCE / FIXED_PARTNER_CONFLICT（固定ペアの相手を「ペアにしない」にも入れている）。
create function private.practice_settings_issue(p_members jsonb, p_member_id uuid, p_settings jsonb)
returns text
language plpgsql
stable
set search_path = ''
as $$
declare
  c_uuid_pattern constant text := '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$';
  v_key text;
  v_item jsonb;
  v_id text;
  v_member_ids text[];
  v_fixed text;
begin
  if p_settings is null or jsonb_typeof(p_settings) <> 'object'
     or p_members is null or jsonb_typeof(p_members) <> 'array' then
    return 'INVALID_FORMAT';
  end if;
  if jsonb_typeof(p_settings -> 'allowed_pair_kinds') is distinct from 'array'
     or jsonb_typeof(p_settings -> 'avoid_partners') is distinct from 'array'
     or jsonb_typeof(p_settings -> 'avoid_opponents') is distinct from 'array'
     or jsonb_typeof(p_settings -> 'fixed_partner') is null
     or jsonb_typeof(p_settings -> 'fixed_partner') not in ('string', 'null') then
    return 'INVALID_FORMAT';
  end if;

  for v_item in select e.item from jsonb_array_elements(p_settings -> 'allowed_pair_kinds') as e(item) loop
    if jsonb_typeof(v_item) <> 'string' or (v_item #>> '{}') not in ('MM', 'FF', 'MX') then
      return 'INVALID_FORMAT';
    end if;
  end loop;

  select coalesce(array_agg(e.item #>> '{}'), array[]::text[]) into v_member_ids
    from jsonb_array_elements(p_members) as e(item)
   where jsonb_typeof(e.item) = 'string';

  foreach v_key in array array['avoid_partners', 'avoid_opponents'] loop
    for v_item in select e.item from jsonb_array_elements(p_settings -> v_key) as e(item) loop
      if jsonb_typeof(v_item) <> 'string' or (v_item #>> '{}') !~ c_uuid_pattern then
        return 'INVALID_FORMAT';
      end if;
      v_id := lower(v_item #>> '{}');
      if v_id = lower(p_member_id::text) then
        return 'SELF_REFERENCE';
      end if;
      if not (v_id = any (select lower(m) from unnest(v_member_ids) as u(m))) then
        return 'UNKNOWN_MEMBER';
      end if;
    end loop;
  end loop;

  if jsonb_typeof(p_settings -> 'fixed_partner') = 'string' then
    v_fixed := lower(p_settings ->> 'fixed_partner');
    if v_fixed !~ c_uuid_pattern then
      return 'INVALID_FORMAT';
    end if;
    if v_fixed = lower(p_member_id::text) then
      return 'SELF_REFERENCE';
    end if;
    if not (v_fixed = any (select lower(m) from unnest(v_member_ids) as u(m))) then
      return 'UNKNOWN_MEMBER';
    end if;
    if exists (select 1 from jsonb_array_elements_text(p_settings -> 'avoid_partners') as a(x)
                where lower(a.x) = v_fixed) then
      return 'FIXED_PARTNER_CONFLICT';
    end if;
  end if;

  return null;
end;
$$;

comment on function private.practice_settings_issue(jsonb, uuid, jsonb) is
  '人ごとの設定の検査（形式・相手が名簿にいる・自己指定なし・固定ペアと「ペアにしない」の矛盾なし）。問題なしは NULL。';

revoke all on function private.practice_settings_issue(jsonb, uuid, jsonb) from public, anon, authenticated;

-- =====================================================================
-- 節 J: 練習 RPC（AC-036・037・048・075〜078・103・105・120〜122・128〜132・135・138〜141・144）
--   すべて p_token を先頭に取り check_token で認可し、直後にチームの app_state 行を FOR UPDATE する
--   （同じチームの練習の書き込みを直列化。ロック順序: app_state 行のみ。m-4）。
--   成功時は practice_revision を +1 して返す（applied:false を除く）。書き込みは冪等。
--   検査はすべて書き込みより前に行う（return で返しても先の書き込みはコミットされるため。A5）。
--   名前は private.name_issue の 'team' 相当（REQUIRED・TOO_LONG・INVALID_CHAR）で検査する（A4・m-6）。
--   practice_* の書き込み関数名・引数名・応答の項目名に check:dist の禁止語を含めない。
-- =====================================================================

-- J-0. 共通の private 関数（API 非公開）。
-- J-0a. チームの app_state 行をロックする。行がなければ false。
create function private.practice_lock(p_team_id text)
returns boolean
language plpgsql
set search_path = ''
as $$
begin
  perform 1 from public.app_state a where a.team_id = p_team_id for update;
  return found;
end;
$$;

-- J-0b. practice_revision を +1 して新しい値を返す（通知源。app_state は Realtime の購読対象）。
create function private.practice_bump(p_team_id text)
returns bigint
language sql
set search_path = ''
as $$
  update public.app_state
     set practice_revision = practice_revision + 1, updated_at = now()
   where team_id = p_team_id
  returning practice_revision;
$$;

-- J-0c. JSON の整数（小数点・指数なし。9桁まで）を int にする。整数でなければ NULL。
create function private.practice_int(p_value jsonb)
returns int
language sql
immutable
set search_path = ''
as $$
  select case
    when jsonb_typeof(p_value) = 'number' and (p_value #>> '{}') ~ '^-?[0-9]{1,9}$'
      then (p_value #>> '{}')::int
  end;
$$;

-- J-0d. 全期間の成績（結果あり＝score1 が NULL でない試合だけ。同点は引き分け。0対0を含む）。
--       並びは 勝数 降順 → 得失点差 降順 → 名前。
create function private.practice_standings(p_team_id text)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select coalesce(jsonb_agg(
           jsonb_build_object(
             'name', s.player_name, 'wins', s.wins, 'losses', s.losses, 'draws', s.draws,
             'points_for', s.points_for, 'points_against', s.points_against)
           order by s.wins desc, (s.points_for - s.points_against) desc, s.player_name), '[]'::jsonb)
    from (
      select p.player_name,
             count(*) filter (where p.own > p.opp) as wins,
             count(*) filter (where p.own < p.opp) as losses,
             count(*) filter (where p.own = p.opp) as draws,
             sum(p.own)::int as points_for,
             sum(p.opp)::int as points_against
        from (
          select u.player_name,
                 case when u.side = 1 then m.score1 else m.score2 end as own,
                 case when u.side = 1 then m.score2 else m.score1 end as opp
            from public.practice_matches m
           cross join lateral (values (m.p1a, 1), (m.p1b, 1), (m.p2a, 2), (m.p2b, 2)) as u(player_name, side)
           where m.team_id = p_team_id and m.score1 is not null
        ) p
       group by p.player_name
    ) s;
$$;

-- J-0e. ある日のラウンドの一覧（round_no 昇順。試合は court 昇順）。p_with_ids が真なら試合に id を含める（運営用）。
create function private.practice_day_rounds(p_team_id text, p_date date, p_with_ids boolean)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select coalesce(jsonb_agg(
           jsonb_build_object(
             'round_no', r.round_no,
             'court_count', r.court_count,
             'rest_names', to_jsonb(r.rest_names),
             'matches', coalesce((
               select jsonb_agg(
                        (case when p_with_ids then jsonb_build_object('id', m.id) else '{}'::jsonb end)
                        || jsonb_build_object(
                             'court', m.court_no,
                             'p1a', m.p1a, 'p1b', m.p1b, 'p2a', m.p2a, 'p2b', m.p2b,
                             'score1', m.score1, 'score2', m.score2)
                        order by m.court_no)
                 from public.practice_matches m
                where m.team_id = r.team_id and m.play_date = r.play_date and m.round_no = r.round_no), '[]'::jsonb))
           order by r.round_no), '[]'::jsonb)
    from public.practice_rounds r
   where r.team_id = p_team_id and r.play_date = p_date;
$$;

-- J-0f. 対戦種類の許可/禁止（行がなければ全て許可）。
create function private.practice_matchups(p_team_id text)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select coalesce(
    (select s.matchups from public.practice_settings s where s.team_id = p_team_id),
    '{"MM_MM": true, "FF_FF": true, "MX_MX": true, "MM_FF": true, "MM_MX": true, "FF_MX": true}'::jsonb);
$$;

revoke all on function private.practice_lock(text) from public, anon, authenticated;
revoke all on function private.practice_bump(text) from public, anon, authenticated;
revoke all on function private.practice_int(jsonb) from public, anon, authenticated;
revoke all on function private.practice_standings(text) from public, anon, authenticated;
revoke all on function private.practice_day_rounds(text, date, boolean) from public, anon, authenticated;
revoke all on function private.practice_matchups(text) from public, anon, authenticated;

-- J-1. practice_upsert_member: 名簿に1人を追加・修正（W19）。
--      新規は participating=false。既存の人の participating・settings は変えない。
--      検査（形式 → DUPLICATE → ROSTER_FULL → settings）を書き込みの前に済ませ、改名は試合・休みの名前へ伝播する。
create function public.practice_upsert_member(p_token text, p_member jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_uuid_pattern constant text := '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$';
  c_default_settings constant jsonb :=
    '{"allowed_pair_kinds": ["MM", "FF", "MX"], "avoid_partners": [], "avoid_opponents": [], "fixed_partner": null}'::jsonb;
  v_team text;
  v_issues jsonb := '[]'::jsonb;
  v_issue text;
  v_id uuid;
  v_name text;
  v_gender text;
  v_position int;
  v_settings jsonb;
  v_old_name text;
  v_exists boolean;
  v_revision bigint;
begin
  v_team := private.check_token(p_token);
  if v_team is null then
    return jsonb_build_object('ok', false, 'code', 'TOKEN_INVALID');
  end if;
  if not private.practice_lock(v_team) then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
  end if;

  if jsonb_typeof(p_member) is distinct from 'object' then
    return jsonb_build_object('ok', false, 'code', 'VALIDATION',
      'issues', jsonb_build_array(jsonb_build_object('field', 'member', 'code', 'INVALID_FORMAT')));
  end if;

  if jsonb_typeof(p_member -> 'id') is distinct from 'string' or (p_member ->> 'id') !~ c_uuid_pattern then
    v_issues := v_issues || jsonb_build_object('field', 'id', 'code', 'INVALID_FORMAT');
  else
    v_id := (p_member ->> 'id')::uuid;
  end if;

  if jsonb_typeof(p_member -> 'name') is distinct from 'string' then
    v_issues := v_issues || jsonb_build_object('field', 'name', 'code', 'REQUIRED');
  else
    v_issue := private.name_issue(p_member ->> 'name', 20, 'team');
    if v_issue is not null then
      v_issues := v_issues || jsonb_build_object('field', 'name', 'code', v_issue);
    else
      v_name := btrim(p_member ->> 'name');
    end if;
  end if;

  v_gender := case when jsonb_typeof(p_member -> 'gender') = 'string' then p_member ->> 'gender' end;
  if v_gender is null or v_gender not in ('M', 'F', 'U') then
    v_issues := v_issues || jsonb_build_object('field', 'gender', 'code', 'INVALID_FORMAT');
  end if;

  v_position := private.practice_int(p_member -> 'position');
  if v_position is null or v_position not between 0 and 99 then
    v_issues := v_issues || jsonb_build_object('field', 'position', 'code', 'OUT_OF_RANGE');
  end if;

  if p_member ? 'settings' and jsonb_typeof(p_member -> 'settings') <> 'null' then
    v_settings := p_member -> 'settings';
  end if;

  if jsonb_array_length(v_issues) > 0 then
    return jsonb_build_object('ok', false, 'code', 'VALIDATION', 'issues', v_issues);
  end if;

  select m.name into v_old_name
    from public.practice_members m where m.team_id = v_team and m.id = v_id;
  v_exists := found;

  -- 同名（NFKC 正規化・前後の空白除去後の完全一致）は DUPLICATE。
  if exists (select 1 from public.practice_members m
              where m.team_id = v_team and m.id <> v_id
                and normalize(btrim(m.name), nfkc) = normalize(v_name, nfkc)) then
    return jsonb_build_object('ok', false, 'code', 'DUPLICATE');
  end if;
  if not v_exists and (select count(*) from public.practice_members m where m.team_id = v_team) >= 100 then
    return jsonb_build_object('ok', false, 'code', 'ROSTER_FULL');
  end if;

  if not v_exists and v_settings is not null then
    v_issue := private.practice_settings_issue(
      coalesce((select jsonb_agg(m.id::text) from public.practice_members m where m.team_id = v_team), '[]'::jsonb)
        || jsonb_build_array(v_id::text),
      v_id, v_settings);
    if v_issue is not null then
      return jsonb_build_object('ok', false, 'code', 'VALIDATION',
        'issues', jsonb_build_array(jsonb_build_object('field', 'settings', 'code', v_issue)));
    end if;
  end if;

  if v_exists then
    update public.practice_members
       set name = v_name, gender = v_gender, position = v_position
     where team_id = v_team and id = v_id;
    if v_old_name <> v_name then
      update public.practice_matches
         set p1a = case when p1a = v_old_name then v_name else p1a end,
             p1b = case when p1b = v_old_name then v_name else p1b end,
             p2a = case when p2a = v_old_name then v_name else p2a end,
             p2b = case when p2b = v_old_name then v_name else p2b end
       where team_id = v_team and v_old_name in (p1a, p1b, p2a, p2b);
      update public.practice_rounds
         set rest_names = array_replace(rest_names, v_old_name, v_name)
       where team_id = v_team and v_old_name = any (rest_names);
    end if;
  else
    insert into public.practice_members (team_id, id, name, gender, participating, settings, position)
    values (v_team, v_id, v_name, v_gender, false, coalesce(v_settings, c_default_settings), v_position);
  end if;

  v_revision := private.practice_bump(v_team);
  return jsonb_build_object('ok', true, 'practice_revision', v_revision);
end;
$$;

-- J-2. practice_import_members: CSV 取込（W20）。名簿に無い名前だけを participating=false で追加する。
--      既存の名前は変更しない。100名を超える分は追加せず skipped に数える（AC-135）。
create function public.practice_import_members(p_token text, p_members jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_uuid_pattern constant text := '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$';
  c_default_settings constant jsonb :=
    '{"allowed_pair_kinds": ["MM", "FF", "MX"], "avoid_partners": [], "avoid_opponents": [], "fixed_partner": null}'::jsonb;
  v_team text;
  v_issues jsonb := '[]'::jsonb;
  v_issue text;
  v_item jsonb;
  v_index int := 0;
  v_id uuid;
  v_name text;
  v_gender text;
  v_position int;
  v_count int;
  v_added int := 0;
  v_skipped int := 0;
  v_unchanged int := 0;
  v_revision bigint;
begin
  v_team := private.check_token(p_token);
  if v_team is null then
    return jsonb_build_object('ok', false, 'code', 'TOKEN_INVALID');
  end if;
  if not private.practice_lock(v_team) then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
  end if;

  if jsonb_typeof(p_members) is distinct from 'array' or jsonb_array_length(p_members) > 100 then
    return jsonb_build_object('ok', false, 'code', 'VALIDATION',
      'issues', jsonb_build_array(jsonb_build_object('field', 'members', 'code', 'OUT_OF_RANGE')));
  end if;

  -- 先にすべての要素を検査する（1件でも不正なら何も書き込まない）。
  for v_item in select e.item from jsonb_array_elements(p_members) as e(item) loop
    v_index := v_index + 1;
    if jsonb_typeof(v_item) is distinct from 'object'
       or jsonb_typeof(v_item -> 'id') is distinct from 'string'
       or (v_item ->> 'id') !~ c_uuid_pattern
       or jsonb_typeof(v_item -> 'name') is distinct from 'string'
       or jsonb_typeof(v_item -> 'gender') is distinct from 'string'
       or (v_item ->> 'gender') not in ('M', 'F', 'U') then
      v_issues := v_issues || jsonb_build_object('field', 'members[' || v_index || ']', 'code', 'INVALID_FORMAT');
      continue;
    end if;
    v_issue := private.name_issue(v_item ->> 'name', 20, 'team');
    if v_issue is not null then
      v_issues := v_issues || jsonb_build_object('field', 'members[' || v_index || '].name', 'code', v_issue);
    end if;
    if v_item ? 'position' and private.practice_int(v_item -> 'position') is null then
      v_issues := v_issues || jsonb_build_object('field', 'members[' || v_index || '].position', 'code', 'OUT_OF_RANGE');
    end if;
  end loop;
  if jsonb_array_length(v_issues) > 0 then
    return jsonb_build_object('ok', false, 'code', 'VALIDATION', 'issues', v_issues);
  end if;

  select count(*) into v_count from public.practice_members m where m.team_id = v_team;
  for v_item in select e.item from jsonb_array_elements(p_members) as e(item) loop
    v_id := (v_item ->> 'id')::uuid;
    v_name := btrim(v_item ->> 'name');
    v_gender := v_item ->> 'gender';
    if exists (select 1 from public.practice_members m
                where m.team_id = v_team
                  and (m.id = v_id or normalize(btrim(m.name), nfkc) = normalize(v_name, nfkc))) then
      v_unchanged := v_unchanged + 1;
    elsif v_count >= 100 then
      v_skipped := v_skipped + 1;
    else
      v_position := coalesce(private.practice_int(v_item -> 'position'), v_count);
      insert into public.practice_members (team_id, id, name, gender, participating, settings, position)
      values (v_team, v_id, v_name, v_gender, false, c_default_settings, least(greatest(v_position, 0), 99));
      v_count := v_count + 1;
      v_added := v_added + 1;
    end if;
  end loop;

  v_revision := private.practice_bump(v_team);
  return jsonb_build_object('ok', true, 'practice_revision', v_revision,
    'added', v_added, 'skipped', v_skipped, 'unchanged', v_unchanged);
end;
$$;

-- J-3. practice_delete_member: 名簿から外す（W21）。試合の4名の名前は残る（スナップショット）。すでに無ければ applied:false。
create function public.practice_delete_member(p_token text, p_member_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_team text;
  v_deleted int;
begin
  v_team := private.check_token(p_token);
  if v_team is null then
    return jsonb_build_object('ok', false, 'code', 'TOKEN_INVALID');
  end if;
  if not private.practice_lock(v_team) then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
  end if;
  if p_member_id is null then
    return jsonb_build_object('ok', false, 'code', 'VALIDATION',
      'issues', jsonb_build_array(jsonb_build_object('field', 'memberId', 'code', 'REQUIRED')));
  end if;

  delete from public.practice_members m where m.team_id = v_team and m.id = p_member_id;
  get diagnostics v_deleted = row_count;
  if v_deleted = 0 then
    return jsonb_build_object('ok', true, 'applied', false);
  end if;
  return jsonb_build_object('ok', true, 'applied', true, 'practice_revision', private.practice_bump(v_team));
end;
$$;

-- J-4. practice_set_participation: 参加/不参加（W22。AC-048・121）。人がいなければ applied:false（キューを詰まらせない）。
create function public.practice_set_participation(p_token text, p_member_id uuid, p_participating boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_team text;
  v_updated int;
begin
  v_team := private.check_token(p_token);
  if v_team is null then
    return jsonb_build_object('ok', false, 'code', 'TOKEN_INVALID');
  end if;
  if not private.practice_lock(v_team) then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
  end if;
  if p_member_id is null or p_participating is null then
    return jsonb_build_object('ok', false, 'code', 'VALIDATION',
      'issues', jsonb_build_array(jsonb_build_object('field', 'participation', 'code', 'REQUIRED')));
  end if;

  update public.practice_members m set participating = p_participating
   where m.team_id = v_team and m.id = p_member_id;
  get diagnostics v_updated = row_count;
  if v_updated = 0 then
    return jsonb_build_object('ok', true, 'applied', false);
  end if;
  return jsonb_build_object('ok', true, 'applied', true, 'practice_revision', private.practice_bump(v_team));
end;
$$;

-- J-5. practice_set_all_participation: 全員の参加状態を1回の操作で設定する（W29。AC-144）。
--      practice_revision は1だけ増える。changed は参加状態が変わった人数。
create function public.practice_set_all_participation(p_token text, p_participating boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_team text;
  v_changed int;
begin
  v_team := private.check_token(p_token);
  if v_team is null then
    return jsonb_build_object('ok', false, 'code', 'TOKEN_INVALID');
  end if;
  if not private.practice_lock(v_team) then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
  end if;
  if p_participating is null then
    return jsonb_build_object('ok', false, 'code', 'VALIDATION',
      'issues', jsonb_build_array(jsonb_build_object('field', 'participating', 'code', 'REQUIRED')));
  end if;

  update public.practice_members m set participating = p_participating
   where m.team_id = v_team and m.participating is distinct from p_participating;
  get diagnostics v_changed = row_count;
  return jsonb_build_object('ok', true, 'changed', v_changed, 'practice_revision', private.practice_bump(v_team));
end;
$$;

-- J-6. practice_set_matchups: 試合全体の対戦種類の許可/禁止（W23）。キーは固定の6つ（欠け・余り・真偽値以外は VALIDATION）。
create function public.practice_set_matchups(p_token text, p_matchups jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_keys constant text[] := array['MM_MM', 'FF_FF', 'MX_MX', 'MM_FF', 'MM_MX', 'FF_MX'];
  v_team text;
  v_key text;
begin
  v_team := private.check_token(p_token);
  if v_team is null then
    return jsonb_build_object('ok', false, 'code', 'TOKEN_INVALID');
  end if;
  if not private.practice_lock(v_team) then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
  end if;

  if jsonb_typeof(p_matchups) is distinct from 'object'
     or (select count(*) from jsonb_object_keys(p_matchups)) <> 6 then
    return jsonb_build_object('ok', false, 'code', 'VALIDATION',
      'issues', jsonb_build_array(jsonb_build_object('field', 'matchups', 'code', 'INVALID_FORMAT')));
  end if;
  foreach v_key in array c_keys loop
    if jsonb_typeof(p_matchups -> v_key) is distinct from 'boolean' then
      return jsonb_build_object('ok', false, 'code', 'VALIDATION',
        'issues', jsonb_build_array(jsonb_build_object('field', 'matchups', 'code', 'INVALID_FORMAT')));
    end if;
  end loop;

  insert into public.practice_settings (team_id, matchups, updated_at)
  values (v_team, p_matchups, now())
  on conflict (team_id) do update set matchups = excluded.matchups, updated_at = now();
  return jsonb_build_object('ok', true, 'practice_revision', private.practice_bump(v_team));
end;
$$;

-- J-7. practice_set_member_settings: 人ごとの設定だけを更新する（W28。AC-122）。不参加の人の設定も保持する。
--      人がいなければ applied:false。
create function public.practice_set_member_settings(p_token text, p_member_id uuid, p_settings jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_team text;
  v_issue text;
begin
  v_team := private.check_token(p_token);
  if v_team is null then
    return jsonb_build_object('ok', false, 'code', 'TOKEN_INVALID');
  end if;
  if not private.practice_lock(v_team) then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
  end if;
  if p_member_id is null then
    return jsonb_build_object('ok', false, 'code', 'VALIDATION',
      'issues', jsonb_build_array(jsonb_build_object('field', 'memberId', 'code', 'REQUIRED')));
  end if;

  if not exists (select 1 from public.practice_members m where m.team_id = v_team and m.id = p_member_id) then
    return jsonb_build_object('ok', true, 'applied', false);
  end if;

  v_issue := private.practice_settings_issue(
    coalesce((select jsonb_agg(m.id::text) from public.practice_members m where m.team_id = v_team), '[]'::jsonb),
    p_member_id, p_settings);
  if v_issue is not null then
    return jsonb_build_object('ok', false, 'code', 'VALIDATION',
      'issues', jsonb_build_array(jsonb_build_object('field', 'settings', 'code', v_issue)));
  end if;

  update public.practice_members m set settings = p_settings
   where m.team_id = v_team and m.id = p_member_id;
  return jsonb_build_object('ok', true, 'applied', true, 'practice_revision', private.practice_bump(v_team));
end;
$$;

-- J-8. practice_save_round: 1ラウンドを置き換えて保存する（W24。AC-128・129・138・141）。
--      play_date は今日（JST）から7日前まで・未来は1日まで（I-21）。round_no 1〜200・court_count 1〜25・
--      matches ≤ court_count・rest_names ≤ 100。保存後に総試合数が10000超なら古い試合から削除し、
--      試合が0件になったラウンド（保存したラウンドを除く）も同じトランザクションで削除する（A11）。
create function public.practice_save_round(p_token text, p_round jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_uuid_pattern constant text := '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$';
  c_max_matches constant int := 10000;
  v_team text;
  v_issues jsonb := '[]'::jsonb;
  v_issue text;
  v_today date := (now() at time zone 'Asia/Tokyo')::date;
  v_date date;
  v_round_no int;
  v_court_count int;
  v_rest jsonb;
  v_matches jsonb;
  v_item jsonb;
  v_index int := 0;
  v_court int;
  v_field text;
  v_score1 int;
  v_score2 int;
  v_ids uuid[] := array[]::uuid[];
  v_courts int[] := array[]::int[];
  v_id uuid;
  v_total bigint;
  v_revision bigint;
begin
  v_team := private.check_token(p_token);
  if v_team is null then
    return jsonb_build_object('ok', false, 'code', 'TOKEN_INVALID');
  end if;
  if not private.practice_lock(v_team) then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
  end if;

  if jsonb_typeof(p_round) is distinct from 'object' then
    return jsonb_build_object('ok', false, 'code', 'VALIDATION',
      'issues', jsonb_build_array(jsonb_build_object('field', 'round', 'code', 'INVALID_FORMAT')));
  end if;

  -- 日付（存在しない日付は INVALID_FORMAT。範囲外は OUT_OF_RANGE）。
  if jsonb_typeof(p_round -> 'play_date') is distinct from 'string'
     or (p_round ->> 'play_date') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
    v_issues := v_issues || jsonb_build_object('field', 'playDate', 'code', 'INVALID_FORMAT');
  else
    begin
      v_date := (p_round ->> 'play_date')::date;
    exception when others then
      v_issues := v_issues || jsonb_build_object('field', 'playDate', 'code', 'INVALID_FORMAT');
    end;
    if v_date is not null and (v_date < v_today - 7 or v_date > v_today + 1) then
      v_issues := v_issues || jsonb_build_object('field', 'playDate', 'code', 'OUT_OF_RANGE');
    end if;
  end if;

  v_round_no := private.practice_int(p_round -> 'round_no');
  if v_round_no is null or v_round_no not between 1 and 200 then
    v_issues := v_issues || jsonb_build_object('field', 'roundNo', 'code', 'OUT_OF_RANGE');
  end if;
  v_court_count := private.practice_int(p_round -> 'court_count');
  if v_court_count is null or v_court_count not between 1 and 25 then
    v_issues := v_issues || jsonb_build_object('field', 'courtCount', 'code', 'OUT_OF_RANGE');
  end if;

  v_rest := p_round -> 'rest_names';
  if jsonb_typeof(v_rest) is distinct from 'array' then
    v_issues := v_issues || jsonb_build_object('field', 'restNames', 'code', 'INVALID_FORMAT');
  elsif jsonb_array_length(v_rest) > 100 then
    v_issues := v_issues || jsonb_build_object('field', 'restNames', 'code', 'OUT_OF_RANGE');
  else
    for v_item in select e.item from jsonb_array_elements(v_rest) as e(item) loop
      if jsonb_typeof(v_item) is distinct from 'string' then
        v_issues := v_issues || jsonb_build_object('field', 'restNames', 'code', 'INVALID_FORMAT');
      else
        v_issue := private.name_issue(v_item #>> '{}', 20, 'team');
        if v_issue is not null then
          v_issues := v_issues || jsonb_build_object('field', 'restNames', 'code', v_issue);
        end if;
      end if;
    end loop;
  end if;

  v_matches := p_round -> 'matches';
  if jsonb_typeof(v_matches) is distinct from 'array' then
    v_issues := v_issues || jsonb_build_object('field', 'matches', 'code', 'INVALID_FORMAT');
  elsif v_court_count is not null and jsonb_array_length(v_matches) > v_court_count then
    v_issues := v_issues || jsonb_build_object('field', 'matches', 'code', 'OUT_OF_RANGE');
  else
    for v_item in select e.item from jsonb_array_elements(v_matches) as e(item) loop
      v_index := v_index + 1;
      v_field := 'matches[' || v_index || ']';
      if jsonb_typeof(v_item) is distinct from 'object'
         or jsonb_typeof(v_item -> 'id') is distinct from 'string'
         or (v_item ->> 'id') !~ c_uuid_pattern then
        v_issues := v_issues || jsonb_build_object('field', v_field, 'code', 'INVALID_FORMAT');
        continue;
      end if;
      v_id := (v_item ->> 'id')::uuid;
      if v_id = any (v_ids) then
        v_issues := v_issues || jsonb_build_object('field', v_field || '.id', 'code', 'DUPLICATE');
      end if;
      v_ids := v_ids || v_id;

      v_court := private.practice_int(v_item -> 'court');
      if v_court is null or v_court not between 1 and coalesce(v_court_count, 25) then
        v_issues := v_issues || jsonb_build_object('field', v_field || '.court', 'code', 'OUT_OF_RANGE');
      elsif v_court = any (v_courts) then
        v_issues := v_issues || jsonb_build_object('field', v_field || '.court', 'code', 'DUPLICATE');
      else
        v_courts := v_courts || v_court;
      end if;

      for v_field in select unnest(array['p1a', 'p1b', 'p2a', 'p2b']) loop
        if jsonb_typeof(v_item -> v_field) is distinct from 'string' then
          v_issues := v_issues || jsonb_build_object('field', 'matches[' || v_index || '].' || v_field, 'code', 'REQUIRED');
        else
          v_issue := private.name_issue(v_item ->> v_field, 20, 'team');
          if v_issue is not null then
            v_issues := v_issues || jsonb_build_object('field', 'matches[' || v_index || '].' || v_field, 'code', v_issue);
          end if;
        end if;
      end loop;

      v_score1 := private.practice_int(v_item -> 'score1');
      v_score2 := private.practice_int(v_item -> 'score2');
      if (jsonb_typeof(v_item -> 'score1') is not null and jsonb_typeof(v_item -> 'score1') <> 'null' and v_score1 is null)
         or (jsonb_typeof(v_item -> 'score2') is not null and jsonb_typeof(v_item -> 'score2') <> 'null' and v_score2 is null)
         or ((v_score1 is null) <> (v_score2 is null)) then
        v_issues := v_issues || jsonb_build_object('field', 'matches[' || v_index || '].score', 'code', 'INVALID_FORMAT');
      elsif v_score1 is not null and (v_score1 not between 0 and 30 or v_score2 not between 0 and 30) then
        v_issues := v_issues || jsonb_build_object('field', 'matches[' || v_index || '].score', 'code', 'OUT_OF_RANGE');
      end if;
    end loop;
  end if;

  if jsonb_array_length(v_issues) > 0 then
    return jsonb_build_object('ok', false, 'code', 'VALIDATION', 'issues', v_issues);
  end if;

  -- 置き換え: このラウンドの試合と、同じ id の試合（別ラウンドにあっても。後勝ち）を消してから入れ直す。
  delete from public.practice_matches m
   where m.team_id = v_team
     and ((m.play_date = v_date and m.round_no = v_round_no) or m.id = any (v_ids));

  insert into public.practice_rounds (team_id, play_date, round_no, court_count, rest_names)
  values (v_team, v_date, v_round_no, v_court_count,
          coalesce((select array_agg(btrim(e.item #>> '{}') order by e.ord)
                      from jsonb_array_elements(v_rest) with ordinality as e(item, ord)), array[]::text[]))
  on conflict (team_id, play_date, round_no) do update
    set court_count = excluded.court_count, rest_names = excluded.rest_names;

  insert into public.practice_matches
    (team_id, id, play_date, round_no, court_no, p1a, p1b, p2a, p2b, score1, score2)
  select v_team, (e.item ->> 'id')::uuid, v_date, v_round_no, (e.item ->> 'court')::smallint,
         btrim(e.item ->> 'p1a'), btrim(e.item ->> 'p1b'), btrim(e.item ->> 'p2a'), btrim(e.item ->> 'p2b'),
         (e.item ->> 'score1')::smallint, (e.item ->> 'score2')::smallint
    from jsonb_array_elements(v_matches) as e(item);

  -- 保持: 総試合数が10000を超えたら、古い試合（play_date → round_no → court_no 昇順）から削除する（AC-138）。
  select count(*) into v_total from public.practice_matches m where m.team_id = v_team;
  if v_total > c_max_matches then
    delete from public.practice_matches m
     where m.team_id = v_team
       and m.id in (select o.id from public.practice_matches o
                     where o.team_id = v_team
                     order by o.play_date, o.round_no, o.court_no
                     limit (v_total - c_max_matches));
  end if;
  -- 試合が0件になったラウンド（保存したラウンドを除く）を残さない（A11）。
  delete from public.practice_rounds r
   where r.team_id = v_team
     and not (r.play_date = v_date and r.round_no = v_round_no)
     and not exists (select 1 from public.practice_matches m
                      where m.team_id = r.team_id and m.play_date = r.play_date and m.round_no = r.round_no);

  v_revision := private.practice_bump(v_team);
  return jsonb_build_object('ok', true, 'practice_revision', v_revision);
end;
$$;

-- J-9. practice_set_result: 試合の結果を保存する（W25。AC-103・128）。0〜30 以外は RESULT_OUT_OF_RANGE。
--      試合がなければ applied:false（NOT_FOUND を返さない。M-6）。
create function public.practice_set_result(p_token text, p_match_id uuid, p_score1 smallint, p_score2 smallint)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_team text;
  v_updated int;
begin
  v_team := private.check_token(p_token);
  if v_team is null then
    return jsonb_build_object('ok', false, 'code', 'TOKEN_INVALID');
  end if;
  if not private.practice_lock(v_team) then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
  end if;
  if p_match_id is null or p_score1 is null or p_score2 is null then
    return jsonb_build_object('ok', false, 'code', 'VALIDATION',
      'issues', jsonb_build_array(jsonb_build_object('field', 'result', 'code', 'REQUIRED')));
  end if;
  if p_score1 not between 0 and 30 or p_score2 not between 0 and 30 then
    return jsonb_build_object('ok', false, 'code', 'RESULT_OUT_OF_RANGE');
  end if;

  update public.practice_matches m set score1 = p_score1, score2 = p_score2
   where m.team_id = v_team and m.id = p_match_id;
  get diagnostics v_updated = row_count;
  if v_updated = 0 then
    return jsonb_build_object('ok', true, 'applied', false);
  end if;
  return jsonb_build_object('ok', true, 'applied', true, 'practice_revision', private.practice_bump(v_team));
end;
$$;

-- J-10. practice_clear_result: 結果を消して結果なしに戻す（W26。AC-105）。試合がなければ applied:false。
create function public.practice_clear_result(p_token text, p_match_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_team text;
  v_updated int;
begin
  v_team := private.check_token(p_token);
  if v_team is null then
    return jsonb_build_object('ok', false, 'code', 'TOKEN_INVALID');
  end if;
  if not private.practice_lock(v_team) then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
  end if;
  if p_match_id is null then
    return jsonb_build_object('ok', false, 'code', 'VALIDATION',
      'issues', jsonb_build_array(jsonb_build_object('field', 'matchId', 'code', 'REQUIRED')));
  end if;

  update public.practice_matches m set score1 = null, score2 = null
   where m.team_id = v_team and m.id = p_match_id;
  get diagnostics v_updated = row_count;
  if v_updated = 0 then
    return jsonb_build_object('ok', true, 'applied', false);
  end if;
  return jsonb_build_object('ok', true, 'applied', true, 'practice_revision', private.practice_bump(v_team));
end;
$$;

-- J-11. practice_clear_all: そのチームの試合・ラウンドをすべて消す（W27。AC-130）。名簿・対戦設定は残す。
create function public.practice_clear_all(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_team text;
begin
  v_team := private.check_token(p_token);
  if v_team is null then
    return jsonb_build_object('ok', false, 'code', 'TOKEN_INVALID');
  end if;
  if not private.practice_lock(v_team) then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
  end if;

  delete from public.practice_rounds r where r.team_id = v_team;  -- 試合は on delete cascade で消える
  return jsonb_build_object('ok', true, 'practice_revision', private.practice_bump(v_team));
end;
$$;

-- J-12. practice_get_state: 運営の画面用の読み取り（R5）。ロックを取らない。
--       名簿（id・settings を含む）・対戦設定・今日（JST）の全ラウンド（試合に id）・全期間の成績・版数。
create function public.practice_get_state(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_team text;
  v_today date := (now() at time zone 'Asia/Tokyo')::date;
begin
  v_team := private.check_token(p_token);
  if v_team is null then
    return jsonb_build_object('ok', false, 'code', 'TOKEN_INVALID');
  end if;

  return jsonb_build_object(
    'ok', true,
    'api_version', 1,
    'today', v_today,
    'practice_revision', (select a.practice_revision from public.app_state a where a.team_id = v_team),
    'members', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', m.id, 'name', m.name, 'gender', m.gender, 'participating', m.participating,
               'settings', m.settings, 'position', m.position)
             order by m.position, m.name)
        from public.practice_members m where m.team_id = v_team), '[]'::jsonb),
    'matchups', private.practice_matchups(v_team),
    'today_rounds', private.practice_day_rounds(v_team, v_today, true),
    'standings', private.practice_standings(v_team));
end;
$$;

-- J-13. get_practice_view: 公開用の読み取り（R4）。名前・性別・参加状態・今日の試合・通算成績だけを返す
--       （member_id・settings・トークンは返さない）。current_round は今日の最大の round_no（試合があるラウンド。なければ null）。
create function public.get_practice_view(p_team_id text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Asia/Tokyo')::date;
  v_rounds jsonb;
begin
  if p_team_id is null or not exists (select 1 from public.teams t where t.id = p_team_id) then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
  end if;

  v_rounds := private.practice_day_rounds(p_team_id, v_today, false);
  return jsonb_build_object(
    'ok', true,
    'api_version', 1,
    'today', v_today,
    'members', coalesce((
      select jsonb_agg(jsonb_build_object('name', m.name, 'gender', m.gender, 'participating', m.participating)
             order by m.position, m.name)
        from public.practice_members m where m.team_id = p_team_id), '[]'::jsonb),
    'current_round', (
      select e.item
        from jsonb_array_elements(v_rounds) as e(item)
       where jsonb_array_length(e.item -> 'matches') > 0
       order by (e.item ->> 'round_no')::int desc
       limit 1),
    'today_rounds', v_rounds,
    'standings', private.practice_standings(p_team_id));
end;
$$;

-- J-14. 実行権限（練習 RPC 13本）。revoke all のあと anon・authenticated に付与（現行の記法）。
revoke all on function public.practice_upsert_member(text, jsonb) from public, anon, authenticated;
revoke all on function public.practice_import_members(text, jsonb) from public, anon, authenticated;
revoke all on function public.practice_delete_member(text, uuid) from public, anon, authenticated;
revoke all on function public.practice_set_participation(text, uuid, boolean) from public, anon, authenticated;
revoke all on function public.practice_set_all_participation(text, boolean) from public, anon, authenticated;
revoke all on function public.practice_set_matchups(text, jsonb) from public, anon, authenticated;
revoke all on function public.practice_set_member_settings(text, uuid, jsonb) from public, anon, authenticated;
revoke all on function public.practice_save_round(text, jsonb) from public, anon, authenticated;
revoke all on function public.practice_set_result(text, uuid, smallint, smallint) from public, anon, authenticated;
revoke all on function public.practice_clear_result(text, uuid) from public, anon, authenticated;
revoke all on function public.practice_clear_all(text) from public, anon, authenticated;
revoke all on function public.practice_get_state(text) from public, anon, authenticated;
revoke all on function public.get_practice_view(text) from public, anon, authenticated;
grant execute on function public.practice_upsert_member(text, jsonb) to anon, authenticated;
grant execute on function public.practice_import_members(text, jsonb) to anon, authenticated;
grant execute on function public.practice_delete_member(text, uuid) to anon, authenticated;
grant execute on function public.practice_set_participation(text, uuid, boolean) to anon, authenticated;
grant execute on function public.practice_set_all_participation(text, boolean) to anon, authenticated;
grant execute on function public.practice_set_matchups(text, jsonb) to anon, authenticated;
grant execute on function public.practice_set_member_settings(text, uuid, jsonb) to anon, authenticated;
grant execute on function public.practice_save_round(text, jsonb) to anon, authenticated;
grant execute on function public.practice_set_result(text, uuid, smallint, smallint) to anon, authenticated;
grant execute on function public.practice_clear_result(text, uuid) to anon, authenticated;
grant execute on function public.practice_clear_all(text) to anon, authenticated;
grant execute on function public.practice_get_state(text) to anon, authenticated;
grant execute on function public.get_practice_view(text) to anon, authenticated;

-- =====================================================================
-- 節 K: 末尾検査（m-7。AC-006〜010・097）
--   節 A の _mig_before と比較し、不一致は raise exception（トランザクションごと巻き戻る。AC-010）。
--   例外のメッセージに行の内容・ハッシュ・値を含めない（不一致の事実だけを書く）。
-- =====================================================================
do $$
declare
  v_before record;
  v_fn text;
  v_table text;
begin
  select * into v_before from _mig_before;

  -- 件数: events・roster_members・matches が移行前と一致し、events はすべて kpc-yokohama。
  if (select count(*) from public.events) <> v_before.events_count then
    raise exception '移行の検査に失敗しました: events の件数が移行前と一致しません' using errcode = '55000';
  end if;
  if (select count(*) from public.events e where e.team_id <> 'kpc-yokohama') <> 0 then
    raise exception '移行の検査に失敗しました: events に kpc-yokohama 以外の行があります' using errcode = '55000';
  end if;
  if (select count(*) from public.roster_members) <> v_before.roster_count then
    raise exception '移行の検査に失敗しました: roster_members の件数が移行前と一致しません' using errcode = '55000';
  end if;
  if (select count(*) from public.matches) <> v_before.matches_count then
    raise exception '移行の検査に失敗しました: matches の件数が移行前と一致しません' using errcode = '55000';
  end if;

  -- app_state: kpc-yokohama の1行。current_event_id は移行前と同じ。mode は 'match'。
  if (select count(*) from public.app_state) <> 1
     or not exists (select 1 from public.app_state a
                     where a.team_id = 'kpc-yokohama'
                       and a.current_event_id is not distinct from v_before.current_event_id
                       and a.mode = 'match') then
    raise exception '移行の検査に失敗しました: app_state が期待の1行ではありません' using errcode = '55000';
  end if;

  -- 運営PINのハッシュ: 行数が一致し、移行前に1行なら pin_hash が同一（値は出さない）。
  if (select count(*) from private.team_pin) <> v_before.admin_pin_rows then
    raise exception '移行の検査に失敗しました: team_pin の行数が移行前の運営PINの行数と一致しません' using errcode = '55000';
  end if;
  if v_before.admin_pin_rows = 1 and not exists (
       select 1 from private.team_pin p
        where p.team_id = 'kpc-yokohama' and p.pin_hash is not distinct from v_before.admin_pin_hash) then
    raise exception '移行の検査に失敗しました: 運営PINのハッシュが移行前と一致しません' using errcode = '55000';
  end if;

  -- 開発者PINはマイグレーションが行を作らない。
  if exists (select 1 from private.dev_pin) then
    raise exception '移行の検査に失敗しました: dev_pin に行があります' using errcode = '55000';
  end if;

  -- 旧物が残っていない。
  if to_regclass('private.admin_pin') is not null or to_regclass('public.practice_sessions') is not null then
    raise exception '移行の検査に失敗しました: 旧テーブルが残っています' using errcode = '55000';
  end if;

  -- 権限の最終確認（AC-097）: テーブルは anon・authenticated に練習・teams・private の権限がない。
  foreach v_table in array array[
    'public.teams', 'public.practice_members', 'public.practice_settings', 'public.practice_rounds',
    'public.practice_matches', 'private.team_pin', 'private.dev_pin', 'private.admin_token'] loop
    if has_table_privilege('anon', v_table, 'select, insert, update, delete')
       or has_table_privilege('authenticated', v_table, 'select, insert, update, delete') then
      raise exception '権限の検査に失敗しました: anon・authenticated に表の権限があります' using errcode = '42501';
    end if;
  end loop;
  -- 一方、app_state は匿名の SELECT だけが許される（Realtime・公開ページ）。
  if not has_table_privilege('anon', 'public.app_state', 'select')
     or has_table_privilege('anon', 'public.app_state', 'insert, update, delete') then
    raise exception '権限の検査に失敗しました: app_state の権限が期待と異なります' using errcode = '42501';
  end if;

  -- 関数: SQL Editor 専用・内部用の関数は anon・authenticated が実行できない。
  foreach v_fn in array array[
    'private.set_dev_pin_hash(text)', 'private.set_team_pin(text, text)', 'private.set_team_pin_hash(text, text)',
    'private.check_token(text)', 'private.check_team_pin(text, text)', 'private.check_dev_pin(text)',
    'private.practice_settings_issue(jsonb, uuid, jsonb)', 'private.practice_bump(text)'] loop
    if has_function_privilege('anon', v_fn, 'execute') or has_function_privilege('authenticated', v_fn, 'execute') then
      raise exception '権限の検査に失敗しました: 内部の関数を anon・authenticated が実行できます' using errcode = '42501';
    end if;
  end loop;
  -- 公開する関数は anon が実行できる。
  foreach v_fn in array array[
    'public.get_snapshot(text, uuid)', 'public.get_team(text)', 'public.get_practice_view(text)',
    'public.team_login(text, text)', 'public.team_logout(text)', 'public.practice_get_state(text)',
    'public.practice_save_round(text, jsonb)', 'public.dev_login(text)'] loop
    if not has_function_privilege('anon', v_fn, 'execute') then
      raise exception '権限の検査に失敗しました: 公開する関数を anon が実行できません' using errcode = '42501';
    end if;
  end loop;
end;
$$;

commit;
