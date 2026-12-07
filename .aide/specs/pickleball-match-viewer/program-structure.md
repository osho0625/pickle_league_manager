# プログラム構成: pickleball-match-viewer

> 本書は設計WFフェーズ10（fs-design-phase10-program）で、program-structure-design (aide-powers skill) の create モードと program-structure-designer-prompt.md（mode: phase10）の手順に従い作成した。サブエージェントを起動できない実行環境のため、オーケストレータが手順を代行した。ユーザーの事前承認指示「確認は不要。最後まで回し切ること」に基づき、判断はAIが安全側（堅実・ルール準拠・YAGNI）で行い、「AI判断」として理由を明記する。
> プロジェクトルート: `pickle_league_manager/`（リポジトリのルート）。以下のパスはすべてこのルートからの相対パス。
> 用語の補足（ユーザーのプログラミング軸が3のため）: **Vitest**＝テストを実行するツール。**ESLint**＝コードの書き方・import先の違反を自動で検出するツール。**CI**＝GitHub上でビルド・検査・公開を自動実行する仕組み。**コンポジションルート**＝部品（クラス）を組み立てる唯一の場所（各ページの `main.ts`）。

## 0. 設計方針とAI判断の一覧

| # | 判断 | 理由 |
|---|---|---|
| 1 | 構成は layered-architecture.md の4層（presentation／application／domain／infrastructure）を `src/` 直下のトップレベルフォルダにそのまま反映し、共通の純粋関数を `src/shared/` に置く | 確定判定表の「配置先（候補）」（`src/domain/`・`src/infrastructure/`・`src/shared/`・`src/{層}/viewer`・`src/{層}/admin`）を踏襲する。Viteは `src/` 内のフォルダ構成に制約を課さない（tech-references/vite-multi-page-structure.md） |
| 2 | Viteのマルチページ構成に従い、ルートの `index.html`（閲覧ページ）と `admin/index.html`（運営ページ）を2つのエントリにする。`admin/` にはHTMLのみを置き、コードは `src/presentation/admin/` に置く | Vite公式のマルチページ構成。`base=/pickle_league_manager/`（GitHub Pages）。閲覧ページのバンドルに運営用ライブラリを含めない（system-architecture.md 設計判断） |
| 3 | ファイル名は小文字のケバブケース（例: `next-match-finder.ts`）、クラス・型はパスカルケース、関数・変数はキャメルケース | TypeScript/JavaScript の標準的な命名（program-structure-design スキルの「キャメルケース or ケバブケース」）。OSの大文字小文字の違い（Windows開発・Linux CI）による不具合を避ける |
| 4 | 1ファイル1クラスを基本とする。小さな型・例外・値の入れ物（`SyncModel`、`DomainError` 群 等）は、所有する主クラスまたは主題が同じファイルにまとめる | スキルの「小さなヘルパークラスは例外」「1ファイル200行以下」に従う |
| 5 | 層をまたぐimportはパス別名 `@/`（= `src/`）で書く。同じフォルダ内は `./`。`../` は禁止 | 禁止importをESLintで機械的に検出するため（相対パスの `../` だと層の判定が難しい）。別名は `tsconfig.json`・`vite.config.ts`・`vitest.config.ts` に同じ設定を入れる |
| 6 | importの依存方向は ESLint の `no-restricted-imports` 等で静的に検査する（phase7申し送り5の決定）。ESLintは本設計で採用を確定する（dev-environment.md 6章の「実装WFで導入判断」は、ゲート4の整合確認で本決定に合わせて更新済み） | 層の依存方向を設計書だけでなく自動検査で守る必要がある。追加プラグインを使わず標準ルールのみで足りる（YAGNI） |
| 7 | テストは Vitest。`tests/` を `src/` と同じ構造にし、種類を拡張子で分ける（`*.test.ts`＝単体、`*.integration.test.ts`＝試験用Supabaseの実サービス、`*.browser.test.ts`＝実ブラウザ） | 外部連携はダミー禁止・実サービス試験が第一（layered-architecture.md 外部連携の試験方針）。localStorage・sessionStorage・visibilitychange・DOM・TextDecoder・SheetJSは実ブラウザで試験する |
| 8 | 試験用Supabaseの接続情報・試験用PINは、開発者のローカルの `.env.test.local` のみに置く。CI（GitHub Actions）には渡さず、`*.integration.test.ts` はCIで実行しない | UR-022（PINをリポジトリ・Actions Secretsに置かない）と整合。CIは単体テスト・型検査・ESLint・ビルド・秘密情報検査を実行する |
| 9 | DBマイグレーションはCIで自動適用しない（開発者が手動で `supabase db push`）。`supabase/` はViteのビルド対象外 | infra-interface-design.md 2.3の決定（DB先→フロントの順序、本番DBの資格情報をCIに渡さない） |
| 10 | SheetJSは `vendor/sheetjs/` にvendoring（npmから入れない）し、`@vendor/` 別名で運営ページの `main.ts` からのみ動的importする | dev-environment.md 5章。閲覧ページのバンドルに混入させない |

## 1. フォルダ構成ツリー（全ファイル）

実装コード・テスト・設定を含む。`.aide/`（設計書）、`.git/`、`node_modules/`、`dist/` は除く。ファイル名の末尾コメントは、対応する設計書の記号（`class`＝クラス、`fn`＝関数、`type`＝型）。

