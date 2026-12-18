# プログラム構成: pickleball-match-viewer

> 本書は設計WFフェーズ10（fs-design-phase10-program）で、program-structure-design (aide-powers skill) の create モードと program-structure-designer-prompt.md（mode: phase10）の手順に従い作成した。サブエージェントを起動できない実行環境のため、オーケストレータが手順を代行した。ユーザーの事前承認指示「確認は不要。最後まで回し切ること」に基づき、判断はAIが安全側（堅実・ルール準拠・YAGNI）で行い、「AI判断」として理由を明記する。
> プロジェクトルート: `pickle_league_manager/`（リポジトリのルート）。以下のパスはすべてこのルートからの相対パス。
> 用語の補足（ユーザーのプログラミング軸が3のため）: **Vitest**＝テストを実行するツール。**ESLint**＝コードの書き方・import先の違反を自動で検出するツール。**CI**＝GitHub上でビルド・検査・公開を自動実行する仕組み。**コンポジションルート**＝部品（クラス）を組み立てる唯一の場所（各ページの `main.ts`）。
> **変更WF 202612071524-team-mode-redesign（チーム対応と運営・公開ページの作り直し）を反映済み**（Step12）。本文（0〜12章）は反映後の最終形のみを書き、旧版の記述は残していない。第13章以降の「実装WFでの設計同期」の各節は、各変更WF 時点の履歴記録であり、そこに出てくる旧ファイル名・旧件数は現在の構成ではない（現在の構成は 1〜12章と末尾「チーム制・練習 v2 の反映」が正）。開発者PIN・運営PINの値はどこにも書かない。

## 0. 設計方針とAI判断の一覧

| # | 判断 | 理由 |
|---|---|---|
| 1 | 構成は layered-architecture.md の4層（presentation／application／domain／infrastructure）を `src/` 直下のトップレベルフォルダにそのまま反映し、共通の純粋関数を `src/shared/` に置く | 確定判定表の「配置先（候補）」（`src/domain/`・`src/infrastructure/`・`src/shared/`・`src/{層}/viewer`・`src/{層}/admin`）を踏襲する。Viteは `src/` 内のフォルダ構成に制約を課さない（tech-references/vite-multi-page-structure.md） |
| 2 | Viteのマルチページ構成に従い、ルートの `index.html`（閲覧ページ）・`admin/index.html`（運営ページ）・`dev/index.html`（開発者ページ）を3つのエントリにする。`admin/`・`dev/` にはHTMLのみを置き、コードは `src/presentation/{admin,dev}/` に置く | Vite公式のマルチページ構成。`base=/pickle_league_manager/`（GitHub Pages）。閲覧ページのバンドルに運営・開発者用のコード・ライブラリを含めない。開発者のコード・書き込み RPC 名も運営バンドルに含めない（system-architecture.md 設計判断。`check:dist` の3エントリ分離） |
| 3 | ファイル名は小文字のケバブケース（例: `next-match-finder.ts`）、クラス・型はパスカルケース、関数・変数はキャメルケース | TypeScript/JavaScript の標準的な命名（program-structure-design スキルの「キャメルケース or ケバブケース」）。OSの大文字小文字の違い（Windows開発・Linux CI）による不具合を避ける |
| 4 | 1ファイル1クラスを基本とする。小さな型・例外・値の入れ物（`SyncModel`、`DomainError` 群 等）は、所有する主クラスまたは主題が同じファイルにまとめる | スキルの「小さなヘルパークラスは例外」「1ファイル200行以下」に従う |
| 5 | 層をまたぐimportはパス別名 `@/`（= `src/`）で書く。同じフォルダ内は `./`。`../` は禁止 | 禁止importをESLintで機械的に検出するため（相対パスの `../` だと層の判定が難しい）。別名は `tsconfig.json`・`vite.config.ts`・`vitest.config.ts` に同じ設定を入れる |
| 6 | importの依存方向は ESLint の `no-restricted-imports` 等で静的に検査する（phase7申し送り5の決定）。ESLintは本設計で採用を確定する（dev-environment.md 6章の「実装WFで導入判断」は、ゲート4の整合確認で本決定に合わせて更新済み） | 層の依存方向を設計書だけでなく自動検査で守る必要がある。追加プラグインを使わず標準ルールのみで足りる（YAGNI） |
| 7 | テストは Vitest。`tests/` を `src/` と同じ構造にし、種類を拡張子で分ける（`*.test.ts`＝単体、`*.integration.test.ts`＝試験用Supabaseの実サービス、`*.browser.test.ts`＝実ブラウザ） | 外部連携はダミー禁止・実サービス試験が第一（layered-architecture.md 外部連携の試験方針）。localStorage・sessionStorage・visibilitychange・DOM・TextDecoder・SheetJSは実ブラウザで試験する |
| 8 | 試験用Supabaseの接続情報・試験用PINは、開発者のローカルの `.env.test.local`、または CI の `db-test` ジョブが使い捨てのローカル Supabase に対して生成した値だけを使う。**本番の資格情報・開発者PINは CI に渡さない**。`*.integration.test.ts`・pgTAP・移行リハーサルは CI の `db-test` で実行する（変更WF 202612071524 で変更。PENDING-001 の解消） | UR-022（PINをリポジトリ・Actions Secretsに置かない）と整合。CIは単体テスト・型検査・ESLint・ビルド・秘密情報検査・実ブラウザ試験・DB 試験を実行する |
| 9 | **本番**へのDBマイグレーションはCIで自動適用しない（開発者が手動で `supabase db push`）。CI の `db-test` は使い捨てのローカル Supabase にだけ適用する。`supabase/` はViteのビルド対象外 | infra-interface-design.md 2.3の決定（DB先→フロントの順序、本番DBの資格情報をCIに渡さない） |
| 10 | SheetJSは `vendor/sheetjs/` にvendoring（npmから入れない）し、`@vendor/` 別名で運営ページの `main.ts` からのみ動的importする | dev-environment.md 5章。閲覧ページのバンドルに混入させない |
| 11 | 開発者ページ（`dev/index.html`）は運営ページと別の HTML エントリ・別バンドル。開発者PINは環境変数 `DEV_PIN_VALUE` からローカルでハッシュを作る補助スクリプトだけが扱い、リポジトリ・CI・`.env`・チャットに値を残さない（`.env.example` には変数名だけ）。パドルのアイコン資産（SVG）は `src/presentation/viewer/` の中に置く | 閲覧バンドルに開発者のコード・書き込み RPC 名を含めない。D1・D9（approach.md） |
| 12 | ポートとポートが使う型は `src/application/{admin,viewer,dev}/ports/` にすべて置く（`application/admin/practice/ports/` は作らない）。`infrastructure/admin`・`infrastructure/dev` が import できる範囲を各 `ports/` に揃え、`eslint.config.js` の許可リストを広げない | 依存性逆転を静的検査（ESLint）で守る（M-2） |

## 1. フォルダ構成ツリー（全ファイル）

実装コード・テスト・設定を含む。`.aide/`（設計書）、`.git/`、`node_modules/`、`dist/` は除く。ファイル名の末尾コメントは、対応する設計書の記号（`class`＝クラス、`fn`＝関数、`type`＝型）。変更WF 202612071524（チーム対応と運営・公開ページの作り直し）で、3つ目のエントリ `dev/index.html`、チーム・練習記録のドメイン、開発者ページの3層、トークン認可、練習の同期層を追加し、練習会（`practice-session*`）・PIN保持（`admin-pin-store`）・旧練習の画面を削除した。

