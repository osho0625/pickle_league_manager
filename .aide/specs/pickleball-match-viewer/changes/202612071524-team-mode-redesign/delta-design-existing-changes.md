# 差分設計: 既存ファイルの変更一覧（before→after・呼び出し元検索の結果）

> メインファイル: [delta-design.md](./delta-design.md) の「修正対象の差分設計」より分割。個別の before/after は各分割ファイルにあり、本書は**ファイル単位の索引**と**シグネチャ変更の呼び出し元の検索結果**（インターフェース影響サマリの根拠）を持つ。件数は `src/`・`tests/` を `Select-String` で検索した値（ファイル数。2026-12-07 時点の実体）。

## 1. 既存ファイルの変更・廃止一覧

| 領域 | ファイル（現行の実体） | 扱い | 詳細 |
|---|---|---|---|
| application/admin | `admin-session.ts`・`admin-session-model.ts`・`authorized-command-executor.ts`・`admin-operation-error.ts`・`ports/admin-command-gateway.ts` | 変更 | team-auth 2章 |
| application/admin | `ports/admin-pin-store.ts` | **削除**（`ports/admin-token-store.ts`・`ports/admin-login.ts`・`mode-service.ts` を新規。M-2: 型も `ports/` に置く） | team-auth 2.1 |
| application/admin | `admin-workspace.ts`・`admin-workspace-model.ts`・`admin-workspace-fetch.ts` | 変更（`start(team)`・モデルに `teamId`・`mode`・`ModeChanged` の取得） | 2.1 |
| application/admin | `event-admin-service.ts`・`match-table-edit-service.ts`・`match-table-import-service.ts`・`round-switch-service.ts`・`undo/restore-*.ts`（4）・`undo/undo-registry.ts` | 変更（ゲートウェイ署名追従。`listEvents(team)`・`loadForReview(team, id)`・`commit` 内の `loadById(team, id)`。`UndoRegistry` はログアウト・別チームログインで `clear()` を呼ぶ側の追加のみ） | 2.2 |
| application/admin | `pin-format.ts` | 変更なし（ログイン・PIN 再設定で再利用） | — |
| application/admin/practice | `practice-workspace.ts`・`practice-workspace-model.ts`・`practice-round-service.ts`・`practice-roster-import-service.ts`・`practice-services.ts` | 変更 | practice-v2 2章 |
| application/admin/ports | 新規: `practice-command-gateway.ts`・`practice-queue-store.ts`・`practice-state-reader.ts`・`connectivity-monitor.ts`・`practice-change.ts`・`sync-state.ts`・`practice-state.ts`（M-2。ESLint の許可リストは変更しない） | 新規 | practice-v2 2.2 |
| application/admin/practice | `practice-remote-service.ts`・`ports/practice-upload-gateway.ts`・`ports/practice-session-store.ts` | **削除** | practice-v2 2.3 |
| application/viewer | `viewer-sync-service.ts`・`participant-selection.ts`・`ports/participant-name-store.ts`・`practice/practice-viewer-service.ts`・`practice/practice-viewer-model.ts` | 変更 | presentation-viewer 1章 |
| application/viewer | `viewer-home-query.ts`・`round-navigation.ts`・`ports/visibility-notifier.ts` | 変更なし | — |
| domain/ports | `event-repository.ts`・`match-table-repository.ts`・`event-change-notifier.ts` | 変更（`team: TeamId` を先頭引数に） | 2 章 |
| domain/ports | `practice-session-repository.ts` | **削除**（`practice-view-reader.ts`・`team-reader.ts` を新規） | practice-v2 |
| domain/practice | `member-id.ts`・`match-score.ts`・`practice-match.ts`・`practice-round.ts`・`practice-member.ts`・`practice-roster.ts`・`practice-standings.ts`・`scored-match-record.ts`・`practice-error.ts`・`member-settings.ts`・`pairing-context.ts`・`round-plan.ts`・`roster-csv-parser.ts` | 変更 | practice-v2 1章 |
| domain/practice | `practice-session*.ts`（6）・`practice-date.ts` | **削除** | practice-v2 1.1 |
| domain/practice | `pairing-planner.ts`・`pairing-evaluator.ts`・`pairing-search.ts`・`pairing-cost.ts`・`pairing-random.ts`・`pairing-limits.ts`・`pairing-combinations.ts`・`matchup-rules.ts`・`matchup-kind.ts`・`pair-kind.ts`・`gender.ts`・`practice-member-name.ts` | 変更なし | AC-118 |
| infrastructure/admin | `supabase-admin-command-gateway.ts`・`admin-rpc-payload-serializer.ts`（変更なし）・`admin-rpc-result-mapper.ts` | 変更（`p_token`・`login`/`logout`/`setMode`・`TOKEN_INVALID`・`renameSlot` 削除） | team-auth 2.3 |
| infrastructure/admin | `session-storage-admin-pin-store.ts`・`local-storage-practice-session-store.ts`・`practice-store-index.ts`・`supabase-practice-upload-gateway.ts`・`practice-upload-result-mapper.ts` | **削除** | — |
| infrastructure/supabase | `supabase-event-repository.ts`・`supabase-match-table-repository.ts`・`supabase-event-change-notifier.ts`・`snapshot-mapper.ts` | 変更（チーム引数・フィルタ購読・`team_id` の読み飛ばし） | presentation-viewer 2章 |
| infrastructure/supabase | `supabase-practice-session-repository.ts`・`practice-session-mapper.ts` | **削除** | — |
| infrastructure/supabase | `read-query.ts`・`json-reader.ts`・`supabase-client-factory.ts`・`supabase-error-translator.ts` | 変更なし | — |
| infrastructure/viewer | `local-storage-name-store.ts` | 変更（v2 キー） | presentation-viewer 2章 |
| infrastructure/viewer | `legacy-storage-cleaner.ts`（閲覧版。旧 `pickle.viewer.selectedName.v1` を削除。m-7） | 新規 | presentation-viewer 2章 |
| presentation/admin | 練習以外: `main.ts`・`login-state.ts`・`render-login.ts`・`routing.ts`・`render-admin-app.ts`・`handlers.ts`・`handler-dispatch.ts`・`handler-actions.ts`・`handler-forms.ts`・`messages.ts`・`ui-state.ts`・`render-share.ts`・`share-url.ts` | 変更 | presentation-admin 1章 |
| presentation/admin | 練習: `render-practice.ts`・`render-practice-roster.ts`・`render-practice-play.ts`・`render-practice-round.ts`・`render-practice-settings.ts`・`render-practice-standings.ts`・`handler-practice.ts`・`handler-practice-roster.ts`・`handler-practice-play.ts`・`handler-practice-settings.ts`・`practice-messages.ts`・`practice-ui-state.ts` | 変更 | presentation-admin 2章 |
| presentation/admin | `render-practice-score.ts`・`render-practice-sessions.ts`・`handler-practice-remote.ts`・`render-practice-dialog.ts`（実体確認: ダイアログ3種がすべてアップロード・削除・上書き。m-7） | **削除**（後継は新規 `render-practice-clear-confirm.ts`） | presentation-admin 2章 |
| presentation/admin | `render-progress.ts`・`render-edit.ts`・`render-import.ts`・`render-settings.ts`・`render-events.ts`・`render-dialog.ts`・`handler-rename.ts`・`handler-support.ts`・`render-qr-code.ts`・`template-csv.ts`・`settings-form.ts`・`dom.ts`・`focus-memory.ts` | 変更なし（交流戦。AC-100） | — |
| presentation/viewer | `main.ts`・`routing.ts`・`render-app.ts`・`render-state.ts`・`handlers.ts`・`dom.ts`・`view-text.ts`・`render-practice.ts`・`render-practice-standings.ts`・`practice-view-text.ts`・`handler-practice.ts` | 変更 | presentation-viewer 3章 |
| presentation/viewer | `render-practice-list.ts`・`render-practice-detail.ts` | **削除** | — |
| presentation/viewer | `render-home.ts`・`render-round.ts`・`render-round-nav.ts`・`render-picker.ts` | 変更なし（AC-102） | — |
| presentation/styles | `admin.css`・`viewer.css`・`base.css` | 変更（追加のみ。dev ページは `base.css`・`admin.css` の部品クラスを再利用） | — |
| 設定・スクリプト | `vite.config.ts`・`eslint.config.js`・`scripts/check-dist.mjs`・`scripts/lib/dist-check.mjs`（`.d.mts`）・`scripts/smoke-prod-rpc.mjs`・`scripts/verify-db-concurrency.mjs`・`scripts/run-db-tests.mjs`・`.env.example`・`README.md`・`docs/operations-checklist.md` | 変更 | tests 4章・release |
| 新規ファイル | `src/domain/team/`（7）・`src/domain/practice/` の新規5（`play-date`・`practice-round-number`・`participation`・`match-result`・`practice-record`。practice-v2 1.2。`practice-retention` は作らない）・`application/dev/`・`infrastructure/dev/`・`presentation/dev/`・`dev/index.html`・`scripts/check-secret-leak.mjs`・`scripts/print-set-dev-pin-sql.mjs`・`docs/release-team-cutover.md` | 新規 | 各分割ファイル |