```
pickle_league_manager/
├── index.html                         閲覧ページのエントリ（main.ts を読み込む。<head> にアイコンの <link>。変更WF 202612041629）
├── admin/
│   └── index.html                     運営ページのエントリ（HTMLのみ。コードは置かない。<head> にアイコンの <link>）
├── public/                            Vite が dist/ の直下へそのまま写す静的ファイル（変更WF 202612041629 で新設）
│   └── icons/                         アプリのアイコン（PNG のみ。make:icons で作ってコミットする）
│       ├── viewer-32.png  viewer-180.png  viewer-192.png     閲覧用（ピックルボールの絵・青の地）
│       └── admin-32.png   admin-180.png   admin-192.png      運営用（「運」の字・濃い紺の地）
├── src/
│   ├── vite-env.d.ts                  Viteの型・環境変数 VITE_* の型宣言
│   ├── types/
│   │   └── vendor-sheetjs.d.ts        @vendor/sheetjs/xlsx.mini.min.js の型宣言
│   ├── shared/                        共通の純粋関数（どの層からも利用可。domain は利用しない）
│   │   ├── connection-config.ts       readConnectionConfig / ConfigurationError / SupabaseConnectionConfig
│   │   ├── format-clock.ts            formatClock
│   │   ├── log-format.ts              formatLogLine / redactSecrets
│   │   ├── log-level.ts               resolveLogLevel / LogLevel
│   │   └── logger.ts                  createLogger / Logger / LogSink
│   ├── domain/                        ドメイン層（他の層・DOM・ライブラリに依存しない）
│   │   ├── errors/
│   │   │   ├── domain-errors.ts       DomainError / DomainValidationError / SlotNotFoundError / SlotNotOpenError / NotRestPlayerError / CourtInUseError / RoundOutOfRangeError
│   │   │   └── data-access-error.ts   DataAccessError
│   │   ├── common/
│   │   │   ├── result.ts              Result<T,E>
│   │   │   ├── validation-issue.ts    ValidationIssue
│   │   │   └── text-rules.ts          normalizeText / countCodePoints / hasForbiddenChar（ドメイン内部用）
│   │   ├── names/
│   │   │   ├── event-id.ts            EventId
│   │   │   ├── player-name.ts         PlayerName
│   │   │   ├── team-name.ts           TeamName
│   │   │   ├── team-names.ts          TeamNames
│   │   │   └── event-name.ts          EventName
│   │   ├── schedule/
│   │   │   ├── time-of-day.ts         TimeOfDay
│   │   │   ├── event-settings.ts      EventSettings
│   │   │   ├── round-number.ts        RoundNumber
│   │   │   ├── current-round.ts       CurrentRound
│   │   │   ├── court-id.ts            CourtId
│   │   │   └── round-schedule.ts      RoundSchedule
│   │   ├── match-table/
│   │   │   ├── slot.ts                Slot
│   │   │   ├── slot-position.ts       SlotPosition
│   │   │   ├── slot-ref.ts            SlotRef
│   │   │   ├── pair.ts                Pair
│   │   │   ├── match.ts               Match
│   │   │   ├── match-table.ts         MatchTable（集約ルート）
│   │   │   ├── open-propagation-plan.ts  OpenPropagationPlan（OPEN 伝播の計画。変更WF 202612021415）
│   │   │   └── rename-plan.ts         RenamePlan / RenameScope / RenameRejection / RenameScopeCounts（名前変更の計画。変更WF 202612042124）
│   │   ├── event/
│   │   │   ├── roster.ts              Roster（1つの一覧＋欠席者の記録）
│   │   │   ├── absent-entry.ts        AbsentEntry（欠席者。変更WF 202612021415）
│   │   │   ├── roster-extractor.ts    RosterExtractor（試合から出場者の名前の一覧を作る。同）
│   │   │   ├── event.ts               Event（集約ルート）
│   │   │   ├── event-snapshot.ts      EventSnapshot
│   │   │   └── event-summary.ts       EventSummary
│   │   ├── query/
│   │   │   ├── participant-round.ts   ParticipantRound
│   │   │   ├── next-match-result.ts   NextMatchResult
│   │   │   ├── round-overview.ts      RoundOverview / MatchOverview
│   │   │   ├── next-match-finder.ts   NextMatchFinder（find / scheduleOf。scheduleOf は変更WF 202612041255 で追加）
│   │   │   └── round-overview-builder.ts  RoundOverviewBuilder
│   │   ├── match-table-import/
│   │   │   ├── raw-match-row.ts       RawMatchRow
│   │   │   ├── import-issue.ts        ImportIssue / ImportIssueCode
│   │   │   ├── match-table-import-report.ts  MatchTableImportReport
│   │   │   └── match-table-import-validator.ts  MatchTableImportValidator
│   │   └── ports/
│   │       ├── event-repository.ts            EventRepository
│   │       ├── match-table-repository.ts      MatchTableRepository
│   │       └── event-change-notifier.ts       EventChangeNotifier / EventChangeListener / ChangeSignal / ConnectionState / Unsubscribe
│   ├── infrastructure/
│   │   ├── supabase/                  共通インフラ（両ページから main 経由で利用。公開キーでの読み取り・購読）
│   │   │   ├── supabase-client-factory.ts       SupabaseClientFactory
│   │   │   ├── supabase-event-repository.ts     SupabaseEventRepository
│   │   │   ├── supabase-match-table-repository.ts  SupabaseMatchTableRepository
│   │   │   ├── supabase-event-change-notifier.ts   SupabaseEventChangeNotifier
│   │   │   ├── snapshot-mapper.ts               SnapshotMapper
│   │   │   ├── json-reader.ts                   応答JSONの型検証関数群・FormatError（SnapshotMapperの補助。実装WFで追加）
│   │   │   ├── read-query.ts                    executeReadQuery（タイムアウト付き1回実行と失敗の変換。読み取り2クラスの共通処理。実装WFで追加）
│   │   │   └── supabase-error-translator.ts     SupabaseErrorTranslator
│   │   ├── viewer/                    閲覧ページ固有のインフラ
│   │   │   ├── local-storage-name-store.ts      LocalStorageNameStore
│   │   │   └── browser-visibility-notifier.ts   BrowserVisibilityNotifier
│   │   └── admin/                     運営ページ固有のインフラ（SheetJSに触れるのはここだけ）
│   │       ├── supabase-admin-command-gateway.ts  SupabaseAdminCommandGateway
│   │       ├── admin-rpc-payload-serializer.ts    AdminRpcPayloadSerializer
│   │       ├── admin-rpc-result-mapper.ts         AdminRpcResultMapper
│   │       ├── session-storage-admin-pin-store.ts SessionStorageAdminPinStore
│   │       ├── sheetjs-match-table-file-parser.ts SheetJsMatchTableFileParser / SheetJsModule（最小の型）
│   │       ├── import-text-decoder.ts             ImportTextDecoder
│   │       └── import-header-resolver.ts          ImportHeaderResolver
│   ├── application/
│   │   ├── viewer/
│   │   │   ├── viewer-sync-service.ts           ViewerSyncService / SyncStatus / SyncModel / SyncConfig / FailureReason
│   │   │   ├── viewer-home-query.ts             ViewerHomeQuery / HomeView / HomeRoundCard / RoundView / PickerView
│   │   │   ├── round-navigation.ts              fn resolveRoundNavigation / settlePinnedRound / RoundNavigation / RoundMove / PinnedRounds / NO_PINNED_ROUNDS（関数部分。変更WF 202612041255）
│   │   │   ├── participant-selection.ts         ParticipantSelection
│   │   │   └── ports/
│   │   │       ├── visibility-notifier.ts       VisibilityNotifier
│   │   │       └── participant-name-store.ts    ParticipantNameStore
│   │   └── admin/
│   │       ├── admin-session.ts                 AdminSession
│   │       ├── admin-session-model.ts           AuthState / AdminSessionModel / LoginOutcome / AdminSessionListener（型と定数）
│   │       ├── pin-format.ts                    isValidPinFormat / PIN_MIN_LENGTH / PIN_MAX_LENGTH
│   │       ├── admin-operation-error.ts         AdminOperationError
│   │       ├── authorized-command-executor.ts   AuthorizedCommandExecutor
│   │       ├── admin-workspace.ts               AdminWorkspace
│   │       ├── admin-workspace-model.ts         WorkspaceModel / WorkspaceConfig / idleWorkspaceModel（型と初期値）
│   │       ├── admin-workspace-fetch.ts         fetchWorkspaceData / modelChangeOf（取得と状態変更への変換）
│   │       ├── match-table-import-service.ts    MatchTableImportService / ImportPreview / ImportCommitResult
│   │       ├── match-table-edit-service.ts      MatchTableEditService / EditOutcome
│   │       ├── round-switch-service.ts          RoundSwitchService / SwitchOutcome
│   │       ├── event-admin-service.ts           EventAdminService / SettingsDraft
│   │       ├── undo/
│   │       │   ├── undoable-operation.ts        UndoableOperation
│   │       │   ├── undo-registry.ts             UndoRegistry
│   │       │   ├── restore-round-operation.ts   RestoreRoundOperation
│   │       │   ├── restore-open-slots-operation.ts RestoreOpenSlotsOperation（旧 restore-slot-name-operation.ts を置換。変更WF 202612021415）
│   │       │   ├── restore-rename-operation.ts  RestoreRenameOperation（名前変更の取り消し。変更WF 202612042124）
│   │       │   └── restore-match-table-operation.ts RestoreMatchTableOperation
│   │       └── ports/
│   │           ├── admin-command-gateway.ts     AdminCommandGateway / GatewayResult / GatewayFailure / GatewayErrorCode / ImportMatchTableOutcome / OpenFromRoundOutcome / RestoreOpenSlotsOutcome
│   │           ├── admin-pin-store.ts           AdminPinStore
│   │           └── match-table-file-parser.ts   MatchTableFileParser / ImportFileInput / ParseOutcome / DetectedEncoding
│   └── presentation/
│       ├── styles/
│       │   ├── base.css                         両ページ共通の配色・文字・部品（gui-design.md 共通UIルール）
│       │   ├── viewer.css                       閲覧ページ固有
│       │   └── admin.css                        運営ページ固有
│       ├── viewer/
│       │   ├── main.ts                          fn main（コンポジションルート）
│       │   ├── routing.ts                       fn parseHash（`#/round`・旧 `#/all` を round に）
│       │   ├── view-text.ts                     fn describeFailure / footerTexts / slotText / describeNextMatch / describeRoundEntry / formatRoundPosition
│       │   ├── dom.ts                           fn h
│       │   ├── render-app.ts                    fn renderApp / renderStaleBanner / renderConfigError
│       │   ├── render-home.ts                   fn renderHome（V-HOME。ラウンドカードを含む）
│       │   ├── render-round.ts                  fn renderRound（V-ROUND。旧 render-all.ts・render-all-table.ts の置き換え。名前・OPEN の表示部品を移して使う。変更WF 202612041255）
│       │   ├── render-round-nav.ts              fn renderRoundNav（ラウンド切替部品。V-ROUND と V-HOME で共用。変更WF 202612041255）
│       │   ├── render-picker.ts                 fn renderPickerSheet（V-PICK）
│       │   ├── render-state.ts                  fn renderStateScreen（V-STATE）
│       │   └── handlers.ts                      fn bindHandlers
│       └── admin/
│           ├── main.ts                          fn main（コンポジションルート）
│           ├── routing.ts                       fn parseAdminHash
│           ├── messages.ts                      fn messageOfOperationError / messageOfIssue / messageOfImportIssue
│           ├── login-state.ts                   fn describeLogin
│           ├── settings-form.ts                 fn isSettingsDirty
│           ├── template-csv.ts                  fn buildTemplateCsv
│           ├── share-url.ts                     fn buildPublicViewerUrl
│           ├── dom.ts                           fn h
│           ├── render-admin-app.ts              fn renderAdminApp / renderUndoToast
│           ├── render-login.ts                  fn renderLogin（A-LOGIN）
│           ├── render-progress.ts               fn renderProgress（A-PROGRESS）
│           ├── render-edit.ts                   fn renderEdit（A-EDIT）
│           ├── render-import.ts                 fn renderImport（A-IMPORT）
│           ├── render-settings.ts               fn renderSettings（A-SETTINGS）
│           ├── render-share.ts                  fn renderShare（A-SHARE）
│           ├── render-qr-code.ts                fn renderQrCode（qrcode を動的import。この1ファイルのみ）
│           ├── render-events.ts                 fn renderEvents（A-EVENTS）
│           ├── render-dialog.ts                 fn renderDialog（DLG-1〜DLG-9。DLG-9 は変更WF 202612042124）
│           ├── handler-rename.ts                fn saveRename / chooseRenameScope / renameNoticeOf（名前変更の保存・範囲選択・通知。変更WF 202612042124）
│           └── handlers.ts                      fn bindAdminHandlers（操作は handler-support.ts・handler-actions.ts・handler-forms.ts・handler-dispatch.ts・handler-rename.ts に分割。ui-state.ts・focus-memory.ts は function-spec-admin-page.md の設計同期（フェーズ7 #11）を参照）
├── vendor/
│   └── sheetjs/                       SheetJS CE 0.20.3（CDN配布物をvendoring。運営ページのみ動的import）
│       ├── xlsx.mini.min.js
│       ├── LICENSE                    Apache-2.0（同梱必須）
│       └── VERSION                    取得元URLとバージョンの記録
├── supabase/                          Supabase CLI規約の構成（Viteのビルド対象外）
│   ├── config.toml                    公開スキーマは public のみ
│   ├── migrations/                    ※ 追加のみ。既存ファイルは編集しない。名前部分は下記10つを順に作成
│   │   ├── <timestamp>_create_tables.sql
│   │   ├── <timestamp>_rls_and_grants.sql
│   │   ├── <timestamp>_private_pin_functions.sql
│   │   ├── <timestamp>_rpc_read.sql
│   │   ├── <timestamp>_rpc_admin.sql
│   │   ├── <timestamp>_realtime_publication.sql
│   │   ├── <timestamp>_roster_absent_column.sql           （7番目。変更WF 202612021415。実ファイル 20261202100000_…）
│   │   ├── <timestamp>_rpc_import_and_open_propagation.sql（8番目。同。実ファイル 20261202100100_…）
│   │   ├── <timestamp>_rpc_rename_member.sql              （9番目。変更WF 202612042124。実ファイル 20261204220000_…）
│   │   └── <timestamp>_practice_sessions.sql              （10番目。変更WF 202612051511。実ファイル 20261205200000_…）
│   └── tests/
│       └── database/                  pgTAP（`npm run test:db`、またはローカル Supabase 上の `supabase test db`）。許可と拒否の両方を検証
│           ├── 01_rls_and_grants.test.sql
│           ├── 02_pin_and_lock.test.sql
│           ├── 03_rpc_read.test.sql
│           ├── 04_rpc_admin_event_and_settings.test.sql
│           ├── 05_rpc_admin_match_table.test.sql
│           ├── 06_atomicity_and_idempotency.test.sql
│           ├── 07_rpc_roster_import_and_open_propagation.test.sql（変更WF 202612021415。01・03・04・05・06 も更新）
│           ├── 08_rpc_rename_member.test.sql（変更WF 202612042124。01・04・06 も更新）
│           └── 09_rpc_practice_sessions.test.sql（変更WF 202612051511。01・04 も更新）
├── tests/                             Vitest（構成は src/ と同じ。第6章。変更WF 202612041629 で `tests/scripts/` に icon 系3本、`tests/support/png-decoder.ts`〔＋ `.test.ts`〕を追加）
├── scripts/
│   ├── check-dist.mjs                 配信物の検査（禁止パターン検索・閲覧ページのバンドル分離・アイコンの参照先と容量）
│   ├── make-icons.mjs                 アイコン画像（PNG）を作る（`npm run make:icons`。実ブラウザで描く。ビルド・CI では実行しない。変更WF 202612041629）
│   ├── smoke-prod-rpc.mjs             本番の動作確認（試験用イベントで新RPCを1回ずつ実行。環境変数 SUPABASE_URL・SUPABASE_PUBLISHABLE_KEY・ADMIN_PIN を使い、PIN・キーを出力に残さない。CI では実行しない。変更WF 202612021415）
│   ├── run-db-tests.mjs               pgTAP をローカルDB（`supabase start`）で実行して TAP を判定（`npm run test:db`。接続先は `SUPABASE_TEST_DB_URL`）
│   ├── verify-db-concurrency.mjs      2接続による PIN 検証・枠割当の同時実行確認（`npm run verify:db-concurrency`）
│   └── lib/                           上記の共通部品（tap-parser・redact-connection・tls-option・dist-check〔+ `.d.mts` 型宣言〕・icon-design〔+ `.d.mts`。変更WF 202612041629〕。単体試験は `tests/scripts/`。`dist-check.test.ts`＝検出関数、`check-dist.test.ts`＝一時フォルダの疑似 dist に対する実行〔設計同期: 実装WFフェーズ8〕、`icon-design.test.ts`・`make-icons.test.ts`・`icon-assets.test.ts`）
├── mockups/                           設計確認用モック（使い捨て。第8章）
├── .github/
│   └── workflows/
│       └── deploy.yml                 検査→ビルド→GitHub Pages公開
├── package.json / package-lock.json
├── tsconfig.json
├── vite.config.ts
├── vitest.config.ts
├── eslint.config.js
├── .env.example                       値を含まない環境変数テンプレート
├── .gitignore
└── README.md
```

## 2. 各フォルダの役割

| フォルダ | 役割 | 対応する設計書 |
|---|---|---|
| `index.html`・`admin/index.html` | Viteのマルチページ構成の2エントリ。それぞれ `src/presentation/{viewer,admin}/main.ts` を `<script type="module">` で読み込む。`base=/pickle_league_manager/` | tech-references/vite-multi-page-structure.md |
| `public/` | Vite が `dist/` の直下へそのまま写す静的ファイル。現在は `icons/`（アプリのアイコン PNG 6枚）だけ。実行コードは置かない。ビルドの入力ではなく、マニフェストにも載らない（閲覧ページのチャンクは増えない）。変更WF 202612041629 で新設 | gui-design.md 4.10 |
| `src/shared/` | 状態を持たない共通の純粋関数（時刻書式化・ログ・接続設定）。ドメイン層は利用しない | function-spec-shared-logic.md |
| `src/domain/` | ドメイン層（shared-logic）。集約 `Event`・`MatchTable`、値オブジェクト、ドメインサービス、リポジトリ等のポート | object-design-shared-logic-domain.md |
| `src/domain/errors/`・`common/` | ドメイン例外・`Result`・`ValidationIssue`・名称共通の文字ルール | 同上 |
| `src/domain/names/`・`schedule/` | 名称系・時刻/ラウンド/コート系の値オブジェクト | 同上 |
| `src/domain/match-table/`・`event/` | 試合表集約（`Match`・`Pair`・`Slot` 等）とイベント集約（`Event`・`Roster` 等）、読み取り単位 `EventSnapshot`。変更WF 202612021415 で、欠席者（`AbsentEntry`）、出場者の一覧を作るサービス（`RosterExtractor`）、OPEN 伝播の計画（`OpenPropagationPlan`）を追加 | 同上 |
| `src/domain/query/`・`match-table-import/` | 問い合わせの戻り値と判定サービス／取込検証（`RawMatchRow`・`ImportIssue`・検証サービス） | 同上 |
| `src/domain/ports/` | ドメインが定義するポート（`EventRepository`・`MatchTableRepository`・`EventChangeNotifier`） | 同上 |
| `src/infrastructure/supabase/` | 共通インフラ。公開キーでの読み取り・Realtime購読・DB行→ドメイン変換・エラー分類 | object-design-shared-logic-infrastructure.md |
| `src/infrastructure/viewer/` | 閲覧ページ固有のインフラ（localStorage・画面復帰通知） | object-design-viewer-page-infrastructure.md |
| `src/infrastructure/admin/` | 運営ページ固有のインフラ（PIN付きRPC・sessionStorage・SheetJSによる解析）。SheetJSの型に触れるのはここだけ | object-design-admin-page-infrastructure.md |
| `src/application/viewer/` | 閲覧ページのアプリケーション層（同期状態機械・表示データの組み立て・選択名の保持）とポート。ラウンド切替の判断の純粋関数（`round-navigation.ts`）を含む（変更WF 202612041255） | object-design-viewer-page-application.md（クラス）／function-spec-viewer-page.md（`round-navigation.ts` の関数） |
| `src/application/admin/` | 運営ページのアプリケーション層（認証・PIN付き実行・編集対象の同期・取込・編集・切替・イベント管理・Undo）とポート | object-design-admin-page-application.md |
| `src/application/*/ports/` | その層が定義するポート（インフラ層が実装する） | 同上 |
| `src/application/admin/undo/` | `UndoableOperation` とその4実装（`RestoreRoundOperation`・`RestoreOpenSlotsOperation`・`RestoreRenameOperation`〔変更WF 202612042124 で追加〕・`RestoreMatchTableOperation`）・`UndoRegistry`（Commandパターン） | 同上 |
| `src/presentation/viewer/` | 閲覧ページのプレゼンテーション層（関数群）。画面の描画・ハッシュルーティング・イベント処理・`main` | function-spec-viewer-page.md |
| `src/presentation/admin/` | 運営ページのプレゼンテーション層（関数群） | function-spec-admin-page.md |
| `src/presentation/styles/` | 両ページのCSS（共通の `base.css` と固有CSS） | gui-design.md 共通UIルール |
| `src/types/`・`src/vite-env.d.ts` | 型宣言のみ（実行コードなし） | — |
| `vendor/sheetjs/` | vendoring したSheetJS（運営ページのみ動的import）。リポジトリに含める | dev-environment.md 5章 |
| `supabase/` | DBの定義（マイグレーションSQL）とpgTAPテスト。Viteのビルド対象外 | infra-interface-design.md 2.3・function-spec-supabase-schema-and-rpc.md |
| `tests/` | Vitestのテスト（`src/` と同じ構造）、実データの試験用ファイル | 第6章 |
| `scripts/` | CIから呼ぶ検査スクリプトと、試験用DBの試験・確認スクリプト。変更WF 202612021415 で本番の動作確認スクリプト（`smoke-prod-rpc.mjs`。運営者が手元で1回実行する）を追加。変更WF 202612041629 で、開発者が手元で実行するアイコンの作成スクリプト（`make-icons.mjs`。実ブラウザ〔Google Chrome〕と Windows のフォントを使う。CI では実行しない）を追加 | infra-interface-design.md 2.7 |
| `mockups/` | 設計確認用の静的HTMLモック（本番コードと分離） | 第8章 |
| `.github/workflows/` | CI/CD（GitHub Actions） | 第9章 |

## 3. 各ファイルの役割

型（`type`・`interface`）だけのファイルは実行コードを持たない。クラス名は各 object-design-*.md の定義と一致する。

### 3.1 shared（function-spec-shared-logic.md）

| ファイル | 内容 | 役割 |
|---|---|---|
| `connection-config.ts` | `readConnectionConfig`・`ConfigurationError`・`SupabaseConnectionConfig` | 環境変数からSupabase接続設定を読む。不備は値を含めず変数名のみで通知 |
| `format-clock.ts` | `formatClock` | `Date` を `HH:MM`／`HH:MM:SS` に整形 |
| `log-format.ts` | `formatLogLine`・`redactSecrets` | ログ1行の整形と秘密情報の伏字化 |
| `log-level.ts` | `resolveLogLevel`・`LogLevel` | 環境変数文字列からログレベルを決定 |
| `logger.ts` | `createLogger`・`Logger`・`LogSink` | モジュール名付きロガーの生成 |

### 3.2 domain（object-design-shared-logic-domain.md）

| ファイル | クラス／型 | 役割 |
|---|---|---|
| `errors/domain-errors.ts` | `DomainError`・`DomainValidationError`・`SlotNotFoundError`・`SlotNotOpenError`・`NotRestPlayerError`・`CourtInUseError`・`RoundOutOfRangeError` | ドメイン固有の例外（小さな例外クラスを1ファイルにまとめる） |
| `errors/data-access-error.ts` | `DataAccessError` | リポジトリ・通知ポートの失敗の共通型（種別のみ） |
| `common/result.ts` | `Result<T,E>` | 成功/失敗の戻り値型 |
| `common/validation-issue.ts` | `ValidationIssue` | 検証指摘（欄・コード・パラメータ） |
| `common/text-rules.ts` | `normalizeText`・`countCodePoints`・`hasForbiddenChar` | 名称系の値オブジェクトが共有する文字ルール（ドメイン内部用） |
| `names/event-id.ts` | `EventId` | イベント識別子（UUID文字列） |
| `names/player-name.ts` | `PlayerName` | 参加者名（1〜20文字・禁止文字・予約語） |
| `names/team-name.ts` | `TeamName` | チーム名（1〜20文字） |
| `names/team-names.ts` | `TeamNames` | 2チームの名前と `チーム名 VS チーム名` ラベル |
| `names/event-name.ts` | `EventName` | イベント名（1〜40文字） |
| `schedule/time-of-day.ts` | `TimeOfDay` | 分単位の時刻（24時間折り返し） |
| `schedule/event-settings.ts` | `EventSettings` | 開始時刻・試合の長さ・コート数 |
| `schedule/round-number.ts` | `RoundNumber` | ラウンド番号（1〜30） |
| `schedule/current-round.ts` | `CurrentRound` | 現在ラウンド（0=未開始〜最終） |
| `schedule/court-id.ts` | `CourtId` | コートA〜F |
| `schedule/round-schedule.ts` | `RoundSchedule` | ラウンド開始時刻の算出 |
| `match-table/slot.ts` | `Slot` | 試合の1枠（名前あり/OPEN） |
| `match-table/slot-position.ts` | `SlotPosition` | 1試合内の枠の位置（0〜3） |
| `match-table/slot-ref.ts` | `SlotRef` | 枠の特定（ラウンド・コート・位置） |
| `match-table/pair.ts` | `Pair` | 2枠からなるペア |
| `match-table/match.ts` | `Match` | 1ラウンド・1コートの試合（エンティティ） |
| `match-table/match-table.ts` | `MatchTable` | 試合表集約（枠編集・休憩者算出。休憩者は欠席者を除く） |
| `match-table/open-propagation-plan.ts` | `OpenPropagationPlan` | OPEN になる枠の計画（変更WF 202612021415 で新規） |
| `match-table/rename-plan.ts` | `RenamePlan`・`RenameScope`・`RenameRejection`・`RenameScopeCounts` | 名前変更の計画（変えられる枠・名簿の追加と除外・欠席の記録・拒否の理由。変更WF 202612042124 で新規。型は小さい補助として同居） |
| `event/roster.ts` | `Roster` | 名簿（1つの一覧と欠席者の記録。上限100名） |
| `event/absent-entry.ts` | `AbsentEntry` | 欠席者（名前と開始ラウンド。新規） |
| `event/roster-extractor.ts` | `RosterExtractor` | 試合から出場者の名前の一覧（名簿の元）を作る（新規） |
| `event/event.ts` | `Event` | イベント集約（設定・名簿・現在ラウンド） |
| `event/event-snapshot.ts` | `EventSnapshot` | 同一時点で整合して読み取った イベント＋試合表 |
| `event/event-summary.ts` | `EventSummary` | イベント一覧の1行 |
| `query/participant-round.ts` | `ParticipantRound` | 1人の1ラウンド分の予定（試合・休憩・欠席の3種。欠席は D-080 で追加） |
| `query/next-match-result.ts` | `NextMatchResult` | 次の試合・休憩の判定結果 |
| `query/round-overview.ts` | `RoundOverview`・`MatchOverview` | 1ラウンド分の全コート表示用データ |
| `query/next-match-finder.ts` | `NextMatchFinder` | 次の試合・休憩・終了・未登録の判定サービス。選んだ名前の全ラウンド分の予定を返す問い合わせ `scheduleOf` を持つ（変更WF 202612041255） |
| `query/round-overview-builder.ts` | `RoundOverviewBuilder` | 全ラウンド・全コートの表示用データの組み立て |
| `match-table-import/raw-match-row.ts` | `RawMatchRow` | 取込ファイル1行の未検証データ |
| `match-table-import/import-issue.ts` | `ImportIssue`・`ImportIssueCode` | 取込検証の指摘1件（種類のうち名簿の2種の警告を削除、`ROSTER_TOO_LARGE` を追加） |
| `match-table-import/match-table-import-report.ts` | `MatchTableImportReport` | 取込検証結果（エラー・警告・サマリ・試合表） |
| `match-table-import/match-table-import-validator.ts` | `MatchTableImportValidator` | 取込行の検証と `MatchTable` 生成（名簿の上限超過の検出を含む。名簿照合はしない） |
| `ports/event-repository.ts` | `EventRepository` | イベントの整合した読み取りの契約 |
| `ports/match-table-repository.ts` | `MatchTableRepository` | 試合表のみの読み取りの契約 |
| `ports/event-change-notifier.ts` | `EventChangeNotifier`・`EventChangeListener`・`ChangeSignal`・`ConnectionState`・`Unsubscribe` | 変更通知・接続状態の契約 |

### 3.3 infrastructure（object-design-*-infrastructure.md）

| ファイル | クラス | 役割 |
|---|---|---|
| `supabase/supabase-client-factory.ts` | `SupabaseClientFactory` | 公開URL・公開キーのみでクライアントを生成し、秘密キーを拒否する |
| `supabase/supabase-event-repository.ts` | `SupabaseEventRepository` | `get_snapshot` RPCによる整合した読み取りと一覧取得 |
| `supabase/supabase-match-table-repository.ts` | `SupabaseMatchTableRepository` | 試合表のみの読み取り |
| `supabase/supabase-event-change-notifier.ts` | `SupabaseEventChangeNotifier` | Realtime購読→ChangeSignal・接続状態 |
| `supabase/snapshot-mapper.ts` | `SnapshotMapper` | `get_snapshot` JSON→ドメイン変換・検証（純粋） |
| `supabase/supabase-error-translator.ts` | `SupabaseErrorTranslator` | 通信・タイムアウト等を `DataAccessError` に分類（純粋） |
| `supabase/json-reader.ts` | （関数群）`asRecord`・`asArray`・`asString`・`asNullableString`・`asInteger`・`asDate`・`asNullableDate`、`FormatError` | 応答JSONの型検証。`SnapshotMapper` が使う。メッセージに項目の位置だけを含め、値は含めない（実装WFで追加。`snapshot-mapper.ts` を200行以内に保つため） |
| `supabase/read-query.ts` | （関数）`executeReadQuery`、型 `QueryResponse` | 読み取りを `AbortSignal.timeout` 付きで1回だけ実行し、失敗を `SupabaseErrorTranslator` で `DataAccessError` にそろえる。`SupabaseEventRepository`・`SupabaseMatchTableRepository` が共用（実装WFで追加。重複排除） |
| `viewer/local-storage-name-store.ts` | `LocalStorageNameStore` | 選択名を端末内に保持。使えないときは未選択 |
| `viewer/browser-visibility-notifier.ts` | `BrowserVisibilityNotifier` | 画面復帰（visibilitychange）の通知 |
| `admin/supabase-admin-command-gateway.ts` | `SupabaseAdminCommandGateway` | PIN付きRPC12種（既存7種＋新3種＋変更WF 202612042124 の新2種〔`admin_rename_member`・`admin_restore_rename_member`〕）の呼び出しと結果変換。旧RPC 3種〔名簿置換・試合表置換・1枠のOPEN化〕は呼ばない |
| `admin/admin-rpc-payload-serializer.ts` | `AdminRpcPayloadSerializer` | ドメイン→RPC引数JSON（純粋） |
| `admin/admin-rpc-result-mapper.ts` | `AdminRpcResultMapper` | RPC戻り→`GatewayResult`（純粋） |
| `admin/session-storage-admin-pin-store.ts` | `SessionStorageAdminPinStore` | PINをタブ内のみに保持 |
| `admin/sheetjs-match-table-file-parser.ts` | `SheetJsMatchTableFileParser`・`SheetJsModule`（最小の型） | CSV/xlsx→行配列。SheetJSは `loadSheetJs` で注入される |
| `admin/import-text-decoder.ts` | `ImportTextDecoder` | UTF-8→Shift_JISの順で文字列化（純粋） |
| `admin/import-header-resolver.ts` | `ImportHeaderResolver` | ヘッダー行から必須４列の位置を決定（純粋） |

### 3.4 application（object-design-*-application.md）

| ファイル | クラス／型 | 役割 |
|---|---|---|
| `viewer/viewer-sync-service.ts` | `ViewerSyncService`・`SyncStatus`・`SyncModel`・`SyncConfig`・`FailureReason` | 取得・購読・同期状態の状態機械（Loading/Live/Polling/Stale/Failed）。小さな型は同ファイル |
| `viewer/viewer-home-query.ts` | `ViewerHomeQuery`・`HomeView`・`HomeRoundCard`・`RoundBaseKind`・`RoundView`・`PickerView`・`PickerName` | スナップショットと選択名から表示用データを組み立てる（純粋。取得は行わない）。`PickerView` は1つの一覧。`RoundView`（現在ラウンド画面のラウンド1つ分）・`HomeRoundCard`（自分の試合のラウンドカード）を組み立て、`settlePins` で固定表示を整理する。`AllView` は変更WF 202612041255 で廃止 |
| `viewer/round-navigation.ts`（変更WF 202612041255 で新規） | `resolveRoundNavigation`・`settlePinnedRound`・`RoundNavigation`・`RoundMove`・`PinnedRounds`・`NO_PINNED_ROUNDS` | 表示ラウンド・前後の移動先・基準への戻り・固定表示の整理を決める純粋関数と型（DOM・状態なし） |
| `viewer/participant-selection.ts` | `ParticipantSelection` | 選択名の保持（メモリ＋端末内） |
| `viewer/ports/visibility-notifier.ts` | `VisibilityNotifier` | 画面復帰通知の契約 |
| `viewer/ports/participant-name-store.ts` | `ParticipantNameStore` | 選択名の端末内保持の契約 |
| `admin/admin-session.ts` | `AdminSession` | 認証状態とPINの保持・破棄 |
| `admin/admin-session-model.ts` | `AuthState`・`AdminSessionModel`・`LoginOutcome`・`AdminSessionListener`・`DEFAULT_LOCK_SECONDS`・`MILLISECONDS_PER_SECOND` | 認証状態の型と定数（`admin-session.ts` を200行以内に保つため分離。実装WFで追加。`AuthorizedCommandExecutor` も定数を共有する） |
| `admin/pin-format.ts` | （関数）`isValidPinFormat`・`PIN_MIN_LENGTH`・`PIN_MAX_LENGTH` | PINの形式（8〜64文字・制御文字なし）の判定。`AdminSession.login` とログイン画面の入力検査（`describeLogin`）が同じ判定を使う（実装WFで追加。function-spec-admin-page.md 3「AdminSessionと同じ形式」の実体） |
| `admin/admin-operation-error.ts` | `AdminOperationError` | 層内共通の例外（kindで分類） |
| `admin/authorized-command-executor.ts` | `AuthorizedCommandExecutor` | PIN付与・エラー分類・セッションへの反映 |
| `admin/admin-workspace.ts` | `AdminWorkspace` | 編集対象イベントの保持と他端末変更の反映 |
| `admin/admin-workspace-model.ts` | `WorkspaceModel`・`WorkspaceStatus`・`WorkspaceError`・`WorkspaceConfig`・`DEFAULT_WORKSPACE_CONFIG`・`WorkspaceListener`・`idleWorkspaceModel` | 編集対象の状態の型と初期値（実装WFで追加。`*-model.ts` への分離は本書第3章の方針どおり） |
| `admin/admin-workspace-fetch.ts` | （関数）`fetchWorkspaceData`・`modelChangeOf`・`FetchOutcome` | 編集対象とイベント一覧の取得、取得結果から状態変更への変換（純粋）。直列化・購読は `AdminWorkspace` が持つ（実装WFで追加） |
| `admin/match-table-import-service.ts` | `MatchTableImportService`・`ImportPreview`・`ImportCommitResult` | 解析→検証→保存と、上書き前の試合表・名簿・欠席者の保持（commit 直前に再取得して Undo に渡す。`ImportCommitResult` に `rosterCount`） |
| `admin/match-table-edit-service.ts` | `MatchTableEditService`・`EditOutcome`・`RenameDecision` | 枠の名前変更（範囲選択・名簿・欠席・取り消し付き。保存前の判断 `planRename`。変更WF 202612042124）・OPEN化（以降のラウンドへ伝播。`EditOutcome.openedSlotCount`）・休憩者割当 |
| `admin/round-switch-service.ts` | `RoundSwitchService`・`SwitchOutcome` | 現在ラウンドの切替 |
| `admin/event-admin-service.ts` | `EventAdminService`・`SettingsDraft` | イベント作成・現在イベント選択・設定保存・一覧・過去イベント表示（名簿保存は変更WF 202612021415 で削除） |
| `admin/undo/undoable-operation.ts` | `UndoableOperation` | 取り消し可能な操作の契約（Command） |
| `admin/undo/undo-registry.ts` | `UndoRegistry` | 直前1操作の保持と実行 |
| `admin/undo/restore-round-operation.ts` | `RestoreRoundOperation` | 切替前ラウンドへ戻す |
| `admin/undo/restore-open-slots-operation.ts` | `RestoreOpenSlotsOperation` | OPEN 伝播の取り消し（枠と欠席者の記録を戻す。旧 `RestoreSlotNameOperation` を置換） |
| `admin/undo/restore-rename-operation.ts` | `RestoreRenameOperation` | 名前変更の取り消し（枠・名簿への追加と除外・欠席の記録を戻す。5秒。変更WF 202612042124 で新規） |
| `admin/undo/restore-match-table-operation.ts` | `RestoreMatchTableOperation` | 上書き前の試合表と、上書き前の名簿・欠席者の記録へ戻す |
| `admin/ports/admin-command-gateway.ts` | `AdminCommandGateway`・`GatewayResult`・`GatewayFailure`・`GatewayErrorCode`・`ImportMatchTableOutcome`・`OpenFromRoundOutcome`・`RestoreOpenSlotsOutcome`・`RenameMemberOutcome`・`RestoreRenameRequest`・`RestoreRenameOutcome` | PIN付き書き込み12操作の契約（変更WF 202612042124 で `renameMember`・`restoreRenameMember` と3型を追加。それ以前は10操作。`GatewayFailure`＝失敗側の型。3操作〔`replaceRoster`・`replaceMatchTable`・`openSlot`〕を `importMatchTable`・`openSlotFromRound`・`restoreOpenSlots` に入れ替え） |
| `admin/ports/admin-pin-store.ts` | `AdminPinStore` | PINのタブ内保持の契約 |
| `admin/ports/match-table-file-parser.ts` | `MatchTableFileParser`・`ImportFileInput`・`ParseOutcome`・`DetectedEncoding` | ファイル解析の契約（`DetectedEncoding`＝検出した形式・文字コード。実装WFで追加） |

### 3.5 presentation（function-spec-viewer-page.md／function-spec-admin-page.md）

関数名・数は関数件一覧（viewer 18件・admin 22件。変更WF 202612021415: viewer は `renderAllTable` を追加、admin は `splitRosterText` を削除。変更WF 202612041255: viewer のプレゼンテーション層は廃止4〔`decideAutoScroll`・`renderAll`・`renderAllTable`・`scrollToCurrentRound`〕・追加4〔`describeRoundEntry`・`formatRoundPosition`・`renderRound`・`renderRoundNav`〕で18件のまま。ほかにアプリケーション層の関数2件〔`resolveRoundNavigation`・`settlePinnedRound`。3.4 参照〕が増え、function-spec-viewer-page.md の関数一覧は18件から20件）と一致する。変更WF 202612041255 の数え直し: viewer の `src/presentation/viewer/` は、`main`（export なし）を含めて18件、export 関数は17件（`parseHash`・`describeFailure`・`footerTexts`・`slotText`・`describeNextMatch`・`describeRoundEntry`・`formatRoundPosition`・`h`・`renderApp`・`renderStaleBanner`・`renderConfigError`・`renderHome`・`renderRound`・`renderRoundNav`・`renderPickerSheet`・`renderStateScreen`・`bindHandlers`）。以下の「ソースでの数え直し（変更WF 202612021415 の最終確認）」の viewer の数は、変更WF 202612041255 の時点でも同じ（18件・export 17件）。**ソースでの数え直し（変更WF 202612021415 の最終確認）**: 本表の関数は、`main`（`main.ts`。export なし）を含めて viewer 18件・admin 22件で、すべてソースに存在する（viewer は `src/presentation/viewer/` の export 関数17件＋`main`、admin は本表の22件）。これとは別に、本書の「実装WFでの設計同期（フェーズ7: 運営ページ プレゼンテーション）」の節の追加ファイル（`handler-*.ts`・`ui-state.ts`・`focus-memory.ts`）と `settings-form.ts` の `settingsValuesOf`・`render-admin-app.ts` の `renderAdminConfigError`・`render-progress.ts` の `pairElement`・`renderOverviewBody` などの補助関数があり、`src/presentation/admin/` の export 関数は `main` を除いて合計75件（viewer は17件）である。補助関数は関数仕様書の「関数件一覧」の件数に含めない。

| ファイル | 関数 | 役割 |
|---|---|---|
| `viewer/main.ts` | `main` | 具象クラスの組み立て（コンポジションルート）・同期開始・初回描画。設定不備は `renderConfigError` |
| `viewer/routing.ts` | `parseHash` | ハッシュから画面IDを決める。画面IDは `home`・`round`（`#/round`。旧リンク `#/all` は `round` の別名。変更WF 202612041255） |
| `viewer/view-text.ts` | `describeFailure`・`footerTexts`・`slotText`・`describeNextMatch`・`describeRoundEntry`・`formatRoundPosition` | 表示文字列・表示判断の純粋関数（`decideAutoScroll` は変更WF 202612041255 で廃止し、`describeRoundEntry`・`formatRoundPosition` に入れ替え） |
| `viewer/dom.ts` | `h` | `textContent` で安全に要素を作る（`innerHTML` 禁止） |
| `viewer/render-app.ts` | `renderApp`・`renderStaleBanner`・`renderConfigError` | 画面全体・警告バナー・設定エラーの描画 |
| `viewer/render-home.ts` | `renderHome` | V-HOME（ラウンドカードを含む。変更WF 202612041255） |
| `viewer/render-round.ts`（変更WF 202612041255 で新規） | `renderRound` | V-ROUND（ラウンド1つ分の全コート・休憩者・現在ラウンドの印・未開始の表示）。旧 `render-all.ts`（`renderAll`）・`render-all-table.ts`（`renderAllTable`）を削除し、名前・OPEN の表示部品をここへ移した。コート一覧は表（`<table>`。1コート1行・6列・1マス1名前）にした（変更WF 202612041629。関数名・件数は変わらない） |
| `viewer/render-round-nav.ts`（同） | `renderRoundNav` | ラウンド切替部品（← 位置 →・戻るボタン）。V-ROUND と V-HOME のラウンドカードで共用 |
| `viewer/render-picker.ts` | `renderPickerSheet` | V-PICK |
| `viewer/render-state.ts` | `renderStateScreen` | V-STATE |
| `viewer/handlers.ts` | `bindHandlers` | 操作ハンドラ登録（名前選択・再読み込み・ラウンド切替・タブ切替・Escape）。`scrollToCurrentRound`（自動スクロール）は変更WF 202612041255 で廃止 |
| `admin/main.ts` | `main` | 具象クラスの組み立て・セッション復元・初回描画。SheetJSの動的import関数をパーサーに注入する（下記第5章） |
| `admin/routing.ts` | `parseAdminHash` | ハッシュと認証状態から画面を決める |
| `admin/messages.ts` | `messageOfOperationError`・`messageOfIssue`・`messageOfImportIssue` | 利用者向けの日本語メッセージへの変換 |
| `admin/login-state.ts` | `describeLogin` | A-LOGINの表示状態の決定 |
| `admin/settings-form.ts` | `isSettingsDirty` | A-SETTINGSの入力判定（名簿の比較と `splitRosterText` は変更WF 202612021415 で削除） |
| `admin/template-csv.ts` | `buildTemplateCsv` | 取込雛形CSVの生成 |
| `admin/share-url.ts` | `buildPublicViewerUrl` | 閲覧ページの固定URL組み立て |
| `admin/dom.ts` | `h` | `viewer/dom.ts` と同じ役割の小関数。ページ間のimport禁止のため意図的に重複して置く（AI判断。function-specが両方に `h` を定義している） |
| `admin/render-admin-app.ts` | `renderAdminApp`・`renderUndoToast` | ヘッダー・タブ・本文・トースト |
| `admin/render-login.ts`・`render-progress.ts`・`render-edit.ts`・`render-import.ts`・`render-settings.ts`・`render-share.ts`・`render-events.ts` | `renderLogin`・`renderProgress`・`renderEdit`・`renderImport`・`renderSettings`・`renderShare`・`renderEvents` | A-LOGIN、A-PROGRESS、A-EDIT、A-IMPORT、A-SETTINGS、A-SHARE、A-EVENTS（ファイル名と関数は1対1） |
| `admin/render-qr-code.ts` | `renderQrCode` | QRをcanvasに描く（qrcodeを動的import） |
| `admin/render-dialog.ts` | `renderDialog` | DLG-1〜DLG-9（DLG-9 は変更WF 202612042124） |
| `admin/handler-rename.ts` | `saveRename`・`chooseRenameScope`・`renameNoticeOf` | 名前変更の保存（DLG-5）・範囲選択（DLG-9）・成功後の通知の組み立て。補助関数のため関数仕様書の関数件数（22件）には数えない（変更WF 202612042124） |
| `admin/handlers.ts` | `bindAdminHandlers` | 操作ハンドラ登録とサービス呼び出し |

## 4. ファイル命名規則

| 対象 | 規則 | 例 |
|---|---|---|
| ソースファイル・フォルダ | 小文字のケバブケース（英数字と `-`）。クラスを1つだけ持つファイルはクラス名をケバブケースにした名前 | `NextMatchFinder` → `next-match-finder.ts` |
| クラス・型・インターフェース・例外 | パスカルケース。インターフェースに `I` 接頭辞は付けない（ポート名＝役割名） | `EventRepository`・`SyncModel`・`SlotNotFoundError` |
| 関数・変数・メソッド | キャメルケース | `formatClock`・`parseHash` |
| 定数 | クラスの静的定数は `UPPER_SNAKE_CASE`、それ以外の設定値はキャメルケースを属性名にする | `EventSettings.DEFAULT`・`pollIntervalMs` |
| ディレクトリ名 | 小文字のケバブケース。層フォルダは `domain`・`application`・`infrastructure`・`presentation`、ページ別フォルダは `viewer`・`admin` | `src/application/admin/` |
| 型のみファイル | 拡張子 `.ts`。型宣言専用（実行コードなし）は `.d.ts` | `vendor-sheetjs.d.ts` |
| ポート（インターフェース） | `ports/` フォルダにポートを1ファイル1ポートで置く。実装クラスはインフラ層で「技術名＋役割名」 | `ports/admin-pin-store.ts` → `session-storage-admin-pin-store.ts` |
| テストファイル | 対象ファイル名＋種別の拡張子（第6章） | `next-match-finder.test.ts` |
| SQLマイグレーション | `<UTCの14桁タイムスタンプ>_<スネークケースの目的>.sql`。`supabase migration new <目的>` で生成し、第1・第2…の順に作る（タイムスタンプが昇順で適用順を決める） | `20261201090000_create_tables.sql` |
| pgTAPテスト | `NN_<スネークケース>.test.sql`（NNは実行順の2桁） | `02_pin_and_lock.test.sql` |
| モック | `mockups/` 直下、画面を表す小文字ケバブケース（`viewer-`／`admin-` 始まり） | `viewer-home.html`・`admin-edit.html` |
| アプリのアイコン画像 | `public/icons/` に、小文字の `{用途}-{一辺のピクセル}.png`（用途は `viewer`・`admin`）。名前は `iconFileName`（`scripts/lib/icon-design.mjs`）が作る | `viewer-180.png`・`admin-32.png` |
| GitHub Actions | ケバブケースの `.yml` | `deploy.yml` |

## 5. importルール

### 5.1 基本原則

- importは `@/`（= `src/`）か `./` で書く。`../` は使わない。SheetJSは `@vendor/`（= `vendor/`）。
- 依存の向きは layered-architecture.md の依存ルールどおり。下表の「許可」以外はすべて禁止。「暗黙の理解」に頼らず、禁止パスを 5.3 に列挙する。
- 具象クラスの組み立て（`new`）は各ページの `main.ts` だけ。それ以外のファイルはポート型として受け取る。

### 5.2 許可されるimport

「依存元」のファイルが「依存先」をimportしてよい。同じフォルダ群内の import は常に許可。

| 依存元（from） | 依存先（import） | 理由 |
|---|---|---|
| `src/domain/**` | `src/domain/**` のみ（標準のTypeScript/JavaScriptを除く外部パッケージは不可） | ドメイン層は他に依存しない（layered-architecture.md） |
| `src/shared/**` | `src/shared/**` のみ | 循環を防ぐ。ログをドメインに持ち込まない |
| `src/infrastructure/supabase/**` | `src/domain/**`、`src/shared/**`、`@supabase/supabase-js` | ポートの実装、DB→ドメイン変換、ログ・接続設定 |
| `src/infrastructure/viewer/**` | `src/domain/**`、`src/shared/**`、`src/application/viewer/ports/**` | 閲覧ページのポートを実装する（依存性逆転） |
| `src/infrastructure/admin/**` | `src/domain/**`、`src/shared/**`、`src/application/admin/ports/**`、`src/infrastructure/supabase/supabase-error-translator.ts`、`@supabase/supabase-js` | 運営ページのポートを実装。エラー分類は共通インフラを再利用（object-design-admin-page-infrastructure.md）。SheetJSの型は本層内の最小型で扱い、実体は `loadSheetJs` で注入される |
| `src/application/viewer/**` | `src/domain/**`、`src/shared/**`、`src/application/viewer/**` | アプリケーション層はドメインと共通関数に依存。インフラはポート経由 |
| `src/application/admin/**` | `src/domain/**`、`src/shared/**`、`src/application/admin/**` | 同上 |
| `src/presentation/viewer/**`（`main.ts` 以外） | `src/application/viewer/**`、`src/domain/**`（値オブジェクトの参照のみ）、`src/shared/**`、`src/presentation/viewer/**`、`src/presentation/styles/**` | 結果を表示する。状態変更やインフラ直接呼び出しはしない |
| `src/presentation/viewer/main.ts` | 上記に加えて `src/infrastructure/supabase/**`、`src/infrastructure/viewer/**` | コンポジションルート。具象クラスを組み立てる唯一の場所 |
| `src/presentation/admin/**`（`main.ts`・`render-qr-code.ts` 以外） | `src/application/admin/**`、`src/domain/**`（値オブジェクトの参照のみ）、`src/shared/**`、`src/presentation/admin/**`、`src/presentation/styles/**` | 同上 |
| `src/presentation/admin/render-qr-code.ts` | 上記に加えて `qrcode`（動的importのみ） | QR描画はUI専用でポートを設けない（layered-architecture.md） |
| `src/presentation/admin/main.ts` | 上記（main.ts以外の規則）に加えて `src/infrastructure/supabase/**`、`src/infrastructure/admin/**`、`@vendor/sheetjs/xlsx.mini.min.js`（動的importのみ） | コンポジションルート。SheetJSをパーサーに注入する関数を作る |
| `index.html` | `src/presentation/viewer/main.ts`（scriptタグ） | エントリ |
| `admin/index.html` | `src/presentation/admin/main.ts`（scriptタグ） | エントリ |
| `tests/**` | テスト対象の層と、そのテストに必要な `tests/support/**`・`tests/fixtures/**`。`*.integration.test.ts` と `*.browser.test.ts` はインフラ層・プレゼンテーション層を直接 import してよい | 実サービス・実ブラウザ試験 |

### 5.3 禁止されるimport

| 依存元（from） | 依存先（import） | 理由 |
|---|---|---|
| `src/domain/**` | `src/application/**`、`src/infrastructure/**`、`src/presentation/**`、`src/shared/**`、`@supabase/*`、`qrcode`、`@vendor/*`、すべての外部パッケージ | ドメイン層は他の層・ライブラリに依存しない。`src/shared/**` も禁止（ログをドメインに持ち込まない） |
| `src/shared/**` | `src/domain/**`、`src/application/**`、`src/infrastructure/**`、`src/presentation/**` | 依存の循環を防ぐ |
| `src/application/**` | `src/infrastructure/**`、`src/presentation/**`、`@supabase/*`、`qrcode`、`@vendor/*` | アプリケーション層はポート経由でインフラを使う |
| `src/application/viewer/**` | `src/application/admin/**` | viewerとadminは相互に独立 |
| `src/application/admin/**` | `src/application/viewer/**` | 同上 |
| `src/infrastructure/**` | `src/presentation/**`、アプリケーション層のポート以外（`src/application/*/ports/**` 以外は不可。サービス・Undo・`AdminOperationError` 等の具象は不可） | インフラはポートを実装する側であり、サービスの具象を知らない |
| `src/infrastructure/supabase/**` | `src/infrastructure/viewer/**`、`src/infrastructure/admin/**`、`src/application/**` | 共通インフラはページ固有コードを知らない（ポートはドメイン層のもののみ実装） |
| `src/infrastructure/viewer/**` | `src/infrastructure/admin/**`、`@supabase/*`、`qrcode`、`@vendor/*` | 閲覧ページに運営用ライブラリを混入させない |
| `src/infrastructure/admin/**` | `src/infrastructure/viewer/**`、`qrcode`、`@vendor/*`（パーサーは注入で受け取るため直接importしない） | ページ間独立、SheetJSの読込は `main` のみ |
| `src/presentation/viewer/**`（`main.ts` 以外） | `src/infrastructure/**`、`src/presentation/admin/**`、`src/application/admin/**`、`@supabase/*`、`qrcode`、`@vendor/*` | 表示層からのインフラ直接呼び出し禁止、ページ間独立、バンドル分離 |
| `src/presentation/viewer/main.ts` | `src/infrastructure/admin/**`、`src/application/admin/**`、`src/presentation/admin/**`、`qrcode`、`@vendor/*` | 閲覧ページのバンドルに運営用コードを含めない |
| `src/presentation/admin/**`（`main.ts` 以外） | `src/infrastructure/**`、`src/presentation/viewer/**`、`src/application/viewer/**`、`@supabase/*`、`@vendor/*`、`qrcode`（`render-qr-code.ts` を除く） | 同上 |
| `src/presentation/admin/main.ts` | `src/infrastructure/viewer/**`、`src/application/viewer/**`、`src/presentation/viewer/**`、`qrcode`、`@vendor/*` の静的import | ページ間独立。SheetJSは動的importだけ許可 |
| すべての `src/**` | `mockups/**`、`tests/**`、`supabase/**`、`scripts/**` | 本番コードはモック・テスト・スクリプトを知らない |
| すべての `src/**` | `../` を含む相対パス | 層判定を機械的にするため（基本原則） |

### 5.4 依存方向図

矢印は「import する」向き。インフラ層はポート（上位の層が定義した型）を import して実装する（依存性逆転）。

```
 index.html ───────▶ presentation/viewer/main.ts        admin/index.html ───────▶ presentation/admin/main.ts
                        │ (組み立て: 具象を new)                                     │ (組み立て: 具象を new / SheetJS は動的 import)
        ┌───────────────┼───────────────────┐                      ┌───────────────┼───────────────────┐
        ▼               ▼                   ▼                      ▼               ▼                   ▼
 infrastructure/   infrastructure/   presentation/viewer    infrastructure/   infrastructure/   presentation/admin
   viewer/           supabase/        （関数群）               admin/            supabase/        （関数群）
        │               │                   │                      │               │                   │
        │ ポートを実装   │ ポートを実装        ▼                      │ ポートを実装   │ ポートを実装        ▼
        ▼               ▼             application/viewer           ▼               ▼             application/admin
 application/viewer/  domain/ports/         │               application/admin/  domain/ports/         │
        ports/                              ▼                      ports/                              ▼
                                         domain/                                                    domain/

 domain/ は何も import しない。shared/ は domain/ 以外のどの層からも import できる。
 viewer 系と admin 系は互いに import しない（共有するのは domain / shared / infrastructure/supabase / presentation/styles だけ）。
```
### 5.5 静的検査の手段（phase7申し送り5・infra-interface-design.md 5.4 #3 の決定）

| 項目 | 決定 |
|---|---|
| ツール | ESLint（flat config：`eslint.config.js`）。標準ルール `no-restricted-imports`（`patterns` の `group`・`regex`）をフォルダごとの `files` ブロックで設定する。追加プラグインは導入しない（YAGNI） |
| ドメイン層の追加規則 | `no-restricted-globals`（`window`・`document`・`localStorage`・`sessionStorage`・`fetch`）、`no-restricted-properties`（`Date.now`・`Math.random`）、`no-restricted-syntax`（引数なしの `new Date()`）。「現在時刻・乱数を読まない」（object-design-shared-logic-domain.md）を守る |
| 実行箇所 | `npm run lint`。CI（deploy.yml）で必ず実行し、失敗したら公開しない |
| 対象外 | `mockups/`、`vendor/`、`dist/`、`node_modules/`（ESLintの `ignores`） |
| バンドル分離の検査 | `scripts/check-dist.mjs` がビルド結果のマニフェスト（`build.manifest: true`）を読み、閲覧ページ（`index.html`）から静的にたどれるチャンクに SheetJS・qrcode が含まれないことを確認する。ESLintの規則をすり抜けた混入を最終的に止める二重防御 |
| 既知の限界 | `no-restricted-imports` は import 文字列を見るため、別名を使わない `../` を禁止している。型のみのimport（`import type`）も同じ規則で検査する |

## 6. テストコードのディレクトリ構成

```
tests/
├── shared/                    src/shared/ と同じ構造（*.test.ts）
├── domain/                    src/domain/ と同じ構造（*.test.ts：モック不要。実データで検証）
├── application/
│   ├── viewer/                *.test.ts（判断・状態遷移・組み立て）
│   └── admin/                 *.test.ts（分類・状態遷移・Undo。時刻は引数で渡す）。実ブラウザの sessionStorage・実の通信失敗を使う
│                              失敗系は *.browser.test.ts、実RPCを使う成功系・ロックは *.integration.test.ts
│                              （実ブラウザが要るもの＝`*.integration.browser.test.ts`。実装WFフェーズ5で追加）
├── infrastructure/
│   ├── supabase/              純粋クラスは *.test.ts、接続クラスは *.integration.test.ts
│   ├── viewer/                *.browser.test.ts（localStorage・visibilitychange を実ブラウザで）
│   └── admin/                 純粋クラスは *.test.ts、ゲートウェイは *.integration.test.ts、
│                              パーサー・sessionStorage は *.browser.test.ts
├── presentation/
│   ├── viewer/                純粋関数は *.test.ts、描画・ハンドラは *.browser.test.ts
│   └── admin/                 同上
├── support/                   テスト用のビルダー（実クラスで試合表・イベントを組み立てる）。モック・ダミー実装は置かない
└── fixtures/                  実データ（Excel保存のCSV：UTF-8・Shift_JIS、xlsx、get_snapshot の実JSON）
```

| ルール | 内容 |
|---|---|
| 対応 | `tests/<パス>/<対象ファイル名>.<種別>.ts` は `src/<パス>/<対象ファイル名>.ts` と **1対1**。複数クラスをまとめたファイルはテストを1ファイルにまとめる |
| 例外（変更WF 202612021415） | 「`tests/` は `src/` と1対1」の例外: ①`tests/presentation/styles/contrast.test.ts`（対応する `src/` のファイルは無い。`src/presentation/styles/*.css` の配色変数の値を読み、WCAG のコントラスト比を検査する。種別 `*.test.ts`）、②「今ここ」の文字が全画面に無いことの試験（`tests/presentation/` 配下の `*.browser.test.ts`。複数の描画関数を横断して走査するため特定の `src/` ファイルに1対1で対応しない） |
| 追加（変更WF 202612041629） | `tests/scripts/` に `icon-design.test.ts`（`scripts/lib/icon-design.mjs` に1対1）・`make-icons.test.ts`（`scripts/make-icons.mjs` に1対1。`--dry-run` で計画だけを確かめる。Chrome・フォントには依存しない）を追加（単体・Node）。例外の行に追加: `tests/scripts/icon-assets.test.ts`（対応する `src/`・`scripts/` のファイルは無い。コミット済みの `public/icons/*.png` の寸法・色・容量・絵の大きさと、`index.html`・`admin/index.html` のアイコンの `<link>` を検査する生成物の検査。単体〔Node〕）。`tests/support/png-decoder.ts`（実の関数。PNG を画素に読む。ダミーではない）と `png-decoder.test.ts`。既存の `render-round.browser.test.ts`・`view-text.test.ts`・`check-dist.test.ts`・`dist-check.test.ts` は書き換える |
| テストを置かないファイル | 型・ポートだけのファイル（`ports/*.ts`、`result.ts`、`validation-issue.ts`、`participant-round.ts` 等）、`*.d.ts`、`main.ts`（組み立てのみ。ビルドと実機確認で検証） |
| 種別 | `*.test.ts`：Nodeで実行する単体テスト。`*.integration.test.ts`：試験用Supabaseを呼ぶ（開発者の手元のみ。CIでは実行しない）。`*.browser.test.ts`：実ブラウザ（ヘッドレス）で実行する。`*.integration.browser.test.ts`：実ブラウザで試験用Supabaseを呼ぶ統合試験（ブラウザ専用の実装を使うクラス用。開発者の手元のみ。`npm run test:integration` に含め、`npm run test:browser` には含めない。設計同期: 実装WFフェーズ4） |
| ダミー禁止 | スタブ・モック・ダミー実装を `src/`・`tests/` を問わず置かない（layered-architecture.md 外部連携の試験方針）。実サービス試験が不可能な場合の例外はユーザー承認と記録が前提（現時点で承認はない） |
| テストの実行 | `npm test`（`*.test.ts` のみ）、`npm run test:browser`、`npm run test:integration`、`npm run test:db`（pgTAP。ローカル Supabase のDBへ `scripts/run-db-tests.mjs` で接続して実行。ローカルでは `supabase test db` も使える。dev-environment.md 10章）、`npm run verify:db-concurrency`（2接続の同時実行確認）。スクリプトの単体試験は `tests/scripts/*.test.ts`（unit）。プロジェクト分けは `vitest.config.ts` で行う |
| DBテスト | `supabase/tests/database/*.test.sql`（pgTAP）。テストデータはテスト内で作り、終了時にロールバックする。`seed.sql` は作らない（infra-interface-design.md 2.3） |

## 7. 設定ファイル・環境変数の管理方針

### 7.1 設定ファイル

| ファイル | 用途 | 配置場所 |
|---|---|---|
| `package.json`・`package-lock.json` | 依存パッケージとスクリプト（`dev`・`build`＝`tsc && vite build`・`preview`・`typecheck`・`lint`・`test`・`test:browser`・`test:integration`・`test:db`・`check:dist`・`make:icons`〔`node scripts/make-icons.mjs`。`build` には含めない。変更WF 202612041629〕）。両方をコミット。実行時依存は `@supabase/supabase-js`・`qrcode`、開発時依存は Vite・TypeScript・Vitest・ESLint 等。SheetJSはnpmから入れない（dev-environment.md 4・5章） | ルート |
| `tsconfig.json` | `strict: true`、`paths` に `@/*`→`src/*`・`@vendor/*`→`vendor/*`、`include` は `src`・`tests`（`mockups`・`vendor` は含めない） | ルート |
| `vite.config.ts` | `base: '/pickle_league_manager/'`、複数エントリ（`main`＝`index.html`・`admin`＝`admin/index.html`）、別名 `@`・`@vendor`、`build.manifest: true`。`public/` は Vite の既定の扱い（`dist/` の直下へ写し、HTML 内の `/icons/...` に `base` を付ける）で、設定は変えない（変更WF 202612041629）。エントリ指定のオプション名は導入するViteの版に合わせる（`build.rollupOptions.input` または `build.rolldownOptions.input`。tech-references/vite-multi-page-structure.md） | ルート |
| `vitest.config.ts` | テストのプロジェクト分け（`unit`＝`**/*.test.ts` から integration/browser を除いたもの、`integration`、`browser`）と別名の共有 | ルート |
| `eslint.config.js` | フォルダごとのimport禁止（5章）、ドメイン層の禁止グローバル | ルート |
| `.env.example` | 変数名の一覧（値は空）。コミットする | ルート |
| `.gitignore` | `node_modules/`・`dist/`・`.env`・`.env.*`（`!.env.example` は除外）。`vendor/sheetjs/` は**除外しない**（コミットする）。現在の `.gitignore`（Python用エントリを含む）の整理は実装WFで行う | ルート |
| `supabase/config.toml` | Supabase CLIの設定。APIで公開するスキーマを `public` のみにする（`private` をAPIに出さない。infra-interface-design.md 5.4 #1） | `supabase/` |
| `.github/workflows/deploy.yml` | CI/CD（9章） | `.github/workflows/` |

### 7.2 環境変数

| 変数名 | 用途 | 管理場所 | デフォルト値 |
|---|---|---|---|
| `VITE_SUPABASE_URL` | SupabaseのURL（ビルド時に埋め込み。公開される前提） | ローカル: `.env.local`。CI: Repository Secrets（環境切替のため） | なし（未設定は `ConfigurationError`） |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | 公開キー（`sb_publishable_...`） | 同上 | なし（同上） |
| `VITE_LOG_LEVEL` | ログレベル（`DEBUG`/`INFO`/`WARNING`/`ERROR`） | `.env.local`（開発時） | `INFO`（本番） |
| `SUPABASE_TEST_URL` | ローカルSupabaseのAPI URL（`supabase status`。`*.integration.test.ts` 用。本番・停止中の試験用クラウドプロジェクトは指定しない） | **開発者の手元の `.env.test.local` のみ**。CI・リポジトリに置かない | なし |
| `SUPABASE_TEST_PUBLISHABLE_KEY` | ローカルSupabaseの公開キー（`supabase status`） | 同上 | なし |
| `SUPABASE_TEST_ADMIN_PIN` | ローカルDBだけに設定した試験用PIN（本番PINとは別の値） | 同上 | なし |
| `SUPABASE_URL` | 本番のAPI URL（`scripts/smoke-prod-rpc.mjs` 用。変更WF 202612021415） | **本番向け。手元で実行するときだけ、その場の環境変数に与える。リポジトリ・Actions Secrets・ファイル（`.env*` を含む）には置かない** | なし（足りなければ変数名だけを示して終了） |
| `SUPABASE_PUBLISHABLE_KEY` | 本番の公開キー（同スクリプト用） | 同上 | なし（同上） |
| `ADMIN_PIN` | 本番の運営PIN（同スクリプト用） | 同上（絶対にリポジトリ・Actions Secrets・ファイルに置かない） | なし（同上） |
- `SUPABASE_TEST_*` は統合試験の変数の規則として残る（本番・停止中の試験用クラウドプロジェクトを指定しない）。`smoke-prod-rpc.mjs` の変数とは別。

- **絶対にリポジトリ・Actions Secretsに置かないもの**: secretキー（`sb_secret_...`）、`service_role` キー、DB接続文字列、運営PIN（本番・試験用ともに平文・ハッシュ）、PIN設定SQL（UR-022、infra-interface-design.md 2.7）。
- `VITE_` で始まる変数はビルド成果物に埋め込まれる（公開される）。秘密を `VITE_` 変数に入れてはならない。
- `src/` では `import.meta.env` を直接読むのは `src/shared/`（`logger.ts`・`connection-config.ts`）と各 `main.ts` のみ。その他は引数で受け取る。

## 8. モック専用フォルダ配置規約（GUIありプロジェクト）

| 項目 | 規約 |
|---|---|
| 場所 | リポジトリルートの `mockups/`（既存の14ファイル：画面ごとのHTML 11枚（閲覧4・運営7）＋`index.html`（モック一覧）＋`style.css`・`admin.css`。この規約にすでに合っている）。変更WF 202612041255: 閲覧4画面は `viewer-home`・`viewer-round`・`viewer-name-picker`・`viewer-state`（旧 `viewer-all.html` を削除し、同じ命名規則で `viewer-round.html` を追加。ファイル数は14のまま）。変更WF 202612041629: `viewer-round.html`・`style.css` の内容を表形式に更新した（ファイル数・規約・場所・命名は変更なし） |
| 命名 | 画面を表す小文字ケバブケース（閲覧は `viewer-` 、運営は `admin-` で始める）の HTML（`viewer-home.html`・`admin-edit.html`）。共通CSSは `mockups/` 直下の `style.css`（閲覧・共通）と `admin.css`（運営）。サブフォルダは作らない |
| 実コードとの分離 | (1) `src/` から `mockups/` をimport・参照しない。(2) `mockups/` は Viteのエントリ（`build.input`）に含めない。Viteはエントリからたどれるファイルと `public/` しか `dist/` に出さないため、`mockups/` は公開（GitHub Pages）に含まれない。(3) TypeScript・ESLint・Vitestの対象外。(4) モックのスタイルを実装に流用する場合は `src/presentation/styles/` へ**コピー**する（参照・リンクしない） |
| ライフサイクル | gui-design.md で「使い捨て」と定義された設計確認用モック。実装WFのモック確認（fs-impl-phase3-gui-mockup）で実機確認に使い、実装完了後の残し方（削除または保存）は実装WFで判断する |
| 新規モック | 同じ `mockups/` に同じ命名規則で追加する。テスト用データを埋め込まない（実名・実キー禁止） |

## 9. ビルド・公開（GitHub Actions）

| 項目 | 内容 |
|---|---|
| ファイル | `.github/workflows/deploy.yml`（1ファイル） |
| トリガー | `pull_request`（検査とビルドのみ）、`push` で `main`（検査→ビルド→公開）。`main` への `--no-ff` マージを契機に自動デプロイ（system-requirements.md・development-plan.md） |
| ジョブ `verify` | (1) 秘密情報スキャン（gitleaks または Trivy の secret スキャナー）→ (2) `npm ci` → (3) `npm run lint` → (4) `npm run typecheck` → (5) `npm test`（単体テスト）→ (6) `npm run build`（`VITE_*` は Secretsから）→ (7) `npm run check:dist`（`dist/` の禁止パターン検索とバンドル分離）→ (8) `dist/` を Pages 用成果物としてアップロード。どれかが失敗したら以降を実行しない |
| ジョブ `deploy` | `verify` 成功後、`push` で `main` のときだけ `actions/deploy-pages` で公開。`permissions: pages: write, id-token: write` をこのジョブだけに付与（最小権限） |
| 公開URL | `https://<owner>.github.io/pickle_league_manager/`（閲覧）、`.../pickle_league_manager/admin/`（運営）。`base` を `/pickle_league_manager/` にする（tech-investigation/github-pages-hosting.md） |
| 含めないもの | DBマイグレーションの適用（開発者が手動で `supabase db push`。本番DBの資格情報をCIに渡さない）、`*.integration.test.ts`、`supabase test db`（ローカルで実行）、`*.browser.test.ts`（ブラウザツールの導入を実装WFで確認してからCIに追加するか判断） |
| `scripts/check-dist.mjs` | (1) `dist/` に禁止パターン（`sb_secret_`・`service_role`・`-----BEGIN`・`pin_hash`・`set_admin_pin`・`admin_pin`・`eyJ` で始まるJWT形式）があれば失敗。(2) `build.manifest` を読み、`index.html` からの静的importの閉包に SheetJS・qrcode のチャンクがあれば失敗。(3) `dist/index.html`・`dist/admin/index.html` の `<link rel="icon">`・`<link rel="apple-touch-icon">` について、参照先の URL が `base`（`/pickle_league_manager/`）で始まり、`dist/` にそのファイルがあり、1枚50KB以下・合計200KB以下であることを確かめる（タブ用・ホーム画面用が各ページにあることも）。違反があれば失敗（変更WF 202612041629）。禁止パターンは infra-interface-design.md 2.7 と一致させる |
| 設計同期（実装WFフェーズ8。軽微。ユーザー事前承認指示によりAIが安全側で判断） | **(a) `sb_secret_`・`service_role` は語ではなく値の形で検出する。** 実際の `dist/` を調べたところ、公開キー形式を検証する `SupabaseClientFactory`（秘密キー形式を拒否する深層防御）と `redactSecrets` が、これらの語・JWTの正規表現を正当に持つため、語の一致では常に失敗する。検出対象は `sb_secret_` に続く英数字16文字以上、`"role":"service_role"` の定義、JWT形式（各区間10文字以上）、`-----BEGIN`、`pin_hash`・`set_admin_pin`・`admin_pin`、パスワード付きDB接続文字列。`pin_hash`・`set_admin_pin`・`admin_pin` は実際の `dist/` に出ず誤検知なし。**(b) バンドル分離は元ファイル名に加えてチャンク本文も検査する**（閲覧ページの静的閉包に `admin_*` のRPC名・SheetJS があれば失敗。共有チャンクはマニフェストに元ファイル名が無いため）。**(c) `*.browser.test.ts` を CI の `browser-test` ジョブで実行する**（ubuntu-24.04 に Google Chrome が標準で入り、`vitest.config.ts` の `channel: 'chrome'` で動くため。9章「含めないもの」の判断を確定）。`deploy` は `verify` と `browser-test` の両方の成功が必要。**(d) 秘密情報スキャンは `verify` ジョブの先頭手順**に gitleaks-action を使う。**(e) アクションはすべてコミットSHAで固定**する |