```
pickle_league_manager/
├── index.html                         閲覧ページのエントリ（main.ts を読み込む。<head> にアイコンの <link>。変更WF 202612041629）
├── admin/
│   └── index.html                     運営ページのエントリ（HTMLのみ。コードは置かない。<head> にアイコンの <link>）
├── dev/
│   └── index.html                     開発者ページのエントリ（HTMLのみ。3つ目のバンドル。運営ページと同じ PNG を参照。変更WF 202612071524）
├── public/                            Vite が dist/ の直下へそのまま写す静的ファイル（変更WF 202612041629 で新設）
│   └── icons/                         アプリのアイコン（PNG のみ。make:icons で作ってコミットする。開発者ページは admin-*.png を共用）
│       ├── viewer-32.png  viewer-180.png  viewer-192.png     閲覧用（ピックルボールの絵・青の地）
│       └── admin-32.png   admin-180.png   admin-192.png      運営用（「運」の字・濃い紺の地）
├── src/
│   ├── vite-env.d.ts                  Viteの型・環境変数 VITE_* の型宣言
│   ├── types/
│   │   └── vendor-sheetjs.d.ts        @vendor/sheetjs/xlsx.mini.min.js の型宣言
│   ├── shared/                        共通の純粋関数（どの層からも利用可。domain は利用しない）
│   │   ├── connection-config.ts       readConnectionConfig / ConfigurationError / SupabaseConnectionConfig
│   │   ├── format-clock.ts            formatClock
│   │   ├── format-date.ts             formatLocalDate（端末の日付。練習の「今日」は PlayDate.fromInstant〔日本時間〕を使い、これは使わない）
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
│   │   ├── team/                      チーム（変更WF 202612071524）
│   │   │   ├── team-id.ts             TeamId（3〜30文字・[a-z0-9-]・先頭末尾は英小文字か数字・予約語でない）
│   │   │   ├── team-display-name.ts   TeamDisplayName（1〜20文字。コードポイントで数える）
│   │   │   ├── reserved-team-ids.ts   ReservedTeamIds（予約語34語。DB の CHECK と一致する。一致検証の試験あり）
│   │   │   ├── team.ts                Team（id・displayName。`Team.of`）
│   │   │   ├── display-mode.ts        DisplayMode（practice／match。`fromServer`）
│   │   │   ├── team-errors.ts         チームの値オブジェクトの失敗の型
│   │   │   └── share-link-builder.ts  ShareLinkBuilder（チーム別の閲覧URL `?team=`。運営ページと開発者ページが共用）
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
│   │   │   ├── next-match-finder.ts   NextMatchFinder（find / scheduleOf）
│   │   │   └── round-overview-builder.ts  RoundOverviewBuilder
│   │   ├── match-table-import/
│   │   │   ├── raw-match-row.ts       RawMatchRow
│   │   │   ├── import-issue.ts        ImportIssue / ImportIssueCode
│   │   │   ├── match-table-import-report.ts  MatchTableImportReport
│   │   │   └── match-table-import-validator.ts  MatchTableImportValidator
│   │   ├── practice/                  練習の記録とペア決め（変更WF 202612051511 で新設、202612071524 で練習会から練習の記録へ作り替え）
│   │   │   ├── practice-record.ts     PracticeRecord（集約ルート。名簿・ラウンド・試合・結果。行単位で永続化）
│   │   │   ├── practice-roster.ts  practice-member.ts  practice-member-name.ts  member-id.ts（uuid 文字列。端末が採番）  member-settings.ts  participation.ts（Participation。参加/不参加）
│   │   │   ├── practice-round.ts  practice-match.ts  practice-round-number.ts（PracticeRoundNumber。交流戦の RoundNumber と別）  play-date.ts（PlayDate。日本時間の日付）
│   │   │   ├── match-result.ts（MatchResult。0〜30。結果ありは両方入った状態）  match-score.ts  scored-match-record.ts  practice-standings.ts  practice-error.ts
│   │   │   ├── gender.ts  pair-kind.ts  matchup-kind.ts  matchup-rules.ts（MatchupRules。改名しない）  round-plan.ts  roster-csv-parser.ts
│   │   │   └── pairing-*.ts（combinations・context・cost・evaluator・limits・planner・random・search。ペア決めのアルゴリズムは変更なし）
│   │   └── ports/
│   │       ├── event-repository.ts            EventRepository（メソッドの先頭に TeamId）
│   │       ├── match-table-repository.ts      MatchTableRepository（同）
│   │       ├── event-change-notifier.ts       EventChangeNotifier（start(team, listener)）/ EventChangeListener / ChangeSignal（PracticeChanged・ModeChanged を含む）/ ConnectionState / Unsubscribe
│   │       ├── team-reader.ts                 TeamReader（get_team）
│   │       ├── team-choice-reader.ts          TeamChoiceReader（list_team_choices。ログイン画面のチーム選択。変更WF 202612111000）
│   │       └── practice-view-reader.ts        PracticeViewReader（get_practice_view）
│   ├── infrastructure/
│   │   ├── supabase/                  共通インフラ（閲覧・運営が main 経由で利用。公開キーでの読み取り・購読。書き込み系の RPC 名を含むファイルは置かない）
│   │   │   ├── supabase-client-factory.ts       SupabaseClientFactory（https か 127.0.0.1／localhost の http のみ許可）
│   │   │   ├── supabase-event-repository.ts     SupabaseEventRepository
│   │   │   ├── supabase-match-table-repository.ts  SupabaseMatchTableRepository
│   │   │   ├── supabase-event-change-notifier.ts   SupabaseEventChangeNotifier（チームでフィルタ）
│   │   │   ├── supabase-team-reader.ts          SupabaseTeamReader（get_team）
│   │   │   ├── supabase-team-choice-reader.ts   SupabaseTeamChoiceReader / toTeamChoices（list_team_choices。公開キーで呼ぶ。変更WF 202612111000）
│   │   │   ├── supabase-practice-view-reader.ts SupabasePracticeViewReader（get_practice_view）
│   │   │   ├── practice-row-mapper.ts           練習の行の変換関数（性別コード・点数・4名・順位。RPC 名を含まない。閲覧・運営が共用）
│   │   │   ├── snapshot-mapper.ts               SnapshotMapper
│   │   │   ├── json-reader.ts                   応答JSONの型検証関数群・FormatError
│   │   │   ├── read-query.ts                    executeReadQuery
│   │   │   └── supabase-error-translator.ts     SupabaseErrorTranslator
│   │   ├── viewer/                    閲覧ページ固有のインフラ
│   │   │   ├── local-storage-name-store.ts      LocalStorageNameStore（`pickle.viewer.selectedName.v2`。`{teamId, name}`）
│   │   │   ├── local-storage-team-store.ts      LocalStorageTeamStore（`pickle.viewer.team.v1`）
│   │   │   ├── legacy-storage-cleaner.ts        LegacyStorageCleaner（閲覧版。旧 `selectedName.v1` を起動時に削除。運営版と別ファイル）
│   │   │   └── browser-visibility-notifier.ts   BrowserVisibilityNotifier
│   │   ├── admin/                     運営ページ固有のインフラ（SheetJSに触れるのはここだけ。書き込み系の RPC 名はここ）
│   │   │   ├── supabase-admin-command-gateway.ts  SupabaseAdminCommandGateway（トークン認可・login/logout/setMode を含む13操作）
│   │   │   ├── admin-rpc-payload-serializer.ts    AdminRpcPayloadSerializer
│   │   │   ├── admin-rpc-result-mapper.ts         AdminRpcResultMapper
│   │   │   ├── local-storage-admin-token-store.ts LocalStorageAdminTokenStore（`pickle.admin.session.v1`）
│   │   │   ├── legacy-storage-cleaner.ts          LegacyStorageCleaner（運営版。`pickle.practice.*`・sessionStorage の旧 PIN を起動時に削除）
│   │   │   ├── supabase-practice-command-gateway.ts  SupabasePracticeCommandGateway（W19〜W29）
│   │   │   ├── practice-rpc-serializer.ts  practice-rpc-result-mapper.ts  practice-rpc-transport.ts   練習の RPC の引数変換・結果変換・共通送信口
│   │   │   ├── supabase-practice-state-reader.ts  SupabasePracticeStateReader（practice_get_state。トークンを送る運営専用）
│   │   │   ├── practice-state-mapper.ts           練習の状態の行→ドメインの変換
│   │   │   ├── local-storage-practice-queue-store.ts  LocalStoragePracticeQueueStore（`pickle.admin.practiceQueue.v1.<チームID>`）
│   │   │   ├── local-storage-practice-state-cache.ts  LocalStoragePracticeStateCache（`pickle.admin.practiceState.v1.<チームID>`）
│   │   │   ├── local-storage-bottom-screen-memory.ts  LocalStorageBottomScreenMemory / BOTTOM_SCREEN_STORAGE_KEY（`pickle.admin.bottomScreen.v1`。チームごと・タブごとの下部画面名だけ。PIN・トークンは保存しない。変更WF 202612081030）
│   │   │   ├── browser-connectivity-monitor.ts    BrowserConnectivityMonitor（online イベント）
│   │   │   ├── text-decoder-roster-csv-reader.ts  math-pairing-random.ts   名簿 CSV の読み取り・ペア決めの乱数
│   │   │   ├── sheetjs-match-table-file-parser.ts SheetJsMatchTableFileParser / SheetJsModule（最小の型）
│   │   │   ├── import-text-decoder.ts             ImportTextDecoder
│   │   │   └── import-header-resolver.ts          ImportHeaderResolver
│   │   └── dev/                       開発者ページ固有のインフラ（`dev_*` の RPC 名はここだけ）
│   │       ├── supabase-dev-gateway.ts            SupabaseDevGateway（D1〜D6）
│   │       ├── dev-rpc-serializer.ts              DevRpcSerializer（引数名は p_pin・p_new_pin。禁止語を含めない）
│   │       └── dev-rpc-result-mapper.ts           DevRpcResultMapper
│   ├── application/
│   │   ├── viewer/
│   │   │   ├── viewer-sync-service.ts           ViewerSyncService / SyncStatus / SyncModel / SyncConfig / FailureReason（TeamNotFound を含む。15秒ポーリング・モード別に再取得）
│   │   │   ├── viewer-home-query.ts             ViewerHomeQuery / HomeView / HomeRoundCard / RoundView / PickerView
│   │   │   ├── round-navigation.ts              fn resolveRoundNavigation / settlePinnedRound / RoundNavigation / RoundMove / PinnedRounds / NO_PINNED_ROUNDS
│   │   │   ├── participant-selection.ts         ParticipantSelection
│   │   │   ├── team-resolver.ts                 TeamResolver（URL の ?team= → 端末の記憶 → エラーの決定）
│   │   │   ├── practice/
│   │   │   │   ├── practice-viewer-model.ts     PracticeView ほか（今日の試合・通算成績の表示データ）
│   │   │   │   └── practice-viewer-service.ts   PracticeViewerService
│   │   │   └── ports/
│   │   │       ├── visibility-notifier.ts       VisibilityNotifier
│   │   │       ├── participant-name-store.ts    ParticipantNameStore（teamId 付き）
│   │   │       └── team-store.ts                TeamStore
│   │   ├── admin/
│   │   │   ├── admin-session.ts                 AdminSession（トークン・チームID。async の logout）
│   │   │   ├── admin-session-model.ts           AuthState / AdminSessionModel / LoginOutcome / AdminSessionListener（型と定数）
│   │   │   ├── pin-format.ts                    isValidPinFormat / PIN_MIN_LENGTH / PIN_MAX_LENGTH（運営PINの形式検査。ログイン・PIN再設定で共用）
│   │   │   ├── admin-operation-error.ts         AdminOperationError（TokenRejected を含む）
│   │   │   ├── authorized-command-executor.ts   AuthorizedCommandExecutor（トークン付与・TOKEN_INVALID の反映）
│   │   │   ├── mode-service.ts                  ModeService（ヘッダーの練習／交流戦の切替によるモード選択〔画面を先に切り替え、保存は並行・未保存は再試行〕・サーバーからの復元・チーム表示名の保持）
│   │   │   ├── team-choice-service.ts           TeamChoiceService / TeamChoiceStatus / TeamChoiceModel（ログイン画面のチーム一覧の取得状態。変更WF 202612111000）
│   │   │   ├── admin-workspace.ts               AdminWorkspace
│   │   │   ├── admin-workspace-model.ts         WorkspaceModel / WorkspaceConfig / idleWorkspaceModel（型と初期値）
│   │   │   ├── admin-workspace-fetch.ts         fetchWorkspaceData / modelChangeOf
│   │   │   ├── match-table-import-service.ts    MatchTableImportService / ImportPreview / ImportCommitResult
│   │   │   ├── match-table-edit-service.ts      MatchTableEditService / EditOutcome
│   │   │   ├── round-switch-service.ts          RoundSwitchService / SwitchOutcome
│   │   │   ├── event-admin-service.ts           EventAdminService / SettingsDraft
│   │   │   ├── undo/
│   │   │   │   ├── undoable-operation.ts        UndoableOperation
│   │   │   │   ├── undo-registry.ts             UndoRegistry
│   │   │   │   ├── restore-round-operation.ts   RestoreRoundOperation
│   │   │   │   ├── restore-open-slots-operation.ts RestoreOpenSlotsOperation
│   │   │   │   ├── restore-rename-operation.ts  RestoreRenameOperation
│   │   │   │   └── restore-match-table-operation.ts RestoreMatchTableOperation
│   │   │   ├── practice/                        練習の作業場と同期（ドメインは PracticeChange を知らない。操作→変更の変換はここだけ）
│   │   │   │   ├── practice-record-workspace.ts  practice-record-workspace-model.ts   PracticeRecordWorkspace（読み込み・重ね合わせ・世代による隔離）
│   │   │   │   ├── practice-record-round-service.ts  practice-record-roster-import-service.ts  practice-record-services.ts
│   │   │   │   ├── practice-sync-service.ts     PracticeSyncService（未送信キューの再送・畳み込み・拒否の扱い。Saved／Sending／Pending／Rejected／AwaitingLogin）
│   │   │   │   ├── practice-progress.ts         PracticeProgress（保存状態バーの表示データ）
│   │   │   │   ├── practice-change-factory.ts   操作→PracticeChange の変換の唯一の場所
│   │   │   │   └── practice-change-replayer.ts  サーバー状態に未送信キューを重ねる
│   │   │   └── ports/                           **ポートとポートが使う型はすべてここ**（infrastructure/admin が import できる範囲に合わせる）
│   │   │       ├── admin-command-gateway.ts     AdminCommandGateway（13操作）/ GatewayResult / GatewayFailure / GatewayErrorCode / ImportMatchTableOutcome / OpenFromRoundOutcome / RestoreOpenSlotsOutcome / RenameMemberOutcome / RestoreRenameRequest / RestoreRenameOutcome
│   │   │       ├── admin-login.ts               AdminLogin / AdminToken
│   │   │       ├── admin-token-store.ts         AdminTokenStore
│   │   │       ├── practice-command-gateway.ts  PracticeCommandGateway
│   │   │       ├── practice-state-reader.ts     PracticeStateReader / PracticeState（fromCache を持つ）。GatewayResult を返す
│   │   │       ├── practice-state-cache.ts      PracticeStateCache
│   │   │       ├── practice-queue-store.ts      PracticeQueueStore
│   │   │       ├── practice-change.ts           PracticeChange
│   │   │       ├── sync-state.ts                SyncState（判別共用体）
│   │   │       ├── connectivity-monitor.ts      ConnectivityMonitor
│   │   │       ├── bottom-screen-memory.ts      BottomScreenMemory / MemoryTab（下部画面の端末内の記憶。変更WF 202612081030）
│   │   │       ├── roster-csv-reader.ts         RosterCsvReader
│   │   │       └── match-table-file-parser.ts   MatchTableFileParser / ImportFileInput / ParseOutcome / DetectedEncoding
│   │   └── dev/                       開発者ページのアプリケーション層（viewer・admin と相互に import しない）
│   │       ├── dev-session.ts                   DevSession（開発者PINはメモリ内のみ）
│   │       ├── team-admin-service.ts            TeamAdminService（作成・改名・運営PIN再設定・削除）
│   │       ├── dev-operation-error.ts           DevOperationError
│   │       └── ports/dev-gateway.ts             DevGateway / DevResult / DevFailure / DevErrorCode / DevTeamEntry
│   └── presentation/
│       ├── styles/
│       │   ├── base.css                         全ページ共通の配色・文字・部品（gui-design.md 共通UIルール）
│       │   ├── viewer.css  admin.css            閲覧・運営ページ固有
│       │   └── dev.css                          開発者ページ固有
│       ├── viewer/
│       │   ├── main.ts                          fn main（コンポジションルート。チーム決定→モード別の描画）
│       │   ├── routing.ts                       fn parseHash（モードに従属。交流戦: home/round。練習: 常に today〔`#/total` も today。変更WF 202612081900〕）
│       │   ├── view-text.ts  practice-view-text.ts   表示文字列・表示判断の純粋関数
│       │   ├── dom.ts                           fn h
│       │   ├── render-app.ts  render-header.ts  共通ヘッダー（パドルのアイコン・チーム表示名）・画面全体・警告バナー・設定エラー
│       │   ├── render-home.ts  render-round.ts  render-round-nav.ts  render-picker.ts  render-state.ts   交流戦の画面（render-round-nav.ts はドロー表と自分の試合のカードが使う）
│       │   ├── render-view-switch.ts            交流戦の2画面の切替（自分の試合・ドロー表。変更WF 202612171444）
│       │   ├── render-practice.ts  render-practice-today.ts  render-practice-standings.ts   練習の「今日の試合」（組み合わせと休みだけ。結果の列・「結果」の行は出さない）。通算成績（`renderTotal`・`viewToggle`・`render-practice-standings.ts`）は一時停止中で呼ばない（変更WF 202612081900）
│       │   ├── render-team-error.ts  render-unpublished.ts   チームの無効・未公開の画面
│       │   ├── paddle-icon.ts  paddle-icon.svg  paddle-tap-counter.ts   パドルのアイコン（SVG 資産は viewer 内に置く）と5秒10回タップの数え上げ
│       │   └── handlers.ts                      fn bindHandlers
│       ├── admin/
│       │   ├── main.ts                          fn main（コンポジションルート。LegacyStorageCleaner→トークン復元→ワークスペース・同期の開始）
│       │   ├── routing.ts  messages.ts  login-state.ts（チーム選択つき）  settings-form.ts  template-csv.ts  share-url.ts  dom.ts
│       │   ├── session-lifecycle.ts  device-copy-policy.ts   ログアウト・別チームログイン時の後始末（Undo・ワークスペース・同期の停止・端末の写しの削除）
│       │   ├── render-admin-app.ts              fn renderAdminApp / renderUndoToast
│       │   ├── render-login.ts  render-progress.ts  render-edit.ts  render-import.ts  render-settings.ts  render-share.ts  render-qr-code.ts  render-events.ts（イベント管理。一時停止中で画面から到達しない）  render-dialog.ts   交流戦・共通の画面
│       │   ├── render-practice.ts  render-practice-play.ts  render-practice-round.ts（組み合わせと名前のタップによる選択。`renderDrum`・`renderOperations` は一時停止中で呼ばない）  render-practice-roster.ts（⚙・✐はモーダルを開くボタンのみ）  render-practice-settings.ts（「対戦設定」）  render-practice-standings.ts（成績。一時停止中で画面から到達しない）  render-practice-controls.ts（`renderSwitch`・`renderMemberButtons`）  render-practice-member-setting.ts（⚙モーダルの中身）  render-practice-modal.ts（⚙・✐の練習用モーダル〔`<dialog>`〕。変更WF 202612081900）  render-save-status.ts   練習の画面（保存状態バー。全消去の確認は廃止）
│       │   ├── render-tab-bars.ts（ヘッダー内の練習／交流戦の切替〔`renderModeToggle`〕・下部タブバーの共通描画）  icon-button.ts（歯車・鉛筆・ゴミ箱・ログアウトのインラインSVG）  screen-memory.ts（下部画面の記憶の橋渡し）   変更WF 202612081030 で新規（切替・ログアウトアイコンは変更WF 202612081900）
│       │   ├── drum-roll.ts  drum-roll-model.ts  participation-toggle.ts  gender-buttons.ts   ドラムロール・参加トグル・性別ボタン
│       │   ├── practice-ui-state.ts  practice-messages.ts  ui-state.ts  focus-memory.ts
│       │   ├── paddle-icon.ts  paddle-icon.svg  paddle-tap-counter.ts   運営ヘッダーのパドルのアイコンと5秒10回タップの数え上げ（公開側の複製。同一性は `tests/presentation/admin/paddle-parity.test.ts` が固定。変更WF 202612111000）
│       │   └── handlers.ts  handler-support.ts  handler-actions.ts  handler-login.ts（ログイン画面のチーム選択・一覧の再読み込み）  handler-forms.ts  handler-dispatch.ts  handler-rename.ts  handler-tabs.ts（練習／交流戦の切替・モード保存の再試行）  handler-practice*.ts（practice・roster・play・settings・modal。`handler-practice-modal.ts` は開いているモーダルを閉じる `closePracticeModal`。変更WF 202612081900）
│       └── dev/                         開発者ページ（admin・viewer と相互に import しない）
│           ├── main.ts                          fn main（コンポジションルート）
│           ├── render-dev-app.ts  render-login.ts  render-teams.ts  render-dialogs.ts  render-qr-code.ts（開発者ページ専用。qrcode の動的 import）
│           ├── handlers.ts  messages.ts  dev-ui-state.ts  public-url.ts  dom.ts
├── vendor/
│   └── sheetjs/                       SheetJS CE 0.20.3（CDN配布物をvendoring。運営ページのみ動的import）
│       ├── xlsx.mini.min.js
│       ├── LICENSE                    Apache-2.0（同梱必須）
│       └── VERSION                    取得元URLとバージョンの記録
├── supabase/                          Supabase CLI規約の構成（Viteのビルド対象外）
│   ├── config.toml                    公開スキーマは public のみ
│   ├── migrations/                    ※ 追加のみ。既存ファイルは編集しない。名前部分は下記12つを順に作成
│   │   ├── <timestamp>_create_tables.sql
│   │   ├── <timestamp>_rls_and_grants.sql
│   │   ├── <timestamp>_private_pin_functions.sql
│   │   ├── <timestamp>_rpc_read.sql
│   │   ├── <timestamp>_rpc_admin.sql
│   │   ├── <timestamp>_realtime_publication.sql
│   │   ├── <timestamp>_roster_absent_column.sql           （7番目。変更WF 202612021415。実ファイル 20261202100000_…）
│   │   ├── <timestamp>_rpc_import_and_open_propagation.sql（8番目。同。実ファイル 20261202100100_…）
│   │   ├── <timestamp>_rpc_rename_member.sql              （9番目。変更WF 202612042124。実ファイル 20261204220000_…）
│   │   ├── <timestamp>_practice_sessions.sql              （10番目。変更WF 202612051511。実ファイル 20261205200000_…。11番目で削除される練習会）
│   │   ├── 20261210100000_team_mode.sql                   （11番目。変更WF 202612071524。チーム制・トークン認可・開発者PIN・練習 v2 への切替の1本。1トランザクション）
│   │   └── 20261211100000_list_team_choices.sql           （12番目。変更WF 202612111000。ログイン画面のチーム一覧を返す読み取り関数 `list_team_choices` の追加のみ）
│   └── tests/
│       ├── database/                  pgTAP（`npm run test:db`、またはローカル Supabase 上の `supabase test db`）。許可と拒否の両方を検証
│       │   ├── 01_rls_and_grants.test.sql  03_rpc_read.test.sql  04_rpc_admin_event_and_settings.test.sql  05_rpc_admin_match_table.test.sql  06_atomicity_and_idempotency.test.sql   新署名・チーム分離に更新
│       │   ├── 02_pin_and_lock.test.sql                 チームPIN・開発者PIN・トークン（check_team_pin・check_dev_pin・check_token）の試験に書き換え
│       │   ├── 07_rpc_roster_import_and_open_propagation.test.sql  08_rpc_rename_member.test.sql
│       │   ├── 10_teams_and_migration.test.sql          teams・予約語・移行の前後一致
│       │   ├── 11_token_and_team_scope.test.sql         トークンの発行・失効・チーム越えの拒否
│       │   ├── 12_dev_rpc.test.sql                      開発者RPC（運営トークンでの拒否を含む）
│       │   ├── 13_practice_v2.test.sql                  練習のRPC（行単位上書き・1万試合の古い順削除・結果の範囲・冪等）。旧 09_rpc_practice_sessions は廃止
│       │   └── 14_team_choices.test.sql                 list_team_choices（列の固定・公開キーで呼べる・teams の直接読み取りの拒否。変更WF 202612111000）
│       └── rehearsal/
│           └── prod-like-seed.sql       移行リハーサル用の本番相当のシード（旧10本適用後に投入。PIN は試験内で生成）
├── tests/                             Vitest（構成は src/ と同じ。第6章）
├── scripts/
│   ├── check-dist.mjs                 配信物の検査（禁止パターン検索・3バンドルの分離・アイコンの参照先と容量）
│   ├── make-icons.mjs                 アイコン画像（PNG）を作る（`npm run make:icons`。ビルド・CI では実行しない）
│   ├── check-secret-leak.mjs          リリース前の秘密混入検査（環境変数 DEV_PIN_VALUE・ADMIN_PIN_VALUE の値が dist/・リポジトリ・ビルドログにないことを確認。ローカルのみ。CI 非対象。値は表示・保存しない）
│   ├── print-set-dev-pin-sql.mjs      開発者PINの投入SQLを標準出力へ（DEV_PIN_VALUE から手元で bcrypt `$2a$` cost 10 のハッシュを作り、`select private.set_dev_pin_hash('<ハッシュ>')` だけを出す。`--operator <チームID>` で `private.set_team_pin_hash` も出せる。ローカルのみ・CI 非対象。平文は出力しない）
│   ├── smoke-prod-rpc.mjs             本番の動作確認（`team_login` でトークンを取り `p_token` で呼ぶ。環境変数 SUPABASE_URL・SUPABASE_PUBLISHABLE_KEY・ADMIN_PIN_VALUE・TEAM_ID。移行の前後一致の検査。手順11: `list_team_choices` の確認〔公開キーだけで呼ぶ〕。CI では実行しない）
│   ├── snapshot-prod-before.mjs       切替前（旧スキーマ）の本番の件数・内容の記録（smoke の前後一致の入力。必須）
│   ├── backup-prod-json.mjs           切替前のバックアップ（REST の JSON と DB 接続での全テーブル行の JSON。rest.json・db.json。秘密ファイル）
│   ├── rehearse-migration.mjs         移行リハーサル（CI の db-test の最後。旧10本適用後に本番相当のシードを投入して新マイグレーションを適用し、前後を検証）
│   ├── run-db-tests.mjs               pgTAP をローカルDB（`supabase start`）で実行して TAP を判定（`npm run test:db`。接続先は `SUPABASE_TEST_DB_URL`）
│   ├── verify-db-concurrency.mjs      2接続によるチームPIN検証・枠割当の同時実行確認（`npm run verify:db-concurrency`）
│   └── lib/                           上記の共通部品（tap-parser・redact-connection・tls-option・dist-check・icon-design・hash-pin〔pinIssue・hashPin・buildSetDevPinSql・buildSetTeamPinSql〕・prod-backup・prod-snapshot・secret-leak、それぞれ `.d.mts` 型宣言つき）。単体試験は `tests/scripts/`
├── docs/
│   ├── operations-checklist.md        前日確認・運用の手順（チーム別URL・ログイン方法〔ログイン画面のチーム一覧から選ぶ〕を含む）
│   └── release-team-cutover.md        本番切替・開発者PINの投入・QR再配布・ロック復旧の手順書（値は書かない。変更WF 202612071524）
├── mockups/                           設計確認用モック（使い捨て。第8章）
├── .github/
│   └── workflows/
│       └── deploy.yml                 検査→ビルド→GitHub Pages公開（ジョブ verify・browser-test・db-test・deploy。9章）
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
| `index.html`・`admin/index.html`・`dev/index.html` | Viteのマルチページ構成の3エントリ。それぞれ `src/presentation/{viewer,admin,dev}/main.ts` を `<script type="module">` で読み込む。`base=/pickle_league_manager/` | tech-references/vite-multi-page-structure.md |
| `public/` | Vite が `dist/` の直下へそのまま写す静的ファイル。現在は `icons/`（アプリのアイコン PNG 6枚）だけ。実行コードは置かない。ビルドの入力ではなく、マニフェストにも載らない（閲覧ページのチャンクは増えない）。変更WF 202612041629 で新設 | gui-design.md 4.10 |
| `src/shared/` | 状態を持たない共通の純粋関数（時刻書式化・ログ・接続設定）。ドメイン層は利用しない | function-spec-shared-logic.md |
| `src/domain/` | ドメイン層（shared-logic）。集約 `Event`・`MatchTable`、値オブジェクト、ドメインサービス、リポジトリ等のポート | object-design-shared-logic-domain.md |
| `src/domain/errors/`・`common/` | ドメイン例外・`Result`・`ValidationIssue`・名称共通の文字ルール | 同上 |
| `src/domain/names/`・`schedule/` | 名称系・時刻/ラウンド/コート系の値オブジェクト | 同上 |
| `src/domain/match-table/`・`event/` | 試合表集約（`Match`・`Pair`・`Slot` 等）とイベント集約（`Event`・`Roster` 等）、読み取り単位 `EventSnapshot`。変更WF 202612021415 で、欠席者（`AbsentEntry`）、出場者の一覧を作るサービス（`RosterExtractor`）、OPEN 伝播の計画（`OpenPropagationPlan`）を追加 | 同上 |
| `src/domain/query/`・`match-table-import/` | 問い合わせの戻り値と判定サービス／取込検証（`RawMatchRow`・`ImportIssue`・検証サービス） | 同上 |
| `src/domain/ports/` | ドメインが定義するポート（`EventRepository`・`MatchTableRepository`・`EventChangeNotifier`・`TeamReader`・`TeamChoiceReader`・`PracticeViewReader`） | 同上 |
| `src/domain/team/`・`src/domain/practice/` | チームの規則（値オブジェクト）／練習の記録とペア決め | object-design-shared-logic-domain.md |
| `src/application/dev/`・`src/infrastructure/dev/`・`src/presentation/dev/` | 開発者ページの3層（viewer・admin と相互に import しない） | object-design-dev-page-*.md |
| `docs/` | 運用手順書（`operations-checklist.md`・`release-team-cutover.md`。値は書かない） | — |
| `src/infrastructure/supabase/` | 共通インフラ。公開キーでの読み取り・Realtime購読・DB行→ドメイン変換・エラー分類 | object-design-shared-logic-infrastructure.md |
| `src/infrastructure/viewer/` | 閲覧ページ固有のインフラ（localStorage・画面復帰通知） | object-design-viewer-page-infrastructure.md |
| `src/infrastructure/admin/` | 運営ページ固有のインフラ（トークン付きRPC・練習のRPC・localStorage・SheetJSによる解析）。SheetJSの型・書き込み系の RPC 名に触れるのはここ | object-design-admin-page-infrastructure.md |
| `src/application/viewer/` | 閲覧ページのアプリケーション層（同期状態機械・表示データの組み立て・選択名の保持）とポート。ラウンド切替の判断の純粋関数（`round-navigation.ts`）を含む（変更WF 202612041255） | object-design-viewer-page-application.md（クラス）／function-spec-viewer-page.md（`round-navigation.ts` の関数） |
| `src/application/admin/` | 運営ページのアプリケーション層（認証・トークン付き実行・モード・編集対象の同期・取込・編集・切替・イベント管理・Undo・練習の作業場と同期）とポート（`ports/` にすべて置く） | object-design-admin-page-application.md |
| `src/application/*/ports/` | その層が定義するポート（インフラ層が実装する） | 同上 |
| `src/application/admin/undo/` | `UndoableOperation` とその4実装（`RestoreRoundOperation`・`RestoreOpenSlotsOperation`・`RestoreRenameOperation`〔変更WF 202612042124 で追加〕・`RestoreMatchTableOperation`）・`UndoRegistry`（Commandパターン） | 同上 |
| `src/presentation/viewer/` | 閲覧ページのプレゼンテーション層（関数群）。画面の描画・ハッシュルーティング・イベント処理・`main` | function-spec-viewer-page.md |
| `src/presentation/admin/` | 運営ページのプレゼンテーション層（関数群） | function-spec-admin-page.md |
| `src/presentation/styles/` | 両ページのCSS（共通の `base.css` と固有CSS） | gui-design.md 共通UIルール |
| `src/types/`・`src/vite-env.d.ts` | 型宣言のみ（実行コードなし） | — |
| `vendor/sheetjs/` | vendoring したSheetJS（運営ページのみ動的import）。リポジトリに含める | dev-environment.md 5章 |
| `supabase/` | DBの定義（マイグレーションSQL）とpgTAPテスト・移行リハーサルのシード。Viteのビルド対象外 | infra-interface-design.md 2.3・function-spec-supabase-schema-and-rpc.md |
| `tests/` | Vitestのテスト（`src/` と同じ構造）、実データの試験用ファイル | 第6章 |
| `scripts/` | CIから呼ぶ検査スクリプト（`check-dist.mjs`・`run-db-tests.mjs`・`rehearse-migration.mjs`）と、ローカルだけで実行するスクリプト（本番の動作確認・バックアップ・切替前の記録・開発者PINの投入SQLの生成・秘密混入検査・アイコン作成・同時実行確認） | infra-interface-design.md 2.3・2.7 |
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
| `team/team-id.ts`・`team-display-name.ts`・`reserved-team-ids.ts`・`team.ts`・`display-mode.ts`・`team-errors.ts`・`share-link-builder.ts` | `TeamId`・`TeamDisplayName`・`ReservedTeamIds`・`Team`・`DisplayMode`・`ShareLinkBuilder` | チームの規則（形式・予約語・表示名・表示モード・チーム別 URL）。DB の CHECK との一致を試験で検証する |
| `practice/` の各ファイル | `PracticeRecord`（集約ルート）・`Participation`・`PlayDate`・`PracticeRoundNumber`・`MatchResult`・`PracticeRoster`・`MemberSettings`・`PracticeStandings`・`Pairing*` ほか | 練習の記録とペア決め。時刻・乱数・DOM・通信を読まない（乱数は `PairingRandom` を引数で受ける） |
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
| `query/next-match-result.ts` | `NextMatchResult` | 次の試合・休憩の判定結果（基準ラウンドの予定 `base` と、基準より後の `upcoming` を持つ。変更WF 202612181031） |
| `query/round-overview.ts` | `RoundOverview`・`MatchOverview` | 1ラウンド分の全コート表示用データ |
| `query/next-match-finder.ts` | `NextMatchFinder` | 次の試合・休憩・終了・未登録の判定サービス。選んだ名前の全ラウンド分の予定を返す問い合わせ `scheduleOf` を持つ（変更WF 202612041255）。`find` は基準ラウンド `base` を結果の1か所に定義し、`upcoming` を基準より後に絞る（変更WF 202612181031） |
| `query/round-overview-builder.ts` | `RoundOverviewBuilder` | 全ラウンド・全コートの表示用データの組み立て |
| `match-table-import/raw-match-row.ts` | `RawMatchRow` | 取込ファイル1行の未検証データ |
| `match-table-import/import-issue.ts` | `ImportIssue`・`ImportIssueCode` | 取込検証の指摘1件（種類のうち名簿の2種の警告を削除、`ROSTER_TOO_LARGE` を追加） |
| `match-table-import/match-table-import-report.ts` | `MatchTableImportReport` | 取込検証結果（エラー・警告・サマリ・試合表） |
| `match-table-import/match-table-import-validator.ts` | `MatchTableImportValidator` | 取込行の検証と `MatchTable` 生成（名簿の上限超過の検出を含む。名簿照合はしない） |
| `ports/event-repository.ts` | `EventRepository` | イベントの整合した読み取りの契約 |
| `ports/match-table-repository.ts` | `MatchTableRepository` | 試合表のみの読み取りの契約 |
| `ports/event-change-notifier.ts` | `EventChangeNotifier`・`EventChangeListener`・`ChangeSignal`・`ConnectionState`・`Unsubscribe` | 変更通知・接続状態の契約 |
| `ports/team-reader.ts` | `TeamReader` | チームの存在確認と公開情報の読み取りの契約 |
| `ports/team-choice-reader.ts` | `TeamChoiceReader` | ログイン画面に出すチーム一覧（表示名とチームIDだけ）の読み取りの契約（変更WF 202612111000） |
| `ports/practice-view-reader.ts` | `PracticeViewReader` | 練習の公開表示の読み取りの契約 |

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
| `viewer/local-storage-name-store.ts` | `LocalStorageNameStore` | 選択名を `{teamId, name}` で端末内に保持（`pickle.viewer.selectedName.v2`）。別チームの名前は読まない。使えないときは未選択 |
| `viewer/browser-visibility-notifier.ts` | `BrowserVisibilityNotifier` | 画面復帰（visibilitychange）の通知 |
| `viewer/local-storage-team-store.ts` | `LocalStorageTeamStore` | 覚えているチームID（`pickle.viewer.team.v1`）を端末内に保持 |
| `viewer/legacy-storage-cleaner.ts` | `LegacyStorageCleaner` | 旧 `pickle.viewer.selectedName.v1` を起動時に削除（閲覧バンドルに運営のコードを入れないため運営版とは別ファイル） |
| `supabase/supabase-team-reader.ts` | `SupabaseTeamReader` | `get_team` によるチームの存在確認・モード・版数の取得 |
| `supabase/supabase-team-choice-reader.ts` | `SupabaseTeamChoiceReader`・`toTeamChoices` | `list_team_choices` によるチーム一覧の取得（公開キー）と応答の変換（変更WF 202612111000） |
| `supabase/supabase-practice-view-reader.ts` | `SupabasePracticeViewReader` | `get_practice_view` による練習の公開表示の取得 |
| `supabase/practice-row-mapper.ts` | （関数群） | 練習の行の変換（性別コード・点数・4名・順位。RPC 名を含まない。閲覧・運営が共用） |
| `dev/supabase-dev-gateway.ts` ほか | `SupabaseDevGateway`・`DevRpcSerializer`・`DevRpcResultMapper` | 開発者RPC（D1〜D6）の呼び出し・引数変換・結果変換（`dev_*` の RPC 名はここだけ） |
| `admin/supabase-admin-command-gateway.ts` | `SupabaseAdminCommandGateway` | トークン付きRPC（`login`・`logout`・`setMode` ＋交流戦10操作＝13操作）の呼び出しと結果変換。旧RPC 4種〔名簿置換・試合表置換・枠名変更・1枠のOPEN化〕は削除済みで呼ばない |
| `admin/admin-rpc-payload-serializer.ts` | `AdminRpcPayloadSerializer` | ドメイン→RPC引数JSON（純粋） |
| `admin/admin-rpc-result-mapper.ts` | `AdminRpcResultMapper` | RPC戻り→`GatewayResult`（純粋） |
| `admin/local-storage-bottom-screen-memory.ts` | `LocalStorageBottomScreenMemory`・`BOTTOM_SCREEN_STORAGE_KEY` | 運営の下部画面（交流戦の4画面・練習の4画面）をチームごと・タブごとに localStorage `pickle.admin.bottomScreen.v1` へ保持。変わったときだけ書く。使えないときは何もしない。PIN・トークンは保存しない（変更WF 202612081030） |
| `admin/local-storage-admin-token-store.ts` | `LocalStorageAdminTokenStore` | ログイン状態（`{token, teamId}`。PIN は保存しない）を localStorage `pickle.admin.session.v1` に保持（旧 `SessionStorageAdminPinStore` は廃止） |
| `admin/legacy-storage-cleaner.ts` | `LegacyStorageCleaner` | 起動時に旧キー（`pickle.practice.*`・sessionStorage の旧 PIN）を削除（運営版。閲覧版は `viewer/legacy-storage-cleaner.ts`） |
| `admin/supabase-practice-command-gateway.ts` ほか | `SupabasePracticeCommandGateway`・`PracticeRpcSerializer`・`PracticeRpcResultMapper`・`PracticeRpcTransport`・`PracticeStateMapper`・`SupabasePracticeStateReader`・`LocalStoragePracticeQueueStore`・`LocalStoragePracticeStateCache`・`BrowserConnectivityMonitor` | 練習の書き込み（W19〜W29）・状態の読み取り（R5）・端末の未送信キューと状態の写し・通信回復の検知 |
| `admin/sheetjs-match-table-file-parser.ts` | `SheetJsMatchTableFileParser`・`SheetJsModule`（最小の型） | CSV/xlsx→行配列。SheetJSは `loadSheetJs` で注入される |
| `admin/import-text-decoder.ts` | `ImportTextDecoder` | UTF-8→Shift_JISの順で文字列化（純粋） |
| `admin/import-header-resolver.ts` | `ImportHeaderResolver` | ヘッダー行から必須４列の位置を決定（純粋） |

