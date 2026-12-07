# 差分設計: DB（マイグレーション10本目・テーブル・RPC・pgTAP）

> メインファイル: [delta-design.md](./delta-design.md) の「新規追加の設計」より分割。**追加のみ**（既存9本のマイグレーション・既存4テーブル・既存RPC・`get_snapshot`・`api_version` は変更しない。Realtime の変更もない）。規約は既存の `admin_*` と同じ（SECURITY DEFINER・`search_path=''`・先頭で `private.check_pin`・期待される失敗は例外でなく `{"ok": false, "code": …}`・書き込みの前にすべての失敗判定を終える）。参照: `20261201100200_private_pin_functions.sql`・`20261204220000_rpc_rename_member.sql`・`20261201100100_rls_and_grants.sql`（全行読了）。

## 1. マイグレーション `supabase/migrations/20261205200000_practice_sessions.sql`（10本目）
- 内容（1ファイル=1つの目的。練習会の保存と読み書き）: ①テーブル `public.practice_sessions` ②RLS・権限 ③補助関数（`private.practice_payload_issue`・`private.practice_member_name`・`private.practice_score_records`） ④読み取りRPC3本 ⑤PIN付きRPC2本 ⑥実行権限。
- 注意: ダウンマイグレーションは作らない（新しいオブジェクトを残して使わないことがロールバック）。**適用順序は DB を先、フロントを後**（既存方針。旧フロントは練習機能を知らないだけで動き続ける）。本番への適用は運営（ユーザー）が `supabase db push` で行う手動作業で、ローカル Supabase での pgTAP は PENDING-001（Docker 不可）と同じ制約で保留になりうる。その場合の代替（本番データの dump・試験用データでの動作確認スクリプト・旧フロントへ戻す手順）を報告に書く（approach.md 13）。

## 2. テーブル `public.practice_sessions`
| 列 | 型 | 制約・意味 |
|---|---|---|
| `id` | `uuid` | 主キー。練習会ID（クライアントが採番）。同じ ID の再アップロードは上書き |
| `name` | `text not null` | `char_length(name) between 1 and 40` |
| `session_date` | `date not null` | 練習日 |
| `payload` | `jsonb not null` | 練習会の本体（`PracticeSessionJson` の形式。`jsonb_typeof = 'object'`、`octet_length(payload::text) <= 262144`） |
| `member_count` | `smallint not null` | 名簿に残っている人（`active`）の数（一覧の表示用。アップロード時に算出） |
| `round_count` | `smallint not null` | ラウンド数（同上） |
| `scored_match_count` | `integer not null default 0` | 点数が両方入った試合の数 |
| `score_records` | `jsonb not null default '[]'` | 点数が両方入った試合の一覧（通算成績の元データ）。`[[名前A1, 名前A2, 名前B1, 名前B2, 点数A, 点数B], …]`。アップロード時に `payload` から算出。`jsonb_typeof = 'array'` |
| `created_at`・`updated_at` | `timestamptz not null default now()` | 作成・更新時刻（上書きで `updated_at` を進める） |
- 索引: `practice_sessions_date_idx` on `(session_date desc, updated_at desc)`（一覧の並び）。
- 変更理由: 通算成績の元データを列に持つ（読み取りのたびに全練習会の JSON を展開しない）。SQL に成績の**集計規則は置かない**（勝敗・引き分け・並びは TypeScript の `PracticeStandings` の1か所。approach.md 6）。

## 3. RLS・権限（既存4テーブルと同じ二重防御）
- `alter table public.practice_sessions enable row level security;`
- `create policy practice_sessions_select_all on public.practice_sessions for select to anon, authenticated using (true);`（閲覧は認証で絞らない確定事項）。INSERT/UPDATE/DELETE のポリシーは**作らない**。
- `revoke all on table public.practice_sessions from anon, authenticated; grant select on table public.practice_sessions to anon, authenticated;`
- 変更理由・効果: 公開キーからの直接の書き込みは全拒否（AC-048・UC-038）。書き込みは SECURITY DEFINER の `admin_upload_practice_session`・`admin_delete_practice_session` だけ。