## 10. supabase/ の構成とSQL関数の配置

関数名は function-spec-supabase-schema-and-rpc.md の「関数一覧」の番号に対応する。

| 順 | マイグレーション（名前部分） | 内容（infra-interface-design.md 2.3） | 含むSQL関数 |
|---|---|---|---|
| 1 | `create_tables` | `pgcrypto` 拡張・`private` スキーマ・5テーブル（`private.admin_pin` を含む）・制約・`app_state` の初期1行 | — |
| 2 | `rls_and_grants` | RLS有効化・SELECTポリシー・権限の付与と剥奪 | — |
| 3 | `private_pin_functions` | PIN・名称検証のヘルパー関数（`private.admin_pin` はマイグレーション1） | `private.check_pin`（1）・`private.set_admin_pin`（2）・`private.touch_event`（3）・`private.name_issue`（4） |
| 4 | `rpc_read` | 読み取りRPCと実行権限 | `public.get_snapshot`（5） |
| 5 | `rpc_admin` | 運営RPC10種と実行権限 | `admin_verify_pin`・`admin_create_event`・`admin_set_current_event`・`admin_update_event_settings`・`admin_replace_roster`・`admin_set_current_round`・`admin_replace_match_table`・`admin_rename_slot`・`admin_open_slot`・`admin_assign_rest_player`（6〜15） |
| 6 | `realtime_publication` | `supabase_realtime` へ `events`・`app_state` を追加 | — |
| 7 | `roster_absent_column` | `roster_members.absent_from_round` 列の追加（NULL 可・CHECK 1〜30）と、`get_snapshot` の再定義（`roster.members`・`roster.absent` の追加）。実ファイル `20261202100000_roster_absent_column.sql`（変更WF 202612021415） | `public.get_snapshot`（5。**再定義**。番号は変わらない） |
| 8 | `rpc_import_and_open_propagation` | 補助関数（`private`）・新RPC3本・`admin_assign_rest_player` の再定義・実行権限。実ファイル `20261202100100_rpc_import_and_open_propagation.sql` | `private.match_table_issues`（16）・`private.roster_names_of_matches`（17）・`public.admin_import_match_table`（18）・`public.admin_open_slot_from_round`（19）・`public.admin_restore_open_slots`（20）。`public.admin_assign_rest_player`（15）は**再定義**（番号は変わらない） |
| 9 | `rpc_rename_member` | 補助関数 `private.rewrite_roster`・新RPC2本・実行権限。実ファイル `20261204220000_rpc_rename_member.sql`（変更WF 202612042124。既存8本は編集しない） | `private.rewrite_roster`（21）・`public.admin_rename_member`（22）・`public.admin_restore_rename_member`（23） |