### 3.4 application（object-design-*-application.md）

| ファイル | クラス／型 | 役割 |
|---|---|---|
| `viewer/viewer-sync-service.ts` | `ViewerSyncService`・`SyncStatus`・`SyncModel`・`SyncConfig`・`FailureReason` | 取得・購読・同期状態の状態機械（15秒ポーリング・モード別に `get_snapshot`／`get_practice_view` を再取得。`TeamReader`・`PracticeViewReader`・`TeamStore` を受け取る）。取得・購読・同期状態の状態機械（Loading/Live/Polling/Stale/Failed）。小さな型は同ファイル |
| `viewer/viewer-home-query.ts` | `ViewerHomeQuery`・`HomeView`・`HomeRoundCard`・`RoundView`・`PickerView`・`PickerName` | スナップショットと選択名から表示用データを組み立てる（純粋。取得は行わない）。`PickerView` は1つの一覧。`RoundView`（ドロー表のラウンド1つ分）・`HomeRoundCard`（自分の試合の表示ラウンド1件の予定・基準の種類 `RoundBaseKind`・前後と戻るの移動先。変更WF 202612171444 で縮小し、変更WF 202612181031 で `baseKind`・`navigation` を追加）を組み立て、`settlePins` でドロー表と自分の試合の固定表示を整理する。`AllView` は変更WF 202612041255 で廃止 |
| `viewer/round-navigation.ts`（変更WF 202612041255 で新規） | `resolveRoundNavigation`・`settlePinnedRound`・`RoundNavigation`・`RoundMove`・`PinnedRounds`・`NO_PINNED_ROUNDS` | 表示ラウンド・前後の移動先・基準への戻り・固定表示の整理を決める純粋関数と型（DOM・状態なし） |
| `viewer/participant-selection.ts` | `ParticipantSelection` | 選択名の保持（メモリ＋端末内） |
| `viewer/team-resolver.ts` | `TeamResolver` | チームの決定（URL の `?team=`→端末の記憶→エラー。URL 指定と記憶の扱いの違い。形式検証済みの `TeamId` だけを `get_team`・購読・URL に渡す） |
| `viewer/practice/practice-viewer-model.ts`・`practice-viewer-service.ts` | `PracticeViewerService` ほか | 練習の公開表示（今日の試合・通算成績）の表示データ（純粋変換） |
| `viewer/ports/team-store.ts` | `TeamStore` | 覚えているチームIDの保持の契約 |
| `dev/` の各ファイル | `DevSession`・`TeamAdminService`・`DevOperationError`・`DevGateway` | 開発者ページのアプリケーション層（開発者PINはメモリ内のみ） |
| `viewer/ports/visibility-notifier.ts` | `VisibilityNotifier` | 画面復帰通知の契約 |
| `viewer/ports/participant-name-store.ts` | `ParticipantNameStore` | 選択名の端末内保持の契約 |
| `admin/admin-session.ts` | `AdminSession` | 認証状態・トークン・チームIDの保持・破棄（`login(teamId, pin)`・`async logout()`。別チームログイン時は旧トークンを破棄） |
| `admin/mode-service.ts` | `ModeService` | モード（練習／交流戦）の選択（`select` は画面のモードを先に更新し保存は並行。失敗は保存待ちとして残し `flush` で再試行）・サーバーからの復元（`restoreFromServer` は `RestoreResult`）・初回の自動選択（`selectInitial`）・ログアウト時の初期化（`reset`）・チーム表示名の保持 |
| `admin/team-choice-service.ts` | `TeamChoiceService`・`TeamChoiceStatus`・`TeamChoiceModel` | ログイン画面のチーム一覧の取得状態（Idle／Loading／Loaded／Failed）の保持。`load`・`ensureLoaded`・`invalidate`・`contains`（変更WF 202612111000） |
| `admin/ports/bottom-screen-memory.ts` | `BottomScreenMemory`・`MemoryTab` | 下部画面の端末内の記憶の契約（1ファイル1ポート。変更WF 202612081030） |
| `admin/practice/` の各ファイル | `PracticeRecordWorkspace`・`PracticeRecordRoundService`・`PracticeRecordRosterImportService`・`PracticeRecordServices`・`PracticeSyncService`・`PracticeProgress`・`PracticeChangeFactory`・`PracticeChangeReplayer` | 練習の作業場・ラウンド・名簿取込・未送信キューの同期・保存状態・操作→変更の変換・サーバー状態への重ね合わせ |
| `admin/admin-session-model.ts` | `AuthState`・`AdminSessionModel`・`LoginOutcome`・`AdminSessionListener`・`DEFAULT_LOCK_SECONDS`・`MILLISECONDS_PER_SECOND` | 認証状態の型と定数（`admin-session.ts` を200行以内に保つため分離。実装WFで追加。`AuthorizedCommandExecutor` も定数を共有する） |
| `admin/pin-format.ts` | （関数）`isValidPinFormat`・`PIN_MIN_LENGTH`・`PIN_MAX_LENGTH` | **運営PIN**の形式（8〜64文字・制御文字なし）の判定。`AdminSession.login` とログイン画面の入力検査（`describeLogin`）が同じ判定を使う |
| `admin/admin-operation-error.ts` | `AdminOperationError` | 層内共通の例外（kindで分類） |
| `admin/authorized-command-executor.ts` | `AuthorizedCommandExecutor` | トークン付与・エラー分類・セッションへの反映（`TOKEN_INVALID`→ログイン画面へ。キューは保持） |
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
| `admin/ports/admin-command-gateway.ts` | `AdminCommandGateway`・`GatewayResult`・`GatewayFailure`・`GatewayErrorCode`・`ImportMatchTableOutcome`・`OpenFromRoundOutcome`・`RestoreOpenSlotsOutcome`・`RenameMemberOutcome`・`RestoreRenameRequest`・`RestoreRenameOutcome` | トークン付き書き込み13操作の契約（`login`・`logout`・`setMode` を追加。`verifyPin`・`renameSlot` は削除） |
| `admin/ports/` の練習・トークン系 | `AdminLogin`・`AdminToken`・`AdminTokenStore`・`PracticeCommandGateway`・`PracticeStateReader`（`PracticeState` を含む）・`PracticeStateCache`・`PracticeQueueStore`・`PracticeChange`・`SyncState`・`ConnectivityMonitor`・`RosterCsvReader` | ポートとポートが使う型はすべて `application/admin/ports/` に置く（旧 `AdminPinStore` は廃止） |
| `admin/ports/match-table-file-parser.ts` | `MatchTableFileParser`・`ImportFileInput`・`ParseOutcome`・`DetectedEncoding` | ファイル解析の契約（`DetectedEncoding`＝検出した形式・文字コード。実装WFで追加） |

