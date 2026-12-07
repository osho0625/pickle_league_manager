# 差分: インフラ/インターフェース設計（infra-interface-design.md）

> `infra-interface-design`（mode: delta）の代行出力（実行者が手順を代行。違反として自己申告）。既存の infra-interface-design.md は変更しない（反映は Step12）。読んだ範囲: 0章・1.1・1.3・1.4・2.3・2.4・2.8（全行）。1.2・2.1・2.2・2.5〜2.7・3章・4章・5章は見出しのみ（範囲読みの自己申告）。実装の詳細は [delta-design-db-rpc.md](./delta-design-db-rpc.md)・[delta-design-infrastructure.md](./delta-design-infrastructure.md)。

## 1. 設計対象の一覧（0章）の変更
| # | before | after |
|---|---|---|
| 1 | 運営用RPC 15種（`admin_*`）と読み取りRPC `get_snapshot` | **運営用RPC 17種**（＋`admin_upload_practice_session`・`admin_delete_practice_session`）と、読み取りRPC `get_snapshot`＋**`list_practice_sessions`・`get_practice_session`・`get_practice_records`**（公開キー・SECURITY INVOKER） |
| 3 | データストア（RDB）: 4テーブル＋`private.admin_pin` | ＋**`public.practice_sessions`**（練習会。RLS有効・公開キーは SELECT のみ） |
| 4 | データストア（ブラウザ）: localStorage（選択名）、sessionStorage（PIN） | ＋**localStorage（練習の内容）**: キー `pickle.practice.index.v1`・`pickle.practice.session.<練習会ID>.v1` |
| 10 | リポジトリ具象実装 4種 | ＋`SupabasePracticeSessionRepository`（読み取り）。運営側のインフラ: `LocalStoragePracticeSessionStore`・`SupabasePracticeUploadGateway`・`TextDecoderRosterCsvReader`・`MathPairingRandom` |

## 2. エンドポイント一覧（1.1）への追加
| # | 名称 | 種別 | 認可 | 概要 | 呼び出す側 |
|---|---|---|---|---|---|
| R4 | `list_practice_sessions()` | RPC（読み取り・SECURITY INVOKER） | 公開キー | アップロード済みの練習会の一覧（日付の新しい順・先頭200件） | `SupabasePracticeSessionRepository.listSessions` |
| R5 | `get_practice_session(p_session_id uuid)` | 同上 | 同上 | 練習会1件の本体（`payload`）。無ければ `session: null` | `loadSession` |
| R6 | `get_practice_records()` | 同上 | 同上 | 通算成績の元データ（点数が両方入った試合の4人の名前と2つの点数。全練習会分） | `loadScoredRecords` |
| W16 | `admin_upload_practice_session(p_pin, p_session_id, p_payload)` | RPC（SECURITY DEFINER） | PIN | 練習会1件をアップロード（同じIDは上書き） | `SupabasePracticeUploadGateway.upload` |
| W17 | `admin_delete_practice_session(p_pin, p_session_id)` | 同上 | PIN | 練習会の削除（すでに無くても成功） | `remove` |
- 書き込みは W1〜W17。W16・W17 は `AdminCommandGateway`（W1〜W15）とは別のポート `PracticeUploadGateway` から呼ぶ（既存のゲートウェイの失敗コード・マッパーを変えない）。
- 共通規約への追記: **冪等性** W16: 同じ練習会ID・同じ内容の再送は同じ結果（件数は増えず、`created` は2回目から false）。W17: すでに無ければ成功（`deleted: false`）。**直列化** W16・W17 はイベント行を使わない。W16 は PIN 検証のあと `pg_advisory_xact_lock` で件数の上限判定を直列化する（ロック順: PIN行→この鍵）。**revision**: 練習会は `events.revision`・Realtime を使わない（変更しない）。**PIN**: W16・W17 は失敗回数・ロックを交流戦と共有する（`private.check_pin`）。

### レスポンス（1.2 への追加）
- R4: `{"api_version": 1, "sessions": [{"id": "<uuid>", "name": "練習", "date": "2026-12-05", "member_count": 12, "round_count": 6, "scored_match_count": 18, "updated_at": "<ISO>"}]}`。
- R5: `{"api_version": 1, "session": null | {"id", "name", "date", "updated_at", "payload": {…練習会の JSON（delta-design-practice-domain.md 7章）}}}`。
- R6: `{"api_version": 1, "records": [["山口", "田中", "佐藤", "鈴木", 11, 9], …]}`。
- W16 の引数 `p_payload`: 練習会の JSON（`schemaVersion: 1`）。成功 `{"ok": true, "created": true|false, "scored_match_count": n}`。失敗 `{"ok": false, "code": "PIN_INVALID"|"LOCKED"|"PIN_NOT_SET"|"VALIDATION"|"LIMIT_EXCEEDED", …}`（`VALIDATION` は `issues: [{field, code}]`、`LIMIT_EXCEEDED` は `max: 500`）。
- W17: 成功 `{"ok": true, "deleted": true|false}`。失敗 `PIN_INVALID`・`LOCKED`・`PIN_NOT_SET`・`VALIDATION`。
- 互換: 新しいRPC・テーブルの追加のみ。既存のRPC・`get_snapshot`・`api_version` は不変。旧フロントは練習機能を呼ばない。