- PINを設定するSQL（`select private.set_admin_pin('...')`）はマイグレーション・テスト・スクリプトを問わずリポジトリに含めない（UC-039）。pgTAPテストの試験用PINはテスト内で作り、ロールバックする。
- 適用順序は「DB（試験環境→本番）を先に適用し、その後にフロントを `main` へマージ」（infra-interface-design.md 2.3）。

## 11. 網羅確認（プログラム成果物・クラス・関数の配置）

### 11.1 プログラム成果物と確定判定の1対1照合

| # | プログラム成果物 | 確定構成（layered-architecture.md） | クラス化部分の配置 | 関数部分の配置 |
|---|---|---|---|---|
| 1 | viewer-page | 混合 | `src/application/viewer/`（3クラス＋ポート2）、`src/infrastructure/viewer/`（2クラス） | `src/presentation/viewer/`（18関数・10ファイル。`main.ts` を除く。変更WF 202612021415 で `render-all-table.ts` を追加し、変更WF 202612041255 で `render-all.ts`・`render-all-table.ts` を削除して `render-round.ts`・`render-round-nav.ts` を追加〔10ファイルのまま〕）、`src/application/viewer/round-navigation.ts`（関数2。変更WF 202612041255）、`index.html` |
| 2 | admin-page | 混合 | `src/application/admin/`（クラス・型とUndo）、`src/infrastructure/admin/`（7クラス） | `src/presentation/admin/`（22関数・25ファイル。変更WF 202612042124 で `handler-rename.ts` を追加し24→25。`main.ts` を除く。実数は `main.ts` を含めて25ファイル。変更WF 202612021415 で `splitRosterText` を削除し、実数に揃えた）、`admin/index.html` |
| 3 | shared-logic | 混合 | `src/domain/`（ドメイン層全体、ポート3種を含む）、`src/infrastructure/supabase/`（6クラス） | `src/shared/`（6関数・5ファイル） |
| 4 | supabase-schema-and-rpc | 関数（SQL） | なし（クラス化部分なし） | `supabase/migrations/`（10ファイル。変更WF 202612051511 で9→10）、`supabase/tests/database/`（9ファイル。同8→9）、`supabase/config.toml` |