### 3.5 presentation（function-spec-viewer-page.md／function-spec-admin-page.md）

> 変更WF 202612071524 で presentation の関数・ファイルが増減した（開発者ページの追加、運営の練習画面の作り替え、閲覧の練習タブの廃止）。下表の関数件数の記述は変更WF 202612021415・202612041255 時点の履歴で、現在のファイル構成は1章のツリーと末尾「チーム制・練習 v2 の反映」が正。関数件数の同期は function-spec-viewer-page.md・function-spec-admin-page.md 側で行う。

関数名・数は関数件一覧（viewer 18件・admin 22件。変更WF 202612021415: viewer は `renderAllTable` を追加、admin は `splitRosterText` を削除。変更WF 202612041255: viewer のプレゼンテーション層は廃止4〔`decideAutoScroll`・`renderAll`・`renderAllTable`・`scrollToCurrentRound`〕・追加4〔`describeRoundEntry`・`formatRoundPosition`・`renderRound`・`renderRoundNav`〕で18件のまま。ほかにアプリケーション層の関数2件〔`resolveRoundNavigation`・`settlePinnedRound`。3.4 参照〕が増え、function-spec-viewer-page.md の関数一覧は18件から20件）と一致する。変更WF 202612041255 の数え直し: viewer の `src/presentation/viewer/` は、`main`（export なし）を含めて18件、export 関数は17件（`parseHash`・`describeFailure`・`footerTexts`・`slotText`・`describeNextMatch`・`describeRoundEntry`・`formatRoundPosition`・`h`・`renderApp`・`renderStaleBanner`・`renderConfigError`・`renderHome`・`renderRound`・`renderRoundNav`・`renderPickerSheet`・`renderStateScreen`・`bindHandlers`）。以下の「ソースでの数え直し（変更WF 202612021415 の最終確認）」の viewer の数は、変更WF 202612041255 の時点でも同じ（18件・export 17件）。**ソースでの数え直し（変更WF 202612021415 の最終確認）**: 本表の関数は、`main`（`main.ts`。export なし）を含めて viewer 18件・admin 22件で、すべてソースに存在する（viewer は `src/presentation/viewer/` の export 関数17件＋`main`、admin は本表の22件）。これとは別に、本書の「実装WFでの設計同期（フェーズ7: 運営ページ プレゼンテーション）」の節の追加ファイル（`handler-*.ts`・`ui-state.ts`・`focus-memory.ts`）と `settings-form.ts` の `settingsValuesOf`・`render-admin-app.ts` の `renderAdminConfigError`・`render-progress.ts` の `pairElement`・`renderOverviewBody` などの補助関数があり、`src/presentation/admin/` の export 関数は `main` を除いて合計75件（viewer は17件）である。補助関数は関数仕様書の「関数件一覧」の件数に含めない。

| ファイル | 関数 | 役割 |
|---|---|---|
| `viewer/main.ts` | `main` | 具象クラスの組み立て（コンポジションルート）・旧キーの削除（`LegacyStorageCleaner`）→チーム決定（`TeamResolver`）→同期開始（モード別に交流戦／練習を描画）・初回描画。設定不備は `renderConfigError`、チームが無効なら `renderTeamError`、未公開（モード未選択）なら `renderUnpublished` |
| `viewer/routing.ts` | `parseHash` | ハッシュから画面IDを決める（`parseHash(hash, family)`。**モードに従属**し、モードに合わないハッシュは既定のビュー）。交流戦: `home`・`round`（旧 `#/all` は `round` の別名）。練習: 常に今日の試合〔`#/today`。`#/total` も今日の試合。通算成績は一時停止中。変更WF 202612081900〕。チームは URL のクエリ `?team=`（`#` の前にありハッシュと衝突しない）で渡す |
| `viewer/view-text.ts` | `describeFailure`・`footerTexts`・`slotText`・`describeNextMatch`・`describeRoundEntry`・`formatRoundPosition` | 表示文字列・表示判断の純粋関数（`decideAutoScroll` は変更WF 202612041255 で廃止し、`describeRoundEntry`・`formatRoundPosition` に入れ替え） |
| `viewer/dom.ts` | `h` | `textContent` で安全に要素を作る（`innerHTML` 禁止） |
| `viewer/render-app.ts` | `renderApp`・`renderStaleBanner`・`renderConfigError` | 画面全体・警告バナー・設定エラーの描画 |
| `viewer/render-home.ts` | `renderHome` | V-HOME（選択名の1ボタン・表示ラウンド1枚のカード〔縦3行〕とその末尾の切替部品・戻るボタン・この後の予定。変更WF 202612171444・変更WF 202612181031） |
| `viewer/render-round.ts`（変更WF 202612041255 で新規） | `renderRound` | V-ROUND（ラウンド1つ分の全コート・休憩者・現在ラウンドの印・未開始の表示）。旧 `render-all.ts`（`renderAll`）・`render-all-table.ts`（`renderAllTable`）を削除し、名前・OPEN の表示部品をここへ移した。コート一覧は表（`<table>`。1コート1行・6列・1マス1名前）にした（変更WF 202612041629。関数名・件数は変わらない） |
| `viewer/render-round-nav.ts`（同） | `renderRoundNav` | ラウンド切替部品（← 位置 →・戻るボタン）。V-ROUND（ドロー表）だけが使う（変更WF 202612171444 で V-HOME からは外した） |
| `viewer/render-view-switch.ts`（変更WF 202612171444 で新規） | `renderViewSwitch`・`MATCH_VIEW_ITEMS`・型 `ViewSwitchItem` | 交流戦の2画面（自分の試合・ドロー表）の切替。`render-app.ts` が本文の上に差し込む。試験: `tests/presentation/viewer/render-view-switch.browser.test.ts`（実装ファイルと1対1）。import は presentation 内の `dom`・`routing`（型のみ）・`view-text` だけ |
| `viewer/render-picker.ts` | `renderPickerSheet` | V-PICK |
| `viewer/render-state.ts` | `renderStateScreen` | V-STATE |
| `viewer/handlers.ts` | `bindHandlers` | 操作ハンドラ登録（名前選択〔練習モードでは練習の名簿の全員で受け付ける〕・再読み込み・ラウンド切替・タブ切替・パドルのタップ・Escape）。**タブは廃止**（モードで画面が決まる） |
| `admin/main.ts` | `main` | 具象クラスの組み立て・旧キーの削除（`LegacyStorageCleaner`）→トークンの復元→ワークスペース・同期の開始・初回描画。SheetJSの動的import関数をパーサーに注入する（下記第5章）。練習の「今日」は日本時間（`PlayDate.fromInstant`） |
| `admin/routing.ts` | `parseAdminHash` | ハッシュと認証状態・モードから画面を決める（`parseAdminHash(hash, isLoggedIn, mode, matchScreen='progress')`。`#/mode`・`RouteEntry` は廃止し、モードと反対側のハッシュはモード側の画面へ書き換える。`hashOfRoute`・`isKnownAdminHash`・`MatchScreenRoute` を追加。旧 `#/practice` と PIN なしの練習画面は廃止。変更WF 202612081030。変更WF 202612081900 で `#/events` を既知のハッシュから外し、直接指定しても交流戦の画面を開く。`AdminRoute` の `'events'`・`hashOfRoute` は残す） |
| `admin/messages.ts` | `messageOfOperationError`・`messageOfIssue`・`messageOfImportIssue` | 利用者向けの日本語メッセージへの変換 |
| `admin/login-state.ts` | `describeLogin`・`resolveSelectedTeamId` | A-LOGINの表示状態の決定（チーム選択つき。直近のログインのチームID `pickle.admin.lastTeamId.v1` が一覧にあれば選んだ状態にする。`resolveSelectedTeamId` が選択中のチームを決める。PIN は復元しない）。変更WF 202612111000 |
| `admin/handler-login.ts` | `updateLoginSubmit`・`selectTeam`・`reloadTeamChoices` | ログイン画面のチーム選択・ログインボタンの状態・一覧の再読み込みの処理（変更WF 202612111000） |
| `admin/paddle-icon.ts`・`paddle-icon.svg`・`paddle-tap-counter.ts` | `renderPaddleIcon`・`bindPaddle`・`PADDLE_ACTION`・`PaddleTapCounter` | 運営ヘッダーのパドルのアイコン（開発者ページへの隠し入口）と5秒10回タップの数え上げ。公開側（`viewer/paddle-*`）の複製（変更WF 202612111000） |
| `admin/settings-form.ts` | `isSettingsDirty` | A-SETTINGSの入力判定（名簿の比較と `splitRosterText` は変更WF 202612021415 で削除） |
| `admin/template-csv.ts` | `buildTemplateCsv` | 取込雛形CSVの生成 |
| `admin/share-url.ts` | `buildPublicViewerUrl` | 閲覧ページのチーム別URL組み立て（`ShareLinkBuilder` で `?team=` を付ける。未ログイン時は基準 URL） |
| `admin/dom.ts` | `h` | `viewer/dom.ts` と同じ役割の小関数。ページ間のimport禁止のため意図的に重複して置く（AI判断。function-specが両方に `h` を定義している） |
| `admin/render-admin-app.ts` | `renderAdminApp`・`renderUndoToast` | ヘッダー（チーム表示名・練習／交流戦の切替・ログアウトのアイコンの3部品・1段。変更WF 202612081900。変更WF 202612111000 で先頭にパドルのアイコンを加えた4部品）・下部タブバー・本文・練習用モーダル（`showModal()`）・トースト |
| `admin/render-login.ts`・`render-progress.ts`・`render-edit.ts`・`render-import.ts`・`render-settings.ts`・`render-share.ts`・`render-events.ts` | `renderLogin`・`renderProgress`・`renderEdit`・`renderImport`・`renderSettings`・`renderShare`・`renderEvents` | A-LOGIN（チームの一覧から選ぶ）、A-PROGRESS、A-EDIT、A-IMPORT、A-SETTINGS、A-SHARE（QR画面。`renderShareSections` を交流戦と練習の下部タブ「QR」が共用する。変更WF 202612111000）、A-EVENTS（ファイル名と関数は1対1） |
| `admin/render-qr-code.ts` | `renderQrCode` | QRをcanvasに描く（qrcodeを動的import） |
| `admin/render-dialog.ts` | `renderDialog` | DLG-1〜DLG-9（DLG-9 は変更WF 202612042124） |
| `admin/handler-rename.ts` | `saveRename`・`chooseRenameScope`・`renameNoticeOf` | 名前変更の保存（DLG-5）・範囲選択（DLG-9）・成功後の通知の組み立て。補助関数のため関数仕様書の関数件数（22件）には数えない（変更WF 202612042124） |
| `admin/handlers.ts` | `bindAdminHandlers` | 操作ハンドラ登録とサービス呼び出し |
| `admin/render-save-status.ts`・`render-practice*.ts`・`render-practice-modal.ts`・`handler-practice-modal.ts`・`render-tab-bars.ts`・`icon-button.ts`・`screen-memory.ts`・`handler-tabs.ts`・`drum-roll*.ts`・`participation-toggle.ts`・`gender-buttons.ts` | 画面・部品の関数（`DrumRollModel` は純粋ロジック） | 保存状態バー（成功時は何も出さない）・練習の名簿/試合/対戦設定・⚙・✐の練習用モーダル（`renderPracticeModal`・`PRACTICE_MODAL_ID`）と閉じる操作（`closePracticeModal`）・ヘッダー内の練習／交流戦の切替と下部タブバー（練習は4項目。「QR」を含む。変更WF 202612111000）・アイコンボタン・下部画面の記憶・切替の処理・参加トグル・性別ボタン。**一時停止中（画面から到達しない。コードは残す）: 練習の成績（`render-practice-standings.ts`）・結果入力（ドラムロール `drum-roll*.ts`・`commitScore`）・作り直し／入れ替えのボタン（`renderOperations`・`startSwap`・`cancelSwap`・`redoRound`）・イベント管理（`render-events.ts`）**。**`render-mode-select.ts`（モード選択 A-MODE）・`render-practice-clear-confirm.ts`（全消去の確認）は変更WF 202612081030 で廃止** |
| `dev/` の各ファイル | `main`・描画・ハンドラ・状態・文言 | 開発者ページ（ログイン・チーム一覧・作成・改名・運営PIN再設定・削除・QR） |
| `viewer/paddle-icon.ts`・`paddle-tap-counter.ts`・`render-header.ts`・`render-team-error.ts`・`render-unpublished.ts`・`render-practice-today.ts` | 画面・部品の関数 | パドルのアイコン（5秒以内に10回タップで開発者ページへ）・共通ヘッダー・チームエラー・未公開・練習の今日の試合 |

