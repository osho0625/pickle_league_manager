# 差分設計: DB（テーブル・移行・RLS・権限・RPC 一覧と署名）

> メインファイル: [delta-design.md](./delta-design.md) の「新規追加の設計」より分割。段階 S1・S2・S3・S6。
> 詳細な列定義・JSON 契約・失敗コードは [delta-infra-interface.md](./delta-infra-interface.md) の 2〜4 章が正。本書は切替用マイグレーション1本の節ごとに before→after と署名を固定する。
> QA 差し戻し（Step5）での改訂: マイグレーションを1ファイルに統合（C-2）、`team_pin` の作成を1か所に（M-1）、開発者PINはハッシュだけを渡す（M-3）、`teams` の直接 SELECT を外す（M-4）、拡張関数の修飾（M-5）、RPC 引数名の規則（担当1 M-1）ほか。

## 1. マイグレーションのファイル（D-T02・C-2）

現行の最後は `20261205200000_practice_sessions.sql`（既存は10本。編集しない）。**新規は1本だけ**追加する。

| ファイル名 | 内容 |
|---|---|
| `20261210100000_team_mode.sql` | 下表の節 A〜K を、この順に1ファイルへ書く |

**1ファイルにする理由（C-2）**: 7本に分けると、途中のファイルで失敗したとき「前半だけ適用された」状態が残り、旧フロントも新フロントも動かない。1本なら、全体が1トランザクションで適用され、失敗時は何も適用されない（旧スキーマのまま）。

| 節 | 旧区分（設計上の呼称） | 内容 | 章 |
|---|---|---|---|
| A | （新設） | 前提検査（`practice_sessions` が空。**`events` に行があるときだけ** `private.admin_pin` がちょうど1行）と、移行前の件数・ハッシュを temp table に保存 | 2.1 |
| B | 11 | `teams`、`kpc-yokohama` の作成 | 2.2 |
| C | 12 | `private` の表（`team_pin`・`dev_pin`・`admin_token`）の作成と RLS。**`team_pin` の作成・列・RLS はここだけ** | 3 |
| D | 11 | 既存データの移行（`events.team_id`・`app_state` の作り替え・`admin_pin`→`team_pin` のハッシュ移送・`mode`）と旧物の削除 | 2.3 |
| E | 12 | `private` の関数（`check_token`・`check_team_pin`・`check_dev_pin`・`set_team_pin`・`set_team_pin_hash`・`set_dev_pin_hash`） | 3 |
| F | 13 | 読み取り・ログイン RPC | 4.1 |
| G | 14 | 運営 RPC | 4.2 |
| H | 15 | 開発者 RPC | 4.3 |
| I | 16 | 練習 v2 のテーブルと旧物の削除 | 5 |
| J | 17 | 練習 RPC | 6 |
| K | （新設） | 末尾検査（temp table と比較） | 2.4 |

- **ファイルの先頭は `begin;`、末尾は `commit;`（A15）**。節 A の `create temp table … on commit drop` は、この `commit;` で消える。前進のみ（ダウンマイグレーションは作らない。現行方針）。冒頭の `set search_path = ''` ではなく**完全修飾名**を用いる（現行の記法）。
- **拡張関数の修飾規則（M-5）**: 関数は `set search_path = ''` で動くため、pgcrypto の関数は必ず `extensions.digest`・`extensions.gen_random_bytes`・`extensions.crypt`・`extensions.gen_salt` と書く（現行マイグレーション1が `create extension … with schema extensions`、現行の `set_admin_pin` が `extensions.crypt`・`extensions.gen_salt('bf', 10)` を使うのと同じ）。修飾のない呼び出しは、pgTAP の「全関数の本文に `digest(`・`crypt(` などが修飾なしで現れない」検査（`pg_proc.prosrc` の正規表現）で拒否する。
- **単一トランザクションの確認**: Supabase CLI が1ファイルを1トランザクションで適用することを、CI の移行リハーサル（delta-design-tests.md 6章）の「途中で失敗させる」ケースで検証する（失敗後に `teams` が存在せず `private.admin_pin` が残る）。`begin;`／`commit;` は上記のとおり常に明示する（CLI の挙動に依存しない）。トランザクション内で実行できない文（`create index concurrently`・`create extension` の新規作成）は使わない。
- **RPC の引数名の規則（担当1 M-1）**: クライアントのバンドルに出る関数名・引数名・応答の項目名に、`check:dist` の禁止語（`admin_pin`・`dev_pin`・`team_pin`・`pin_hash`・`token_hash`・`admin_token` など）を含めない。運営ログインの PIN と開発者の PIN は `p_pin`、開発者 RPC が受け取る新しい運営 PIN は `p_new_pin`、トークンは `p_token`。これに合わせ、開発者 RPC `dev_reset_team_pin` は **`dev_reset_operator_pin`** に改名する（旧名は `team_pin` を含む）。`private.*` の関数・表の名前はクライアントに現れないため対象外。