この表の「クラス化部分」「関数部分」は、program-design-index.md の「関連設計書」表と一致する。

### 11.2 クラス・関数の配置漏れチェック

- 各 object-design-*.md の「クラス一覧」・定義済みクラス・ポートを、1つずつ第3章のファイル表と照合した（照合の結果、配置漏れは検出されなかった。ゲート4でも再照合する）。関数は function-spec-shared-logic.md（6件）・function-spec-viewer-page.md（17件。変更WF 202612021415 の時点の記述。**変更WF 202612041255 で20件**〔presentation 18＋アプリケーション層 2〕）・function-spec-admin-page.md（23件）の関数一覧をすべて第3章に割り当てた。
- 1ファイル複数クラスとした例外（小さなヘルパー・型として、いずれも1ファイル200行以下を目安）: `domain-errors.ts`（7例外）、`ports/event-change-notifier.ts`（ポート＋リスナー・通知型）、`viewer-sync-service.ts` 等の各 `*Service` ファイル（クラス＋そのモデル型）。クラス本体が200行を超えそうな場合は実装時に型を別ファイル（`*-model.ts`）へ分けてよい（同じフォルダ内でのファイル分割は依存ルールに影響しない）。

### 11.3 phase8 で「確定判定と差分を持つ」設計の配置（申し送りへの対応）