## 4. ファイル命名規則

| 対象 | 規則 | 例 |
|---|---|---|
| ソースファイル・フォルダ | 小文字のケバブケース（英数字と `-`）。クラスを1つだけ持つファイルはクラス名をケバブケースにした名前 | `NextMatchFinder` → `next-match-finder.ts` |
| クラス・型・インターフェース・例外 | パスカルケース。インターフェースに `I` 接頭辞は付けない（ポート名＝役割名） | `EventRepository`・`SyncModel`・`SlotNotFoundError` |
| 関数・変数・メソッド | キャメルケース | `formatClock`・`parseHash` |
| 定数 | クラスの静的定数は `UPPER_SNAKE_CASE`、それ以外の設定値はキャメルケースを属性名にする | `EventSettings.DEFAULT`・`pollIntervalMs` |
| ディレクトリ名 | 小文字のケバブケース。層フォルダは `domain`・`application`・`infrastructure`・`presentation`、ページ別フォルダは `viewer`・`admin` | `src/application/admin/` |
| 型のみファイル | 拡張子 `.ts`。型宣言専用（実行コードなし）は `.d.ts` | `vendor-sheetjs.d.ts` |
| ポート（インターフェース） | `ports/` フォルダにポートを1ファイル1ポートで置く。実装クラスはインフラ層で「技術名＋役割名」 | `ports/admin-token-store.ts` → `local-storage-admin-token-store.ts` |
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
| `src/infrastructure/admin/**` | `src/domain/**`、`src/shared/**`、`src/application/admin/ports/**`、`src/infrastructure/supabase/supabase-error-translator.ts`、**`src/infrastructure/supabase/practice-row-mapper.ts`（1ファイルだけの例外。閲覧と共用する行変換。RPC 名を含まず domain・shared だけに依存）**、`@supabase/supabase-js` | 運営ページのポートを実装。エラー分類・行変換は共通インフラを再利用（object-design-admin-page-infrastructure.md）。**ポートとポートが使う型は `application/admin/ports/` にすべて置く**（`practice/ports/` は作らない）。SheetJSの型は本層内の最小型で扱い、実体は `loadSheetJs` で注入される |
| `src/application/viewer/**` | `src/domain/**`、`src/shared/**`、`src/application/viewer/**` | アプリケーション層はドメインと共通関数に依存。インフラはポート経由 |
| `src/application/admin/**` | `src/domain/**`、`src/shared/**`、`src/application/admin/**` | 同上（`team-choice-service` は `domain/ports/team-choice-reader`・`domain/team/team` に依存） |
| `src/presentation/viewer/**`（`main.ts` 以外） | `src/application/viewer/**`、`src/domain/**`（値オブジェクトの参照のみ）、`src/shared/**`、`src/presentation/viewer/**`、`src/presentation/styles/**` | 結果を表示する。状態変更やインフラ直接呼び出しはしない |
| `src/presentation/viewer/main.ts` | 上記に加えて `src/infrastructure/supabase/**`、`src/infrastructure/viewer/**` | コンポジションルート。具象クラスを組み立てる唯一の場所 |
| `src/presentation/admin/**`（`main.ts`・`render-qr-code.ts` 以外） | `src/application/admin/**`、`src/domain/**`（値オブジェクトの参照のみ）、`src/shared/**`、`src/presentation/admin/**`、`src/presentation/styles/**` | 同上 |
| `src/presentation/admin/render-qr-code.ts` | 上記に加えて `qrcode`（動的importのみ） | QR描画はUI専用でポートを設けない（layered-architecture.md） |
| `src/presentation/admin/main.ts` | 上記（main.ts以外の規則）に加えて `src/infrastructure/supabase/**`、`src/infrastructure/admin/**`、`@vendor/sheetjs/xlsx.mini.min.js`（動的importのみ） | コンポジションルート。SheetJSをパーサーに注入する関数を作る（`SupabaseTeamChoiceReader` もここで組み立てる。変更WF 202612111000） |
| `src/presentation/dev/**`（`main.ts`・`render-qr-code.ts` 以外） | `src/application/dev/**`、`src/domain/**`（`team` のみ使う）、`src/shared/**`、`src/presentation/dev/**`、`src/presentation/styles/**` | 開発者ページ。viewer・admin と相互に import しない |
| `src/presentation/dev/render-qr-code.ts` | 上記に加えて `qrcode`（動的importのみ） | 開発者ページ専用の同名ファイル（3ページは互いに import しないため小さな重複を許容。同じ扱いで、`presentation/admin/paddle-*` は公開側の複製。同一性は `tests/presentation/admin/paddle-parity.test.ts` が固定。変更WF 202612111000） |
| `src/presentation/dev/main.ts` | 上記に加えて `src/infrastructure/supabase/**`（ファクトリ）、`src/infrastructure/dev/**` | コンポジションルート |
| `src/application/dev/**` | `src/domain/**`、`src/shared/**`、`src/application/dev/**`、`src/application/admin/pin-format.ts`（1ファイルだけの例外。運営PINの形式検査を共用） | 同上 |
| `src/infrastructure/dev/**` | `src/application/dev/ports/**`、`src/domain/**`、`src/shared/**`、`src/infrastructure/supabase/supabase-error-translator.ts`、`@supabase/supabase-js` | 開発者ページのポートを実装。`src/infrastructure/shared/` というフォルダは存在しない |
| `dev/index.html` | `src/presentation/dev/main.ts`（scriptタグ） | エントリ |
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
| `src/application/dev/**` | `src/application/viewer/**`、`src/application/admin/**`（逆も同じ） | 3ページは相互に独立（例外: `application/dev` は `application/admin/pin-format` だけを import できる。ESLint で許可済み）。共有は `src/domain`・`src/shared`・`src/infrastructure/supabase`（読み取り・エラー変換・ファクトリ・行変換のみ）・`src/presentation/styles` に限る |
| `src/infrastructure/viewer/**`・`src/infrastructure/admin/**`・`src/infrastructure/supabase/**` | `src/infrastructure/dev/**`（および dev から他ページ固有のインフラ） | 開発者ページの独立 |
| `src/infrastructure/**` | `src/presentation/**`、アプリケーション層のポート以外（`src/application/*/ports/**` 以外は不可。サービス・Undo・`AdminOperationError` 等の具象は不可） | インフラはポートを実装する側であり、サービスの具象を知らない |
| `src/infrastructure/supabase/**` | `src/infrastructure/viewer/**`、`src/infrastructure/admin/**`、`src/application/**` | 共通インフラはページ固有コードを知らない（ポートはドメイン層のもののみ実装） |
| `src/infrastructure/viewer/**` | `src/infrastructure/admin/**`、`@supabase/*`、`qrcode`、`@vendor/*` | 閲覧ページに運営用ライブラリを混入させない |
| `src/infrastructure/admin/**` | `src/infrastructure/viewer/**`、`qrcode`、`@vendor/*`（パーサーは注入で受け取るため直接importしない） | ページ間独立、SheetJSの読込は `main` のみ |
| `src/presentation/viewer/**`（`main.ts` 以外） | `src/infrastructure/**`、`src/presentation/admin/**`、`src/presentation/dev/**`、`src/application/admin/**`、`src/application/dev/**`、`@supabase/*`、`qrcode`、`@vendor/*` | 表示層からのインフラ直接呼び出し禁止、ページ間独立、バンドル分離 |
| `src/presentation/viewer/main.ts` | `src/infrastructure/admin/**`、`src/infrastructure/dev/**`、`src/application/admin/**`、`src/application/dev/**`、`src/presentation/admin/**`、`src/presentation/dev/**`、`qrcode`、`@vendor/*` | 閲覧ページのバンドルに運営・開発者用コードを含めない（check:dist の3バンドル分離） |
| `src/presentation/admin/**`（`main.ts` 以外） | `src/infrastructure/**`、`src/presentation/viewer/**`、`src/presentation/dev/**`、`src/application/viewer/**`、`src/application/dev/**`、`@supabase/*`、`@vendor/*`、`qrcode`（`render-qr-code.ts` を除く） | 同上（運営バンドルに開発者のコードを含めない） |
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
 viewer 系・admin 系・dev 系（開発者ページ。同じ形の3列目）は互いに import しない（共有するのは domain / shared / infrastructure/supabase / presentation/styles だけ）。
```
### 5.5 静的検査の手段（phase7申し送り5・infra-interface-design.md 5.4 #3 の決定）

| 項目 | 決定 |
|---|---|
| ツール | ESLint（flat config：`eslint.config.js`）。標準ルール `no-restricted-imports`（`patterns` の `group`・`regex`）をフォルダごとの `files` ブロックで設定する。追加プラグインは導入しない（YAGNI） |
| ドメイン層の追加規則 | `no-restricted-globals`（`window`・`document`・`localStorage`・`sessionStorage`・`fetch`）、`no-restricted-properties`（`Date.now`・`Math.random`）、`no-restricted-syntax`（引数なしの `new Date()`）。「現在時刻・乱数を読まない」（object-design-shared-logic-domain.md）を守る |
| 実行箇所 | `npm run lint`。CI（deploy.yml）で必ず実行し、失敗したら公開しない |
| 対象外 | `mockups/`、`vendor/`、`dist/`、`node_modules/`（ESLintの `ignores`） |
| バンドル分離の検査 | `scripts/check-dist.mjs` がビルド結果のマニフェスト（`build.manifest: true`）を読み、閲覧・運営・開発者の3エントリそれぞれの静的閉包に、他ページ専用の RPC 名・ソース・SheetJS・qrcode が含まれないことを確認する（閲覧に SheetJS・qrcode・書き込み RPC 名を、運営に `dev_*` と開発者のコードを含めない）。ESLintの規則をすり抜けた混入を最終的に止める二重防御 |
| 既知の限界 | `no-restricted-imports` は import 文字列を見るため、別名を使わない `../` を禁止している。型のみのimport（`import type`）も同じ規則で検査する |

## 6. テストコードのディレクトリ構成

```
tests/
├── shared/                    src/shared/ と同じ構造（*.test.ts）
├── integration/               統合試験の共通セットアップ（vitest の globalSetup が専用チームを作る。接続先がローカルのときだけ動く）
├── domain/                    src/domain/ と同じ構造（*.test.ts：モック不要。実データで検証）
├── application/
│   ├── viewer/                *.test.ts（判断・状態遷移・組み立て）
│   ├── admin/                 *.test.ts（分類・状態遷移・Undo・トークン・別チームログイン・`PracticeSyncService` のキュー・再送・畳み込み・拒否の扱い。時刻・スケジューラは引数で渡す）。実ブラウザの localStorage・実の通信失敗を使う
│                              失敗系は *.browser.test.ts、実RPCを使う成功系・ロックは *.integration.test.ts
│                              （実ブラウザが要るもの＝`*.integration.browser.test.ts`。実装WFフェーズ5で追加）
│   └── dev/                   *.test.ts（`DevSession`・`TeamAdminService`。`tests/infrastructure/dev/`・`tests/presentation/dev/` も同じ構造）
├── infrastructure/
│   ├── supabase/              純粋クラスは *.test.ts、接続クラスは *.integration.test.ts
│   ├── viewer/                *.browser.test.ts（localStorage・visibilitychange を実ブラウザで）
│   └── admin/                 純粋クラスは *.test.ts、ゲートウェイは *.integration.test.ts、
│                              パーサー・localStorage は *.browser.test.ts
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
| 追加（変更WF 202612081900） | `tests/presentation/admin/render-practice-modal.browser.test.ts`（`src/presentation/admin/render-practice-modal.ts` に1対1）・`handler-practice-modal.browser.test.ts`（`handler-practice-modal.ts` に1対1）・`tests/presentation/viewer/render-practice-no-result.browser.test.ts`（公開ページの練習が結果と通算成績を描かない試験〔AC-063〕。`render-practice-today.ts`・`render-practice.ts`〔viewer〕を横断して確かめるため、特定の `src/` ファイルに1対1で対応しない。例外表の②と同じ扱い）。`admin-layout.browser.test.ts` は追加フォーム・下部タブバー・ヘッダー・名前ボタンの配置を実ブラウザで検査する（既存の例外扱い）。成績・結果入力・ドラムロール・イベント管理の部品の既存の試験は、コードを残す方針のため削除しない |
| 追加（変更WF 202612111000） | 新しい試験は対応する `src/` と同じ構造に置く（`tests/application/admin/team-choice-service.test.ts`・`tests/infrastructure/supabase/supabase-team-choice-reader.test.ts`・`tests/presentation/admin/handler-login.browser.test.ts`・`paddle-icon.browser.test.ts`・`paddle-tap-counter.test.ts` は各 `src/` に1対1。`supabase/tests/database/14_team_choices.test.sql` は pgTAP）。例外の行に追加: `tests/presentation/admin/paddle-parity.test.ts`（公開側と運営側の両方のパドルを読んで同一性を検査する。対応する `src/` が1つに定まらない）・`court-count-default.browser.test.ts`・`render-practice-share.browser.test.ts`（複数の `src/` を横断する振る舞い試験。例外表の②と同じ扱い）。`tests/support/in-memory-team-choice-reader.ts` は試験用の実装（`tests/support/`）。`dist-check.test.ts` ほか既存の試験は書き換え |
| テストを置かないファイル | 型・ポートだけのファイル（`ports/*.ts`、`result.ts`、`validation-issue.ts`、`participant-round.ts` 等）、`*.d.ts`、`main.ts`（組み立てのみ。ビルドと実機確認で検証） |
| 種別 | `*.test.ts`：Nodeで実行する単体テスト。`*.integration.test.ts`：試験用Supabaseを呼ぶ（開発者の手元のみ。CIでは実行しない）。`*.browser.test.ts`：実ブラウザ（ヘッドレス）で実行する。`*.integration.browser.test.ts`：実ブラウザで試験用Supabaseを呼ぶ統合試験（ブラウザ専用の実装を使うクラス用。開発者の手元のみ。`npm run test:integration` に含め、`npm run test:browser` には含めない。設計同期: 実装WFフェーズ4） |
| ダミー禁止 | スタブ・モック・ダミー実装を `src/`・`tests/` を問わず置かない（layered-architecture.md 外部連携の試験方針）。実サービス試験が不可能な場合の例外はユーザー承認と記録が前提（現時点で承認はない） |
| テストの実行 | `npm test`（`*.test.ts` のみ）、`npm run test:browser`、`npm run test:integration`、`npm run test:db`（pgTAP。ローカル Supabase のDBへ `scripts/run-db-tests.mjs` で接続して実行。ローカルでは `supabase test db` も使える。dev-environment.md 10章）、`npm run verify:db-concurrency`（2接続の同時実行確認）。スクリプトの単体試験は `tests/scripts/*.test.ts`（unit）。プロジェクト分けは `vitest.config.ts` で行う |
| DBテスト | `supabase/tests/database/*.test.sql`（pgTAP）。テストデータはテスト内で作り、終了時にロールバックする。`seed.sql` は作らない（infra-interface-design.md 2.3） |