## 2. 節 A・B・D・K: teams と既存データの移行（AC-003・006〜010）

### 2.1 節 A: 前提検査と移行前の保存（M-2・m-7）

先頭の `do $$ … $$` で次を検査し、**破壊的な処理の前に** `raise exception`（メッセージに行の内容を含めない）する。

1. `exists (select 1 from public.practice_sessions)` なら中断（人が判断。AC-009）。
2. **`events` に行がある（既存データあり）とき**は、`(select count(*) from private.admin_pin) <> 1` なら中断（運営 PIN の行がちょうど1行であること。0行なら移行後に誰もログインできず、2行以上は移送の対象が曖昧になる）。**`events` が空**（空の DB。CI の `db reset` など）で `admin_pin` も0行なら中断せず、節 B で `kpc-yokohama`、節 D で `app_state` だけを作り、**`team_pin` の行は作らない**（`admin_pin` が2行以上なら、events の有無に関わらず中断）。

続いて `create temp table _mig_before on commit drop as select …` で、移行前の次を1行に保存する: `events` 件数・`roster_members` 件数・`matches` 件数・現在のイベント ID（`app_state.current_event_id`）・`private.admin_pin` の `pin_hash`（0行なら NULL）と、`admin_pin` の行数。

### 2.2 節 B: teams（before → after）

| 対象 | before | after |
|---|---|---|
| `public.teams` | なし | `id text primary key`（CHECK: `^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$` かつ `id <> all (<予約語34語>)`）、`display_name text not null`（CHECK: `char_length(btrim(display_name)) between 1 and 20`）、`created_at timestamptz not null default now()`。`BEFORE UPDATE` トリガー `teams_id_immutable` で `id` の変更を `raise exception`（AC-109） |
| `public.teams` の権限 | — | **`enable row level security`、ポリシーなし、anon・authenticated に権限なし**（M-4・m-3。直接の SELECT で全チームの一覧を取らせない。チームIDは秘密ではない）。読み取りは SECURITY DEFINER の `get_team(p_team_id)` だけ（4.1） |

`insert into public.teams (id, display_name) values ('kpc-yokohama', 'KPC')`（AC-006）。

### 2.3 節 D: 既存データの移行（順序固定）

| 対象 | before | after |
|---|---|---|
| `public.events` | `team_id` なし | `team_id text not null references public.teams(id) on delete cascade`、`events_team_id_idx (team_id, created_at)`。手順: null 許容で追加→`update public.events set team_id = 'kpc-yokohama'`（既存の全イベント。AC-007・010）→`set not null`＋外部キー＋索引。`events` の権限はテーブル単位の SELECT の grant（列限定ではない）なので、`team_id` 列は追加の grant なしで読める（A3） |
| `public.app_state` | `id boolean primary key`（1行）・`current_event_id`・`revision`・`updated_at` | `team_id text primary key references teams on delete cascade`・`current_event_id uuid null references events on delete set null`・`mode text null check (mode in ('practice','match'))`・`revision bigint not null default 1`・`practice_revision bigint not null default 1`・`updated_at`。トリガー `app_state_event_same_team`: `current_event_id` のイベントの `team_id` が一致しなければ拒否。作り替えは `app_state_v2` を作る→`insert … select 'kpc-yokohama', current_event_id, revision, **'match'**` →drop→rename。**移行直後の `kpc-yokohama` の `mode` は `'match'`（交流戦）**（m-6。移行直後に公開ページが「まだ公開されていません」にならず、現行どおり交流戦が見える） |
| `app_state` の公開 | RLS＋`app_state_select_all`＋`grant select` | 同じ形（`team_id` 列を含む）。publication は `do $$ … pg_publication_tables …` の形で冪等に `alter publication supabase_realtime add table public.app_state` を再実行。`teams` と練習のテーブルは publication に入れない |
| `private.team_pin` への移送 | — | 節 C が作った表へ `insert into private.team_pin (team_id, pin_hash, failed_count, locked_until) select 'kpc-yokohama', pin_hash, failed_count, locked_until from private.admin_pin`（**ハッシュのまま。平文を経由しない**。AC-008。`events` ありのときは行数が節 A で1行と確認済み。`events` が空で `admin_pin` が0行なら、この移送は0行で何も作らない） |
| 旧物 | `private.admin_pin`・`private.check_pin(text)`・`private.set_admin_pin(text)`・`public.admin_verify_pin(text)` | すべて drop |