### UIイベント対応表（追記）
| 画面・UIイベント | アプリケーション層 | RPC/保存 |
|---|---|---|
| A-PRACTICE 起動・あらゆる操作 | `PracticeWorkspace.start`・`update` | localStorage（1操作1保存） |
| A-PRACTICE アップロード（PIN） | `PracticeRemoteService.upload` | W16 |
| A-PRACTICE 一覧の更新・読み込み | `listRemote`・`loadRemote` | R4・R5 |
| A-PRACTICE 削除（PIN） | `remove` | W17 |
| V-PRACTICE タブを開く・「更新」 | `PracticeViewerService.load` | R4＋R6（並行） |
| V-PRACTICE 練習日を選ぶ | `openSession` | R5 |

## 3. エラーハンドリング（1.3）への追記
| サーバーの `code` | クライアントの扱い（`PracticeUploadErrorCode` → `PracticeRemoteFailure`） | 画面での扱い |
|---|---|---|
| `PIN_INVALID` | → `PinRejected`（残り回数つき） | ダイアログ内に「PINが正しくありません（あとN回でロック）」。**セッションのPINを破棄してログイン画面へ戻す動作はしない**（練習はログインに依存しない） |
| `LOCKED` | → `Locked`（秒数） | 「N秒後に再試行してください」（ロック中は正しいPINでも受け付けない旨） |
| `PIN_NOT_SET` | → `PinNotSet` | 「運営PINが設定されていません」 |
| `VALIDATION` | → `Rejected` | 「この練習会はアップロードできません（内容が大きすぎるか、形式が正しくありません）」 |
| `LIMIT_EXCEEDED` | → `LimitExceeded` | 「アップロード済みの練習会が上限（500件）に達しています。古い練習会を削除してください」 |
| 通信・タイムアウト・停止・想定外 | `COMMUNICATION`・`TIMEOUT`・`SERVICE_UNAVAILABLE`・`UNEXPECTED` → `Communication`／`Unexpected` | 「接続できませんでした。端末の内容は変わっていません。もう一度お試しください」 |
- 読み取り（R4〜R6）の失敗は `DataAccessError`（既存の分類）。閲覧ページは「読み込めませんでした」を表示。

## 4. 認証・認可（1.4）への追記
- 運営PINの用途: 練習会のアップロードと削除（W16・W17）。**練習の画面そのもの（名簿・ペア決め・点数・端末への保存）はサーバーへ書き込まないため PIN を要さない**。W16・W17 は呼び出しのたびに PIN を引数で受け取り、クライアントは保持しない。失敗ロックは全体共通（連続5回で60秒）。

## 5. データストアスキーマ（2章）
- 2.1 テーブル定義に `practice_sessions` を追加（列・制約は delta-design-db-rpc.md 2章）。2.2 ER図: 既存の4テーブルと**関連を持たない独立のテーブル**（練習会はイベントに紐づかない）。
- 2.3 マイグレーション方針: 表に **10本目 `practice_sessions`**（ファイル名 `20261205200000_practice_sessions.sql`。テーブル・RLS・権限・補助関数3本・読み取りRPC3本・PIN付きRPC2本・実行権限。既存9本は編集しない）を追加。適用順序は DB を先、フロントを後。ロールバックは前進の修正マイグレーション。**練習会は件数500・1件256KiB までの上限を DB 側でも検査する**（無料枠の保護）。
- 2.4 RLS・権限: `practice_sessions` を RLS 有効・SELECT ポリシーのみ・`anon`/`authenticated` に SELECT のみ。関数の実行権限の記述を「`get_snapshot`・`list_practice_sessions`・`get_practice_session`・`get_practice_records` と `admin_*` の17関数だけ `anon`・`authenticated` に実行権限」に更新。`private` の補助関数（`practice_payload_issue`・`practice_member_name`・`practice_score_records`）は付与しない。
- 2.8 ブラウザ保存領域に追記:
  | 保存領域 | キー | 値 | 寿命 | 設計 |
  |---|---|---|---|---|
  | localStorage | `pickle.practice.index.v1` | 練習会の一覧と最後に開いた練習会（JSON） | 端末に残る | `LocalStoragePracticeSessionStore`（サーバーへ送らない。アップロードの操作をするまで） |
  | localStorage | `pickle.practice.session.<練習会ID>.v1` | 練習会1件の本体（JSON。アップロードと同じ形式） | 同上 | 同上。1操作1保存・本体全体を書く。容量超過は失敗として画面に知らせる（AC-098） |
  - 版数（`v1`）つき。形式を変えるときは旧値を読み替えるか無視する。排他制御はしない（最後に保存した内容が残る。AC-099）。
- 4章 リポジトリ具象実装: 4.1 に `SupabasePracticeSessionRepository`（`PracticeSessionRepository` の全メソッド）を追加。4.2 データマッピング: 練習会 ↔ JSON は `PracticeSessionJson`（ドメイン）が1か所で行い、インフラ層の `PracticeSessionMapper` は RPC の応答の形を読んで `PracticeSessionJson` に渡す。4.3 クエリ: 一覧は先頭200件のみ（ページネーションなし）。
- 5.3 実装WFで検証する事項に追加: 通算成績の転送量（全練習会の記録を毎回取得。想定は数千件・数百KB。増えたときは集計の SQL 化か期間の絞り込みを検討）、本番への10本目の適用と動作確認（運営の手動作業）、実機での Shift_JIS の CSV の取込。