## 7. 設定ファイル・環境変数の管理方針

### 7.1 設定ファイル

| ファイル | 用途 | 配置場所 |
|---|---|---|
| `package.json`・`package-lock.json` | 依存パッケージとスクリプト（`dev`・`build`＝`tsc && vite build`・`preview`・`typecheck`・`lint`・`test`・`test:browser`・`test:integration`・`test:db`・`verify:db-concurrency`・`check:dist`・`make:icons`〔`build` には含めない〕）。両方をコミット。実行時依存は `@supabase/supabase-js`・`qrcode`、開発時依存は Vite・TypeScript・Vitest・ESLint 等と **`bcryptjs`（開発者PINのハッシュ生成。配信物には入らない。`check:dist` で dist に含まれないことを確認）**。SheetJSはnpmから入れない（dev-environment.md 4・5章）。`print-set-dev-pin-sql.mjs`・`check-secret-leak.mjs`・`rehearse-migration.mjs` などは `node scripts/…` で直接実行する | ルート |
| `tsconfig.json` | `strict: true`、`paths` に `@/*`→`src/*`・`@vendor/*`→`vendor/*`、`include` は `src`・`tests`（`mockups`・`vendor` は含めない） | ルート |
| `vite.config.ts` | `base: '/pickle_league_manager/'`、**3エントリ**（`main`＝`index.html`・`admin`＝`admin/index.html`・`dev`＝`dev/index.html`）、別名 `@`・`@vendor`、`build.manifest: true`。`public/` は Vite の既定の扱い。エントリ指定のオプション名は導入するViteの版に合わせる（`build.rollupOptions.input` または `build.rolldownOptions.input`。tech-references/vite-multi-page-structure.md） | ルート |
| `vitest.config.ts` | テストのプロジェクト分け（`unit`＝`**/*.test.ts` から integration/browser を除いたもの、`integration`、`browser`）と別名の共有 | ルート |
| `eslint.config.js` | フォルダごとのimport禁止（5章。`dev` の3層、`infrastructure/admin`→`practice-row-mapper.ts` の例外、閲覧↔開発者の分離を含む）、ドメイン層の禁止グローバル | ルート |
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
| `SUPABASE_TEST_URL` | ローカルSupabaseのAPI URL（`supabase status`。`*.integration.test.ts` 用。本番・停止中の試験用クラウドプロジェクトは指定しない。CI の `db-test` では起動したローカル Supabase を渡す） | **開発者の手元の `.env.test.local`、または CI の `db-test` ジョブ（使い捨て DB）**。本番の資格情報は CI に渡さない | なし |
| `SUPABASE_TEST_PUBLISHABLE_KEY` | ローカルSupabaseの公開キー（`supabase status`） | 同上 | なし |
| `SUPABASE_TEST_ADMIN_PIN`（任意で開発者PINの試験用の値） | ローカルDBだけに設定した試験用PIN（本番PINとは別の値。統合試験の globalSetup が各専用チームの運営PINとして投入する） | **開発者の手元の `.env.test.local`、または CI の `db-test` ジョブが使い捨て DB に対して生成した値**。リポジトリに固定値を置かない | なし |
| `SUPABASE_URL` | 本番のAPI URL（`scripts/smoke-prod-rpc.mjs` 用。変更WF 202612021415） | **本番向け。手元で実行するときだけ、その場の環境変数に与える。リポジトリ・Actions Secrets・ファイル（`.env*` を含む）には置かない** | なし（足りなければ変数名だけを示して終了） |
| `SUPABASE_PUBLISHABLE_KEY` | 本番の公開キー（同スクリプト用） | 同上 | なし（同上） |
| `ADMIN_PIN_VALUE` | 本番（スモーク）・リリース前検査の運営PIN（`scripts/smoke-prod-rpc.mjs`・`check-secret-leak.mjs`・`print-set-dev-pin-sql.mjs --operator`。旧 `ADMIN_PIN` を改名） | 同上（絶対にリポジトリ・Actions Secrets・ファイルに置かない） | なし（同上） |
| `TEAM_ID` | 本番スモークの対象チームID（`kpc-yokohama`） | 同上 | なし（同上） |
| `DEV_PIN_VALUE` | 開発者PIN（`scripts/print-set-dev-pin-sql.mjs` がハッシュの SQL を作る。リリース前の `check-secret-leak.mjs` が混入を検査する）。**開発者PINはスモークに渡さない** | **ローカルのその場の環境変数だけ。`.env`・`.env.example`（変数名だけを書く）・CI・チャット・コミットに残さない** | なし（同上） |
- `SUPABASE_TEST_*` は統合試験の変数の規則として残る（本番・停止中の試験用クラウドプロジェクトを指定しない）。`smoke-prod-rpc.mjs` の変数とは別。

- **絶対にリポジトリ・Actions Secretsに置かないもの**: secretキー（`sb_secret_...`）、`service_role` キー、DB接続文字列、開発者PIN・運営PIN（本番・試験用ともに平文・ハッシュ）、運営トークンの値、PIN設定SQL（UR-022、infra-interface-design.md 2.7）。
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
| ジョブ `verify` | (1) 秘密情報スキャン（gitleaks。開発者PIN・運営PINの値がリポジトリに入っていないことの一次防衛線）→ (2) `npm ci` → (3) `npm run lint` → (4) `npm run typecheck` → (5) `npm test`（単体テスト）→ (6) `npm run build`（`VITE_*` は Secretsから）→ (7) `npm run check:dist`（`dist/` の禁止パターン検索と**閲覧・運営・開発者の3バンドルの分離**）→ (8) `dist/` を Pages 用成果物としてアップロード。どれかが失敗したら以降を実行しない |
| ジョブ `browser-test` | 実ブラウザ試験（`*.browser.test.ts`。ヘッドレス Chrome。上限20分） |
| ジョブ `db-test`（変更WF 202612071524 で新設） | 使い捨てのローカル Supabase（`supabase/setup-cli` をコミットSHAで固定。CLI のバージョンも固定）を起動 → 全マイグレーションを空の DB に適用 → pgTAP 拡張の作成 → DB 試験（pgTAP。`npm run test:db`）→ 統合試験（`SUPABASE_TEST_*` を渡す。専用チームを vitest の globalSetup が作る）→ **移行リハーサル（`scripts/rehearse-migration.mjs`。DB を作り直すため最後に実行）**。本番の資格情報・開発者PINは渡さない |
| ジョブ `deploy` | **`verify`・`browser-test`・`db-test` の3つ全ての成功後**（`needs: [verify, browser-test, db-test]`）、`push` で `main` のときだけ `actions/deploy-pages` で公開。`permissions: pages: write, id-token: write` をこのジョブだけに付与（最小権限） |
| 公開URL | `https://<owner>.github.io/pickle_league_manager/?team=<チームID>`（閲覧。チームの記憶がない端末では `?team=` が必要）、`.../pickle_league_manager/admin/`（運営）、`.../pickle_league_manager/dev/`（開発者。公開ページのパドルのアイコンを5秒以内に10回タップして入る）。`base` を `/pickle_league_manager/` にする（tech-investigation/github-pages-hosting.md） |
| 含めないもの | **本番**DBマイグレーションの適用（開発者が手動で `supabase db push`。本番DBの資格情報・開発者PINをCIに渡さない）、`scripts/check-secret-leak.mjs`・`print-set-dev-pin-sql.mjs`・`smoke-prod-rpc.mjs`・`backup-prod-json.mjs`・`snapshot-prod-before.mjs`（ローカル実行のみ）。`*.integration.test.ts`・pgTAP・移行リハーサルは CI の `db-test`（使い捨てのローカル Supabase）で実行する |
| `scripts/check-dist.mjs` | (1) `dist/` に禁止パターン（`sb_secret_`・`service_role`・`-----BEGIN`・`pin_hash`・`set_admin_pin`・`admin_pin`・`admin_token`・`dev_pin`・`team_pin`・`token_hash`・`/private\.(admin_token|team_pin|dev_pin|check_|set_)/`・`eyJ` で始まるJWT形式）があれば失敗。広い語（`practice_`・`set_`・単純な `private.`）はライブラリや項目名を誤検出するため使わない。(2) `build.manifest` を読み、**閲覧（`index.html`）・運営（`admin/index.html`）・開発者（`dev/index.html`）の3エントリそれぞれ**の静的閉包を検査する（閲覧: SheetJS・qrcode・`admin_*`・`dev_*`・`team_login`・`team_logout`・`practice_*`〔書き込み・`practice_get_state`〕の RPC 名・運営/開発者のソース。運営: `dev_*` の RPC 名・開発者のソース。開発者: `admin_*`・`practice_*`・`team_login` ほか運営の RPC 名・運営/閲覧のソース・SheetJS）。**閲覧が使う読み取り RPC `get_team`・`get_practice_view`・`get_snapshot` と、応答の項目名 `practice_revision` は許可**。検査関数は `checkBundle(manifest, readChunk, entryKey, rules)` に一般化し、閲覧用の既定値つき `checkViewerBundle` は残す。(3) `dist/index.html`・`dist/admin/index.html`・`dist/dev/index.html` の `<link rel="icon">`・`<link rel="apple-touch-icon">` について、参照先の URL が `base` で始まり、`dist/` にそのファイルがあり、1枚50KB以下・合計200KB以下であることを確かめる（開発者ページは運営のアイコンを参照するため、全体の容量・6枚の規則は変わらない）。パドルの SVG はバンドルに埋め込まれ、閲覧バンドルに含まれてよい（5KB以下を目標）。違反があれば失敗。禁止パターンは infra-interface-design.md 2.7 と一致させる |
| 設計同期（実装WFフェーズ8。軽微。ユーザー事前承認指示によりAIが安全側で判断） | **(a) `sb_secret_`・`service_role` は語ではなく値の形で検出する。** 実際の `dist/` を調べたところ、公開キー形式を検証する `SupabaseClientFactory`（秘密キー形式を拒否する深層防御）と `redactSecrets` が、これらの語・JWTの正規表現を正当に持つため、語の一致では常に失敗する。検出対象は `sb_secret_` に続く英数字16文字以上、`"role":"service_role"` の定義、JWT形式（各区間10文字以上）、`-----BEGIN`、`pin_hash`・`set_admin_pin`・`admin_pin`、パスワード付きDB接続文字列。`pin_hash`・`set_admin_pin`・`admin_pin` は実際の `dist/` に出ず誤検知なし。**(b) バンドル分離は元ファイル名に加えてチャンク本文も検査する**（閲覧ページの静的閉包に `admin_*` のRPC名・SheetJS があれば失敗。共有チャンクはマニフェストに元ファイル名が無いため）。**(c) `*.browser.test.ts` を CI の `browser-test` ジョブで実行する**（ubuntu-24.04 に Google Chrome が標準で入り、`vitest.config.ts` の `channel: 'chrome'` で動くため。9章「含めないもの」の判断を確定）。`deploy` は `verify` と `browser-test` の両方の成功が必要。**(d) 秘密情報スキャンは `verify` ジョブの先頭手順**に gitleaks-action を使う。**(e) アクションはすべてコミットSHAで固定**する |

## 10. supabase/ の構成とSQL関数の配置

関数名は function-spec-supabase-schema-and-rpc.md の「関数一覧」の番号に対応する。

| 順 | マイグレーション（名前部分） | 内容（infra-interface-design.md 2.3） | 含むSQL関数 |
|---|---|---|---|
| 1 | `create_tables` | `pgcrypto` 拡張・`private` スキーマ・5テーブル（当時は `private.admin_pin` を含む）・制約・`app_state` の初期1行（11本目で作り替え） | — |
| 2 | `rls_and_grants` | RLS有効化・SELECTポリシー・権限の付与と剥奪 | — |
| 3 | `private_pin_functions` | PIN・名称検証のヘルパー関数（`private.check_pin`・`set_admin_pin` は11本目で削除） | `private.check_pin`（1。削除済み）・`private.set_admin_pin`（2。削除済み）・`private.touch_event`（3）・`private.name_issue`（4） |
| 4 | `rpc_read` | 読み取りRPCと実行権限 | `public.get_snapshot`（5） |
| 5 | `rpc_admin` | 運営RPC10種と実行権限（11本目で全て署名変更・または削除。下の 11 行を参照） | `admin_verify_pin`・`admin_create_event`・`admin_set_current_event`・`admin_update_event_settings`・`admin_replace_roster`・`admin_set_current_round`・`admin_replace_match_table`・`admin_rename_slot`・`admin_open_slot`・`admin_assign_rest_player`（6〜15） |
| 6 | `realtime_publication` | `supabase_realtime` へ `events`・`app_state` を追加 | — |
| 7 | `roster_absent_column` | `roster_members.absent_from_round` 列の追加（NULL 可・CHECK 1〜30）と、`get_snapshot` の再定義（`roster.members`・`roster.absent` の追加）。実ファイル `20261202100000_roster_absent_column.sql`（変更WF 202612021415） | `public.get_snapshot`（5。**再定義**。番号は変わらない） |
| 8 | `rpc_import_and_open_propagation` | 補助関数（`private`）・新RPC3本・`admin_assign_rest_player` の再定義・実行権限。実ファイル `20261202100100_rpc_import_and_open_propagation.sql` | `private.match_table_issues`（16）・`private.roster_names_of_matches`（17）・`public.admin_import_match_table`（18）・`public.admin_open_slot_from_round`（19）・`public.admin_restore_open_slots`（20）。`public.admin_assign_rest_player`（15）は**再定義**（番号は変わらない） |
| 9 | `rpc_rename_member` | 補助関数 `private.rewrite_roster`・新RPC2本・実行権限。実ファイル `20261204220000_rpc_rename_member.sql`（変更WF 202612042124。既存8本は編集しない） | `private.rewrite_roster`（21）・`public.admin_rename_member`（22）・`public.admin_restore_rename_member`（23） |
| 10 | `practice_sessions` | 旧・練習会（`20261205200000_practice_sessions.sql`。変更WF 202612051511）。**11 で削除**（テーブル・旧RPC・補助関数3本） | （削除済み）`public.list_practice_sessions`・`get_practice_session`・`get_practice_records`・`admin_upload_practice_session`・`admin_delete_practice_session`・`private.practice_payload_issue`・`practice_member_name`・`practice_score_records` |
| 11 | `team_mode` | **チーム制・トークン認可・開発者PIN・練習 v2 への切替（変更WF 202612071524）。実ファイル `20261210100000_team_mode.sql`。1ファイル・1トランザクション（先頭 `begin;`・末尾 `commit;`）。節 A〜K の構成は infra-interface-design.md 2.3** | `private.check_token`・`check_team_pin`・`check_dev_pin`・`set_team_pin`・`set_team_pin_hash`・`set_dev_pin_hash`・`event_of_team`・`operator_pin_issue`・`practice_*` の補助（`practice_settings_issue`・`practice_lock`・`practice_bump`・`practice_int`・`practice_standings`・`practice_day_rounds`・`practice_matchups`）、`public.get_team`・`team_login`・`team_logout`・`get_snapshot`（**再定義**。署名変更）・`admin_*` 10本（署名変更）・`admin_set_mode`・`dev_*` 6本・`practice_*` 11本・`practice_get_state`・`get_practice_view`。**削除**: `admin_verify_pin`・`private.check_pin`・`set_admin_pin`・`private.admin_pin`・`admin_replace_roster`・`admin_replace_match_table`・`admin_rename_slot`・`admin_open_slot` |
| 12 | `list_team_choices` | ログイン画面のチーム一覧の読み取り（変更WF 202612111000）。実ファイル `20261211100000_list_team_choices.sql`。追加のみ。既存のテーブル・関数・マイグレーションは変更しない。公開キーで呼べる（`anon`・`authenticated` に実行権限） | `public.list_team_choices`（38。引数なし。`id`・`display_name` だけを返す。`SECURITY DEFINER`） |

