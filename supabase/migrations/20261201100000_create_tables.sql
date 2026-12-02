-- マイグレーション1: create_tables
-- 設計: infra-interface-design.md 2.1（テーブル定義）・2.3（マイグレーション方針）
-- 内容: pgcrypto 拡張、private スキーマ、5テーブル（public 4 + private.admin_pin）、制約、app_state の初期1行。
-- 注意: 既存マイグレーションは編集しない（変更は新しいファイルの追加で行う）。
-- 注意: 運営PINのハッシュ行は作らない（private.set_admin_pin が作成する。PINをリポジトリに含めない）。

-- pgcrypto は extensions スキーマに置く（関数側は search_path='' のため extensions.crypt と明示して呼ぶ）。
create extension if not exists pgcrypto with schema extensions;

-- API 非公開スキーマ（config.toml の api.schemas に含めない）。
create schema if not exists private;

-- ---------------------------------------------------------------------
-- public.events（イベント）
-- ---------------------------------------------------------------------
create table public.events (
  id                 uuid primary key default gen_random_uuid(),
  name               text not null
                       check (char_length(btrim(name)) between 1 and 40),
  team1_name         text not null default 'チームA'
                       check (char_length(btrim(team1_name)) between 1 and 20),
  team2_name         text not null default 'チームB'
                       check (char_length(btrim(team2_name)) between 1 and 20),
  start_time         time(0) not null default '19:25',
  match_minutes      smallint not null default 8
                       check (match_minutes between 1 and 60),
  court_count        smallint not null default 6
                       check (court_count between 1 and 6),
  current_round      smallint not null default 0
                       check (current_round >= 0),
  round_count        smallint not null default 0
                       check (round_count between 0 and 30),
  revision           bigint not null default 1,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  matches_updated_at timestamptz,
  constraint events_current_round_within_round_count
    check (current_round <= round_count)
);

comment on table public.events is 'イベント。revision は運営RPCのみが増やす（Realtime の通知源）。';

-- ---------------------------------------------------------------------
-- public.roster_members（名簿）
-- ---------------------------------------------------------------------
create table public.roster_members (
  event_id uuid not null references public.events (id) on delete cascade,
  team     smallint not null check (team in (1, 2)),
  position smallint not null check (position between 0 and 49),
  name     text not null check (char_length(name) between 1 and 20),
  primary key (event_id, team, position),
  constraint roster_members_event_name_key unique (event_id, name)
);

comment on table public.roster_members is '名簿。名簿全体（両チーム）で名前は一意。';

-- ---------------------------------------------------------------------
-- public.matches（試合。1行 = 1ラウンド・1コートの1試合）
-- NULL の枠は OPEN（休憩者の割当待ち）。
-- ---------------------------------------------------------------------
create table public.matches (
  event_id uuid not null references public.events (id) on delete cascade,
  round    smallint not null check (round between 1 and 30),
  court    char(1) not null check (court in ('A', 'B', 'C', 'D', 'E', 'F')),
  slot_p1a text check (slot_p1a is null or char_length(slot_p1a) between 1 and 20),
  slot_p1b text check (slot_p1b is null or char_length(slot_p1b) between 1 and 20),
  slot_p2a text check (slot_p2a is null or char_length(slot_p2a) between 1 and 20),
  slot_p2b text check (slot_p2b is null or char_length(slot_p2b) between 1 and 20),
  primary key (event_id, round, court)
);

comment on table public.matches is '試合。slot_p1a/p1b=ペア1の1・2人目、slot_p2a/p2b=ペア2の1・2人目。NULL=OPEN。';

-- ---------------------------------------------------------------------
-- public.app_state（アプリ全体の状態。常に1行）
-- ---------------------------------------------------------------------
create table public.app_state (
  id               boolean primary key default true check (id),
  current_event_id uuid references public.events (id) on delete set null,
  revision         bigint not null default 1,
  updated_at       timestamptz not null default now()
);

comment on table public.app_state is '現在イベントの選択状態。id が常に true のため1行しか持てない。';

insert into public.app_state (id) values (true);

-- ---------------------------------------------------------------------
-- private.admin_pin（運営PIN。API 非公開）
-- 行は private.set_admin_pin が作成する（ここでは作らない）。
-- ---------------------------------------------------------------------
create table private.admin_pin (
  id           boolean primary key default true check (id),
  pin_hash     text not null,
  failed_count smallint not null default 0,
  locked_until timestamptz,
  updated_at   timestamptz not null default now()
);

comment on table private.admin_pin is '運営PINのbcryptハッシュと失敗ロック状態。API非公開。';