## 2. インターフェース影響サマリ（シグネチャ変更の呼び出し元の検索結果）

| 変更するシグネチャ | before → after | 影響ファイル数（src / tests / その他） | 後方互換 |
|---|---|---|---|
| `AdminPinStore`（ポート・実装） | 廃止 → `AdminTokenStore` | 4 / 7 | なし |
| `AdminSession.requirePin`・`onPinRejected` | `requireToken`・`onTokenRejected` | 2 / 2 | なし |
| `AdminCommandGateway.verifyPin` | `login(teamId, pin)`・`logout`・`setMode` | 3 / 3 | なし |
| `AdminOperationError` の `PinRejected`（運営操作側） | `TokenRejected`（ログイン側の `PinRejected` は残る） | 9 / 11 | なし。検索結果の各行を、ログイン経路か運営操作経路かで仕分けて更新 |
| `AdminCommandGateway.renameSlot` | 削除（ドメインの `MatchTable.renameSlot` は別物で変更なし） | ゲートウェイ側のみ（`supabase-admin-command-gateway.ts` ほか。検索結果のうち `src` 7・`tests` 11 は大半がドメインの同名メソッド。実装時にゲートウェイの `renameSlot` だけを選別） | なし |
| `EventRepository.loadCurrent`・`loadById`・`listSummaries`、`MatchTableRepository.findByEventId` | 先頭に `team: TeamId` | `loadCurrent(` 4 / 2、`loadById(` 5 / 11、`listSummaries(` 4 / 2、`findByEventId(` 2 / 1 | なし |
| `EventChangeNotifier.start` | `start(listener)` → `start(team, listener)` | 6 / 7 | なし |
| `ParticipantNameStore.load/save` | `load(teamId)`・`save(teamId, name)`・`clear()` | 3 / 0（実装は `local-storage-name-store.ts`。試験は `participant-selection` 側） | なし（保存キーを v2 に） |
| `PracticeSession`・`PracticeDate`・`PracticeSessionStore`・`PracticeUploadGateway`・`PracticeRemoteService` | 廃止 | 23＋12＋4＋4＋3 / 18＋9＋10＋9＋3 | なし |
| `PracticeWorkspaceDeps`（`newSessionId`）・`PracticeRetention.trim`（クライアント） | `newId(): string` に置換・クライアントには作らない（サーバーだけ。m-8） | `newSessionId` 2 / 7（`PracticeSession` 廃止に含まれる） | なし |
| RPC `get_snapshot` | `(p_event_id)` → `(p_team_id, p_event_id)` | `src` 5・`tests` 4・`scripts/smoke-prod-rpc.mjs`・`supabase/tests/database/03・07・08` | なし |
| RPC `admin_verify_pin` | `team_login` | `src` 1・`tests` 4・pgTAP 04・09 | なし |
| RPC `list_practice_sessions`・`get_practice_session`・`get_practice_records`・`admin_upload_practice_session`・`admin_delete_practice_session` | 廃止 | `src` 1・`tests` 1・pgTAP 01・09 | なし |

- 変更要件のスコープ外のファイルも検索対象とした（`scripts/`・`supabase/tests/`）。`docs/`・`README.md` の記述（PIN・練習会・アップロード・タブ）は release 5章の文書更新に含める。

## 3. 試験（既存）の追従の見取り図

試験の更新・削除の方針と一覧は delta-design-tests.md 3章。

## 4. 変更理由・後方互換

- 変更理由: チーム（データの範囲）とトークン（認可）を、リポジトリ・ゲートウェイ・ポートの**引数**として導入し、交流戦のドメイン（`Event`・`MatchTable`・`RenamePlan` ほか）は変更しない（OCP。approach）。
- 後方互換: 上表のとおりすべて「なし」。型検査（`tsc`）が呼び出し元の取りこぼしを検出するため、実装は型検査が通るまでを各段階の完了条件とする。