- **開発者PIN・運営PINの値を含む SQL はマイグレーション・テスト・スクリプトを問わずリポジトリに含めない**（UC-039）。開発者PINは `scripts/print-set-dev-pin-sql.mjs` が手元でハッシュを作って `select private.set_dev_pin_hash('<ハッシュ>');` だけを出力し、SQL Editor で実行する。運営PINは開発者ページ（`dev_create_team`・`dev_reset_operator_pin`）で設定する。pgTAPテストの試験用PINはテスト内で乱数生成し、ロールバックする。
- 適用順序は「DB（試験環境→本番）を先に適用し、その後にフロントを `main` へマージ」（infra-interface-design.md 2.3）。**11本目は署名変更のため、PR で全検査（CI の `db-test` を含む）が緑→バックアップ→DB 適用→開発者PIN投入→`main` へマージ→スモークを連続して行う**（旧フロントは DB 適用から配信完了まで動かない。`docs/release-team-cutover.md`）。**12本目は追加のみで旧画面が動き続けるため、DB（試験環境→本番）を先に適用し、その後に画面を公開する**（11本目の記述は履歴として残す）。

## 11. 網羅確認（プログラム成果物・クラス・関数の配置）

### 11.1 プログラム成果物と確定判定の1対1照合

| # | プログラム成果物 | 確定構成（layered-architecture.md） | クラス化部分の配置 | 関数部分の配置 |
|---|---|---|---|---|
| 1 | viewer-page | 混合 | `src/application/viewer/`（3クラス＋ポート2）、`src/infrastructure/viewer/`（2クラス） | `src/presentation/viewer/`（18関数・10ファイル〔以降の変更WFの追加を除く〕。`main.ts` を除く。変更WF 202612021415 で `render-all-table.ts` を追加し、変更WF 202612041255 で `render-all.ts`・`render-all-table.ts` を削除して `render-round.ts`・`render-round-nav.ts` を追加〔10ファイルのまま〕。変更WF 202612171444 で `render-view-switch.ts` を追加して11ファイル・19関数）、`src/application/viewer/round-navigation.ts`（関数2。変更WF 202612041255）、`index.html` |
| 2 | admin-page | 混合 | `src/application/admin/`（クラス・型・Undo・`practice/`・`ports/`）、`src/infrastructure/admin/`（クラス・変換・保存） | `src/presentation/admin/`（練習・練習用モーダル・ドラムロール〔一時停止中〕・ヘッダー内の練習／交流戦の切替と下部タブバー・保存状態バーを含む）、`admin/index.html` |
| 3 | shared-logic | 混合 | `src/domain/`（ドメイン層全体。`team/`・`practice/` を含む。ポート6種〔`EventRepository`・`MatchTableRepository`・`EventChangeNotifier`・`TeamReader`・`TeamChoiceReader`・`PracticeViewReader`〕を含む）、`src/infrastructure/supabase/`（クラス9＋行変換関数） | `src/shared/`（7関数・6ファイル。`format-date.ts` を含む） |
| 4 | supabase-schema-and-rpc | 関数（SQL） | なし（クラス化部分なし） | `supabase/migrations/`（12ファイル。変更WF 202612071524 で10→11、変更WF 202612111000 で11→12）、`supabase/tests/database/`（13ファイル。09 を廃止し 10〜13 を追加。変更WF 202612111000 で 14 を追加）、`supabase/tests/rehearsal/`、`supabase/config.toml` |
| 5 | dev-page（変更WF 202612071524 で新設） | 混合 | `src/application/dev/`（`DevSession`・`TeamAdminService`・`DevOperationError`・ポート `DevGateway`）、`src/infrastructure/dev/`（`SupabaseDevGateway`・シリアライザ・結果マッパー） | `src/presentation/dev/`（`main.ts`・描画・ハンドラ・状態・文言）、`dev/index.html` |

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

## チーム制・練習 v2 の反映（変更WF 202612071524-team-mode-redesign。Step12 で差分設計から反映）

> 本章は変更WF 202612071524-team-mode-redesign の差分設計（delta-program-structure.md・delta-design-existing-changes.md ほか）を、実装の最終形（design-sync-log.md の DS-1〜DS-134）に合わせて反映したものである。差分設計の原本は `.aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign/` に履歴として残す。1〜11章の本文は本変更を反映済み。**旧「練習機能の追加（変更WF 202612051511-practice-pairing）」の章は廃止した**（練習会・アップロード・端末内の複数練習会の保存・旧 RPC・`practice-session*` はすべて削除。経緯は changes/202612051511-practice-pairing/ に残る）。
> 開発者PIN・運営PINの値は本書にもどのファイルにも書かない。

### 1. 追加・廃止・変更の一覧（ファイル単位）

| 区分 | 内容 |
|---|---|
| 新規（エントリ） | `dev/index.html`（3つ目の HTML エントリ。`vite.config.ts` の `rollupOptions.input` に `dev` を追加。アイコンは運営ページの `public/icons/admin-*.png` を参照し、新しい画像は作らない） |
| 新規（ドメイン） | `src/domain/team/`（7ファイル）、`src/domain/practice/` の `practice-record.ts`・`participation.ts`・`play-date.ts`・`practice-round-number.ts`・`match-result.ts`、`src/domain/ports/team-reader.ts`・`practice-view-reader.ts`。**`practice-retention.ts` は作らない**（1万試合の保持はサーバーだけの規則）。**`matchup-policy.ts` も作らない**（現行の `matchup-rules.ts` の `MatchupRules` を使い続ける） |
| 新規（運営ページ） | `src/application/admin/mode-service.ts`、`ports/`（`admin-login.ts`・`admin-token-store.ts`・`practice-command-gateway.ts`・`practice-queue-store.ts`・`practice-state-reader.ts`・`practice-state-cache.ts`・`practice-change.ts`・`sync-state.ts`・`connectivity-monitor.ts`）、`practice/`（`practice-sync-service.ts`・`practice-progress.ts`・`practice-change-factory.ts`・`practice-change-replayer.ts`・`practice-record-*.ts`）、`src/infrastructure/admin/` の `local-storage-admin-token-store.ts`・`legacy-storage-cleaner.ts`・`supabase-practice-command-gateway.ts`・`supabase-practice-state-reader.ts`・`practice-rpc-*.ts`・`practice-state-mapper.ts`・`local-storage-practice-queue-store.ts`・`local-storage-practice-state-cache.ts`・`browser-connectivity-monitor.ts`、`src/presentation/admin/` の `render-mode-select.ts`・`render-save-status.ts`・`render-practice-clear-confirm.ts`・`drum-roll.ts`・`drum-roll-model.ts`・`participation-toggle.ts`・`gender-buttons.ts`・`session-lifecycle.ts`・`device-copy-policy.ts` |
| 新規（公開ページ） | `src/application/viewer/team-resolver.ts`・`ports/team-store.ts`、`src/infrastructure/viewer/local-storage-team-store.ts`・`legacy-storage-cleaner.ts`、`src/infrastructure/supabase/supabase-team-reader.ts`・`supabase-practice-view-reader.ts`・`practice-row-mapper.ts`、`src/presentation/viewer/` の `paddle-icon.ts`・`paddle-icon.svg`・`paddle-tap-counter.ts`・`render-header.ts`・`render-team-error.ts`・`render-unpublished.ts`・`render-practice-today.ts` |
| 新規（開発者ページ） | `src/application/dev/`・`src/infrastructure/dev/`・`src/presentation/dev/`・`src/presentation/styles/dev.css`（1章のツリーのとおり。`render-dev-app.ts`・`dom.ts`・`public-url.ts` は実装で追加） |
| 新規（DB・試験・スクリプト・文書） | `supabase/migrations/20261210100000_team_mode.sql`、pgTAP 10〜13、`supabase/tests/rehearsal/prod-like-seed.sql`、`scripts/` の `print-set-dev-pin-sql.mjs`・`check-secret-leak.mjs`・`snapshot-prod-before.mjs`・`backup-prod-json.mjs`・`rehearse-migration.mjs`、`scripts/lib/` の `hash-pin`・`prod-backup`・`prod-snapshot`・`secret-leak`、`docs/release-team-cutover.md`、`tests/integration/`（統合試験の専用チームのセットアップ） |
| 廃止（削除） | `src/domain/practice/` の `practice-session*.ts`・`practice-date.ts`・`legacy-member-id.ts`（過渡措置。T-138 で削除）、`src/domain/ports/practice-session-repository.ts`、`src/application/admin/ports/admin-pin-store.ts`・`practice-upload-gateway.ts`・`practice-session-store.ts`、`src/application/admin/practice/practice-remote-service.ts`、`src/infrastructure/admin/` の `session-storage-admin-pin-store.ts`・`local-storage-practice-session-store.ts`・`practice-store-index.ts`・`supabase-practice-upload-gateway.ts`・`practice-upload-result-mapper.ts`、`src/infrastructure/supabase/` の `supabase-practice-session-repository.ts`・`practice-session-mapper.ts`、`src/presentation/admin/` の `render-practice-sessions.ts`・`render-practice-score.ts`・`render-practice-dialog.ts`・`handler-practice-remote.ts`、`src/presentation/viewer/` の `render-practice-list.ts`・`render-practice-detail.ts`・`handler-practice.ts`（今日の試合／通算成績の切替は `#/today`・`#/total` のハッシュルーティングで行う）、pgTAP `09_rpc_practice_sessions.test.sql`、対応する旧試験とダミー実装（`in-memory-practice-session-*`・`recording-practice-upload-gateway`） |
| 変更 | 認可の集約点（`AdminSession`・`AuthorizedCommandExecutor`・`AdminCommandGateway`〔13操作〕・`AdminTokenStore`）とリポジトリ・ゲートウェイ・ポートの `TeamId` 引数、各 `main.ts`、`render-*.ts`・`handler-*.ts`、`vite.config.ts`、`eslint.config.js`、`scripts/check-dist.mjs`・`scripts/lib/dist-check.mjs`・`smoke-prod-rpc.mjs`・`verify-db-concurrency.mjs`、`.github/workflows/deploy.yml`、`package.json`（`bcryptjs` を devDependency に追加）。交流戦のドメイン・ペア決めのアルゴリズム・`ViewerHomeQuery`・`round-navigation`・`VisibilityNotifier`・`json-reader`・`read-query`・`supabase-client-factory`（接続 URL の許可条件を除く）・`supabase-error-translator`・CSV 取込は変更なし |

- **ファイル名の重複**: `render-practice.ts`・`render-practice-standings.ts` は運営（`presentation/admin/`）と閲覧（`presentation/viewer/`）、`legacy-storage-cleaner.ts` は運営（`infrastructure/admin/`）と閲覧（`infrastructure/viewer/`）、`render-qr-code.ts`・`dom.ts`・`handlers.ts`・`main.ts` は3ページに同名で置く。ページごとのフォルダで分かれ、ページ間の import は禁止されているため衝突しない（既存の `dom.ts`・`handlers.ts` と同じ流儀）。

### 2. 各フォルダの役割（2章）の補足
- `src/domain/team/`: チームの規則（値オブジェクト。予約語の一覧は DB の CHECK と同じで、一致を試験で検証する）。`src/domain/practice/`: 練習の記録（名簿・参加状態・日付・結果）とペア決め（アルゴリズムは変更なし）。
- `src/application/admin/practice/`: 練習の作業場と同期。**操作→`PracticeChange` の変換の唯一の場所は `practice-change-factory.ts`**（ドメインは `PracticeChange` を知らない）。`src/application/admin/ports/`: **ポートとポートが使う型はすべてここに置く**（`src/application/admin/practice/ports/` は作らない。`infrastructure/admin` が import できる範囲が `application/admin/ports/` だけで、`eslint.config.js` の許可リストを広げずに済むため）。`ports/` の型は `practice/` を import しない。
- `src/infrastructure/supabase/`: 読み取り・エラー変換・ファクトリ・行変換だけ（**書き込み系〔`admin_*`・`practice_*`〔書き込み〕・`dev_*`〕の RPC 名を含むファイルを置かない**。閲覧バンドルに入れないため）。`SupabasePracticeStateReader`（`practice_get_state`。トークンを送る運営専用）は `src/infrastructure/admin/` に置く。
- `src/presentation/viewer/paddle-icon.svg`: 閲覧ページだけが使うため viewer の中に置く（`public/` には置かない。`src/presentation/shared/` というフォルダは作らない。viewer の presentation が import できる先は `presentation/viewer/**`・`presentation/styles/**` に限られるため）。

### 3. importルール（5章）の補足
- `src/application/dev/` は `src/domain/**`（`team` のみ使う）・`src/shared/**` に依存。`src/infrastructure/dev/` は `src/application/dev/ports/`・`src/domain/**`・`src/shared/**`・`src/infrastructure/supabase/supabase-error-translator.ts`・`@supabase/supabase-js`。`src/presentation/dev/main.ts` は `src/infrastructure/supabase/**`（ファクトリ）・`src/infrastructure/dev/**` を組み立てる。`src/presentation/dev/render-qr-code.ts` だけが `qrcode`（動的 import）を import できる（3ページは互いに import しないため専用の同名ファイルを置く。小さな重複を許容）。
- **`src/infrastructure/admin/**` → `src/infrastructure/supabase/practice-row-mapper.ts` を1ファイルだけ許可**（運営の状態リーダーが閲覧と共用の行変換を使う。`practice-row-mapper.ts` は RPC 名を含まず `src/domain/**`・`src/shared/**` だけに依存する）。
- 禁止の追加: `src/**/dev/**` ↔ `src/**/admin/**`・`src/**/viewer/**` の相互 import、閲覧（presentation／application／infrastructure の viewer）から `application/dev`・`infrastructure/dev`・`infrastructure/admin`（書き込み側）・`qrcode`・`xlsx`、運営から `application/dev`・`infrastructure/dev`。許可リスト方式のため、viewer→dev の専用の禁止行は置かず「許可の外」として成立する。
- 配信物の検査は ESLint の import 検査と `check:dist`（3バンドルの分離）の二重防御。

### 4. 実装WFで確認した事項・未確認事項
- 確認済み: `LegacyStorageCleaner` の実行順（旧練習の配線を削除済み）、`dist/` の3エントリ分離（`npm run check:dist`）、CI の `db-test`（pgTAP・統合試験・移行リハーサル）。`bcryptjs` は dist に含まれない。
- 未確認（実機・本番で確認する）: postgres_changes の `filter`、`team_login` の応答時間の一定性、1万試合の `standings` 集計時間、SQL Editor の履歴削除手順。200行を超える既存ファイルの分割は本変更の範囲外。

## 運営ページの上部タブ化と練習の画面の整理の反映（変更WF 202612081030-admin-tabs-practice-ui。Step12 で差分設計から反映）

> 差分設計の原本は `.aide/specs/pickleball-match-viewer/changes/202612081030-admin-tabs-practice-ui/`（delta-program-structure.md ほか）に履歴として残す。DB（supabase/）・ドメイン層・公開ページ・開発者ページは変更しない。1〜6章の本文は本変更を反映済み。

### 1. 追加・廃止・変更の一覧（ファイル単位）