| 差分 | 内容 | 配置 | 確定判定との整合 |
|---|---|---|---|
| `AdminWorkspace` 追加 | 編集対象イベントの保持と他端末変更の反映（UC-034） | `src/application/admin/admin-workspace.ts` | admin-page のアプリケーション層内の詳細化。依存先は確定済みのドメインポート（`EventRepository`・`EventChangeNotifier`）のみで、依存方向は不変 |
| `AuthorizedCommandExecutor` 追加 | PIN付与とエラー分類の集約 | `src/application/admin/authorized-command-executor.ts` | 同上。ポートは `AdminCommandGateway`（確定済み）を使う |
| `AdminOperationError` 追加 | 層内共通の例外 | `src/application/admin/admin-operation-error.ts` | 同上 |
| `EventSnapshot` 追加 | `EventRepository` の戻り値（値オブジェクト） | `src/domain/event/event-snapshot.ts` | shared-logic のドメイン層。ポート3種は不変 |
| 取得責務の移動 | `ViewerHomeQuery`（layered-architecture.md では「現在イベントの取得と組み立て」）→ 取得は `ViewerSyncService` へ、`ViewerHomeQuery` は組み立てのみ（純粋） | `viewer/viewer-sync-service.ts`（取得・購読）、`viewer/viewer-home-query.ts`（組み立て） | 確定判定の「クラス化部分」の内訳文言と差がある（構成＝混合・ポート・依存方向は不変）。ゲート4の第1回QAで差異として検出し、記録文言の訂正を phase7 の fix（layered-architecture.md の確定判定表・viewer-page/admin-page の配置コンポーネント・末尾「層内の詳細化の記録」節）として実施済み。再QAで解消を確認した |
| 出所表記 | これらの追加は object-design-*.md と program-design-index.md に理由つきで記載済み | — | — |