### 2.4 節 K: 末尾検査（m-7）

ファイル末尾の `do $$ … $$` で、節 A の `_mig_before` と次を比較し、不一致は `raise exception`（トランザクションごと巻き戻る。AC-010）。

- `events` 件数が移行前と一致し、すべて `team_id = 'kpc-yokohama'`（数の一致が目的。`not null` と外部キーで自明な「属さない行が0件」の検査は置かない）。
- `roster_members`・`matches` の件数が移行前と一致。
- `app_state` が `kpc-yokohama` の1行で、`current_event_id` が移行前と同じ、`mode = 'match'`。
- `private.team_pin` の行数が移行前の `admin_pin` の行数と一致し、移行前に1行（`events` ありのとき）なら `pin_hash` が移行前の `private.admin_pin.pin_hash` と**同一**（ハッシュの移送の確認。値は出さず、不一致の事実だけを例外にする）。移行前が0行（空の DB）なら `team_pin` は0行であること。

### RLS・権限（現行マイグレーション2の `alter default privileges … revoke all` が前提）

| 対象 | 設計 |
|---|---|
| `teams` | 2.2 のとおり（権限なし。**anon の直接 SELECT なし**） |
| `app_state`（作り直し） | RLS＋`app_state_select_all`＋`grant select`（現行と同じ形） |
| `events` | 既存のポリシー・権限を維持（テーブル単位の SELECT。`team_id` は追加の grant 不要。A3） |

## 3. 節 C・E: private の表と関数（AC-005・024・028・029・084・085・115）

| テーブル（`private`。RLS 有効・ポリシーなし・権限なし。**節 C で1回だけ作る**） | 列 |
|---|---|
| `private.team_pin` | `team_id text primary key references public.teams on delete cascade`・`pin_hash text not null`・`failed_count smallint not null default 0`・`locked_until timestamptz`・`updated_at timestamptz not null default now()` |
| `private.dev_pin` | `id boolean primary key default true check (id)`・`pin_hash text not null`・`failed_count smallint not null default 0`・`locked_until timestamptz`・`updated_at`。**マイグレーションは行を作らない** |
| `private.admin_token` | `token_hash text primary key`・`team_id text not null references public.teams on delete cascade`・`created_at timestamptz not null default now()`、`admin_token_team_id_idx (team_id)` |