| 区分 | 内容 |
|---|---|
| 新規（src） | `src/application/admin/ports/bottom-screen-memory.ts`（`BottomScreenMemory`・`MemoryTab`）、`src/infrastructure/admin/local-storage-bottom-screen-memory.ts`（`LocalStorageBottomScreenMemory`・`BOTTOM_SCREEN_STORAGE_KEY`＝`pickle.admin.bottomScreen.v1`）、`src/presentation/admin/` の `screen-memory.ts`・`render-tab-bars.ts`・`icon-button.ts`・`render-practice-controls.ts`・`render-practice-member-setting.ts`・`handler-tabs.ts` |
| 廃止（src） | `src/presentation/admin/render-mode-select.ts`（A-MODE の廃止）、`src/presentation/admin/render-practice-clear-confirm.ts`（全消去ダイアログの廃止） |
| 変更（src） | `src/presentation/admin/` の `render-admin-app.ts`・`routing.ts`・`handlers.ts`・`handler-actions.ts`・`handler-dispatch.ts`・`handler-support.ts`・`handler-practice.ts`・`handler-practice-roster.ts`・`handler-practice-play.ts`・`render-practice.ts`・`render-practice-roster.ts`・`render-practice-settings.ts`・`render-practice-round.ts`・`render-save-status.ts`・`practice-messages.ts`・`participation-toggle.ts`・`practice-ui-state.ts`・`ui-state.ts`・`session-lifecycle.ts`・`main.ts`、`src/application/admin/mode-service.ts`、`src/presentation/styles/admin.css`。変更なし: `handler-practice-settings.ts`・`handler-forms.ts`・`drum-roll.ts`・`drum-roll-model.ts`・`render-practice-play.ts`・`render-practice-standings.ts`・`gender-buttons.ts` |
| 新規（tests。19本） | `tests/infrastructure/admin/local-storage-bottom-screen-memory.browser.test.ts`、`tests/presentation/admin/` の `screen-memory`・`render-tab-bars`・`icon-button`・`handler-tabs`・`render-practice-roster`・`render-practice-settings`・`render-practice-round`・`render-save-status`・`render-practice-member-setting`・`render-practice-controls`・`render-practice`・`participation-toggle`・`handler-practice-roster`・`handler-practice-play`・`handler-practice`・`admin-layout` の各 `.browser.test.ts`、`practice-ui-state.test.ts`・`practice-messages.test.ts` |
| 廃止（tests） | `tests/presentation/admin/render-mode-select.browser.test.ts` |
| 更新（tests） | `routing.test.ts`・`render-admin-app.browser.test.ts`・`handlers.browser.test.ts`・`handlers.integration.browser.test.ts`・`handler-actions.browser.test.ts`・`handler-dispatch.browser.test.ts`・`session-lifecycle.test.ts`・`ui-state.test.ts`・`practice-screens.browser.test.ts`・`tests/presentation/practice-flow.browser.test.ts`・`tests/presentation/all-screens-theme.browser.test.ts`・`tests/presentation/styles/contrast.test.ts`・`tests/application/admin/mode-service.browser.test.ts`・`tests/support/admin-handler-kit.ts`・`tests/infrastructure/supabase/supabase-client-factory.test.ts`（試験用ダミーの公開キーの定数の差し替えのみ。値は書かない）。変更なし: `tests/integration/mode-switch.integration.test.ts`・`practice-autosave.integration.test.ts`・`tests/support/integration-seed.ts`・`practice-services-kit.ts` |

- 件数: `src/presentation/admin/` のファイル数 47 → **51**（6追加・2廃止。実測で51）。`src/application/admin/ports/` は 12 → 13、`src/infrastructure/admin/` の `local-storage-*` は 3 → 4。
- 第6章の「`tests/` は `src/` と1対1」の例外は増やさない。新規の `admin-layout.browser.test.ts` は複数の描画部品を横断して配置（CSS・固定表示）を検査する試験で、特定の `src/` ファイルに1対1で対応しない例外として扱う（`tests/presentation/` 配下。例外表の②と同じ扱い）。
- 行数: `handler-actions.ts`・`handlers.ts` は設計 E-5 で容認済みの200行超え。タブの処理・記憶の橋渡しは `handler-tabs.ts`・`screen-memory.ts` に置いて肥大化を避けた。
- 端末の保存キーは `pickle.admin.bottomScreen.v1`（チームごと・タブごとの下部画面名だけ）を追加。サーバー・RPC・DB・公開ページは変更なし。

### 2. importルール（5章）の確認
- `handler-tabs.ts` → `handler-support.ts`・`routing.ts`・`screen-memory.ts`・`mode-service`（型）・`ports/bottom-screen-memory`（型）。`screen-memory.ts` → `routing.ts`・`practice-ui-state.ts`（`routing.ts` は `practice-ui-state.ts` を import しない。循環なし）。
- `render-practice-roster.ts` → `render-practice-member-setting.ts` → `render-practice-controls.ts`・`icon-button.ts`。`render-practice-settings.ts` → `render-practice-controls.ts`。相互参照なし。
- `render-admin-app.ts` → `render-tab-bars.ts`・`routing.ts`。`render-tab-bars.ts` → `dom.ts`・`routing.ts`・`practice-ui-state.ts`・`@/domain/team/display-mode`（型）。
- `local-storage-bottom-screen-memory.ts` → `@/application/admin/ports/bottom-screen-memory`・`@/shared/logger`。presentation が infrastructure を import するのは `main.ts`（組み立て）だけで、規則どおり。
- 配信物: 運営バンドルに増えるのは画面側とポートの実装だけ。3バンドルの分離（`npm run check:dist`）は変わらない。外部ライブラリ・環境変数・ビルド設定の変更なし。

## 練習画面の簡素化・名簿のモーダル化・ヘッダーの簡素化の反映（変更WF 202612081900-practice-simplify-header。Step12 で差分設計から反映）

> 差分設計の原本は `.aide/specs/pickleball-match-viewer/changes/202612081900-practice-simplify-header/`（delta-program-structure.md・delta-design-*.md）に履歴として残す。ドメイン層・インフラ層・supabase・開発者ページは変更しない（アプリケーション層は下の（1）の1ファイルだけ）。公開ページ（viewer）は練習の表示だけ変わる。1〜11章の本文は本変更を反映済み。実ファイルは `src/`・`tests/` で存在を確認した（`src/presentation/admin/` は 53 ファイル〔`main.ts` を含む〕。変更WF 202612081030 時点の 51 に新規2を加えた数）。
> （1）実装中の設計同期 DS-004（design-sync-log.md）で、`src/application/admin/practice/practice-change-factory.ts` を1ファイル変更した（既存不具合の修正。人が変わらない試合の結果までサーバー側で消えていたため。AC-042・U-1）。ファイルの配置・import ルールの変更はない。

### 1. 追加・廃止・変更の一覧（ファイル単位）

| 区分 | 内容 |
|---|---|
| 新規（src） | `src/presentation/admin/render-practice-modal.ts`（⚙・✐の練習用モーダルの `<dialog>` を作る。`PRACTICE_MODAL_ID`・`PracticeModalInput`・`renderPracticeModal`。約90行）、`src/presentation/admin/handler-practice-modal.ts`（開いているモーダルを閉じる `closePracticeModal`。約20行） |
| 新規（tests） | `tests/presentation/admin/render-practice-modal.browser.test.ts`・`handler-practice-modal.browser.test.ts`・`tests/presentation/viewer/render-practice-no-result.browser.test.ts` |
| 削除 | なし。成績・結果入力（ドラムロール・`commitScore`）・作り直し／入れ替えのボタン（`renderOperations`・`startSwap`・`cancelSwap`・`redoRound`）・イベント管理（`render-events.ts`・`handler-actions.ts` のイベント管理の操作）・公開ページの通算成績（`viewToggle`・`renderTotal`・`render-practice-standings.ts`）は**一時停止（画面から呼ばない・到達しない）としてコードと試験を残す**。再表示の手順は、運営の成績は `PRACTICE_VIEWS` へ `'standings'` を足す1行、公開の通算成績は `renderPracticeMain` から `viewToggle`・`renderTotal` を呼ぶ |
| 一時停止の扱い（型検査・lint） | 画面から呼ばなくなった非公開の関数（`renderDrum`・`renderOperations`・`viewToggle`・`renderTotal`）には `export` と JSDoc「一時停止中（画面から呼ばない）」を付け、`noUnusedLocals` を通す。既に `export` のもの（`startSwap`・`cancelSwap`・`redoRound`・`commitScore`・`ScoreCommit`・`renderStandings`・`createDrumRoll`・`renderEvents` ほか）は変更しない。使わなくなった引数・入力の項目（`onScore`・`reducedMotion`・`settings`・`route`・`swapMode`）は外す。一時停止中の画面は `SUSPENDED_PRACTICE_VIEWS`（`practice-ui-state.ts`） |
| 役割の変更（admin） | `render-tab-bars.ts`: 「下部タブバー＋上部タブ」→「下部タブバー＋ヘッダー内の切替（`renderModeToggle`。`renderTopTabs` は廃止）。練習の下部タブは3項目」。`render-practice-roster.ts`: 行の展開と `renderEditRow` を廃止し、⚙・✐はモーダルを開くボタンのみ（`aria-haspopup="dialog"`）。`render-practice-member-setting.ts`: 「⚙パネルの中身」→「⚙モーダルの中身（先頭の見出しはモーダルが持つ）」。`render-practice-round.ts`: 組み合わせの表示と、最新のラウンドの名前のタップによる選択（結果入力・作り直し・入れ替えのボタンを呼ばない）。`handler-practice-play.ts`: `pickSwap` が `swapMode` を前提にしない（1回目で選択・同じ名前で解除・別の名前で入れ替え）。`handler-practice-roster.ts`・`handler-practice-settings.ts`: モーダルの開閉（トグル廃止・`closeMemberSettings`）。`handler-practice.ts`・`handlers.ts`: モーダルの閉じる操作（`practice-modal-close`・Esc・外側タップ）と選択の解除。`practice-ui-state.ts`: `PRACTICE_VIEWS` 3値・`SUSPENDED_PRACTICE_VIEWS`・`PracticeModal`・`activePracticeModal`。`icon-button.ts`: `'logout'`・`haspopup?`。`render-admin-app.ts`: ヘッダーを3部品・1段にし、モーダルを描いて `showModal()`。`routing.ts`: `#/events` を既知から外す。`handler-tabs.ts`: 同じタブの再押しで `#/events` から戻る分岐を削除。`main.ts`: `practiceActions` から `onScore` を外す。`screen-memory.ts`: コメントのみ（許可リスト3画面）。`admin.css`: ヘッダー・モーダル・追加フォームの余白・下部タブバーの幅・名前ボタンほか |
| 役割の変更（viewer） | `render-practice-today.ts`: 結果の列と「結果」の行を出さない。`render-practice.ts`: `renderPracticeMain(model)`（`route` を外す）。`routing.ts`: 練習の `#/total` を今日の試合に。`render-app.ts`: `renderPracticeMain(practice)`（呼び出し1行）。取得経路（`supabase-practice-view-reader.ts`・`practice-viewer-service.ts`）・サーバーは変更しない |

### 2. importルール（5章）の確認
- 新規2ファイルは `src/presentation/admin/**` で、許可パス（`application/admin/**`・`domain/**`・`shared/**`・`presentation/admin/**`・`presentation/styles/**`）の範囲に収まる。禁止パス（`infrastructure/**`・`presentation/viewer/**`・`presentation/dev/**`）を import しない。ESLint の `no-restricted-imports`（`eslint.config.js`）の変更は不要。
- `render-practice-modal.ts` → `domain/practice/` の型（`MemberSettingsBook`・`PracticeError`・`PracticeMember`・`PracticeRoster`。値の参照のみ）・`dom.ts`・`gender-buttons.ts`・`practice-messages.ts`・`practice-ui-state.ts`・`render-practice-member-setting.ts`。`handler-practice-modal.ts` → `handler-support.ts`（型）・`handler-practice-roster.ts`（`cancelEditMember`）・`handler-practice-settings.ts`（`closeMemberSettings`）・`practice-ui-state.ts`。modal 系は roster・settings の下流にあり、循環参照はない。`handler-practice-roster.ts`・`handler-practice-settings.ts` は `handler-practice-modal.ts` を import しない。
- 呼ぶ側の import の追加（すべて運営ページ内）: `render-admin-app.ts` → `render-practice-modal.ts`（`renderPracticeModal`）。`handlers.ts` → `render-practice-modal.ts`（`PRACTICE_MODAL_ID`。Esc・外側タップでモーダルを見分ける）と `handler-practice-modal.ts`（`closePracticeModal`）。`handler-practice.ts` → `handler-practice-modal.ts`（`practice-modal-close` の振り分け）。
- 削除する import（呼ばなくなるもの）: `handler-practice.ts` から `cancelSwap`・`redoRound`・`startSwap`、`render-admin-app.ts` から `ScoreCommit`・`renderTopTabs`・`formatClock`、`main.ts` から `commitScore`、`render-practice-roster.ts` から `MemberSettingsBook`。
- layered-architecture.md の依存方向（プレゼンテーション層 → アプリケーション層／ドメイン層）は変わらない。配信物の3バンドル分離（`npm run check:dist`）にも影響しない。

### 3. 件数・その他
- `src/presentation/admin/` は 51 → 53 ファイル（新規2。廃止なし。`main.ts` を含む実数）。関数仕様書の関数件数（23件）は、補助関数のため変わらない。
- 第6章の「`tests/` は `src/` と1対1」の例外は、`render-practice-no-result.browser.test.ts` を例外表の②と同じ扱いとして1件追加した（第6章の「追加（変更WF 202612081900）」の行）。
- 環境変数・外部ライブラリ・ビルド設定・CI の変更はない。

## ログインのチーム選択・QRタブ・運営ヘッダーのパドルの反映（変更WF 202612111000-login-dropdown-qr-tab。doc-sync で差分設計から反映）

> 差分設計の原本は `.aide/specs/pickleball-match-viewer/changes/202612111000-login-dropdown-qr-tab/`（delta-program-structure.md・delta-design-*.md）に履歴として残す。1〜11章の本文は本変更を反映済み。実ファイルは `src/`・`tests/`・`supabase/` で存在を確認した。

### 1. 追加・変更の一覧（ファイル単位）

| 区分 | 内容 |
|---|---|
| 新規（src） | `src/domain/ports/team-choice-reader.ts`・`src/infrastructure/supabase/supabase-team-choice-reader.ts`・`src/application/admin/team-choice-service.ts`・`src/presentation/admin/` の `handler-login.ts`・`paddle-icon.ts`・`paddle-icon.svg`・`paddle-tap-counter.ts`（7ファイル。削除・移動・改名はなし） |
| 新規（supabase） | `supabase/migrations/20261211100000_list_team_choices.sql`（12本目。追加のみ）・`supabase/tests/database/14_team_choices.test.sql` |
| 新規（tests） | `tests/application/admin/team-choice-service.test.ts`・`tests/infrastructure/supabase/supabase-team-choice-reader.test.ts`・`tests/presentation/admin/` の `handler-login.browser.test.ts`・`paddle-icon.browser.test.ts`・`paddle-tap-counter.test.ts`・`paddle-parity.test.ts`・`court-count-default.browser.test.ts`・`render-practice-share.browser.test.ts`・`tests/support/in-memory-team-choice-reader.ts` |
| 役割の変更（admin） | `login-state.ts`: チームID入力→チーム選択（`resolveSelectedTeamId`）。`render-login.ts`: チームの一覧から選ぶ。`render-admin-app.ts`: ヘッダーにパドルを加えた4部品。`render-share.ts`: `renderShareSections`（交流戦と練習の「QR」が共用）。`render-tab-bars.ts`・`practice-ui-state.ts`: 練習の下部タブが4項目（「QR」を含む）。`render-practice-play.ts`・`handler-practice-play.ts`: コート数の初期値を3に固定。`handlers.ts`・`handler-actions.ts`・`handler-dispatch.ts`・`handler-support.ts`・`screen-memory.ts`・`ui-state.ts`・`main.ts`: 上記の配線。`admin.css`: パドル・幅320px以下のヘッダー・チーム選択の書式 |
| 変更（scripts） | `scripts/smoke-prod-rpc.mjs`: 手順11（`list_team_choices` の確認）を追加。`scripts/lib/dist-check.mjs`: 公開ページの配信物に `list_team_choices`・`supabase-team-choice-reader`・`team-choice-service` を含めない検査を追加 |
| 変更（docs） | `docs/operations-checklist.md`: ログイン方法の記述 |

### 2. importルール（5章）の確認

- `presentation/admin/*` → `application/admin/team-choice-service`（既存の「presentation → application」の範囲内）。`presentation/admin/main.ts` → `infrastructure/supabase/supabase-team-choice-reader`（コンポジションルートは具象を組み立てる）。
- `application/admin/team-choice-service` → `domain/ports/team-choice-reader`・`domain/ports/event-change-notifier`（型 `Unsubscribe`）・`domain/team/team`・`shared/logger`。`infrastructure/supabase/supabase-team-choice-reader` → `domain/ports/team-choice-reader`・`domain/team/*`・`domain/errors/data-access-error`・同フォルダの `json-reader`・`read-query`・`supabase-error-translator`。
- `presentation/admin/paddle-*` は公開側の複製（ページ間 import 禁止のため）。同一性は `tests/presentation/admin/paddle-parity.test.ts` が固定する。
- 5.3 の禁止の規則は変更なし（`eslint.config.js` も変更なし）。既存の記載漏れだった `application/dev` → `application/admin/pin-format` の例外を5.2・5.3 に書き足した。

### 3. 件数・その他

- `src/presentation/admin/` は 53 → 57 ファイル（新規4。廃止なし。`main.ts` を含む実数）。
- `supabase/migrations/` は 11 → 12 本、`supabase/tests/database/` は 12 → 13 ファイル。
- 第6章の「`tests/` は `src/` と1対1」の例外は、`paddle-parity.test.ts`・`court-count-default.browser.test.ts`・`render-practice-share.browser.test.ts` の3件を追加した。
- 環境変数・外部ライブラリ・ビルド設定・CI の変更はない。