## 12. 実装WFへの申し送り・未確認事項

| # | 事項 | 送り先 |
|---|---|---|
| 1 | 依存パッケージの具体的なバージョン（Vite・Vitest・ESLint・typescript-eslint・`@supabase/supabase-js` 等）を実際に導入し、この構成でビルド・詳細設定（`no-restricted-imports` の `group`・`regex`）が動くことを確認する。この環境ではパッケージを導入していないため未検証 | 実装WFフェーズ2・4 |
| 2 | `*.browser.test.ts` を実ブラウザ（ヘッドレス）で動かす手段（Vitest のブラウザモードとプロバイダー）を確定する。確認できない場合は、実ブラウザ試験の代替手段と理由をユーザーに説明し承認を得る（ダミー禁止方針） | 実装WF |
| 3 | `@vendor/sheetjs/xlsx.mini.min.js` の動的importが Viteビルドでの読込・型宣言（`src/types/vendor-sheetjs.d.ts`）で通ること・mini ビルドでCSV/xlsxが読めること（object-design-admin-page-infrastructure.md 未確認事項と同じ） | 実装WF |
| 4 | `src/presentation/viewer/dom.ts` と `src/presentation/admin/dom.ts` の `h` は重複。設計上、両function-specが個別定義しページ間importを禁じているため意図的。実装時に混乱があれば `src/shared/` へ共通化する変更（function-spec-shared-logic.md への追記）を設計同期（design-sync）で行う | 実装WF |
| 5 | pgTAP テストの配置 `supabase/tests/database/` は、Supabase公式のテスト概要ページ（https://supabase.com/docs/guides/local-development/testing/overview）が参照する実例リポジトリ（basejump）のパスに基づく。公式ページ本文でディレクトリ名は直接確認できなかったため、実際に `supabase test db` で認識されることを実装WFで確認する | 実装WF |
| 6 | `.gitignore` に Python用エントリが残っている。dev-environment.md 8章の方針（`.env.*`・`!.env.example`）を反映して整理する | 実装WFフェーズ2 |
| 7 | `mockups/` の最終扱い（削除／保存）を実装WFで判断する | 実装WFフェーズ3 |

## 13. 実装WFでの設計同期（フェーズ6: 運営ユースケースサービス。2026-12-03）

| # | 内容 | 理由 |
|---|---|---|
| 1 | 第12章 #3（`@vendor/sheetjs/xlsx.mini.min.js` の動的import）は**確認済み**。`vite dev`・Vitestブラウザ・本番ビルドのいずれでも、動的 import の戻りに公開APIは無く `globalThis.XLSX` から取得する（`loadSheetJsModule`。`sheetjs-match-table-file-parser.ts`）。mini でCSV（UTF-8・Shift_JIS）・xlsx が読めることを実ファイルで確認。詳細は object-design-admin-page-infrastructure.md 末尾「フェーズ6」#1 | 実装WFの確認事項の解消 |
| 2 | 新規のテスト補助（`tests/` のみ。`src/` に追加ファイルなし）: `tests/fixtures/generate-match-table-fixtures.mjs`（実ファイルの生成。Excel保存相当の UTF-8 BOM付きCSV・Shift_JIS CSV・xlsx・不正CSV）、`tests/support/admin-service-kit.ts`（接続できないホストを向いた実の運営スタック。サービスの `*.browser.test.ts` 用）、`tests/support/load-sheetjs-for-node.ts`（Node の統合試験で vendor の SheetJS を `vm` で評価して使う）と `.test.ts` | 第6章「support には実クラスのビルダーのみ（モック・ダミーなし）」に沿う。いずれも実物のクラス・実ライブラリを使い、ダミーは置かない |
| 3 | 第6章「`tests/` と `src/` は1対1」に対する追加: サービスのテストは `*.browser.test.ts`（サーバー応答を要しない部分）と `*.integration.test.ts`（保存成功・Undo・競合）の2本、`match-table-edit-service` は純粋関数 `findRenameWarnings` の単体試験 `*.test.ts` も加えた3本。`import-text-decoder`・`import-header-resolver` は単体（Node）、`sheetjs-match-table-file-parser` は実ブラウザ | 試験種別の分離（DBなしで実行できる範囲を最大化） |
| 4 | `src/application/admin/admin-operation-error.ts` に `fromDataAccessError`・`fromDomainError` を追加（第3章の配置は変更なし） | object-design-admin-page-application.md フェーズ6 #4 |

## 実装WFでの設計同期（フェーズ7: 運営ページ プレゼンテーション。2026-12-05）

`src/presentation/admin/` のファイルを、1ファイル200行以下の目安に合わせて6ファイル追加した（関数・依存方向・import規則は不変。いずれも `src/presentation/admin/**` の中だけで参照し合う）。詳細は function-spec-admin-page.md の同名の設計同期の節を参照。

| 追加ファイル | 内容 | 理由 |
|---|---|---|
| `admin/ui-state.ts` | `AdminUiState`・`SettingsUiState`・`DialogContext`・`AdminNotice` の型と `createAdminUiState` | 画面状態の入れ物（描画の入力・ハンドラが更新）。`render-admin-app.ts` と `handlers.ts` の双方から参照する |
| `admin/focus-memory.ts` | `focusKeyOf`・`findByFocusKey`・`captureFocus`・`restoreFocus` | 再描画でのフォーカス・入力欄の選択範囲の維持。`render-admin-app.ts` を200行台に保つ |
| `admin/handler-support.ts` | `AdminServices`・`ActionContext`・`attempt`・`withBusy`・ダイアログ開閉・`downloadBlob` など | 全操作が共有する失敗の反映・二重送信の防止 |
| `admin/handler-actions.ts` | ログイン・ログアウト・ラウンド切替・名前編集・休憩者割当・イベント管理・取り消し・URLコピー・QR保存 | `bindAdminHandlers` の操作の実装 |
| `admin/handler-forms.ts` | 取込（解析・確定・雛形）・設定（入力状態・保存） | 入力欄を持つ画面の操作 |
| `admin/handler-dispatch.ts` | `dispatchAction`（`data-action` の振り分け）・`confirmDialog`（ダイアログ確定の振り分け） | `handlers.ts` を、リスナー登録・タイマー・ハッシュ移動の確認だけに保つ |

- `presentation/admin/` は 24 ファイル（`main.ts` を除く関数・型のファイル。`main.ts` を含めると 25 ファイル。実数で確認済み・変更WF 202612021415）になる。
- ビルド成果物の確認（2026-12-05）: 閲覧ページの静的チャンク（`main-*.js` 23KB・共通 `format-clock-*.js` 244KB）に、運営側コード・SheetJS・qrcode は含まれない。運営ページは `admin-*.js` 85KB、SheetJS（`xlsx.mini.min-*.js` 257KB）と qrcode（`browser-*.js` 23KB）は動的 import の別チャンク。
## 実装WFでの設計同期（変更WF 202612021415: 名簿の自動作成・OPEN の伝播）

差分設計（changes/202612021415-ui-roster-open-propagation/delta-program-structure.md）の内容を本書へ反映した。import ルール（5章）・ファイル命名規則（4章）・CI（9章）は変更しない。

| # | 内容 |
|---|---|
| 1 | 追加ファイル: `src/domain/event/absent-entry.ts`・`roster-extractor.ts`、`src/domain/match-table/open-propagation-plan.ts`、`src/application/admin/undo/restore-open-slots-operation.ts`、`src/presentation/viewer/render-all-table.ts`、`supabase/migrations/20261202100000_roster_absent_column.sql`・`20261202100100_rpc_import_and_open_propagation.sql`、`supabase/tests/database/07_rpc_roster_import_and_open_propagation.test.sql`、`scripts/smoke-prod-rpc.mjs`、新規の試験（`tests/domain/event/absent-entry.test.ts`・`roster-extractor.test.ts`、`tests/domain/match-table/open-propagation-plan.test.ts`、`tests/presentation/viewer/render-all-table.browser.test.ts`、`tests/presentation/styles/contrast.test.ts`、`tests/scripts/smoke-prod-rpc.test.ts` ほか）。削除: `src/application/admin/undo/restore-slot-name-operation.ts`（`RestoreOpenSlotsOperation` に置換）、`splitRosterText`（`settings-form.ts`） |
| 2 | 10章のマイグレーションは8本（7・8を追加）、pgTAP は7ファイル。関数一覧は 15 → 20（番号 16〜20 を追加。function-spec-supabase-schema-and-rpc.md） |
| 3 | 件数の更新: 11.1 の viewer-page は 18関数・10ファイル、admin-page は 22関数・24ファイル（`main.ts` を除く。実数は `main.ts` を含めて25ファイルで、従来の「18ファイル／24ファイル」の食い違いを実数に揃えた）、supabase は migrations 8・tests 7 |
| 4 | 環境変数（7.2）に `scripts/smoke-prod-rpc.mjs` 用の `SUPABASE_URL`・`SUPABASE_PUBLISHABLE_KEY`・`ADMIN_PIN` を追加（その場の環境変数のみ。リポジトリ・Actions Secrets・ファイルに置かない）。`scripts/smoke-prod-rpc.mjs` は `npm run lint`（`eslint .`）の対象で、実装WFで通ることを確認した |

## 実装WFでの設計同期（変更WF 202612041255: 閲覧ページのラウンド切替）

差分設計（changes/202612041255-viewer-round-navigation/delta-program-structure.md）の内容を本書へ反映した。import ルール（5章）・ファイル命名規則（4章）・CI（9章）・supabase（10章）は変更しない（新しいファイルの import は、`presentation/viewer/**` → `application/viewer/**`・`domain/**`、`application/viewer/**` → `domain/**` の許可の範囲内。`check-dist.mjs` の検査対象も変わらない）。

| # | 内容 |
|---|---|
| 1 | 削除したファイル: `src/presentation/viewer/render-all.ts`・`render-all-table.ts`、`tests/presentation/viewer/render-all.browser.test.ts`・`render-all-table.browser.test.ts`、`mockups/viewer-all.html`。追加したファイル: `src/application/viewer/round-navigation.ts`、`src/presentation/viewer/render-round.ts`・`render-round-nav.ts`、`tests/application/viewer/round-navigation.test.ts`、`tests/presentation/viewer/render-round.browser.test.ts`・`render-round-nav.browser.test.ts`、`mockups/viewer-round.html`。ほかに変更したファイル（`next-match-finder.ts`・`viewer-home-query.ts`・`routing.ts`・`view-text.ts`・`render-app.ts`・`render-home.ts`・`handlers.ts`・`main.ts`・`viewer.css`・`base.css` ほか）はファイル構成を変えない（1章・3章の説明文のみ更新） |
| 2 | 第6章（テスト）: 新しい試験3本はすべて `src/` と1対1（例外表は増やさない）。`tests/domain/query/next-match-finder.test.ts` に `scheduleOf` の試験を追記した。`tests/presentation/viewer/` の `render-app`・`render-home`・`handlers.browser`・`handlers.integration.browser`・`view-text`・`routing` の各試験、`tests/presentation/all-screens-theme.browser.test.ts`、`tests/application/viewer/viewer-home-query.test.ts` を書き換えた |
| 3 | 件数: viewer-page の presentation は 18関数・10ファイルのまま（廃止4・追加4）。function-spec-viewer-page.md の関数一覧は 18件 → 20件（アプリケーション層の関数2件を追加）。他の成果物の件数は変更なし。11.2 の「function-spec-viewer-page.md（17件）」は変更WF 202612021415 時点の履歴的な記述で、現在は20件 |
| 4 | `view-text.ts` は 200行を超える（実装後 231行。既存の文言一覧表の超過。分割すると文言の所在が分かれて読みにくくなるため、設計どおり維持した。design-sync-log.md の備考） |


## 実装WFでの設計同期（変更WF 202612042124: 名前の変更の範囲選択と名簿・欠席の伝播）

差分設計（changes/202612042124-rename-member-propagation/delta-program-structure.md）の内容を本書へ反映した。import ルール（5章）・命名規則（4章）・CI（9章）は変更しない（追加ファイルの import は既存の許可の範囲内。`rename-plan.ts`〔domain〕は domain 内のみ、`restore-rename-operation.ts`〔application〕は domain とポートのみ、`handler-rename.ts`〔presentation〕は application・domain の値オブジェクトのみ）。

| # | 内容 |
|---|---|
| 1 | 追加したファイル: `supabase/migrations/20261204220000_rpc_rename_member.sql`、`supabase/tests/database/08_rpc_rename_member.test.sql`、`src/domain/match-table/rename-plan.ts`、`src/application/admin/undo/restore-rename-operation.ts`、`src/presentation/admin/handler-rename.ts`、`tests/domain/match-table/rename-plan.test.ts`、`tests/application/admin/undo/restore-rename-operation.browser.test.ts`・`restore-rename-operation.integration.test.ts`、`tests/presentation/admin/handler-rename.browser.test.ts`。変更したファイル: `match-table.ts`（`slotRefsOf`）、`admin-command-gateway.ts`・`admin-operation-error.ts`・`authorized-command-executor.ts`・`match-table-edit-service.ts`、`supabase-admin-command-gateway.ts`・`admin-rpc-result-mapper.ts`、`handler-actions.ts`・`handler-dispatch.ts`・`render-dialog.ts`・`ui-state.ts`・`messages.ts`、`admin.css`、pgTAP 01・04・06、および対応する既存の試験。削除したファイル: なし |
| 2 | 件数: supabase の migrations 8→9・pgTAP 7→8。admin-page の `src/presentation/admin/` は 24→25 ファイル（関数仕様書の関数件数 22 は変わらない。`handler-rename.ts` の関数は補助関数）。`render-dialog.ts` は約260行・`handler-actions.ts` は約363行（200行目安超。設計 E-5 で認識済み。分割は本変更の範囲外） |
| 3 | 第6章（テスト）: 新しい試験はすべて `src/` と1対1（例外表は増やさない）。`tests/` の統合試験（`*.integration.test.ts`・`handlers.integration.browser.test.ts`）と pgTAP 08 は作成までで実行は PENDING-001 |

## 実装WFでの設計同期（変更WF 202612041629: アプリのアイコン・現在ラウンドの表形式化）

差分設計（changes/202612041629-icons-round-table/delta-program-structure.md）の内容を本書へ反映した。import ルール（5章）・CI（`deploy.yml`）・supabase（10章）は変更しない。`scripts/` は `src/` から参照されない（5.3 を維持）。