## 4. 補助関数（`private` スキーマ。`anon`・`authenticated`・`public` に実行権限を付けない）
- `private.practice_payload_issue(p_session_id uuid, p_payload jsonb) returns jsonb`（`language plpgsql immutable`、`set search_path = ''`）: 問題がなければ NULL、あれば `{"field": …, "code": …}`。**最初に見つかった1件**を返す。検査（クライアントの検証をすり抜けた不正・過大なデータを保存しない二重防御。完全な整合〔ラウンドの ID が名簿にあるか等〕は読み込み側の `PracticeSessionJson.fromJson` が検証する）:
  1. `payload` がオブジェクト（`payload`・`INVALID_FORMAT`）、`octet_length(p_payload::text) <= 262144`（`payload`・`TOO_LONG`）。
  2. `schemaVersion` が整数の1（`schemaVersion`・`INVALID_FORMAT`）、`id` が `p_session_id::text` と一致（`id`・`INVALID_FORMAT`）。
  3. `name` を `private.name_issue(name, 40, 'event')`（種別 `event`＝区切り文字・予約語の拒否なし。既存の関数を再利用。結果の `REQUIRED`／`TOO_LONG`／`INVALID_CHAR` をそのまま `code` に）で検査（field `name`）。
  4. `date` が `^\d{4}-\d{2}-\d{2}$` に一致し、`date` 型へ変換できる（field `date`・`INVALID_FORMAT`。変換の例外は捕まえて問題として返す）。
  5. `courtCount` が1〜25の整数（`courtCount`・`OUT_OF_RANGE`）。
  6. `members` が配列で300件以下。各人: `id` が1以上の整数、`name` を `name_issue(name, 20, 'event')`、`gender` が `M`・`F`・`U`、`active` が真偽値。`active` が真の人は100人以下（field `members`・`TOO_LONG`／`OUT_OF_RANGE`／`INVALID_FORMAT`）。
  7. `rounds` が配列で100件以下。各ラウンド: `matches` が配列で25件以下。各試合: `a`・`b` が整数2つの配列、`scoreA`・`scoreB` が null か0〜99の整数（field `rounds`）。
- `private.practice_member_name(p_payload jsonb, p_id int) returns text`（`language sql stable`、`search_path=''`）: `members` から `id` が一致する人の名前（なければ NULL）。
- `private.practice_score_records(p_payload jsonb) returns jsonb`（`language sql stable`）: `rounds`→`matches` を展開し、`scoreA`・`scoreB` がともに数値の試合だけを、`[名前A1, 名前A2, 名前B1, 名前B2, 点数A, 点数B]` の配列にして集める（名前が引けない試合は除く）。0件なら `[]`。

## 5. 読み取りRPC（公開キー。`SECURITY INVOKER`・`language sql stable`・`set search_path = ''`。RLS の SELECT が適用される。`get_snapshot` と同じ形）
| 関数 | 戻り（jsonb） | 内容 |
|---|---|---|
| `public.list_practice_sessions()` | `{"api_version": 1, "sessions": [{"id", "name", "date": "YYYY-MM-DD", "member_count", "round_count", "scored_match_count", "updated_at"}]}` | `session_date desc, updated_at desc` で**先頭200件**。0件のときは `[]`（AC-061） |
| `public.get_practice_session(p_session_id uuid)` | `{"api_version": 1, "session": null \| {"id", "name", "date", "updated_at", "payload"}}` | 1件の本体。なければ `session` が null |
| `public.get_practice_records()` | `{"api_version": 1, "records": [[…6要素…], …]}` | 全練習会の `score_records` を連結（件数の上限は練習会が全体で500件までであることと、1件の本体が256KiB以下であることによる。想定は数千件） |
- 名前は `admin_` で始めない（閲覧ページのバンドルの検査 `\badmin_[a-z_]+`・`admin_pin` に掛からない）。戻りフィールドの追加は `api_version` を上げない。

## 6. PIN付きRPC（`SECURITY DEFINER`・`set search_path = ''`）
### `public.admin_upload_practice_session(p_pin text, p_session_id uuid, p_payload jsonb) returns jsonb`
- 判定順（書き込みの前にすべての失敗判定を終える）: ①`private.check_pin(p_pin)`（失敗なら `PIN_INVALID`／`LOCKED`／`PIN_NOT_SET` をそのまま返す。失敗回数・ロックは交流戦と共通。AC-100）→ ②`p_session_id`・`p_payload` が NULL なら `{"ok": false, "code": "VALIDATION", "issues": [{"field": "payload", "code": "REQUIRED"}]}` → ③`private.practice_payload_issue` が非 NULL なら `{"ok": false, "code": "VALIDATION", "issues": [その1件]}` → ④`pg_advisory_xact_lock(hashtext('public.practice_sessions'))`（同時のアップロードで件数の上限を超えないよう直列化。ロック順は「PIN行→この鍵」）→ ⑤同じ ID が無く、かつ件数が500以上なら `{"ok": false, "code": "LIMIT_EXCEEDED", "max": 500}`（既存の練習会の上書きは件数に数えない）→ ⑥`insert … on conflict (id) do update`（`name`・`session_date`・`payload`・`member_count`・`round_count`・`score_records`・`scored_match_count`・`updated_at = now()` を新しい内容に。`created_at` は変えない）→ ⑦`{"ok": true, "created": <新規なら true>, "scored_match_count": n}`。
- 冪等性: 同じ練習会ID・同じ内容の再送は同じ結果（`created` は2回目から false）。1RPC=1トランザクション。
- 変更理由: アップロードは PIN で保護し（UR-050）、同じ練習会の再送で件数が増えない・通算に二重加算されない（AC-051・065）。