| 関数（`private`。API 非公開。`security definer`・`set search_path = ''`） | 署名・振る舞い |
|---|---|
| `private.check_token(p_token text) returns text` | `encode(extensions.digest(p_token, 'sha256'), 'hex')` で `admin_token` を主キー検索し、`team_id` を返す。なければ NULL。トークンの更新・延長はしない（期限なし。AC-113） |
| `private.check_team_pin(p_team_id text, p_pin text) returns jsonb` | 成功時 NULL、失敗時エンベロープ。`team_pin` 行を `FOR UPDATE`。ロック中は `LOCKED`（`retry_after_seconds`）。5回連続の失敗で60秒ロック。PIN 行がなければ `extensions.crypt` のダミー計算を1回行い `PIN_INVALID`（応答時間を揃える。I-9）。**`PIN_INVALID` に `remaining_attempts` を含めない**（存在するチームと存在しないチームで応答の形を同じにする。M-4） |
| `private.check_dev_pin(p_pin text) returns jsonb` | 同形。`dev_pin` 行がなければ `DEV_PIN_NOT_SET`。失敗時は残り回数を返さない（`DEV_PIN_INVALID` は `ok` と `code` だけ。ロック時の `retry_after_seconds` だけを返す。`dev_login`・`dev_*` の失敗も同じ）。5回失敗で10分ロック（`DEV_LOCKED`、`retry_after_seconds` 最大600） |
| `private.set_team_pin(p_team_id text, p_pin text) returns void` | 形式検査（8〜64文字・制御文字なし）→ `extensions.crypt(p_pin, extensions.gen_salt('bf', 10))` → upsert。失敗回数・ロックをリセット。`dev_create_team`・`dev_reset_operator_pin` が呼ぶ |
| `private.set_team_pin_hash(p_team_id text, p_hash text) returns void` | **SQL だけの再設定用（A8）。** `set_dev_pin_hash` と同じ形式検査（bcrypt の形式。値を例外に含めない）で `team_pin` を upsert し、失敗回数・ロックをリセット。**anon・authenticated に実行権限を付与しない**。トークンの削除は呼び出し側が行う（delta-design-release.md 7章） |
| `private.set_dev_pin_hash(p_hash text) returns void` | **平文の PIN を受け取らない**（M-3）。`p_hash` が bcrypt の形式（正規表現 `^\$2[ay]\$(0[4-9]\|[12][0-9]\|3[01])\$[./A-Za-z0-9]{53}$`）でなければ `raise exception`（メッセージに値を含めない）。`$2a$`・`$2y$` だけを受け付ける（`$2b$` は pgcrypto の `crypt` との互換が未確認のため受け付けない。ハッシュ生成スクリプトは `$2a$` を出す）。`dev_pin` の1行を upsert し、失敗回数・ロックをリセット（ロックの復旧にも使える）。**anon・authenticated に実行権限を付与しない**（SQL Editor からのみ）。旧設計の `private.set_dev_pin(text)`（平文）は作らない |
| `private.event_of_team(p_event_id uuid, p_team_id text) returns boolean` | `exists (select 1 from public.events where id = p_event_id and team_id = p_team_id)`（チーム越えの検査の共通化。実装時に不要と判断すれば各 RPC に直書きしてよい） |

- `private.touch_event`・`name_issue`・`match_table_issues`・`roster_names_of_matches`・`rewrite_roster` は**変更なし**。
- 開発者 PIN のハッシュの作り方（M-3）: 手元で `scripts/print-set-dev-pin-sql.mjs` が環境変数 `DEV_PIN_VALUE` を読み、`bcryptjs`（devDependency。バージョン固定）で cost 10 のハッシュを作り（先頭が `$2b$` なら `$2a$` に置換。ASCII の PIN では同値）、`select private.set_dev_pin_hash('<ハッシュ>');` だけを標準出力へ出す。**平文は DB・ログ・標準出力のどこにも出ない**。pgcrypto の `crypt(平文, 保存ハッシュ)` と互換であることは、移行リハーサルで `dev_login` の成功と誤 PIN の失敗を確認して担保する。

## 4. 節 F・G・H: RPC の置換（署名一覧）

共通: エンベロープ `{"ok": true, …}` / `{"ok": false, "code": …}`、冪等、`set search_path = ''`。旧署名は**先に `drop function`**（`create or replace` では別関数になり旧署名が公開のまま残るため）。引数名は 1章の規則に従う。

### 4.1 節 F（読み取り・ログイン）