| # | 内容 |
|---|---|
| 1 | 追加したファイル: `public/icons/` の PNG 6枚、`scripts/make-icons.mjs`、`scripts/lib/icon-design.mjs`・`icon-design.d.mts`、`tests/scripts/icon-design.test.ts`・`make-icons.test.ts`・`icon-assets.test.ts`、`tests/support/png-decoder.ts`・`png-decoder.test.ts`。変更したファイル: `index.html`・`admin/index.html`・`package.json`・`scripts/check-dist.mjs`・`scripts/lib/dist-check.mjs`・`dist-check.d.mts`・`src/presentation/viewer/render-round.ts`・`view-text.ts`・`src/presentation/styles/viewer.css`・`mockups/viewer-round.html`・`mockups/style.css`・`tests/scripts/check-dist.test.ts`・`dist-check.test.ts`・`tests/presentation/viewer/render-round.browser.test.ts`・`render-app.browser.test.ts`（行89の `table` なしの検査を表ありの検査に更新）・`view-text.test.ts`。削除したファイル: なし |
| 2 | 件数: viewer-page の presentation は 18関数・10ファイルのまま。function-spec-viewer-page.md の関数一覧は20件のまま（公開関数の増減なし）。`scripts/` の関数は関数仕様書の対象外（`check-dist.mjs` と同じ扱い） |
| 3 | 設計同期 S-1〜S-6（実装時の軽微な差。delta-design.md 末尾に記録）: 幅の試験は px の閾値ではなく構造的な条件で判定する（ubuntu のフォント差で落ちないため）、`mockups/style.css` の `.vs` は運営のモックが使うため残した、`icon-design.mjs` に `GLYPH_WEIGHT` を追加した、プレビューの 48px は 32px の絵を 1.5 倍で描いたもの、`check-dist.mjs` のアイコンの検査の対象は `index.html`・`admin/index.html`、変更前後の manifest の比較で閲覧ページの静的チャンクは2つのまま |
| 4 | `.gitignore`: `public/`・PNG は無視されない（確認済み）。`dist/` はコミットしない（既存のまま） |

---

## 練習機能の追加（変更WF 202612051511-practice-pairing。Step12 で差分設計から反映）

> 本章は変更WF 202612051511-practice-pairing の差分設計（delta-program-structure.md）を、実装の最終形（design-sync-log.md の DS-1〜DS-27 の補足を含む）に合わせて反映したものである。差分設計の原本は `.aide/specs/pickleball-match-viewer/changes/202612051511-practice-pairing/` に履歴として残す。

### 1. フォルダ構成ツリー（1章）への追加（before: 練習に関するファイルなし → after: 下記を追加）

#### 1.1 shared-logic（`src/domain/`・`src/infrastructure/supabase/`・`src/shared/`）
```
src/shared/format-date.ts                          formatLocalDate（現地の日付を YYYY-MM-DD で返す）
src/domain/practice/                               練習のドメイン（32ファイル。DS-6・DS-9 で `practice-session-json-reader.ts`・`pairing-combinations.ts` を追加）
  practice-session-id.ts  practice-session-name.ts  practice-date.ts  practice-member-name.ts  member-id.ts
  gender.ts  pair-kind.ts  matchup-kind.ts  match-score.ts  practice-error.ts
  practice-member.ts  practice-roster.ts  roster-csv-parser.ts  matchup-rules.ts  member-settings.ts
  practice-match.ts  practice-round.ts  round-plan.ts  practice-session.ts  scored-match-record.ts
  practice-session-summary.ts  practice-standings.ts  practice-session-json.ts  practice-session-json-reader.ts
  pairing-limits.ts  pairing-random.ts  pairing-context.ts  pairing-cost.ts  pairing-evaluator.ts  pairing-search.ts  pairing-combinations.ts  pairing-planner.ts
src/domain/ports/practice-session-repository.ts    練習会の読み取りポート
src/infrastructure/supabase/supabase-practice-session-repository.ts   読み取りの実装（閲覧・運営の共通）
src/infrastructure/supabase/practice-session-mapper.ts                RPC の応答の変換（純粋）
```
#### 1.2 viewer-page
```
src/application/viewer/practice/practice-viewer-model.ts  practice-viewer-service.ts
src/presentation/viewer/render-practice.ts  render-practice-list.ts  render-practice-detail.ts  render-practice-standings.ts  practice-view-text.ts  handler-practice.ts
```
#### 1.3 admin-page
```
src/application/admin/ports/practice-session-store.ts  practice-upload-gateway.ts  roster-csv-reader.ts
src/application/admin/practice/practice-workspace-model.ts  practice-workspace.ts  practice-round-service.ts  practice-roster-import-service.ts  practice-remote-service.ts  practice-services.ts
src/infrastructure/admin/local-storage-practice-session-store.ts  supabase-practice-upload-gateway.ts  practice-upload-result-mapper.ts  text-decoder-roster-csv-reader.ts  math-pairing-random.ts
src/presentation/admin/practice-ui-state.ts  practice-messages.ts
  render-practice.ts  render-practice-play.ts  render-practice-round.ts  render-practice-score.ts  render-practice-roster.ts  render-practice-settings.ts  render-practice-standings.ts  render-practice-sessions.ts  render-practice-dialog.ts
  handler-practice.ts  handler-practice-roster.ts  handler-practice-play.ts  handler-practice-settings.ts  handler-practice-remote.ts
```
#### 1.4 Supabase・試験・設定
```
supabase/migrations/20261205200000_practice_sessions.sql      10本目
supabase/tests/database/09_rpc_practice_sessions.test.sql     9本目の pgTAP
tests/…   src/ と1対1（delta-design-tests.md）。tests/support/ に seeded-pairing-random.ts  in-memory-practice-session-store.ts  recording-practice-upload-gateway.ts  in-memory-practice-session-repository.ts  practice-builders.ts
```
- 件数: 新規の `src` ファイルは 72（shared 1・domain 31〔`practice/` 30＋`ports/` 1〕・infrastructure 7・application 11・presentation 22）。既存の `src` ファイル 134 → 約 206。
- 既存ファイルの変更（追加のみ・型の拡張）は delta-design-existing-changes.md。**ファイル名の重複**: `render-practice.ts`・`render-practice-standings.ts`・`handler-practice.ts` は運営（`presentation/admin/`）と閲覧（`presentation/viewer/`）に同じ名前で置く。ページごとのフォルダで分かれており、ページ間の import は禁止されているため衝突しない（既存の `dom.ts`・`handlers.ts`・`routing.ts` も同じ流儀）。

### 2. 各フォルダの役割（2章）への追記
- `src/domain/practice/`: 練習会の集約・値オブジェクト・ペア決め・成績・保存形式（純粋。時刻・乱数・DOM・通信を読まない）。閲覧・運営の両方が使う。**閲覧ページが import してよいのは `pairing-*.ts` 以外**（`practice-session*.ts`・`practice-standings.ts`・値オブジェクト）。運営だけが `pairing-*.ts` を import する（`application/admin/practice/` から）。
- `src/application/admin/practice/`: 練習会の作業場・ラウンド・名簿の取込・アップロード/読み込み/削除。`src/application/viewer/practice/`: 閲覧の「練習」タブの表示データ。
- 他の追加は既存のフォルダの役割（ポート・Supabase 実装・端末内保存・画面）の範囲内。

### 3. 各ファイルの役割（3章）への追記
3.1 shared: `format-date.ts`。3.2 domain: `practice/` の30ファイル（delta-design-practice-domain.md・delta-design-pairing-planner.md）・`ports/practice-session-repository.ts`。3.3 infrastructure: Supabase 実装・運営のインフラの7ファイル（delta-design-infrastructure.md）。3.4 application: 運営6＋ポート3、閲覧2（delta-design-application.md）。3.5 presentation: 運営の練習の画面（描画9・操作5・状態・文言）、閲覧の練習タブ（6）（delta-design-presentation-*.md）。各ファイルは1ファイル200行を目安にする。

### 4. 命名規則（4章）: 変更なし
- ファイルは kebab-case、クラスは PascalCase。練習のドメインは `practice-` 接頭辞とペア決めの `pairing-` 接頭辞で、交流戦のドメインと見分ける。試験は `tests/` に `src/` と同じ構造で置き、実ブラウザは `*.browser.test.ts`、統合は `*.integration.test.ts`。

### 5. importルール（5章）: ルールは変更なし。新しいファイルへの適用の確認
| 場所 | 許可される import（eslint.config.js の許可リスト。変更なし） | 練習の新ファイルでの確認 |
|---|---|---|
| `src/domain/**` | `@/domain/` のみ | `practice/` は `@/domain/common`・`errors`・`ports` だけ。`Math.random`・`Date.now`・引数なしの `new Date()`・`window`・`localStorage`・`fetch` を使わない（乱数は `PairingRandom` を引数で受ける。日付・ID は外から受ける） |
| `src/application/admin/**` | `@/domain/`・`@/shared/`・`@/application/admin/` | `practice/` は `PairingPlanner` などのドメインと、`ports/` の契約だけを使う |
| `src/application/viewer/**` | `@/domain/`・`@/shared/`・`@/application/viewer/` | `PracticeSessionRepository`（ドメインのポート）だけを使う |
| `src/infrastructure/supabase/**` | `@/domain/`・`@/shared/`・`@supabase/supabase-js` | 練習の読み取りは `PracticeSessionRepository` を実装（運営の型を import しない） |
| `src/infrastructure/admin/**` | `@/domain/`・`@/shared/`・`@/application/admin/ports/`・`@/infrastructure/admin/`・`@/infrastructure/supabase/supabase-error-translator`・`@supabase/supabase-js` | `LocalStoragePracticeSessionStore` ほかは `application/admin/ports/` の契約を実装 |
| `src/presentation/admin/**`（`main.ts` を除く） | `@/application/admin/`・`@/domain/`・`@/shared/`・`@/presentation/admin/`・`@/presentation/styles/` | 練習の画面は `application/admin/practice/` と `domain/practice/` を使う。インフラ層を import しない |
| `src/presentation/viewer/**`（`main.ts` を除く） | `@/application/viewer/`・`@/domain/`・`@/shared/`・`@/presentation/viewer/`・`@/presentation/styles/` | 同上。`pairing-*.ts`・運営の型を import しない |
| `main.ts`（2つ） | 既存の許可リスト（`infrastructure/supabase/`・`infrastructure/admin/` または `viewer/`） | 練習の具象クラスの組み立てだけを追加 |
- **配信物の検査（5.5・9章）**: `check:dist` の閲覧ページの禁止（`admin_*` の RPC 名・SheetJS・qrcode・運営ページのコード〔`/admin/`・`presentation/admin`・`infrastructure/admin`・`application/admin`〕）は、練習の閲覧側にもそのまま効く。**確認方法**: (1) `viewer-bundle-boundary.test.ts`（ソースの import を検査する単体試験）、(2) ビルド後の `npm run check:dist`。閲覧の RPC 名は `list_practice_sessions`・`get_practice_session`・`get_practice_records`（`admin_` で始まらない）。

### 6. テストコードのディレクトリ構成（6章）への追記
`tests/domain/practice/`・`tests/application/admin/practice/`・`tests/application/viewer/practice/`・`tests/infrastructure/supabase/`（2ファイル追加）・`tests/infrastructure/admin/`（5〜7ファイル追加）・`tests/presentation/admin/`・`tests/presentation/viewer/`・`tests/shared/format-date.test.ts`・`tests/support/`（5ファイル追加）。実ブラウザ試験（`*.browser.test.ts`）は数が増える（`browser-test` ジョブは20分上限。重い試験を増やさず、描画の試験は小さく保つ）。

### 7. 設定ファイル・環境変数（7章）: 変更なし
`package.json`・`eslint.config.js`・`tsconfig`・`vite.config.ts`・`vitest.config.ts`・`deploy.yml` は変更しない（新しいパッケージなし。確認結果: ESLint の許可リストは新しいフォルダを既存の `files` パターンで含む）。環境変数の追加なし。

### 8. supabase/ の構成（10章）の更新
- `supabase/migrations/` の本数: 9本 → **10本**（`20261205200000_practice_sessions.sql` を追加）。`supabase/tests/database/` の pgTAP: 8ファイル → **9ファイル**（`09_rpc_practice_sessions.test.sql`）。`01`・`04` は更新（delta-design-db-rpc.md 7章）。dev-environment.md の記載（マイグレーション本数・pgTAP のファイル数）と `docs/operations-checklist.md`（マイグレーション8本の記載・適用順序・本番への適用と動作確認の項目）を更新する対象とする。

### 9. 網羅確認（11章）への追記
- 11.1 プログラム成果物と確定判定の照合: 変更なし（3成果物・確定判定「関数構成／クラス構成／混合構成」の内訳は変わらない。追加ファイルは shared-logic のクラス構成〔ドメイン・ポート・インフラ〕、viewer-page・admin-page のクラス構成〔アプリケーション〕と関数構成〔描画・ハンドラ〕に属する）。
- 11.2 クラス・関数の配置漏れ: 追加するクラス・関数のすべてが、上の1章のファイルに配置されている（delta-design-*.md の各クラス・関数と1対1。Step4 の QA と Step8 の網羅性チェックで照合する）。

### 実装の最終形で追加されたファイル（設計同期 DS-6・DS-9・DS-13・DS-14・DS-17・DS-16）
| ファイル | 役割 | 出所 |
|---|---|---|
| `src/domain/practice/practice-session-json-reader.ts` | JSON 読み取りの共通部品とラウンドの読み取り（`practice-session-json.ts` を200行以下に保つための分割） | DS-6 |
| `src/domain/practice/pairing-combinations.ts`（試験 `tests/domain/practice/pairing-combinations.test.ts`） | 組み合わせの生成器 `combinations(values, k)`（`pairing-search.ts` の分割） | DS-9 |
| `src/infrastructure/admin/practice-store-index.ts` | 端末内保存の一覧の形式（検査・直列化・要約との変換）。`local-storage-practice-session-store.ts` の分割 | DS-14 |
| `tests/support/practice-services-kit.ts`・`practice-handler-kit.ts` | 練習のサービス・試験用の実クラスの組み立てを一本化（`createHandlerKit` が使う） | DS-13・DS-17 |
| `tests/presentation/admin/practice-layout.browser.test.ts`・`tests/presentation/viewer/practice-layout.browser.test.ts` | 高さ48px以上・幅320/360pxで横ずれなし・6タブが1行に収まる、の実ブラウザ試験 | DS-16 |
| `tests/presentation/practice-flow.browser.test.ts` | 通し試験（名簿の取込→試合開始→点数→成績） | DS-22 |