### `public.admin_delete_practice_session(p_pin text, p_session_id uuid) returns jsonb`
- ①`check_pin` → ②`p_session_id` が NULL なら `VALIDATION` → ③`delete from public.practice_sessions where id = p_session_id`、`get diagnostics` で件数 → ④`{"ok": true, "deleted": <1件消えたら true>}`。すでに無いときも成功（`deleted: false`。冪等。通信断後の再送で二重の効果を生まない）。AC-055・056・066。

### 実行権限
- 5つの `public` 関数（読み取り3本・PIN付き2本）は `revoke all … from public, anon, authenticated` のうえ `grant execute … to anon, authenticated`。`private` の3つの補助関数は `revoke all … from public, anon, authenticated`（付与しない）。

## 7. pgTAP
### 新規 `supabase/tests/database/09_rpc_practice_sessions.test.sql`（約70件。`begin … rollback`。試験用PINは試験内だけ）
- 構造: 列・制約（名前の長さ・`payload` の型とサイズ・`score_records` が配列）、5関数の存在と `SECURITY DEFINER`/`INVOKER`、`search_path` が空、`admin_*` の2関数だけが SECURITY DEFINER。
- 許可と拒否（実DBで）: `anon` で `list_practice_sessions`・`get_practice_session`・`get_practice_records` が呼べる。`anon` が表へ直接 INSERT/UPDATE/DELETE/TRUNCATE すると 42501。誤PIN・PIN未設定・ロック中のアップロード・削除は何も書かない（行数・内容が不変）。
- アップロード: 新規で `created: true`・列の値（`member_count`・`round_count`・`scored_match_count`・`score_records`）が期待どおり。同じ ID の再送で行数が増えず `created: false`・`updated_at` が進み `created_at` が不変・内容が置き換わる。点数が片方だけの試合・名前が引けない試合は `score_records` に入らない。不正な入力（`schemaVersion` 2・ID 不一致・名前41文字・名前に `<`・日付 `2026-13-40`・コート数26・members 301件・rounds 101件・点数100・256KiB超・オブジェクトでない）は `VALIDATION` で何も書かれない。500件で `LIMIT_EXCEEDED`、既存の練習会の上書きは500件でも成功。
- 削除: 誤PINで消えない、正PINで消える、再送で `deleted: false` の成功。
- 読み取り: 一覧が日付の新しい順（同日は更新の新しい順）、201件入れても200件、0件で空配列、`get_practice_session` が存在・不存在、`get_practice_records` が全練習会の記録を連結し削除後に除かれる（AC-056・066）。
- PINロックの共有（AC-100）: アップロードの誤PINを5回→ロック。正PINでもアップロード・削除が `LOCKED`・何も変わらない。既存の `admin_verify_pin` もロック中は拒否される（共有の確認）。ロック解除（`locked_until` を過去に）後は成功。
- PIN検証が `pg_advisory_xact_lock` より先（`pg_get_functiondef` の文字位置。既存06と同じ手法）。
### 既存 pgTAP の更新（意図的な変更のみ）
- `01_rls_and_grants.test.sql`: (6) として、`practice_sessions` の存在・RLS 有効・ポリシーが SELECT のみ（`policies_are`・`policy_cmd_is`・`policy_roles_are`）・権限が SELECT のみ（`anon`・`authenticated`）・`anon`/`authenticated` の INSERT/UPDATE/DELETE/TRUNCATE が 42501・5関数の実行権限（`anon`・`authenticated`）と PUBLIC 非付与・`private` の3つの補助関数が実行不可かつ呼び出し拒否、を追加する（約42件。`plan(150)` を実数に更新する）。
- `04_rpc_admin_event_and_settings.test.sql`: `admin_*` の権限の列挙に2関数（`admin_upload_practice_session(text, uuid, jsonb)`・`admin_delete_practice_session(text, uuid)`）を足し（2×2ロール=4件増）、`admin_*` の関数の数の期待値を 15 → 17 に更新する（`plan(152)` → 156）。冒頭のコメントに変更WFの履歴を足す。
- `02`・`03`・`05`〜`08`: 変更しない（確認結果: 既存関数・既存テーブルを変えないため。実装時に実行して確認する）。
- 試験の実行: `npm run test:db`（`SUPABASE_TEST_DB_URL` の試験用DBに pgTAP が必要）。実行できない環境では「作成のみ・実行は PENDING-001 と同じ理由で保留」とし、dev-environment.md の本数（pgTAP のファイル数 8→9）を更新する。