| 関数 | before | after |
|---|---|---|
| `public.get_snapshot` | `(p_event_id uuid default null)`（INVOKER。`app_state where id`） | `(p_team_id text, p_event_id uuid default null) returns jsonb`（INVOKER。`app_state where team_id = p_team_id`。イベントがそのチームに属さなければ `event: null`。戻りに `team_id` を追加。`api_version` は 1） |
| `public.get_team` | なし | `(p_team_id text) returns jsonb`（**SECURITY DEFINER**・`set search_path = ''`。`teams` に anon の権限がないため。M-4・m-3）。存在しなければ `{"ok": true, "team": null}`。存在すれば `team: {id, display_name, mode, current_event_id, revision, practice_revision}`。**引数の形式検査は行わない**（不正な形式は存在しない扱いで `team: null`）。AC-011〜018・123・124・142 |
| `public.team_login` | `admin_verify_pin(p_pin)` | `(p_team_id text, p_pin text) returns jsonb`。形式不正 `VALIDATION`。`check_team_pin`→失敗なら返す。成功: `extensions.gen_random_bytes(32)` を16進化してトークン生成→`extensions.digest` の SHA-256 を `admin_token` に insert→`{"ok": true, "token", "team_id", "display_name", "mode"}`。**チーム不存在も、存在するチームの PIN 誤りも、同じ形の `{"ok": false, "code": "PIN_INVALID"}`（`remaining_attempts` を含めない）**。ロック（`LOCKED`）は存在するチームだけに起きる（残る差。`get_team` が存在確認を仕様として公開するため、秘匿の対象は PIN であり存在ではない） |
| `public.team_logout` | なし | `(p_token text) returns jsonb`。該当行を delete。なくても `{"ok": true}` |

**S-1 の目的（M-4・A3）**: **チームID は秘密ではない**（公開ページの URL・QR に載り、`app_state` と `events` から匿名で列挙できる）。したがって列挙の抑止は目的ではなく、目的は「チームの列挙の抑止」ではなく、①**PIN の総当たり耐性**（ログインの失敗応答を存在・不在で同形にし、bcrypt のダミー計算で応答時間を揃え、チームごとの失敗ロックを数える）、②**一覧 RPC・`teams` の直接読み取りを作らない**こと、の2点。**ID を指定した存在確認は仕様**（`get_team`・AC-014）であり、秘匿しない。pgTAP の検証は「anon が `teams` を直接読めない」までとする。

**TeamId の検証順序（M-8）**: クライアントは、`TeamId.tryCreate` で形式検証を通った値だけを `get_team`・Realtime の `filter`（`team_id=eq.<値>`）・URL（共有リンク）に渡す。検証に通らない入力は、サーバーへ送らず「チームが見つからない」と同じ扱いにする。Realtime のフィルタ文字列へ未検証の文字列を連結しない（フィルタの注入の防止。形式 `^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$` はカンマ・ピリオド・引用符を含まない）。

### 4.2 節 G（運営 RPC）

| 関数 | before → after |
|---|---|
| `admin_create_event`・`admin_set_current_event`・`admin_update_event_settings`・`admin_set_current_round`・`admin_assign_rest_player`・`admin_import_match_table`・`admin_open_slot_from_round`・`admin_restore_open_slots`・`admin_rename_member`・`admin_restore_rename_member`（10本） | 第1引数 `p_pin text` → `p_token text`。他の引数・戻り・失敗コードは不変。先頭を `v_team := private.check_token(p_token); if v_team is null then return jsonb_build_object('ok', false, 'code', 'TOKEN_INVALID'); end if;` にし、`event_id` を受ける RPC は `events.team_id = v_team` を検査（不一致は `NOT_FOUND`）。`admin_create_event` は `team_id = v_team` で insert し、同 ID で別チームの行があれば `NOT_FOUND`。`admin_set_current_event` は `app_state where team_id = v_team` を更新（イベントのチーム検査をイベント行 `FOR UPDATE` の直後に）。`app_state.revision` の +1 は現行どおり |
| `admin_replace_roster`・`admin_replace_match_table`・`admin_rename_slot`・`admin_open_slot` | **drop のみ**（作り直さない。I-2） |
| `admin_upload_practice_session`・`admin_delete_practice_session`・`list_practice_sessions`・`get_practice_session`・`get_practice_records` | 節 I で drop（5章） |
| `public.admin_set_mode` | なし → `(p_token text, p_mode text) returns jsonb`。`p_mode in ('practice','match')`。`app_state` 行を `FOR UPDATE` して `update … set mode = p_mode, revision = revision + 1, updated_at = now()`（同値の再送は何もせず成功。AC-123） |

**ロック順序（m-4・A7）**: すべての RPC は次の順にロックを取る。①`admin_*` でイベントを扱うもの: `events` 行（`FOR UPDATE`）→ `app_state` 行。②`admin_set_mode`・`practice_*`: `app_state` 行（チームごと）のみ。③ログイン・開発者 RPC: PIN の行（`team_pin` または `dev_pin`）のみ。**④`dev_delete_team` は、`dev_pin` 行のあと、先頭でそのチームの `events` 行（全件。`FOR UPDATE`。id 昇順）→ `app_state` 行の順に明示ロックしてから削除する**（cascade による暗黙のロックが `admin_*` の順序と逆にならないようにする）。`events`→`app_state` の順を逆にする RPC は作らない（デッドロックの防止）。

実行権限: 上記の新署名すべてに `revoke all … from public, anon, authenticated` のあと `grant execute … to anon, authenticated`（現行の記法）。

### 4.3 節 H（開発者 RPC。引数名は 1章の規則）

| 関数 | 署名・振る舞い |
|---|---|
| `dev_login` | `(p_pin text)`。`check_dev_pin` の成否のみ |
| `dev_list_teams` | `(p_pin text)`。`{"ok": true, "teams": [{id, display_name, created_at}]}`（`created_at` 昇順） |
| `dev_create_team` | `(p_pin, p_team_id, p_display_name, p_new_pin)`。検査: TeamId 形式 → 予約語 → 重複（`TEAM_ID_TAKEN`）→ 表示名（`private.name_issue(p_display_name, 20, …)`。m-6）→ PIN 形式（`VALIDATION` に `field`）。1トランザクションで `teams`・`app_state`（mode NULL）・`team_pin` を作る（AC-086） |
| `dev_rename_team` | `(p_pin, p_team_id, p_display_name)`。表示名は `private.name_issue`。`teams` を更新し `app_state.revision` を +1（AC-088） |
| `dev_reset_operator_pin` | `(p_pin, p_team_id, p_new_pin)`。`set_team_pin`＋そのチームの `admin_token` を全削除（AC-029・089） |
| `dev_delete_team` | `(p_pin, p_team_id, p_confirm_team_id)`。不一致は `CONFIRM_MISMATCH`（削除しない）。一致なら、先頭でそのチームの `events` 行→`app_state` 行の順に明示ロック（A7。下のロック順序）してから `delete from teams`（cascade。AC-090・133） |

- 開発者 RPC は、運営トークンを受け付けない（引数が PIN。AC-093）。応答・例外・`raise` のメッセージに入力値を含めない（AC-092）。`dev_pin` 行を `FOR UPDATE` して失敗回数を数える（同時実行で5回を超えない）。
- **匿名の失敗ロック誘発は仕様として受容（m-3）**: 誰でも `dev_login` を5回失敗させて10分ロックを起こせる（運営の `team_login` も同様にチーム単位で60秒）。可用性への影響は限定的（開発者ページと1チームのログインの一時停止）で、正規 PIN の総当たりの抑止（5回で10分）を優先する。対策は強い PIN の運用（開発者ページに推奨表示。delta-design-dev-page.md）。ロックの手動復旧は delta-design-release.md 7章。

## 5. 節 I: 練習 v2 のテーブル（AC-003・007〜009・036・129）

| 対象 | before | after |
|---|---|---|
| `public.practice_sessions`（練習会の JSON） | あり（本番0件） | **削除**（空であることは**節 A**で検査済み。M-2） |
| 旧関数 | `list_practice_sessions()`・`get_practice_session(uuid)`・`get_practice_records()`・`admin_upload_practice_session(text, uuid, jsonb)`・`admin_delete_practice_session(text, uuid)`、`private.practice_payload_issue(uuid, jsonb)`・`practice_member_name(jsonb, int)`・`practice_score_records(jsonb)` | すべて drop |
| `practice_members` | なし | `team_id text not null references public.teams(id) on delete cascade`・`id uuid`（PK `(team_id, id)`）・`name text`（CHECK 1〜20文字。`unique (team_id, name)`）・`gender char(1)`（`M`/`F`/`U`）・`participating boolean not null default false`・`settings jsonb not null default <初期値>`・`position integer`（CHECK 0〜99） |
| `practice_settings` | なし | `team_id` PK（`references public.teams(id) on delete cascade`）・`matchups jsonb`（6キー。初期値は全て true）・`updated_at` |
| `practice_rounds` | なし | `team_id text not null references public.teams(id) on delete cascade`・PK `(team_id, play_date, round_no)`・`round_no smallint`（**CHECK 1〜200**。m-6）・`court_count smallint`（1〜25）・`rest_names text[]`（**CHECK `cardinality(rest_names) <= 100`**）・`created_at` |
| `practice_matches` | なし | `team_id text not null references public.teams(id) on delete cascade`・PK `(team_id, id)`・FK `(team_id, play_date, round_no)` → `practice_rounds` on delete cascade・`court_no smallint`（1〜25。`unique (team_id, play_date, round_no, court_no)`）・`p1a p1b p2a p2b text`・`score1 score2 smallint`（CHECK: 両方 NULL か両方 0〜30）。索引 `practice_matches_order_idx (team_id, play_date, round_no)` |
| 権限 | — | 4テーブルとも RLS 有効・ポリシーなし・anon/authenticated の権限なし（読み取りは SECURITY DEFINER の RPC のみ。I-7） |
| `private.practice_settings_issue(p_members jsonb, p_member_id uuid, p_settings jsonb) returns text` | なし | 人ごとの設定の検査（相手が名簿にいる・自己指定なし・固定ペアと「ペアにしない」の矛盾なし）。違反の理由コードを返す（なければ NULL） |

## 6. 節 J: 練習 RPC（署名）

すべて `p_token` を先頭に取り、`check_token` で認可。**先頭で、チームの `app_state` 行を `FOR UPDATE`**（m-4。同じチームの練習書き込みを直列化し、1万試合の削除・名簿の上限・改名の伝播が競合しない）。成功時 `app_state.practice_revision` を +1。書き込みは冪等（同引数の再送は同結果）。入力の名前（人名・休みの人）は `private.name_issue` の **`team` 相当**（検査は REQUIRED・TOO_LONG・INVALID_CHAR のみ。**区切り文字と OPEN は許可**。A4）で検査する（m-6）。チーム表示名（`dev_create_team`・`dev_rename_team`）の検査も同じ `team` 相当で、制御文字・不可視文字・`<>` を拒否する。

| RPC | 署名 | 要点 |
|---|---|---|
| `practice_upsert_member` | `(p_token, p_member jsonb)` | 新規は `participating=false`・`settings` は payload の値（なければ初期値）。**既存の人（同じ `id`）では `settings` を上書きしない**（担当1 M-4。設定の更新は `practice_set_member_settings` だけ）。既存の参加状態は変えない。**検査の順序（A5）: `ROSTER_FULL`・`DUPLICATE` を、改名の伝播（`practice_matches`・`rest_names` の更新）や `practice_members` の更新より前に行う**（失敗を `return` で返しても、先に行った書き込みはコミットされるため。検査に失敗したら書き込みをしない）。名簿100名超は `ROSTER_FULL`、同名は `DUPLICATE`（AC-120）。**名前が変わったとき（改名）は、検査を通ったあとに、同じトランザクションで、そのチームの `practice_matches` の `p1a p1b p2a p2b` と `practice_rounds.rest_names` の旧名を新名に更新する**（`array_replace`）。削除（`practice_delete_member`）のときだけ名前のスナップショットを残す。改名後の同名は上の事前検査で `DUPLICATE`（`unique (team_id, name)` はその最後の砦） |
| `practice_import_members` | `(p_token, p_members jsonb)` | 最大100件（超過は `VALIDATION`）。既存名は変更せず、100名超は追加せず `skipped` で返す（AC-135） |
| `practice_delete_member` | `(p_token, p_member_id uuid)` | 行削除。試合の4名は名前のスナップショットで残る。すでに無ければ成功 |
| `practice_set_participation` | `(p_token, p_member_id uuid, p_participating boolean)` | AC-048・121。人が存在しなければ**成功（`applied: false`）**（キューの詰まりの防止。下記） |
| `practice_set_all_participation` | `(p_token, p_participating boolean)` | **新規（m-1）**。チームの全員の参加状態を1回の操作で設定し、`practice_revision` を **1だけ** 増やす。戻りに `changed`（変わった人数）。AC-144 |
| `practice_set_matchups` | `(p_token, p_matchups jsonb)` | 6キー固定。欠けは `VALIDATION` |
| `practice_set_member_settings` | `(p_token, p_member_id uuid, p_settings jsonb)` | 不参加の人の設定も保持（AC-122）。人が存在しなければ成功（`applied: false`） |
| `practice_save_round` | `(p_token, p_round jsonb)` | `(play_date, round_no)` のラウンドを置換。`play_date` は今日（JST）から7日前まで、未来は1日まで（日付をまたいで再送される圏外でもラウンドを失わない。I-21）。**`round_no` 1〜200、`court_count` 1〜25、`matches` の件数 ≤ `court_count`、`rest_names` ≤ 100 件**（超過は `VALIDATION`）。保存後に総試合数が10000超なら `(play_date, round_no)` 昇順で古い試合から削除（AC-138）。**削除の結果、試合が0件になったラウンド（`practice_rounds` の行）も同じトランザクションで削除する**（A11。空のラウンドを残さない） |
| `practice_set_result` | `(p_token, p_match_id uuid, p_score1 smallint, p_score2 smallint)` | 0〜30 以外は `RESULT_OUT_OF_RANGE`（AC-103・128）。**試合が存在しなければ成功（`applied: false`）**（M-6） |
| `practice_clear_result` | `(p_token, p_match_id uuid)` | 結果なしに戻す（AC-105）。試合が存在しなければ成功（`applied: false`） |
| `practice_clear_all` | `(p_token)` | 試合・ラウンドを全削除（名簿・対戦設定は残す。I-10。AC-130） |
| `practice_get_state` | `(p_token) returns jsonb` | 運営の画面用（名簿＋`id`・`settings`・`matchups`・今日の全ラウンド・`standings`）。SECURITY DEFINER。ロックを取らない読み取り |
| `get_practice_view` | `(p_team_id text) returns jsonb` | 公開用（`today`・名簿の名前・性別・参加状態・今日のラウンド・`current_round`・`standings`）。SECURITY DEFINER。`member_id`・`settings` は返さない（AC-075〜078・131・132・139・140） |

**キューの詰まりの防止（M-6・担当1 M-5。DB 側の仕様）**: 未送信キューは、再送が `NOT_FOUND` で失敗し続けると後続の変更が送れなくなる。そのため、**対象が消えているだけの失敗は成功として返す**。具体的には、`practice_set_result`・`practice_clear_result`（結果系）、`practice_set_participation`・`practice_set_member_settings`（人が削除済み）、`practice_delete_member`（すでに無い）は `{"ok": true, "applied": false}` を返し、`practice_revision` を増やさない。それ以外の `NOT_FOUND`（`admin_*` のチーム越え）は従来どおり失敗コード。クライアント側のキューの扱い（`applied: false` の表示・拒否コードのキューからの除去）は delta-design-practice-v2.md（担当2）。

- `standings`（サーバー集計）: 結果あり（`score1 is not null`）の試合の4名について、人ごとに `wins`・`losses`・`draws`・`points_for`・`points_against` を集計。同点は引き分け（0対0を含む）。並びは 勝数 降順→得失点差 降順→名前。全期間（AC-132）。
- 「今日」は `(now() at time zone 'Asia/Tokyo')::date`。「今のラウンド」は今日の最大 `round_no`。今日に試合がなければ `current_round: null`（AC-140）。

## 7. 変更理由・後方互換

- 変更理由: チーム帰属を `events.team_id` の1か所に持たせると、移行・削除（cascade）・分離試験が単純になる（approach 1）。ハッシュ移送により運営PINが現れない（AC-008）。切替用マイグレーションを1本にすると、失敗時に旧スキーマのまま残り、手動の復旧が要らない（C-2）。開発者 PIN をハッシュだけで渡すと、平文が SQL Editor の履歴・DB のログに残らない（M-3）。
- 後方互換: **なし**。旧 RPC 署名は残さない（認可の抜け道を作らない。D2）。本番の旧フロントは DB 適用〜配信完了まで動かない。
- pgTAP・移行リハーサルの更新は delta-design-tests.md。
