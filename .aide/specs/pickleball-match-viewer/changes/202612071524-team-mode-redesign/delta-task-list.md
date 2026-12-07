# 差分タスクリスト
> 差分設計: [delta-design.md](./delta-design.md)（＋分割10件）・[delta-program-structure.md](./delta-program-structure.md)。変更WF 202612071524-team-mode-redesign。タスク ID は T-XXX（前回 WF の D-XXX と衝突しない）。
> 作成方法の注記（違反として自己申告）: サブエージェントを起動できないため、実行者が change-task-planner-prompt.md と impl-task-planning の手順を代行した。依存関係・Wave・網羅性・同一ファイル競合は生成スクリプト（Temp の s8-gen.mjs）で機械的に検査した。
> 粒度の注記: 依頼により「1タスク＝1ファイル〜数ファイル」とした。impl-task-planning の「1サブタスク＝1ファイル＝1 public メソッド」には従っていない（サブタスク分割なし。工程チェック表の行キーは親タスク ID）。同一ファイルを変更するタスクは依存関係で逐次にした（マイグレーション1本は節ごとに t030〜t035 の鎖）。
> 実装の方針: タスクは Wave 順に（依存先が完了したものから、1 Wave 最大6タスク）実行する。DB 試験（pgTAP・統合・リハーサル）はローカルに Docker がないため、ブランチへの push 後に CI の db-test ジョブで実施する。マイグレーション（T-024〜T-029）と CI の db-test（T-030）は早い Wave に置いた。

## 推奨する実装順（フェーズ）
| 順 | 内容 | 主なタスク |
|---|---|---|
| (1) | ドメインの値オブジェクトと型 | T-001・T-002・T-003・T-004・T-005・T-006・T-007・T-008・T-009・T-010・T-011・T-012・T-013・T-014・T-015・T-016・T-017・T-018・T-019・T-020・T-021・T-022・T-023 |
| (2) | マイグレーション1本・pgTAP・リハーサル・CI の db-test | T-024・T-025・T-026・T-027・T-028・T-029・T-030・T-031・T-032・T-033・T-034・T-035・T-036・T-037・T-038・T-039・T-040・T-041・T-042・T-043・T-044 |
| (3) | infrastructure | T-080・T-081・T-082・T-083・T-084・T-085・T-086・T-087・T-088・T-089・T-090・T-091・T-092・T-093・T-094・T-095・T-096 |
| (4) | application | T-050・T-051・T-052・T-053・T-054・T-055・T-056・T-057・T-058・T-059・T-060・T-061・T-062・T-063・T-064・T-065・T-066・T-067・T-068・T-069・T-070・T-071・T-072・T-073・T-074・T-075・T-076・T-077・T-078・T-079 |
| (5) | presentation（運営・閲覧・開発者） | T-097・T-098・T-099・T-100・T-101・T-102・T-103・T-104・T-105・T-106・T-107・T-108・T-109・T-110・T-111・T-112・T-113・T-114・T-115・T-116・T-117・T-118・T-119・T-120・T-121・T-122・T-123・T-124・T-125・T-126・T-127・T-128・T-129・T-130・T-131・T-132・T-133・T-134 |
| (6) | scripts・check:dist・CI・文書 | T-045・T-046・T-047・T-048・T-049（CI は (2) で先行） |
| (7) | 既存試験の更新・削除、統合・ブラウザ試験 | T-135・T-136・T-137・T-138・T-139・T-140・T-141・T-142・T-143 |
> 実際の実行順は下の Wave 構成表（依存関係と、最も長い依存の連鎖を優先した割り付け）に従う。(1)〜(7) は層の目安で、依存先が完了していれば前倒しで実行する（マイグレーション・CI・pgTAP は早い Wave）。

## Wave 構成表
| Wave | タスク（最大6） |
|---|---|
| W1 | T-024 マイグレーション 節A〜E（前提検査・teams・private表・既存データ移行・private関数）<br>T-032 hash-pin.mjs・print-set-dev-pin-sql.mjs（bcryptjs の追加。package.json）<br>T-001 ReservedTeamIds（予約語34語）<br>T-009 PracticeError にコード追加・削除<br>T-006 PlayDate（JSTの日付）<br>T-007 PracticeRoundNumber |
| W2 | T-025 マイグレーション 節F・G（読み取り・ログインRPC・運営RPC・admin_set_mode）<br>T-030 CI deploy.yml: db-test ジョブ・workflow_dispatch・deploy の needs<br>T-034 pgTAP 10_teams_and_migration（新規）<br>T-044 予約語の一致検証（DBのCHECKとReservedTeamIds）<br>T-002 TeamId・TeamIdError（形式検査）<br>T-008 Participation（参加状態） |
| W3 | T-026 マイグレーション 節H（開発者RPC）<br>T-031 run-db-tests.mjs（pgtap拡張の作成・一覧）・verify-db-concurrency.mjs の追従<br>T-035 pgTAP 11_token_and_team_scope（新規）<br>T-040 pgTAP 03_rpc_read の更新（get_snapshot・get_team）<br>T-041 pgTAP 04・05 の更新（p_token・チーム分離）<br>T-042 pgTAP 06〜08 の更新（p_token・削除した4RPCの除去） |
| W4 | T-027 マイグレーション 節I（練習v2のテーブル・旧物の削除）<br>T-036 pgTAP 12_dev_rpc（新規）<br>T-039 pgTAP 02_pin_and_lock の書き換え（チームPIN・開発者PIN・トークン）<br>T-010 MatchResult（0〜30の結果）<br>T-012 MemberId（uuid文字列に変更）<br>T-003 TeamDisplayName |
| W5 | T-028 マイグレーション 節J（練習RPC・get_practice_view・practice_get_state）<br>T-004 Team・DisplayMode<br>T-011 ScoreValue・MatchScore・ScoredMatchRecord の変更<br>T-013 PracticeMember（参加状態）<br>T-014 MemberSettings（参加者だけ・固定ペア相手の不参加）<br>T-016 PracticeMatch・PracticeRound（日付・番号・結果） |
| W6 | T-029 マイグレーション 節K（末尾検査）・権限の最終確認<br>T-037 pgTAP 13_practice_v2（新規）<br>T-045 dist-check.mjs・check-dist.mjs（3エントリ・禁止語・ソースマップ・照合試験）<br>T-050 ポート AdminLogin・AdminToken・AdminTokenStore（型）<br>T-015 PracticeRoster（参加者の絞り込み・一括）<br>T-018 PracticeStandings（結果ありだけ・引き分け） |
| W7 | T-033 rehearse-migration.mjs・prod-like-seed.sql（移行リハーサル）<br>T-038 pgTAP 01_rls_and_grants の更新<br>T-043 pgTAP 09_rpc_practice_sessions の削除<br>T-047 smoke-prod-rpc.mjs・snapshot-prod-before.mjs・backup-prod-json.mjs<br>T-051 ポート AdminCommandGateway（トークン化・login/logout/setMode）<br>T-017 RoundPlan の追従 |
| W8 | T-052 AdminOperationError（TokenRejected）<br>T-020 PracticeRecord（集約）<br>T-072 ポート TeamStore（型）<br>T-073 ParticipantNameStore・ParticipantSelection（teamId付き）<br>T-022 ポート PracticeViewReader・TeamReader（型）<br>T-103 DrumRollModel（純粋ロジック） |
| W9 | T-053 AdminSession・AdminSessionModel（login(teamId, pin)・requireToken）<br>T-063 運営のポートの型 PracticeChange・SyncState・PracticeState<br>T-074 TeamResolver<br>T-023 ポート EventRepository・MatchTableRepository・EventChangeNotifier（team引数）<br>T-021 PairingContextBuilder の入力差し替え<br>T-104 DrumRoll（DOM・入力・確定） |
| W10 | T-054 AuthorizedCommandExecutor（トークン・TOKEN_INVALID）<br>T-064 運営のポート PracticeCommandGateway・PracticeQueueStore・PracticeStateReader・ConnectivityMonitor<br>T-065 PracticeChangeFactory（操作→PracticeChange）<br>T-066 PracticeProgress<br>T-075 ViewerSyncService（モード分岐・viewStateOf・ポーリング）<br>T-101 運営 gender-buttons.ts |
| W11 | T-067 PracticeSyncService（キュー・畳み込み・再送・Rejected）<br>T-055 ModeService<br>T-102 運営 participation-toggle.ts<br>T-077 ポート DevGateway・DevOperationError（型）<br>T-076 PracticeViewerService・Model（今日の試合・通算）<br>T-118 PaddleTapCounter |
| W12 | T-068 PracticeWorkspace・Model（apply・reload・refreshProgress）<br>T-097 運営 routing.ts・ui-state.ts・login-state.ts（モード・entry・ログイン）<br>T-109 運営 記録全消去の確認（render-practice-clear-confirm.ts）<br>T-078 DevSession<br>T-121 閲覧 render-practice-today.ts<br>T-019 RosterCsvParser の追従（取込は不参加から） |
| W13 | T-069 PracticeRoundService（createNextRound(courtCount)）<br>T-100 運営 render-save-status.ts・practice-messages.ts・practice-ui-state.ts<br>T-099 運営 render-mode-select.ts<br>T-080 PracticeRowMapper<br>T-088 PracticeRpcSerializer・PracticeRpcResultMapper<br>T-119 閲覧 paddle-icon.ts・paddle-icon.svg |
| W14 | T-105 運営 名簿の画面（render-practice-roster.ts・handler-practice-roster.ts）<br>T-106 運営 試合の画面（render-practice-play.ts・render-practice-round.ts・handler-practice-play.ts）<br>T-107 運営 対戦設定の画面（render-practice-settings.ts・handler-practice-settings.ts）<br>T-108 運営 成績の画面（render-practice-standings.ts）<br>T-005 ShareLinkBuilder（共用の共有URL）<br>T-070 PracticeRosterImportService（importMembers） |
| W15 | T-110 運営 練習の振り分け（render-practice.ts・handler-practice.ts）<br>T-079 TeamAdminService<br>T-086 SupabaseAdminCommandGateway・AdminRpcResultMapper（p_token・login/logout/setMode）<br>T-117 閲覧 routing.ts・dom.ts・view-text.ts<br>T-120 閲覧 render-team-error.ts・render-unpublished.ts・render-state.ts<br>T-081 SupabaseTeamReader |
| W16 | T-082 SupabasePracticeViewReader<br>T-087 LocalStorageAdminTokenStore・LegacyStorageCleaner（運営）<br>T-089 SupabasePracticeCommandGateway<br>T-093 LocalStorageTeamStore・LegacyStorageCleaner（閲覧）<br>T-111 運営 render-admin-app.ts（ヘッダー・モード切替・タブ5つ）<br>T-122 閲覧 練習の画面（render-practice.ts・render-practice-standings.ts・practice-view-text.ts・handler-practice.ts） |
| W17 | T-048 eslint.config.js（dev層・importルール）<br>T-062 UndoRegistry（ログアウト・別チームログインで clear）<br>T-071 PracticeServices（組み立て）<br>T-083 SupabaseEventRepository（team引数）<br>T-084 SupabaseMatchTableRepository・SnapshotMapper<br>T-085 SupabaseEventChangeNotifier（チーム別購読） |
| W18 | T-090 LocalStoragePracticeQueueStore<br>T-092 SupabasePracticeStateReader<br>T-094 LocalStorageNameStore（v2キー）<br>T-127 開発者 dev-ui-state.ts・messages.ts<br>T-135 tests/support 統合試験の準備（integration-seed・integration-seeder・admin-integration）<br>T-091 BrowserConnectivityMonitor |
| W19 | T-095 DevRpcSerializer・DevRpcResultMapper<br>T-112 運営 handlers.ts・handler-dispatch.ts・handler-actions.ts・handler-forms.ts<br>T-113 運営 render-share.ts・share-url.ts<br>T-123 閲覧 render-app.ts・handlers.ts（タブ廃止・ヘッダー・モード別）<br>T-128 開発者 render-login.ts<br>T-129 開発者 render-teams.ts |
| W20 | T-130 開発者 render-dialogs.ts<br>T-131 開発者 render-qr-code.ts<br>T-140 統合試験: 2チーム分離・トークン失効・モード切替の公開反映<br>T-096 SupabaseDevGateway<br>T-141 統合試験: 練習の自動保存・再送・公開反映<br>T-114 運営 main.ts（起動順・後始末の束ね） |
| W21 | T-124 閲覧 main.ts（起動順・チーム決定）<br>T-046 check-secret-leak.mjs（リリース前の混入検査。CI非対象）<br>T-056 AdminWorkspace・Model・Fetch（start(team)・mode）<br>T-132 開発者 handlers.ts<br>T-116 運営の廃止ファイル削除（render-practice-score・sessions・handler-practice-remote・render-practice-dialog ほか）<br>T-136 tests/support 練習の試験用部品（practice-builders・practice-handler-kit・practice-services-kit） |
| W22 | T-126 閲覧の廃止ファイル削除（render-practice-list.ts・render-practice-detail.ts）<br>T-057 EventAdminService（team引数）<br>T-058 MatchTableEditService<br>T-059 MatchTableImportService<br>T-060 RoundSwitchService<br>T-061 Undo の restore 操作4種（ゲートウェイ署名追従） |
| W23 | T-098 運営 render-login.ts・messages.ts<br>T-133 開発者 main.ts・dev/index.html<br>T-138 廃止した練習会の型・ポート・実装の削除と試験の削除（domain・application・infrastructure）<br>T-115 admin.css（追加のみ）<br>T-125 viewer.css（追加のみ）<br>T-137 tests/support 管理側の試験用部品（admin-handler-kit・admin-service-kit） |
| W24 | T-049 文書（release-team-cutover.md・operations-checklist.md・README.md・.env.example）<br>T-134 vite.config.ts（dev エントリの追加）<br>T-139 tests/support の旧部品削除（in-memory-practice-session-*・recording-practice-upload-gateway）<br>T-142 ブラウザ試験: 練習の一連の流れ・全画面のテーマ・コントラスト<br>T-143 開発者ページ・パドルのブラウザ試験（10回タップ→dev/→ログイン） |

## 依存関係グラフ
```mermaid
graph TD
  T001["T-001 ReservedTeamIds予"]
  T002["T-002 TeamId・TeamIdErr"]
  T003["T-003 TeamDisplayName"]
  T004["T-004 Team・DisplayMode"]
  T005["T-005 ShareLinkBuilder"]
  T006["T-006 PlayDateJSTの日付"]
  T007["T-007 PracticeRoundNum"]
  T008["T-008 Participation参加状"]
  T009["T-009 PracticeError にコ"]
  T010["T-010 MatchResult0〜30の"]
  T011["T-011 ScoreValue・Match"]
  T012["T-012 MemberIduuid文字列に"]
  T013["T-013 PracticeMember参加"]
  T014["T-014 MemberSettings参加"]
  T015["T-015 PracticeRoster参加"]
  T016["T-016 PracticeMatch・Pr"]
  T017["T-017 RoundPlan の追従"]
  T018["T-018 PracticeStanding"]
  T019["T-019 RosterCsvParser "]
  T020["T-020 PracticeRecord集約"]
  T021["T-021 PairingContextBu"]
  T022["T-022 ポート PracticeView"]
  T023["T-023 ポート EventReposit"]
  T024["T-024 マイグレーション 節A〜E前提検"]
  T025["T-025 マイグレーション 節F・G読み取"]
  T026["T-026 マイグレーション 節H開発者RP"]
  T027["T-027 マイグレーション 節I練習v2の"]
  T028["T-028 マイグレーション 節J練習RPC"]
  T029["T-029 マイグレーション 節K末尾検査・"]
  T030["T-030 CI deploy.yml: d"]
  T031["T-031 run-db-tests.mjs"]
  T032["T-032 hash-pin.mjs・pri"]
  T033["T-033 rehearse-migrati"]
  T034["T-034 pgTAP 10_teams_a"]
  T035["T-035 pgTAP 11_token_a"]
  T036["T-036 pgTAP 12_dev_rpc"]
  T037["T-037 pgTAP 13_practic"]
  T038["T-038 pgTAP 01_rls_and"]
  T039["T-039 pgTAP 02_pin_and"]
  T040["T-040 pgTAP 03_rpc_rea"]
  T041["T-041 pgTAP 04・05 の更新p"]
  T042["T-042 pgTAP 06〜08 の更新p"]
  T043["T-043 pgTAP 09_rpc_pra"]
  T044["T-044 予約語の一致検証DBのCHECK"]
  T045["T-045 dist-check.mjs・c"]
  T046["T-046 check-secret-lea"]
  T047["T-047 smoke-prod-rpc.m"]
  T048["T-048 eslint.config.js"]
  T049["T-049 文書release-team-c"]
  T050["T-050 ポート AdminLogin・A"]
  T051["T-051 ポート AdminCommand"]
  T052["T-052 AdminOperationEr"]
  T053["T-053 AdminSession・Adm"]
  T054["T-054 AuthorizedComman"]
  T055["T-055 ModeService"]
  T056["T-056 AdminWorkspace・M"]
  T057["T-057 EventAdminServic"]
  T058["T-058 MatchTableEditSe"]
  T059["T-059 MatchTableImport"]
  T060["T-060 RoundSwitchServi"]
  T061["T-061 Undo の restore 操"]
  T062["T-062 UndoRegistryログアウ"]
  T063["T-063 運営のポートの型 Practic"]
  T064["T-064 運営のポート PracticeC"]
  T065["T-065 PracticeChangeFa"]
  T066["T-066 PracticeProgress"]
  T067["T-067 PracticeSyncServ"]
  T068["T-068 PracticeWorkspac"]
  T069["T-069 PracticeRoundSer"]
  T070["T-070 PracticeRosterIm"]
  T071["T-071 PracticeServices"]
  T072["T-072 ポート TeamStore型"]
  T073["T-073 ParticipantNameS"]
  T074["T-074 TeamResolver"]
  T075["T-075 ViewerSyncServic"]
  T076["T-076 PracticeViewerSe"]
  T077["T-077 ポート DevGateway・D"]
  T078["T-078 DevSession"]
  T079["T-079 TeamAdminService"]
  T080["T-080 PracticeRowMappe"]
  T081["T-081 SupabaseTeamRead"]
  T082["T-082 SupabasePractice"]
  T083["T-083 SupabaseEventRep"]
  T084["T-084 SupabaseMatchTab"]
  T085["T-085 SupabaseEventCha"]
  T086["T-086 SupabaseAdminCom"]
  T087["T-087 LocalStorageAdmi"]
  T088["T-088 PracticeRpcSeria"]
  T089["T-089 SupabasePractice"]
  T090["T-090 LocalStoragePrac"]
  T091["T-091 BrowserConnectiv"]
  T092["T-092 SupabasePractice"]
  T093["T-093 LocalStorageTeam"]
  T094["T-094 LocalStorageName"]
  T095["T-095 DevRpcSerializer"]
  T096["T-096 SupabaseDevGatew"]
  T097["T-097 運営 routing.ts・ui"]
  T098["T-098 運営 render-login."]
  T099["T-099 運営 render-mode-s"]
  T100["T-100 運営 render-save-s"]
  T101["T-101 運営 gender-button"]
  T102["T-102 運営 participation"]
  T103["T-103 DrumRollModel純粋ロ"]
  T104["T-104 DrumRollDOM・入力・確"]
  T105["T-105 運営 名簿の画面render-p"]
  T106["T-106 運営 試合の画面render-p"]
  T107["T-107 運営 対戦設定の画面render"]
  T108["T-108 運営 成績の画面render-p"]
  T109["T-109 運営 記録全消去の確認rende"]
  T110["T-110 運営 練習の振り分けrender"]
  T111["T-111 運営 render-admin-"]
  T112["T-112 運営 handlers.ts・h"]
  T113["T-113 運営 render-share."]
  T114["T-114 運営 main.ts起動順・後始"]
  T115["T-115 admin.css追加のみ"]
  T116["T-116 運営の廃止ファイル削除rende"]
  T117["T-117 閲覧 routing.ts・do"]
  T118["T-118 PaddleTapCounter"]
  T119["T-119 閲覧 paddle-icon.t"]
  T120["T-120 閲覧 render-team-e"]
  T121["T-121 閲覧 render-practi"]
  T122["T-122 閲覧 練習の画面render-p"]
  T123["T-123 閲覧 render-app.ts"]
  T124["T-124 閲覧 main.ts起動順・チー"]
  T125["T-125 viewer.css追加のみ"]
  T126["T-126 閲覧の廃止ファイル削除rende"]
  T127["T-127 開発者 dev-ui-state"]
  T128["T-128 開発者 render-login"]
  T129["T-129 開発者 render-teams"]
  T130["T-130 開発者 render-dialo"]
  T131["T-131 開発者 render-qr-co"]
  T132["T-132 開発者 handlers.ts"]
  T133["T-133 開発者 main.ts・dev/"]
  T134["T-134 vite.config.tsde"]
  T135["T-135 tests/support 統合"]
  T136["T-136 tests/support 練習"]
  T137["T-137 tests/support 管理"]
  T138["T-138 廃止した練習会の型・ポート・実装"]
  T139["T-139 tests/support の旧"]
  T140["T-140 統合試験: 2チーム分離・トーク"]
  T141["T-141 統合試験: 練習の自動保存・再送"]
  T142["T-142 ブラウザ試験: 練習の一連の流れ"]
  T143["T-143 開発者ページ・パドルのブラウザ試"]
  T001 --> T002
  T002 --> T003
  T002 --> T004
  T003 --> T004
  T002 --> T005
  T009 --> T010
  T010 --> T011
  T008 --> T013
  T012 --> T013
  T012 --> T014
  T013 --> T015
  T014 --> T015
  T012 --> T016
  T010 --> T016
  T006 --> T016
  T007 --> T016
  T012 --> T017
  T011 --> T018
  T016 --> T018
  T013 --> T019
  T015 --> T020
  T016 --> T020
  T018 --> T020
  T017 --> T020
  T006 --> T020
  T007 --> T020
  T010 --> T020
  T009 --> T020
  T020 --> T021
  T004 --> T022
  T018 --> T022
  T002 --> T023
  T024 --> T025
  T025 --> T026
  T026 --> T027
  T027 --> T028
  T028 --> T029
  T024 --> T030
  T025 --> T031
  T029 --> T033
  T032 --> T033
  T030 --> T033
  T024 --> T034
  T025 --> T035
  T026 --> T036
  T032 --> T036
  T028 --> T037
  T029 --> T038
  T026 --> T039
  T025 --> T040
  T025 --> T041
  T025 --> T042
  T037 --> T043
  T001 --> T044
  T024 --> T044
  T028 --> T045
  T032 --> T046
  T029 --> T047
  T047 --> T049
  T002 --> T050
  T050 --> T051
  T004 --> T051
  T050 --> T053
  T051 --> T053
  T052 --> T053
  T053 --> T054
  T054 --> T055
  T023 --> T056
  T054 --> T056
  T056 --> T057
  T056 --> T058
  T056 --> T059
  T056 --> T060
  T054 --> T061
  T054 --> T062
  T020 --> T063
  T063 --> T064
  T050 --> T064
  T063 --> T065
  T020 --> T065
  T018 --> T066
  T063 --> T066
  T064 --> T067
  T054 --> T067
  T065 --> T068
  T066 --> T068
  T067 --> T068
  T064 --> T068
  T068 --> T069
  T021 --> T069
  T068 --> T070
  T019 --> T070
  T069 --> T071
  T070 --> T071
  T002 --> T072
  T002 --> T073
  T072 --> T074
  T022 --> T074
  T073 --> T074
  T022 --> T075
  T023 --> T075
  T074 --> T075
  T022 --> T076
  T075 --> T076
  T002 --> T077
  T077 --> T078
  T077 --> T079
  T078 --> T079
  T005 --> T079
  T003 --> T079
  T020 --> T080
  T018 --> T080
  T022 --> T080
  T022 --> T081
  T004 --> T081
  T025 --> T081
  T080 --> T082
  T028 --> T082
  T023 --> T083
  T025 --> T083
  T023 --> T084
  T025 --> T084
  T023 --> T085
  T051 --> T086
  T025 --> T086
  T050 --> T087
  T064 --> T088
  T028 --> T088
  T088 --> T089
  T064 --> T089
  T064 --> T090
  T064 --> T091
  T080 --> T092
  T064 --> T092
  T028 --> T092
  T072 --> T093
  T073 --> T094
  T077 --> T095
  T026 --> T095
  T095 --> T096
  T053 --> T097
  T055 --> T097
  T097 --> T098
  T097 --> T099
  T067 --> T100
  T068 --> T100
  T012 --> T101
  T013 --> T102
  T103 --> T104
  T101 --> T105
  T102 --> T105
  T068 --> T105
  T100 --> T105
  T104 --> T106
  T069 --> T106
  T100 --> T106
  T068 --> T107
  T100 --> T107
  T066 --> T108
  T100 --> T108
  T067 --> T109
  T105 --> T110
  T106 --> T110
  T107 --> T110
  T108 --> T110
  T109 --> T110
  T100 --> T110
  T097 --> T111
  T099 --> T111
  T110 --> T111
  T097 --> T112
  T111 --> T112
  T110 --> T112
  T005 --> T113
  T071 --> T114
  T086 --> T114
  T087 --> T114
  T088 --> T114
  T089 --> T114
  T090 --> T114
  T091 --> T114
  T092 --> T114
  T111 --> T114
  T112 --> T114
  T113 --> T114
  T055 --> T114
  T062 --> T114
  T104 --> T115
  T100 --> T115
  T101 --> T115
  T102 --> T115
  T111 --> T116
  T110 --> T116
  T114 --> T116
  T075 --> T117
  T118 --> T119
  T075 --> T120
  T076 --> T121
  T076 --> T122
  T121 --> T122
  T117 --> T123
  T119 --> T123
  T120 --> T123
  T122 --> T123
  T123 --> T124
  T093 --> T124
  T094 --> T124
  T081 --> T124
  T082 --> T124
  T083 --> T124
  T084 --> T124
  T085 --> T124
  T119 --> T125
  T121 --> T125
  T122 --> T126
  T124 --> T126
  T079 --> T127
  T127 --> T128
  T078 --> T128
  T127 --> T129
  T127 --> T130
  T079 --> T130
  T005 --> T131
  T128 --> T132
  T129 --> T132
  T130 --> T132
  T131 --> T132
  T132 --> T133
  T096 --> T133
  T133 --> T134
  T025 --> T135
  T071 --> T136
  T020 --> T136
  T112 --> T137
  T054 --> T137
  T114 --> T138
  T124 --> T138
  T071 --> T138
  T080 --> T138
  T075 --> T138
  T076 --> T138
  T116 --> T138
  T126 --> T138
  T138 --> T139
  T136 --> T139
  T135 --> T140
  T086 --> T140
  T075 --> T140
  T083 --> T140
  T135 --> T141
  T089 --> T141
  T092 --> T141
  T082 --> T141
  T067 --> T141
  T111 --> T142
  T123 --> T142
  T133 --> T142
  T133 --> T143
  T124 --> T143
```
実行リンク（矢印の左が完了したら右を開始）:
- T-001 → T-002, T-044
- T-002 → T-003, T-004, T-005, T-023, T-050, T-072, T-073, T-077
- T-003 → T-004, T-079
- T-004 → T-022, T-051, T-081
- T-005 → T-079, T-113, T-131
- T-006 → T-016, T-020
- T-007 → T-016, T-020
- T-008 → T-013
- T-009 → T-010, T-020
- T-010 → T-011, T-016, T-020
- T-011 → T-018
- T-012 → T-013, T-014, T-016, T-017, T-101
- T-013 → T-015, T-019, T-102
- T-014 → T-015
- T-015 → T-020
- T-016 → T-018, T-020
- T-017 → T-020
- T-018 → T-020, T-022, T-066, T-080
- T-019 → T-070
- T-020 → T-021, T-063, T-065, T-080, T-136
- T-021 → T-069
- T-022 → T-074, T-075, T-076, T-080, T-081
- T-023 → T-056, T-075, T-083, T-084, T-085
- T-024 → T-025, T-030, T-034, T-044
- T-025 → T-026, T-031, T-035, T-040, T-041, T-042, T-081, T-083, T-084, T-086, T-135
- T-026 → T-027, T-036, T-039, T-095
- T-027 → T-028
- T-028 → T-029, T-037, T-045, T-082, T-088, T-092
- T-029 → T-033, T-038, T-047
- T-030 → T-033
- T-032 → T-033, T-036, T-046
- T-037 → T-043
- T-047 → T-049
- T-050 → T-051, T-053, T-064, T-087
- T-051 → T-053, T-086
- T-052 → T-053
- T-053 → T-054, T-097
- T-054 → T-055, T-056, T-061, T-062, T-067, T-137
- T-055 → T-097, T-114
- T-056 → T-057, T-058, T-059, T-060
- T-062 → T-114
- T-063 → T-064, T-065, T-066
- T-064 → T-067, T-068, T-088, T-089, T-090, T-091, T-092
- T-065 → T-068
- T-066 → T-068, T-108
- T-067 → T-068, T-100, T-109, T-141
- T-068 → T-069, T-070, T-100, T-105, T-107
- T-069 → T-071, T-106
- T-070 → T-071
- T-071 → T-114, T-136, T-138
- T-072 → T-074, T-093
- T-073 → T-074, T-094
- T-074 → T-075
- T-075 → T-076, T-117, T-120, T-138, T-140
- T-076 → T-121, T-122, T-138
- T-077 → T-078, T-079, T-095
- T-078 → T-079, T-128
- T-079 → T-127, T-130
- T-080 → T-082, T-092, T-138
- T-081 → T-124
- T-082 → T-124, T-141
- T-083 → T-124, T-140
- T-084 → T-124
- T-085 → T-124
- T-086 → T-114, T-140
- T-087 → T-114
- T-088 → T-089, T-114
- T-089 → T-114, T-141
- T-090 → T-114
- T-091 → T-114
- T-092 → T-114, T-141
- T-093 → T-124
- T-094 → T-124
- T-095 → T-096
- T-096 → T-133
- T-097 → T-098, T-099, T-111, T-112
- T-099 → T-111
- T-100 → T-105, T-106, T-107, T-108, T-110, T-115
- T-101 → T-105, T-115
- T-102 → T-105, T-115
- T-103 → T-104
- T-104 → T-106, T-115
- T-105 → T-110
- T-106 → T-110
- T-107 → T-110
- T-108 → T-110
- T-109 → T-110
- T-110 → T-111, T-112, T-116
- T-111 → T-112, T-114, T-116, T-142
- T-112 → T-114, T-137
- T-113 → T-114
- T-114 → T-116, T-138
- T-116 → T-138
- T-117 → T-123
- T-118 → T-119
- T-119 → T-123, T-125
- T-120 → T-123
- T-121 → T-122, T-125
- T-122 → T-123, T-126
- T-123 → T-124, T-142
- T-124 → T-126, T-138, T-143
- T-126 → T-138
- T-127 → T-128, T-129, T-130
- T-128 → T-132
- T-129 → T-132
- T-130 → T-132
- T-131 → T-132
- T-132 → T-133
- T-133 → T-134, T-142, T-143
- T-135 → T-140, T-141
- T-136 → T-139
- T-138 → T-139
- 依存先のないタスク（並列スタート）: T-001, T-006, T-007, T-008, T-009, T-012, T-024, T-032, T-048, T-052, T-103, T-118

## タスク一覧

### タスク T-001: ReservedTeamIds（予約語34語）
- 種別: 新規
- 対象ファイル: src/domain/team/reserved-team-ids.ts
- テストファイル: tests/domain/team/reserved-team-ids.test.ts
- 依存先: なし
- 設計参照: delta-design-team-auth.md 1章
- 試験: 単体
- 対応 AC: AC-108
- Wave: W1
- 状態: ✅ 完了（2026-12-07。Wave 1。s10w1。reserved-team-ids 試験 PASS（34語の全件・境界））

### タスク T-002: TeamId・TeamIdError（形式検査）
- 種別: 新規
- 対象ファイル: src/domain/team/team-id.ts、src/domain/team/team-errors.ts
- テストファイル: tests/domain/team/team-id.test.ts、tests/domain/team/team-errors.test.ts
- 依存先: T-001
- 設計参照: delta-design-team-auth.md 1章
- 試験: 単体
- 対応 AC: AC-001・AC-106・AC-107・AC-109
- Wave: W2
- 状態: ✅ 完了（2026-12-07。Wave 2。s10w1。team-id・team-errors 試験 PASS）

### タスク T-003: TeamDisplayName
- 種別: 新規
- 対象ファイル: src/domain/team/team-display-name.ts
- テストファイル: tests/domain/team/team-display-name.test.ts
- 依存先: T-002
- 設計参照: delta-design-team-auth.md 1章
- 試験: 単体
- 対応 AC: AC-110
- Wave: W4
- 状態: ✅ 完了（2026-12-07。Wave 4。s10p2。team-display-name 試験 PASS（境界・trim・サロゲートペア））

### タスク T-004: Team・DisplayMode
- 種別: 新規
- 対象ファイル: src/domain/team/team.ts、src/domain/team/display-mode.ts
- テストファイル: tests/domain/team/team.test.ts、tests/domain/team/display-mode.test.ts
- 依存先: T-002, T-003
- 設計参照: delta-design-team-auth.md 1章
- 試験: 単体
- 対応 AC: AC-109・AC-123・AC-124
- Wave: W5
- 状態: ✅ 完了（2026-12-07。Wave 5。s10p2。team・display-mode 試験 PASS）

### タスク T-005: ShareLinkBuilder（共用の共有URL）
- 種別: 新規
- 対象ファイル: src/domain/team/share-link-builder.ts
- テストファイル: tests/domain/team/share-link-builder.test.ts
- 依存先: T-002
- 設計参照: delta-design-team-auth.md 1章
- 試験: 単体
- 対応 AC: AC-012・AC-091・AC-094・AC-095
- Wave: W14
- 状態: ✅ 完了（2026-12-07。Wave 14。s10p2。依存 T-002 完了済みのため前倒し。share-link-builder 試験 PASS）

### タスク T-006: PlayDate（JSTの日付）
- 種別: 新規
- 対象ファイル: src/domain/practice/play-date.ts
- テストファイル: tests/domain/practice/play-date.test.ts
- 依存先: なし
- 設計参照: delta-design-practice-v2.md 1.2
- 試験: 単体
- 対応 AC: AC-046・AC-131・AC-141
- Wave: W1
- 状態: ✅ 完了（2026-12-07。Wave 1。s10w1。play-date 試験 PASS（JST 境界・うるう日））

### タスク T-007: PracticeRoundNumber
- 種別: 新規
- 対象ファイル: src/domain/practice/practice-round-number.ts
- テストファイル: tests/domain/practice/practice-round-number.test.ts
- 依存先: なし
- 設計参照: delta-design-practice-v2.md 1.2
- 試験: 単体
- 対応 AC: AC-141
- Wave: W1
- 状態: ✅ 完了（2026-12-07。Wave 1。s10w1。practice-round-number 試験 PASS（1〜200・next））

### タスク T-008: Participation（参加状態）
- 種別: 新規
- 対象ファイル: src/domain/practice/participation.ts
- テストファイル: tests/domain/practice/participation.test.ts
- 依存先: なし
- 設計参照: delta-design-practice-v2.md 1.2
- 試験: 単体
- 対応 AC: AC-048・AC-120
- Wave: W2
- 状態: ✅ 完了（2026-12-07。Wave 2。s10w1。participation 試験 PASS）

### タスク T-009: PracticeError にコード追加・削除
- 種別: 既存変更
- 対象ファイル: src/domain/practice/practice-error.ts
- テストファイル: tests/domain/practice/practice-error.test.ts（既存の試験ファイルがある場合は既存の命名・場所に合わせて更新する）
- 依存先: なし
- 設計参照: delta-design-practice-v2.md 1.4
- 試験: 単体
- 対応 AC: AC-103
- Wave: W1
- 状態: ✅ 完了（2026-12-07。Wave 1。s10w1。RESULT_OUT_OF_RANGE 追加。削除予定の3コードは DS-1 により後続タスクまで維持。practice-messages に文言追加）

### タスク T-010: MatchResult（0〜30の結果）
- 種別: 新規
- 対象ファイル: src/domain/practice/match-result.ts
- テストファイル: tests/domain/practice/match-result.test.ts
- 依存先: T-009
- 設計参照: delta-design-practice-v2.md 1.2
- 試験: 単体
- 対応 AC: AC-066・AC-067・AC-068・AC-069・AC-070・AC-071・AC-072・AC-103・AC-105
- Wave: W4
- 状態: ✅ 完了（2026-12-07。Wave 4。s10p2。match-result 試験 PASS（0〜30・fromDrum・引き分け））

### タスク T-011: ScoreValue・MatchScore・ScoredMatchRecord の変更
- 種別: 既存変更
- 対象ファイル: src/domain/practice/match-score.ts、src/domain/practice/scored-match-record.ts
- テストファイル: tests/domain/practice/match-score.test.ts、tests/domain/practice/scored-match-record.test.ts（既存の試験ファイルがある場合は既存の命名・場所に合わせて更新する）
- 依存先: T-010
- 設計参照: delta-design-practice-v2.md 1.3
- 試験: 単体
- 対応 AC: AC-070・AC-103
- Wave: W5
- 状態: ✅ 完了（2026-12-07。Wave 5。s10p4b。ScoreValue 0〜30・半入力廃止。旧練習会の±ボタン・保存JSON・描画は MatchResult に置換。試験PASS）

### タスク T-012: MemberId（uuid文字列に変更）
- 種別: 既存変更
- 対象ファイル: src/domain/practice/member-id.ts
- テストファイル: tests/domain/practice/member-id.test.ts（既存の試験ファイルがある場合は既存の命名・場所に合わせて更新する）
- 依存先: なし
- 設計参照: delta-design-practice-v2.md 1.3（I-PS7）
- 試験: 単体
- 対応 AC: AC-120
- Wave: W4
- 状態: ✅ 完了（2026-12-07。Wave 4。s10p4。MemberId を uuid 文字列に変更。旧練習会向けの橋渡し legacy-member-id.ts を追加（T-138 で削除）。member-id 試験 PASS、練習のドメイン・アプリ試験 710 件 PASS）

### タスク T-013: PracticeMember（参加状態）
- 種別: 既存変更
- 対象ファイル: src/domain/practice/practice-member.ts
- テストファイル: tests/domain/practice/practice-member.test.ts（既存の試験ファイルがある場合は既存の命名・場所に合わせて更新する）
- 依存先: T-008, T-012
- 設計参照: delta-design-practice-v2.md 1.3
- 試験: 単体
- 対応 AC: AC-048・AC-120
- Wave: W5
- 状態: ✅ 完了（2026-12-07。Wave 5。s10p4b。参加状態を追加。active は旧練習会用に T-138 まで残す）

### タスク T-014: MemberSettings（参加者だけ・固定ペア相手の不参加）
- 種別: 既存変更
- 対象ファイル: src/domain/practice/member-settings.ts
- テストファイル: tests/domain/practice/member-settings.test.ts（既存の試験ファイルがある場合は既存の命名・場所に合わせて更新する）
- 依存先: T-012
- 設計参照: delta-design-practice-v2.md 1.4
- 試験: 単体
- 対応 AC: AC-057・AC-122・AC-137
- Wave: W5
- 状態: ✅ 完了（2026-12-07。Wave 5。s10p4b。effective・withSetting を追加）

### タスク T-015: PracticeRoster（参加者の絞り込み・一括）
- 種別: 既存変更
- 対象ファイル: src/domain/practice/practice-roster.ts
- テストファイル: tests/domain/practice/practice-roster.test.ts（既存の試験ファイルがある場合は既存の命名・場所に合わせて更新する）
- 依存先: T-013, T-014
- 設計参照: delta-design-practice-v2.md 1.3
- 試験: 単体
- 対応 AC: AC-048・AC-051・AC-064・AC-120・AC-144
- Wave: W6
- 状態: ✅ 完了（2026-12-07。Wave 6。s10p4b。participants・addWithId・removeRow・setParticipation・setAllParticipation を追加。旧メソッドは T-138 まで残す）

### タスク T-016: PracticeMatch・PracticeRound（日付・番号・結果）
- 種別: 既存変更
- 対象ファイル: src/domain/practice/practice-match.ts、src/domain/practice/practice-round.ts
- テストファイル: tests/domain/practice/practice-match.test.ts、tests/domain/practice/practice-round.test.ts（既存の試験ファイルがある場合は既存の命名・場所に合わせて更新する）
- 依存先: T-012, T-010, T-006, T-007
- 設計参照: delta-design-practice-v2.md 1.3
- 試験: 単体
- 対応 AC: AC-049・AC-066・AC-141
- Wave: W5
- 状態: ✅ 完了（2026-12-07。Wave 5。s10p4b。PracticeMatch.id・result、PracticeRound.playDate・roundNumber・matchById。null 許容は旧練習会の互換）

### タスク T-017: RoundPlan の追従
- 種別: 既存変更
- 対象ファイル: src/domain/practice/round-plan.ts
- テストファイル: tests/domain/practice/round-plan.test.ts（既存の試験ファイルがある場合は既存の命名・場所に合わせて更新する）
- 依存先: T-012
- 設計参照: delta-design-practice-v2.md 1.4
- 試験: 単体
- 対応 AC: AC-118
- Wave: W7
- 状態: ✅ 完了（2026-12-07。Wave 7。s10p4b。変更不要）

### タスク T-018: PracticeStandings（結果ありだけ・引き分け）
- 種別: 既存変更
- 対象ファイル: src/domain/practice/practice-standings.ts
- テストファイル: tests/domain/practice/practice-standings.test.ts（既存の試験ファイルがある場合は既存の命名・場所に合わせて更新する）
- 依存先: T-011, T-016
- 設計参照: delta-design-practice-v2.md 1.3
- 試験: 単体
- 対応 AC: AC-070・AC-077・AC-132
- Wave: W6
- 状態: ✅ 完了（2026-12-07。Wave 6。s10p4b。変更不要）

### タスク T-019: RosterCsvParser の追従（取込は不参加から）
- 種別: 既存変更
- 対象ファイル: src/domain/practice/roster-csv-parser.ts
- テストファイル: tests/domain/practice/roster-csv-parser.test.ts（既存の試験ファイルがある場合は既存の命名・場所に合わせて更新する）
- 依存先: T-013
- 設計参照: delta-design-practice-v2.md 2.3
- 試験: 単体
- 対応 AC: AC-065・AC-135
- Wave: W12
- 状態: ✅ 完了（2026-12-07。Wave 12。s10p4b。変更不要）

### タスク T-020: PracticeRecord（集約）
- 種別: 新規
- 対象ファイル: src/domain/practice/practice-record.ts
- テストファイル: tests/domain/practice/practice-record.test.ts
- 依存先: T-015, T-016, T-018, T-017, T-006, T-007, T-010, T-009
- 設計参照: delta-design-practice-v2.md 1.3
- 試験: 単体
- 対応 AC: AC-044・AC-045・AC-047・AC-049・AC-050・AC-051・AC-052・AC-053・AC-054・AC-064・AC-065・AC-105・AC-120・AC-122・AC-130・AC-135・AC-138・AC-144
- Wave: W8
- 状態: ✅ 完了（2026-12-07。Wave 8。s10p4b。PracticeRecord を新規。試験23件 PASS）

### タスク T-021: PairingContextBuilder の入力差し替え
- 種別: 既存変更
- 対象ファイル: src/domain/practice/pairing-context.ts
- テストファイル: tests/domain/practice/pairing-context.test.ts（既存の試験ファイルがある場合は既存の命名・場所に合わせて更新する）
- 依存先: T-020
- 設計参照: delta-design-practice-v2.md 1.4
- 試験: 単体
- 対応 AC: AC-118・AC-119・AC-137
- Wave: W9
- 状態: ✅ 完了（2026-12-07。Wave 9。s10p4b。RecordPairingContextBuilder を追加。旧 PairingContextBuilder は T-138 まで残す）

### タスク T-022: ポート PracticeViewReader・TeamReader（型）
- 種別: 新規
- 対象ファイル: src/domain/ports/practice-view-reader.ts、src/domain/ports/team-reader.ts
- テストファイル: なし
- 依存先: T-004, T-018
- 設計参照: delta-design-practice-v2.md 3章
- 試験: 試験なし（型・定数のみ。tsc で検査）
- 対応 AC: AC-011・AC-075
- Wave: W8
- 状態: ✅ 完了（2026-12-07。Wave 8。s10p6。型のみ。typecheck PASS）

### タスク T-023: ポート EventRepository・MatchTableRepository・EventChangeNotifier（team引数）
- 種別: 既存変更
- 対象ファイル: src/domain/ports/event-repository.ts、src/domain/ports/match-table-repository.ts、src/domain/ports/event-change-notifier.ts
- テストファイル: なし
- 依存先: T-002
- 設計参照: delta-design-existing-changes.md 1・2章
- 試験: 試験なし（型・定数のみ。tsc で検査）
- 対応 AC: AC-004・AC-005・AC-096
- Wave: W9
- 状態: ✅ 完了（2026-12-07。Wave 9。s10p7。ポートと Supabase 実装を team 対応。運営の利用側は該当箇所のみ置換。typecheck・unit・admin ブラウザ PASS。DB 結合は CI の db-test）

### タスク T-024: マイグレーション 節A〜E（前提検査・teams・private表・既存データ移行・private関数）
- 種別: DB
- 対象ファイル: supabase/migrations/20261210100000_team_mode.sql（節A〜E）
- テストファイル: なし
- 依存先: なし
- 設計参照: delta-design-db-migration.md 2・3章
- 試験: pgTAP は T-034〜T-042 が担当（CI の db-test）
- 対応 AC: AC-001・AC-002・AC-003・AC-004・AC-005・AC-006・AC-007・AC-008・AC-009・AC-010・AC-024・AC-028・AC-029・AC-084・AC-085・AC-106・AC-107・AC-108・AC-109・AC-110・AC-113・AC-115
- Wave: W1
- 状態: ✅ 完了（2026-12-07。Wave 1。s10w1。節A〜E を追記。構文は Docker がないため未実行（CI の db-test で確認）。自己レビュー済み。節A〜E。pgTAP・リハーサルは CI で）

### タスク T-025: マイグレーション 節F・G（読み取り・ログインRPC・運営RPC・admin_set_mode）
- 種別: DB
- 対象ファイル: supabase/migrations/20261210100000_team_mode.sql（節F・G）
- テストファイル: なし
- 依存先: T-024
- 設計参照: delta-design-db-migration.md 4.1・4.2
- 試験: pgTAP は T-034〜T-042 が担当（CI の db-test）
- 対応 AC: AC-011・AC-012・AC-013・AC-014・AC-015・AC-016・AC-017・AC-018・AC-021・AC-023・AC-024・AC-028・AC-029・AC-096・AC-097・AC-111・AC-112・AC-114・AC-123・AC-124・AC-136・AC-142
- Wave: W2
- 状態: ✅ 完了（2026-12-07。Wave 3。s10p1。節F・G を追記。構文は libpg-query で解析 OK（SQL・plpgsql 本文）。実行は Docker がないため CI の db-test で確認）

### タスク T-026: マイグレーション 節H（開発者RPC）
- 種別: DB
- 対象ファイル: supabase/migrations/20261210100000_team_mode.sql（節H）
- テストファイル: なし
- 依存先: T-025
- 設計参照: delta-design-db-migration.md 4.3
- 試験: pgTAP は T-034〜T-042 が担当（CI の db-test）
- 対応 AC: AC-084・AC-086・AC-087・AC-088・AC-089・AC-090・AC-091・AC-092・AC-093・AC-115・AC-116・AC-133
- Wave: W3
- 状態: ✅ 完了（2026-12-07。Wave 4。s10p1。節H を追記。構文は libpg-query で解析 OK。実行は CI の db-test で確認）

### タスク T-027: マイグレーション 節I（練習v2のテーブル・旧物の削除）
- 種別: DB
- 対象ファイル: supabase/migrations/20261210100000_team_mode.sql（節I）
- テストファイル: なし
- 依存先: T-026
- 設計参照: delta-design-db-migration.md 5章
- 試験: pgTAP は T-034〜T-042 が担当（CI の db-test）
- 対応 AC: AC-003・AC-007・AC-008・AC-009・AC-036・AC-044・AC-129
- Wave: W4
- 状態: ✅ 完了（2026-12-07。Wave 4。s10p1。節I を追記。構文は libpg-query で解析 OK。実行は CI の db-test で確認）

### タスク T-028: マイグレーション 節J（練習RPC・get_practice_view・practice_get_state）
- 種別: DB
- 対象ファイル: supabase/migrations/20261210100000_team_mode.sql（節J）
- テストファイル: なし
- 依存先: T-027
- 設計参照: delta-design-db-migration.md 6章
- 試験: pgTAP は T-034〜T-042 が担当（CI の db-test）
- 対応 AC: AC-036・AC-037・AC-048・AC-075・AC-076・AC-077・AC-078・AC-103・AC-105・AC-120・AC-121・AC-122・AC-128・AC-129・AC-130・AC-131・AC-132・AC-135・AC-138・AC-139・AC-140・AC-141・AC-144
- Wave: W5
- 状態: ✅ 完了（2026-12-07。Wave 5。s10p1b。節J を追記。practice_* 11本・practice_get_state・get_practice_view と補助6本。構文は libpg-query で解析 OK（SQL・plpgsql 本文）。実行は CI の db-test で確認）

### タスク T-029: マイグレーション 節K（末尾検査）・権限の最終確認
- 種別: DB
- 対象ファイル: supabase/migrations/20261210100000_team_mode.sql（節K）
- テストファイル: なし
- 依存先: T-028
- 設計参照: delta-design-db-migration.md 2.4
- 試験: pgTAP は T-034〜T-042 が担当（CI の db-test）
- 対応 AC: AC-006・AC-007・AC-008・AC-009・AC-010・AC-097
- Wave: W6
- 状態: ✅ 完了（2026-12-07。Wave 6。s10p1b。節K と commit; を追記。移行前後の件数・app_state・ハッシュ同一・権限の最終確認。構文は libpg-query で解析 OK。実行は CI の db-test で確認）

### タスク T-030: CI deploy.yml: db-test ジョブ・workflow_dispatch・deploy の needs
- 種別: CI
- 対象ファイル: .github/workflows/deploy.yml
- テストファイル: なし
- 依存先: T-024
- 設計参照: delta-design-tests.md 6.1
- 試験: 試験なし（非プログラム成果物）
- 対応 AC: AC-096・AC-097
- Wave: W2
- 状態: ✅ 完了（2026-12-07。Wave 2。s10w1。deploy.yml に db-test・workflow_dispatch・needs を追加。YAML 構文の解析 OK。db-test ジョブ追加）

### タスク T-031: run-db-tests.mjs（pgtap拡張の作成・一覧）・verify-db-concurrency.mjs の追従
- 種別: スクリプト
- 対象ファイル: scripts/run-db-tests.mjs、scripts/verify-db-concurrency.mjs
- テストファイル: （対象ファイルに含む）
- 依存先: T-025
- 設計参照: delta-design-tests.md 6.1・delta-program-structure.md 6章
- 試験: 単体
- 対応 AC: AC-096
- Wave: W3
- 状態: ✅ 完了（2026-12-07。Wave 3。s10p1b。run-db-tests は pgtap 拡張を自動作成。verify-db-concurrency は仮のチームで check_team_pin の同時実行と admin_assign_rest_player の競合を検証。node --check・eslint OK。単体試験は副作用のため作らず。実行は CI）

### タスク T-032: hash-pin.mjs・print-set-dev-pin-sql.mjs（bcryptjs の追加。package.json）
- 種別: スクリプト
- 対象ファイル: scripts/lib/hash-pin.mjs、scripts/print-set-dev-pin-sql.mjs、package.json、tests/scripts/hash-pin.test.ts
- テストファイル: （対象ファイルに含む）
- 依存先: なし
- 設計参照: delta-design-release.md 3章
- 試験: 単体
- 対応 AC: AC-081・AC-084・AC-085
- Wave: W1
- 状態: ✅ 完了（2026-12-07。Wave 1。s10w1。hash-pin 試験 PASS（bcrypt 2a・cost10・平文を出さない）。bcryptjs 3.0.3 を devDependency に固定）

### タスク T-033: rehearse-migration.mjs・prod-like-seed.sql（移行リハーサル）
- 種別: スクリプト
- 対象ファイル: scripts/rehearse-migration.mjs、supabase/tests/rehearsal/prod-like-seed.sql
- テストファイル: （対象ファイルに含む）
- 依存先: T-029, T-032, T-030
- 設計参照: delta-design-tests.md 6.2
- 試験: リハーサル（CI の db-test で実施）
- 対応 AC: AC-006・AC-007・AC-008・AC-009・AC-010
- Wave: W7
- 状態: ✅ 完了（2026-12-07。Wave 7。s10p1d。scripts/rehearse-migration.mjs・supabase/tests/rehearsal/prod-like-seed.sql を作成。deploy.yml のリハーサルのステップを無条件に変更。実行は CI の db-test）

### タスク T-034: pgTAP 10_teams_and_migration（新規）
- 種別: 試験
- 対象ファイル: supabase/tests/database/10_teams_and_migration.test.sql
- テストファイル: （対象ファイルに含む）
- 依存先: T-024
- 設計参照: delta-design-tests.md 2章 S1
- 試験: pgTAP（CI の db-test で実施）
- 対応 AC: AC-001・AC-002・AC-003・AC-004・AC-005・AC-006・AC-106・AC-107・AC-108・AC-109・AC-110
- Wave: W2
- 状態: ✅ 完了（2026-12-07。Wave 2。s10p1d。10_teams_and_migration を新規作成（plan 77）。構文は libpg-query で OK。実行は CI）

### タスク T-035: pgTAP 11_token_and_team_scope（新規）
- 種別: 試験
- 対象ファイル: supabase/tests/database/11_token_and_team_scope.test.sql
- テストファイル: （対象ファイルに含む）
- 依存先: T-025
- 設計参照: delta-design-tests.md 2章 S2
- 試験: pgTAP（CI の db-test で実施）
- 対応 AC: AC-004・AC-005・AC-023・AC-024・AC-028・AC-029・AC-030・AC-096・AC-097・AC-111・AC-112・AC-113・AC-114・AC-136
- Wave: W3
- 状態: ✅ 完了（2026-12-07。Wave 3。s10p1d。11_token_and_team_scope を新規作成（plan 67）。全 admin_* のチーム越えの拒否を表駆動で検証。構文は libpg-query で OK。実行は CI）

### タスク T-036: pgTAP 12_dev_rpc（新規）
- 種別: 試験
- 対象ファイル: supabase/tests/database/12_dev_rpc.test.sql
- テストファイル: （対象ファイルに含む）
- 依存先: T-026, T-032
- 設計参照: delta-design-tests.md 2章 S3
- 試験: pgTAP（CI の db-test で実施）
- 対応 AC: AC-084・AC-086・AC-087・AC-088・AC-089・AC-090・AC-092・AC-093・AC-115・AC-116・AC-133
- Wave: W4
- 状態: ✅ 完了（2026-12-07。Wave 4。s10p1d。12_dev_rpc を新規作成（plan 93）。構文は libpg-query で OK。実行は CI）

### タスク T-037: pgTAP 13_practice_v2（新規）
- 種別: 試験
- 対象ファイル: supabase/tests/database/13_practice_v2.test.sql
- テストファイル: （対象ファイルに含む）
- 依存先: T-028
- 設計参照: delta-design-tests.md 2章 S6
- 試験: pgTAP（CI の db-test で実施）
- 対応 AC: AC-036・AC-048・AC-103・AC-120・AC-121・AC-122・AC-128・AC-129・AC-130・AC-135・AC-138・AC-144
- Wave: W6
- 状態: ✅ 完了（2026-12-07。Wave 6。s10p1b。13_practice_v2 を追加（plan 171）。構文は libpg-query で解析 OK。実行は CI の db-test で確認）

### タスク T-038: pgTAP 01_rls_and_grants の更新
- 種別: 試験
- 対象ファイル: supabase/tests/database/01_rls_and_grants.test.sql
- テストファイル: （対象ファイルに含む）
- 依存先: T-029
- 設計参照: delta-design-tests.md 3章 pgTAP
- 試験: pgTAP（CI の db-test で実施）
- 対応 AC: AC-097
- Wave: W7
- 状態: ✅ 完了（2026-12-07。Wave 7。s10p1c。01_rls_and_grants を更新（plan 264）。構文は libpg-query で OK。実行は CI の db-test）

### タスク T-039: pgTAP 02_pin_and_lock の書き換え（チームPIN・開発者PIN・トークン）
- 種別: 試験
- 対象ファイル: supabase/tests/database/02_pin_and_lock.test.sql
- テストファイル: （対象ファイルに含む）
- 依存先: T-026
- 設計参照: delta-design-tests.md 3章 pgTAP
- 試験: pgTAP（CI の db-test で実施）
- 対応 AC: AC-024・AC-030・AC-112・AC-115
- Wave: W4
- 状態: ✅ 完了（2026-12-07。Wave 4。s10p1c。02_pin_and_lock を書き換え（plan 141）。構文は libpg-query で OK。実行は CI の db-test）

### タスク T-040: pgTAP 03_rpc_read の更新（get_snapshot・get_team）
- 種別: 試験
- 対象ファイル: supabase/tests/database/03_rpc_read.test.sql
- テストファイル: （対象ファイルに含む）
- 依存先: T-025
- 設計参照: delta-design-tests.md 3章 pgTAP
- 試験: pgTAP（CI の db-test で実施）
- 対応 AC: AC-011・AC-100
- Wave: W3
- 状態: ✅ 完了（2026-12-07。Wave 3。s10p1c。03_rpc_read を更新（plan 54）。構文は libpg-query で OK。実行は CI の db-test）

### タスク T-041: pgTAP 04・05 の更新（p_token・チーム分離）
- 種別: 試験
- 対象ファイル: supabase/tests/database/04_rpc_admin_basic.test.sql、supabase/tests/database/05_rpc_admin_roster.test.sql
- テストファイル: （対象ファイルに含む）
- 依存先: T-025
- 設計参照: delta-design-tests.md 3章 pgTAP
- 試験: pgTAP（CI の db-test で実施）
- 対応 AC: AC-100・AC-101
- Wave: W3
- 状態: ✅ 完了（2026-12-07。Wave 3。s10p1c・s10p1d。04 は p_token 化（plan 109）、05 は admin_assign_rest_player のみ（plan 36）。削除した RPC の異常系は 07 の admin_import_match_table の試験（試合表の検証失敗）に置換。実行は CI）（追記: s10p8。CI 失敗の修正: 04 は anon に切り替えた行の pg_temp.tok() を (select t from tokens where k = 'a') に置換。plan 109 は変わらず。構文は libpg-query で OK）

### タスク T-042: pgTAP 06〜08 の更新（p_token・削除した4RPCの除去）
- 種別: 試験
- 対象ファイル: supabase/tests/database/06_rpc_admin_import.test.sql、supabase/tests/database/07_rpc_admin_rename.test.sql、supabase/tests/database/08_rpc_admin_restore.test.sql
- テストファイル: （対象ファイルに含む）
- 依存先: T-025
- 設計参照: delta-design-tests.md 3章 pgTAP
- 試験: pgTAP（CI の db-test で実施）
- 対応 AC: AC-100・AC-101
- Wave: W3
- 状態: ✅ 完了（2026-12-07。Wave 3。s10p1d。06〜08 を p_token・team_id・チーム別 app_state に更新（plan 40・126・104）。構文は libpg-query で OK。実行は CI の db-test）（追記: s10p8。CI 失敗の修正: 06 は plan の数え違いで -- [+9] を2か所に付け plan 40→56。08 は like()→alike() に変更し plan 104→105。構文は libpg-query で OK。実行は CI）

### タスク T-043: pgTAP 09_rpc_practice_sessions の削除
- 種別: 削除
- 対象ファイル: supabase/tests/database/09_rpc_practice_sessions.test.sql
- テストファイル: 対応する tests/ の廃止対象ファイルを同時に削除
- 依存先: T-037
- 設計参照: delta-design-tests.md 3章
- 試験: 試験なし（非プログラム成果物）
- 対応 AC: AC-043
- Wave: W7
- 状態: ✅ 完了（2026-12-07。Wave 7。s10p12。tests/ 側の旧試験も削除済み（s10p12）。残りの対応完了）

### タスク T-044: 予約語の一致検証（DBのCHECKとReservedTeamIds）
- 種別: 試験
- 対象ファイル: tests/domain/team/reserved-team-ids-migration.test.ts
- テストファイル: （対象ファイルに含む）
- 依存先: T-001, T-024
- 設計参照: delta-design-tests.md 2章 S1（D-T02）
- 試験: 単体
- 対応 AC: AC-108
- Wave: W2
- 状態: ✅ 完了（2026-12-07。Wave 2。s10w1。マイグレーションの予約語34語とドメインの一覧が一致）

### タスク T-045: dist-check.mjs・check-dist.mjs（3エントリ・禁止語・ソースマップ・照合試験）
- 種別: スクリプト
- 対象ファイル: scripts/lib/dist-check.mjs、scripts/lib/dist-check.d.mts、scripts/check-dist.mjs、tests/scripts/check-dist.test.ts、tests/scripts/dist-check.test.ts
- テストファイル: （対象ファイルに含む）
- 依存先: T-028
- 設計参照: delta-design-tests.md 4章
- 試験: 単体
- 対応 AC: AC-085・AC-096・AC-098・AC-099
- Wave: W6
- 状態: ✅ 完了（2026-12-07。Wave 6。s10p8。dist-check.mjs・check-dist.mjs（3バンドル検査・禁止語・ソースマップ・A12 照合試験）。tests/scripts PASS。実ビルドで check:dist 成功）

### タスク T-046: check-secret-leak.mjs（リリース前の混入検査。CI非対象）
- 種別: スクリプト
- 対象ファイル: scripts/check-secret-leak.mjs、tests/scripts/check-secret-leak.test.ts
- テストファイル: （対象ファイルに含む）
- 依存先: T-032
- 設計参照: delta-design-release.md 3章
- 試験: 単体
- 対応 AC: AC-085・AC-098
- Wave: W21
- 状態: ✅ 完了（2026-12-07。Wave 21。s10p8。check-secret-leak.mjs（新規）。単体 PASS。全体 unit 実行時に1件失敗の報告あり（PENDING-033））

### タスク T-047: smoke-prod-rpc.mjs・snapshot-prod-before.mjs・backup-prod-json.mjs
- 種別: スクリプト
- 対象ファイル: scripts/smoke-prod-rpc.mjs、scripts/snapshot-prod-before.mjs、scripts/backup-prod-json.mjs、tests/scripts/smoke-prod-rpc.test.ts
- テストファイル: （対象ファイルに含む）
- 依存先: T-029
- 設計参照: delta-design-release.md 3章
- 試験: 単体
- 対応 AC: AC-007・AC-008・AC-100
- Wave: W7
- 状態: ✅ 完了（2026-12-07。Wave 7。s10p9。backup-prod-json.mjs・lib/prod-backup.mjs を追加（17ケース PASS）。3本すべて完了。実接続は本番作業（PENDING-032 解消））

### タスク T-048: eslint.config.js（dev層・importルール）
- 種別: 既存変更
- 対象ファイル: eslint.config.js
- テストファイル: なし
- 依存先: なし
- 設計参照: delta-program-structure.md 3.1
- 試験: 試験なし（非プログラム成果物）
- 対応 AC: AC-098
- Wave: W17
- 状態: ✅ 完了（2026-12-07。Wave 17。s10p9。dev 3層の規則は s10p6b が追加済み。infrastructure/admin に practice-row-mapper$ の許可を追加。eslint 0 件）

### タスク T-049: 文書（release-team-cutover.md・operations-checklist.md・README.md・.env.example）
- 種別: 文書
- 対象ファイル: docs/release-team-cutover.md、docs/operations-checklist.md、README.md、.env.example
- テストファイル: なし
- 依存先: T-047
- 設計参照: delta-design-release.md 5章
- 試験: 試験なし（非プログラム成果物）
- 対応 AC: AC-085
- Wave: W24
- 状態: ✅ 完了（2026-12-07。Wave 24。s10p9。docs/release-team-cutover.md 新規（手順0〜8・チェックリスト・ロック復旧・運営PIN再設定）。operations-checklist・README・.env.example 更新。PIN の値は書いていない）

### タスク T-050: ポート AdminLogin・AdminToken・AdminTokenStore（型）
- 種別: 新規
- 対象ファイル: src/application/admin/ports/admin-login.ts、src/application/admin/ports/admin-token-store.ts
- テストファイル: なし
- 依存先: T-002
- 設計参照: delta-design-team-auth.md 2.1
- 試験: 試験なし（型・定数のみ。tsc で検査）
- 対応 AC: AC-024
- Wave: W6
- 状態: ✅ 完了（2026-12-07。Wave 6。s10p2。型のみ。typecheck PASS）

### タスク T-051: ポート AdminCommandGateway（トークン化・login/logout/setMode）
- 種別: 既存変更
- 対象ファイル: src/application/admin/ports/admin-command-gateway.ts
- テストファイル: なし
- 依存先: T-050, T-004
- 設計参照: delta-design-team-auth.md 2.3
- 試験: 試験なし（型・定数のみ。tsc で検査）
- 対応 AC: AC-023・AC-026・AC-028・AC-029
- Wave: W7
- 状態: ✅ 完了（2026-12-07。Wave 7。s10p3。login/logout/setMode 追加・verifyPin/renameSlot 削除・TOKEN_INVALID 追加。tsc PASS）

### タスク T-052: AdminOperationError（TokenRejected）
- 種別: 既存変更
- 対象ファイル: src/application/admin/admin-operation-error.ts
- テストファイル: tests/application/admin/admin-operation-error.test.ts（既存の試験ファイルがある場合は既存の命名・場所に合わせて更新する）
- 依存先: なし
- 設計参照: delta-design-team-auth.md 2.3
- 試験: 単体
- 対応 AC: AC-029
- Wave: W8
- 状態: ✅ 完了（2026-12-07。Wave 8。s10p2。TokenRejected 追加。PinRejected は T-053/T-054 まで維持）

### タスク T-053: AdminSession・AdminSessionModel（login(teamId, pin)・requireToken）
- 種別: 既存変更
- 対象ファイル: src/application/admin/admin-session.ts、src/application/admin/admin-session-model.ts
- テストファイル: tests/application/admin/admin-session.test.ts、tests/application/admin/admin-session.browser.test.ts、tests/application/admin/admin-session-model.test.ts、tests/application/admin/admin-session-model.browser.test.ts（既存の試験ファイルがある場合は既存の命名・場所に合わせて更新する）
- 依存先: T-050, T-051, T-052
- 設計参照: delta-design-team-auth.md 2.2
- 試験: 単体＋ブラウザ
- 対応 AC: AC-023・AC-024・AC-025・AC-026・AC-027・AC-029・AC-111・AC-112・AC-114・AC-136
- Wave: W9
- 状態: ✅ 完了（2026-12-07。Wave 9。s10p3b。試験を更新。統合試験は試験用DB未接続のため未実行）

### タスク T-054: AuthorizedCommandExecutor（トークン・TOKEN_INVALID）
- 種別: 既存変更
- 対象ファイル: src/application/admin/authorized-command-executor.ts
- テストファイル: tests/application/admin/authorized-command-executor.test.ts、tests/application/admin/authorized-command-executor.browser.test.ts（既存の試験ファイルがある場合は既存の命名・場所に合わせて更新する）
- 依存先: T-053
- 設計参照: delta-design-team-auth.md 2.3
- 試験: 単体＋ブラウザ
- 対応 AC: AC-028・AC-029・AC-041
- Wave: W10
- 状態: ✅ 完了（2026-12-07。Wave 9。s10p3b。試験を更新。統合試験は未実行）

### タスク T-055: ModeService
- 種別: 新規
- 対象ファイル: src/application/admin/mode-service.ts
- テストファイル: tests/application/admin/mode-service.test.ts
- 依存先: T-054
- 設計参照: delta-design-presentation-admin.md 1章
- 試験: 単体
- 対応 AC: AC-031・AC-032・AC-123・AC-125
- Wave: W11
- 状態: ✅ 完了（2026-12-07。Wave 9。s10p3b。mode-service 試験を新規）

### タスク T-056: AdminWorkspace・Model・Fetch（start(team)・mode）
- 種別: 既存変更
- 対象ファイル: src/application/admin/admin-workspace.ts、src/application/admin/admin-workspace-model.ts、src/application/admin/admin-workspace-fetch.ts
- テストファイル: tests/application/admin/admin-workspace.test.ts、tests/application/admin/admin-workspace.browser.test.ts、tests/application/admin/admin-workspace-model.test.ts、tests/application/admin/admin-workspace-model.browser.test.ts、tests/application/admin/admin-workspace-fetch.test.ts、tests/application/admin/admin-workspace-fetch.browser.test.ts（既存の試験ファイルがある場合は既存の命名・場所に合わせて更新する）
- 依存先: T-023, T-054
- 設計参照: delta-design-existing-changes.md 1章
- 試験: 単体＋ブラウザ
- 対応 AC: AC-004・AC-100・AC-125
- Wave: W21
- 状態: ✅ 完了（2026-12-07。Wave 21。s10p9。T-023 で実装済みを確認。既存の単体・ブラウザ試験 PASS）

### タスク T-057: EventAdminService（team引数）
- 種別: 既存変更
- 対象ファイル: src/application/admin/event-admin-service.ts
- テストファイル: tests/application/admin/event-admin-service.test.ts（既存の試験ファイルがある場合は既存の命名・場所に合わせて更新する）
- 依存先: T-056
- 設計参照: delta-design-existing-changes.md 1章
- 試験: 単体
- 対応 AC: AC-100・AC-101
- Wave: W22
- 状態: ✅ 完了（2026-12-07。Wave 22。s10p9。listEvents(team)・loadForReview(team, id)。引数名を token に是正。PASS）

### タスク T-058: MatchTableEditService
- 種別: 既存変更
- 対象ファイル: src/application/admin/match-table-edit-service.ts
- テストファイル: tests/application/admin/match-table-edit-service.test.ts（既存の試験ファイルがある場合は既存の命名・場所に合わせて更新する）
- 依存先: T-056
- 設計参照: delta-design-existing-changes.md 1章
- 試験: 単体
- 対応 AC: AC-100・AC-101
- Wave: W22
- 状態: ✅ 完了（2026-12-07。Wave 22。s10p9。MatchTableEditService。引数名を token に是正。PASS）

### タスク T-059: MatchTableImportService
- 種別: 既存変更
- 対象ファイル: src/application/admin/match-table-import-service.ts
- テストファイル: tests/application/admin/match-table-import-service.test.ts（既存の試験ファイルがある場合は既存の命名・場所に合わせて更新する）
- 依存先: T-056
- 設計参照: delta-design-existing-changes.md 1章
- 試験: 単体
- 対応 AC: AC-100・AC-101
- Wave: W22
- 状態: ✅ 完了（2026-12-07。Wave 22。s10p9。MatchTableImportService。JSDoc を TokenRejected に是正。PASS）

### タスク T-060: RoundSwitchService
- 種別: 既存変更
- 対象ファイル: src/application/admin/round-switch-service.ts
- テストファイル: tests/application/admin/round-switch-service.test.ts（既存の試験ファイルがある場合は既存の命名・場所に合わせて更新する）
- 依存先: T-056
- 設計参照: delta-design-existing-changes.md 1章
- 試験: 単体
- 対応 AC: AC-100・AC-101
- Wave: W22
- 状態: ✅ 完了（2026-12-07。Wave 22。s10p9。RoundSwitchService。是正。PASS）

### タスク T-061: Undo の restore 操作4種（ゲートウェイ署名追従）
- 種別: 既存変更
- 対象ファイル: src/application/admin/undo/restore-open-slots-operation.ts、src/application/admin/undo/restore-rename-operation.ts、src/application/admin/undo/restore-rest-operation.ts、src/application/admin/undo/restore-roster-operation.ts
- テストファイル: tests/application/admin/undo/restore-open-slots-operation.test.ts、tests/application/admin/undo/restore-rename-operation.test.ts、tests/application/admin/undo/restore-rest-operation.test.ts、tests/application/admin/undo/restore-roster-operation.test.ts（既存の試験ファイルがある場合は既存の命名・場所に合わせて更新する）
- 依存先: T-054
- 設計参照: delta-design-existing-changes.md 1章
- 試験: 単体
- 対応 AC: AC-100・AC-101
- Wave: W22
- 状態: ✅ 完了（2026-12-07。Wave 22。s10p9。restore 実体は4種（restore-match-table・open-slots・rename・round）。タスク定義の restore-rest・restore-roster は実在しない（DS-88）。引数名・コメントを是正。PASS）

### タスク T-062: UndoRegistry（ログアウト・別チームログインで clear）
- 種別: 既存変更
- 対象ファイル: src/application/admin/undo/undo-registry.ts
- テストファイル: tests/application/admin/undo/undo-registry.test.ts（既存の試験ファイルがある場合は既存の命名・場所に合わせて更新する）
- 依存先: T-054
- 設計参照: delta-design-existing-changes.md 1章
- 試験: 単体
- 対応 AC: AC-027・AC-136
- Wave: W17
- 状態: ✅ 完了（2026-12-07。Wave 17。s10p3b。main.ts でログアウト・トークン無効・別チームログインで undo.clear）

### タスク T-063: 運営のポートの型 PracticeChange・SyncState・PracticeState
- 種別: 新規
- 対象ファイル: src/application/admin/ports/practice-change.ts、src/application/admin/ports/sync-state.ts、src/application/admin/ports/practice-state.ts
- テストファイル: なし
- 依存先: T-020
- 設計参照: delta-design-practice-v2.md 2.2
- 試験: 試験なし（型・定数のみ。tsc で検査）
- 対応 AC: AC-037・AC-038
- Wave: W9
- 状態: ✅ 完了（2026-12-07。Wave 9。s10p5。型のみ。typecheck PASS）

### タスク T-064: 運営のポート PracticeCommandGateway・PracticeQueueStore・PracticeStateReader・ConnectivityMonitor
- 種別: 新規
- 対象ファイル: src/application/admin/ports/practice-command-gateway.ts、src/application/admin/ports/practice-queue-store.ts、src/application/admin/ports/practice-state-reader.ts、src/application/admin/ports/connectivity-monitor.ts
- テストファイル: なし
- 依存先: T-063, T-050
- 設計参照: delta-design-practice-v2.md 2.2
- 試験: 試験なし（型・定数のみ。tsc で検査）
- 対応 AC: AC-037・AC-040・AC-042
- Wave: W10
- 状態: ✅ 完了（2026-12-07。Wave 10。s10p5。型のみ。typecheck PASS）

### タスク T-065: PracticeChangeFactory（操作→PracticeChange）
- 種別: 新規
- 対象ファイル: src/application/admin/practice/practice-change-factory.ts
- テストファイル: tests/application/admin/practice/practice-change-factory.test.ts
- 依存先: T-063, T-020
- 設計参照: delta-design-practice-v2.md 2.1
- 試験: 単体
- 対応 AC: AC-036・AC-048・AC-066・AC-144
- Wave: W10
- 状態: ✅ 完了（2026-12-07。Wave 10。s10p5。試験PASS）

### タスク T-066: PracticeProgress
- 種別: 新規
- 対象ファイル: src/application/admin/practice/practice-progress.ts
- テストファイル: tests/application/admin/practice/practice-progress.test.ts
- 依存先: T-018, T-063
- 設計参照: delta-design-practice-v2.md 2.3
- 試験: 単体
- 対応 AC: AC-070・AC-077
- Wave: W10
- 状態: ✅ 完了（2026-12-07。Wave 10。s10p5。試験PASS（factory 試験に同居））

### タスク T-067: PracticeSyncService（キュー・畳み込み・再送・Rejected）
- 種別: 新規
- 対象ファイル: src/application/admin/practice/practice-sync-service.ts
- テストファイル: tests/application/admin/practice/practice-sync-service.test.ts
- 依存先: T-064, T-054
- 設計参照: delta-design-practice-v2.md 2.2
- 試験: 単体
- 対応 AC: AC-036・AC-037・AC-038・AC-039・AC-040・AC-041・AC-042・AC-128
- Wave: W11
- 状態: ✅ 完了（2026-12-07。Wave 11。s10p5。試験11件 PASS）

### タスク T-068: PracticeWorkspace・Model（apply・reload・refreshProgress）
- 種別: 既存変更
- 対象ファイル: src/application/admin/practice/practice-workspace.ts、src/application/admin/practice/practice-workspace-model.ts
- テストファイル: tests/application/admin/practice/practice-workspace.test.ts、tests/application/admin/practice/practice-workspace-model.test.ts（既存の試験ファイルがある場合は既存の命名・場所に合わせて更新する）
- 依存先: T-065, T-066, T-067, T-064
- 設計参照: delta-design-practice-v2.md 2.1
- 試験: 単体
- 対応 AC: AC-036・AC-037・AC-040・AC-042・AC-044・AC-134
- Wave: W12
- 状態: ✅ 完了（2026-12-07。Wave 12。s10p5c・s10fin。PracticeRecordWorkspace として新規ファイルで追加済み。旧 PracticeWorkspace は T-138 で削除済み（src/application/admin/practice/ に旧ファイルなし・参照 0 件）。試験PASS）

### タスク T-069: PracticeRoundService（createNextRound(courtCount)）
- 種別: 既存変更
- 対象ファイル: src/application/admin/practice/practice-round-service.ts
- テストファイル: tests/application/admin/practice/practice-round-service.test.ts（既存の試験ファイルがある場合は既存の命名・場所に合わせて更新する）
- 依存先: T-068, T-021
- 設計参照: delta-design-practice-v2.md 2.3
- 試験: 単体
- 対応 AC: AC-049・AC-053・AC-119
- Wave: W13
- 状態: ✅ 完了（2026-12-07。Wave 13。s10p5c・s10fin。PracticeRecordRoundService として追加済み。旧 PracticeRoundService は T-138 で削除済み・参照 0 件。試験PASS）

### タスク T-070: PracticeRosterImportService（importMembers）
- 種別: 既存変更
- 対象ファイル: src/application/admin/practice/practice-roster-import-service.ts
- テストファイル: tests/application/admin/practice/practice-roster-import-service.test.ts（既存の試験ファイルがある場合は既存の命名・場所に合わせて更新する）
- 依存先: T-068, T-019
- 設計参照: delta-design-practice-v2.md 2.3
- 試験: 単体
- 対応 AC: AC-065・AC-135
- Wave: W14
- 状態: ✅ 完了（2026-12-07。Wave 14。s10p9。PracticeRecordRosterImportService。試験10ケース PASS（PENDING-029 解消））

### タスク T-071: PracticeServices（組み立て）
- 種別: 既存変更
- 対象ファイル: src/application/admin/practice/practice-services.ts
- テストファイル: tests/application/admin/practice/practice-services.test.ts（既存の試験ファイルがある場合は既存の命名・場所に合わせて更新する）
- 依存先: T-069, T-070
- 設計参照: delta-design-practice-v2.md 2.3
- 試験: 単体
- 対応 AC: AC-043
- Wave: W17
- 状態: ✅ 完了（2026-12-07。Wave 17。s10p5c・s10fin。PracticeRecordServices を追加（型のみ）。旧 PracticeServices・旧 remote/store は T-138 で削除済み・参照 0 件）

### タスク T-072: ポート TeamStore（型）
- 種別: 新規
- 対象ファイル: src/application/viewer/ports/team-store.ts
- テストファイル: なし
- 依存先: T-002
- 設計参照: delta-design-presentation-viewer.md 1章
- 試験: 試験なし（型・定数のみ。tsc で検査）
- 対応 AC: AC-016
- Wave: W8
- 状態: ✅ 完了（2026-12-07。Wave 8。s10p2。型のみ。typecheck PASS）

### タスク T-073: ParticipantNameStore・ParticipantSelection（teamId付き）
- 種別: 既存変更
- 対象ファイル: src/application/viewer/ports/participant-name-store.ts、src/application/viewer/participant-selection.ts
- テストファイル: tests/application/viewer/ports/participant-name-store.test.ts、tests/application/viewer/participant-selection.test.ts（既存の試験ファイルがある場合は既存の命名・場所に合わせて更新する）
- 依存先: T-002
- 設計参照: delta-design-presentation-viewer.md 1章
- 試験: 単体
- 対応 AC: AC-127
- Wave: W8
- 状態: ✅ 完了（2026-12-07。Wave 8。s10p6。participant-selection 試験 PASS）

### タスク T-074: TeamResolver
- 種別: 新規
- 対象ファイル: src/application/viewer/team-resolver.ts
- テストファイル: tests/application/viewer/team-resolver.test.ts
- 依存先: T-072, T-022, T-073
- 設計参照: delta-design-presentation-viewer.md 1章
- 試験: 単体
- 対応 AC: AC-011・AC-012・AC-013・AC-014・AC-015・AC-016・AC-017・AC-018・AC-126・AC-142
- Wave: W9
- 状態: ✅ 完了（2026-12-07。Wave 9。s10p6。単体9ケース PASS）

### タスク T-075: ViewerSyncService（モード分岐・viewStateOf・ポーリング）
- 種別: 既存変更
- 対象ファイル: src/application/viewer/viewer-sync-service.ts
- テストファイル: tests/application/viewer/viewer-sync-service.test.ts（既存の試験ファイルがある場合は既存の命名・場所に合わせて更新する）
- 依存先: T-022, T-023, T-074
- 設計参照: delta-design-presentation-viewer.md 1章
- 試験: 単体
- 対応 AC: AC-019・AC-020・AC-021・AC-022・AC-037・AC-123・AC-124
- Wave: W10
- 状態: ✅ 完了（2026-12-07。Wave 10。s10p7。ViewerSyncService のモード分岐・チーム削除・ポーリング。単体5ケース PASS。閲覧 main.ts は暫定（T-081・T-082・T-124 で置換））

### タスク T-076: PracticeViewerService・Model（今日の試合・通算）
- 種別: 既存変更
- 対象ファイル: src/application/viewer/practice/practice-viewer-service.ts、src/application/viewer/practice/practice-viewer-model.ts
- テストファイル: tests/application/viewer/practice/practice-viewer-service.test.ts、tests/application/viewer/practice/practice-viewer-model.test.ts（既存の試験ファイルがある場合は既存の命名・場所に合わせて更新する）
- 依存先: T-022, T-075
- 設計参照: delta-design-practice-v2.md 4章
- 試験: 単体
- 対応 AC: AC-075・AC-076・AC-077・AC-078・AC-079・AC-080・AC-139・AC-140
- Wave: W11
- 状態: ✅ 完了（2026-12-07。Wave 11。s10p7b。PracticeViewerService（純粋変換 build・reconcileSelection）と PracticeViewerModel。旧 load/openSession/subscribe を廃止。単体9ケース PASS）

### タスク T-077: ポート DevGateway・DevOperationError（型）
- 種別: 新規
- 対象ファイル: src/application/dev/ports/dev-gateway.ts、src/application/dev/dev-operation-error.ts
- テストファイル: なし
- 依存先: T-002
- 設計参照: delta-design-team-auth.md 3章
- 試験: 試験なし（型・定数のみ。tsc で検査）
- 対応 AC: AC-084・AC-092
- Wave: W11
- 状態: ✅ 完了（2026-12-07。Wave 11。s10p2。型＋DevOperationError。typecheck・試験 PASS）

### タスク T-078: DevSession
- 種別: 新規
- 対象ファイル: src/application/dev/dev-session.ts
- テストファイル: tests/application/dev/dev-session.test.ts
- 依存先: T-077
- 設計参照: delta-design-team-auth.md 3章
- 試験: 単体
- 対応 AC: AC-084・AC-116
- Wave: W12
- 状態: ✅ 完了（2026-12-07。Wave 12。s10p2。dev-session 試験 PASS。PIN はメモリのみ）

### タスク T-079: TeamAdminService
- 種別: 新規
- 対象ファイル: src/application/dev/team-admin-service.ts
- テストファイル: tests/application/dev/team-admin-service.test.ts
- 依存先: T-077, T-078, T-005, T-003
- 設計参照: delta-design-team-auth.md 3章
- 試験: 単体
- 対応 AC: AC-086・AC-088・AC-089・AC-090・AC-091・AC-111・AC-133
- Wave: W15
- 状態: ✅ 完了（2026-12-07。Wave 15。s10p2。依存 T-077・T-078・T-005・T-003 完了済み。team-admin-service 試験 PASS）

### タスク T-080: PracticeRowMapper
- 種別: 新規
- 対象ファイル: src/infrastructure/supabase/practice-row-mapper.ts
- テストファイル: tests/infrastructure/supabase/practice-row-mapper.test.ts
- 依存先: T-020, T-018, T-022
- 設計参照: delta-design-practice-v2.md 3章
- 試験: 単体
- 対応 AC: AC-075・AC-120・AC-131
- Wave: W13
- 状態: ✅ 完了（2026-12-07。Wave 13。s10p9。practice-row-mapper.ts 新規（行単位の変換4関数。RPC 名なし）。閲覧の supabase-practice-view-reader.ts を共用に置換。15ケース PASS。運営の practice-state-mapper.ts は未置換（DS-89））

### タスク T-081: SupabaseTeamReader
- 種別: 新規
- 対象ファイル: src/infrastructure/supabase/supabase-team-reader.ts
- テストファイル: tests/infrastructure/supabase/supabase-team-reader.integration.test.ts
- 依存先: T-022, T-004, T-025
- 設計参照: delta-design-presentation-viewer.md 2章
- 試験: 統合（CI の db-test で実施）
- 対応 AC: AC-011・AC-014
- Wave: W15
- 状態: ✅ 完了（2026-12-07。Wave 15。s10p7b。SupabaseTeamReader.find（get_team）。toTeamSummary。単体7ケース PASS。統合試験は未作成（CI の db-test））

### タスク T-082: SupabasePracticeViewReader
- 種別: 新規
- 対象ファイル: src/infrastructure/supabase/supabase-practice-view-reader.ts
- テストファイル: tests/infrastructure/supabase/supabase-practice-view-reader.integration.test.ts
- 依存先: T-080, T-028
- 設計参照: delta-design-practice-v2.md 3章
- 試験: 統合（CI の db-test で実施）
- 対応 AC: AC-075・AC-076・AC-078・AC-131
- Wave: W16
- 状態: ✅ 完了（2026-12-07。Wave 16。s10p7b。SupabasePracticeViewReader.read（get_practice_view）。toPracticeView。単体10ケース PASS。変換は T-080 未完了のためファイル内（DS-73）。統合試験は CI の db-test）

### タスク T-083: SupabaseEventRepository（team引数）
- 種別: 既存変更
- 対象ファイル: src/infrastructure/supabase/supabase-event-repository.ts
- テストファイル: tests/infrastructure/supabase/supabase-event-repository.integration.test.ts（既存の試験ファイルがある場合は既存の命名・場所に合わせて更新する）
- 依存先: T-023, T-025
- 設計参照: delta-design-presentation-viewer.md 2章
- 試験: 統合（CI の db-test で実施）
- 対応 AC: AC-004・AC-100
- Wave: W17
- 状態: ✅ 完了（2026-12-07。Wave 17。s10p9。T-023 済みを確認。統合試験は CI の db-test）

### タスク T-084: SupabaseMatchTableRepository・SnapshotMapper
- 種別: 既存変更
- 対象ファイル: src/infrastructure/supabase/supabase-match-table-repository.ts、src/infrastructure/supabase/snapshot-mapper.ts
- テストファイル: tests/infrastructure/supabase/supabase-match-table-repository.test.ts、tests/infrastructure/supabase/supabase-match-table-repository.integration.test.ts、tests/infrastructure/supabase/snapshot-mapper.test.ts、tests/infrastructure/supabase/snapshot-mapper.integration.test.ts（既存の試験ファイルがある場合は既存の命名・場所に合わせて更新する）
- 依存先: T-023, T-025
- 設計参照: delta-design-presentation-viewer.md 2章
- 試験: 単体＋統合（統合は CI の db-test）
- 対応 AC: AC-004・AC-100・AC-102
- Wave: W17
- 状態: ✅ 完了（2026-12-07。Wave 17。s10p9。snapshot-mapper.test.ts に1ケース追加。単体 PASS。統合は CI）

### タスク T-085: SupabaseEventChangeNotifier（チーム別購読）
- 種別: 既存変更
- 対象ファイル: src/infrastructure/supabase/supabase-event-change-notifier.ts
- テストファイル: tests/infrastructure/supabase/supabase-event-change-notifier.integration.test.ts（既存の試験ファイルがある場合は既存の命名・場所に合わせて更新する）
- 依存先: T-023
- 設計参照: delta-design-presentation-viewer.md 2章
- 試験: 統合（CI の db-test で実施）
- 対応 AC: AC-004・AC-037
- Wave: W17
- 状態: ✅ 完了（2026-12-07。Wave 17。s10p9。supabase-event-change-notifier.test.ts 新規8ケース PASS。統合は CI）

### タスク T-086: SupabaseAdminCommandGateway・AdminRpcResultMapper（p_token・login/logout/setMode）
- 種別: 既存変更
- 対象ファイル: src/infrastructure/admin/supabase-admin-command-gateway.ts、src/infrastructure/admin/admin-rpc-result-mapper.ts
- テストファイル: tests/infrastructure/admin/supabase-admin-command-gateway.test.ts、tests/infrastructure/admin/supabase-admin-command-gateway.integration.test.ts、tests/infrastructure/admin/admin-rpc-result-mapper.test.ts、tests/infrastructure/admin/admin-rpc-result-mapper.integration.test.ts（既存の試験ファイルがある場合は既存の命名・場所に合わせて更新する）
- 依存先: T-051, T-025
- 設計参照: delta-design-team-auth.md 2.3
- 試験: 単体＋統合（統合は CI の db-test）
- 対応 AC: AC-023・AC-024・AC-028・AC-029・AC-031
- Wave: W15
- 状態: ✅ 完了（2026-12-07。Wave 12。s10p3b。試験を更新。統合試験は未実行）

### タスク T-087: LocalStorageAdminTokenStore・LegacyStorageCleaner（運営）
- 種別: 新規
- 対象ファイル: src/infrastructure/admin/local-storage-admin-token-store.ts、src/infrastructure/admin/legacy-storage-cleaner.ts
- テストファイル: tests/infrastructure/admin/local-storage-admin-token-store.browser.test.ts、tests/infrastructure/admin/legacy-storage-cleaner.browser.test.ts
- 依存先: T-050
- 設計参照: delta-design-team-auth.md 2.1
- 試験: ブラウザ
- 対応 AC: AC-024・AC-025・AC-134
- Wave: W16
- 状態: ✅ 完了（2026-12-07。Wave 12。s10p3b。token-store・legacy-cleaner の試験を新規。実行順は暫定（DS-30。T-116・T-138 の後に直す））

### タスク T-088: PracticeRpcSerializer・PracticeRpcResultMapper
- 種別: 新規
- 対象ファイル: src/infrastructure/admin/practice-rpc-serializer.ts、src/infrastructure/admin/practice-rpc-result-mapper.ts
- テストファイル: tests/infrastructure/admin/practice-rpc-serializer.test.ts、tests/infrastructure/admin/practice-rpc-result-mapper.test.ts
- 依存先: T-064, T-028
- 設計参照: delta-design-practice-v2.md 3章
- 試験: 単体
- 対応 AC: AC-036・AC-103
- Wave: W13
- 状態: ✅ 完了（2026-12-07。Wave 13。s10p5b。serializer・mapper。試験PASS。roundKey は送信前に除く）

### タスク T-089: SupabasePracticeCommandGateway
- 種別: 新規
- 対象ファイル: src/infrastructure/admin/supabase-practice-command-gateway.ts
- テストファイル: tests/infrastructure/admin/supabase-practice-command-gateway.integration.test.ts
- 依存先: T-088, T-064
- 設計参照: delta-design-practice-v2.md 3章
- 試験: 統合（CI の db-test で実施）
- 対応 AC: AC-036・AC-037・AC-128
- Wave: W16
- 状態: ✅ 完了（2026-12-07。Wave 16。s10p5b。gateway・state reader・transport・state mapper。統合試験は CI の db-test ⏸。単体は mapper を serializer 試験に同居）

### タスク T-090: LocalStoragePracticeQueueStore
- 種別: 新規
- 対象ファイル: src/infrastructure/admin/local-storage-practice-queue-store.ts
- テストファイル: tests/infrastructure/admin/local-storage-practice-queue-store.browser.test.ts
- 依存先: T-064
- 設計参照: delta-design-practice-v2.md 3章
- 試験: ブラウザ
- 対応 AC: AC-040
- Wave: W18
- 状態: ✅ 完了（2026-12-07。Wave 18。s10p5。試験PASS）

### タスク T-091: BrowserConnectivityMonitor
- 種別: 新規
- 対象ファイル: src/infrastructure/admin/browser-connectivity-monitor.ts
- テストファイル: tests/infrastructure/admin/browser-connectivity-monitor.browser.test.ts
- 依存先: T-064
- 設計参照: delta-design-practice-v2.md 3章
- 試験: ブラウザ
- 対応 AC: AC-040
- Wave: W18
- 状態: ✅ 完了（2026-12-07。Wave 18。s10p5。試験PASS）

### タスク T-092: SupabasePracticeStateReader
- 種別: 新規
- 対象ファイル: src/infrastructure/admin/supabase-practice-state-reader.ts
- テストファイル: tests/infrastructure/admin/supabase-practice-state-reader.integration.test.ts
- 依存先: T-080, T-064, T-028
- 設計参照: delta-design-practice-v2.md 3章
- 試験: 統合（CI の db-test で実施）
- 対応 AC: AC-042
- Wave: W18
- 状態: ✅ 完了（2026-12-07。Wave 18。s10p9。supabase-practice-state-reader.test.ts 新規3ケース PASS。統合は CI）

### タスク T-093: LocalStorageTeamStore・LegacyStorageCleaner（閲覧）
- 種別: 新規
- 対象ファイル: src/infrastructure/viewer/local-storage-team-store.ts、src/infrastructure/viewer/legacy-storage-cleaner.ts
- テストファイル: tests/infrastructure/viewer/local-storage-team-store.browser.test.ts、tests/infrastructure/viewer/legacy-storage-cleaner.browser.test.ts
- 依存先: T-072
- 設計参照: delta-design-presentation-viewer.md 2章
- 試験: ブラウザ
- 対応 AC: AC-016・AC-134
- Wave: W16
- 状態: ✅ 完了（2026-12-07。Wave 16。s10p6。ブラウザ試験 PASS）

### タスク T-094: LocalStorageNameStore（v2キー）
- 種別: 既存変更
- 対象ファイル: src/infrastructure/viewer/local-storage-name-store.ts
- テストファイル: tests/infrastructure/viewer/local-storage-name-store.browser.test.ts（既存の試験ファイルがある場合は既存の命名・場所に合わせて更新する）
- 依存先: T-073
- 設計参照: delta-design-presentation-viewer.md 2章
- 試験: ブラウザ
- 対応 AC: AC-127
- Wave: W18
- 状態: ✅ 完了（2026-12-07。Wave 18。s10p6。ブラウザ試験 PASS）

### タスク T-095: DevRpcSerializer・DevRpcResultMapper
- 種別: 新規
- 対象ファイル: src/infrastructure/dev/dev-rpc-serializer.ts、src/infrastructure/dev/dev-rpc-result-mapper.ts
- テストファイル: tests/infrastructure/dev/dev-rpc-serializer.test.ts、tests/infrastructure/dev/dev-rpc-result-mapper.test.ts
- 依存先: T-077, T-026
- 設計参照: delta-design-team-auth.md 3章
- 試験: 単体
- 対応 AC: AC-086・AC-092
- Wave: W19
- 状態: ✅ 完了（2026-12-07。Wave 19。s10p6。単体 PASS）

### タスク T-096: SupabaseDevGateway
- 種別: 新規
- 対象ファイル: src/infrastructure/dev/supabase-dev-gateway.ts
- テストファイル: tests/infrastructure/dev/supabase-dev-gateway.integration.test.ts
- 依存先: T-095
- 設計参照: delta-design-team-auth.md 3章
- 試験: 統合（CI の db-test で実施）
- 対応 AC: AC-084・AC-086・AC-092・AC-093
- Wave: W20
- 状態: ✅ 完了（2026-12-07。Wave 20。s10p6・s10fin。SupabaseDevGateway を追加。統合試験 tests/infrastructure/dev/supabase-dev-gateway.integration.test.ts を追加（14ケース。SUPABASE_TEST_DEV_PIN 未設定なら skip）。typecheck・lint PASS。run_test は ⏳ CI待ち（db-test で実行））

### タスク T-097: 運営 routing.ts・ui-state.ts・login-state.ts（モード・entry・ログイン）
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/routing.ts、src/presentation/admin/ui-state.ts、src/presentation/admin/login-state.ts
- テストファイル: tests/presentation/admin/routing.test.ts、tests/presentation/admin/routing.browser.test.ts、tests/presentation/admin/ui-state.test.ts、tests/presentation/admin/ui-state.browser.test.ts、tests/presentation/admin/login-state.test.ts、tests/presentation/admin/login-state.browser.test.ts（既存の試験ファイルがある場合は既存の命名・場所に合わせて更新する）
- 依存先: T-053, T-055
- 設計参照: delta-design-presentation-admin.md 1章
- 試験: 単体＋ブラウザ
- 対応 AC: AC-023・AC-031・AC-032・AC-033・AC-034・AC-035・AC-125
- Wave: W12
- 状態: ✅ 完了（2026-12-07。Wave 12。s10p3b。#/mode・entry・modeSaving・modeError。routing.test 42件 PASS）

### タスク T-098: 運営 render-login.ts・messages.ts
- 種別: GUI
- 対象ファイル: src/presentation/admin/render-login.ts、src/presentation/admin/messages.ts
- テストファイル: tests/presentation/admin/render-login.browser.test.ts、tests/presentation/admin/messages.browser.test.ts
- 依存先: T-097
- 設計参照: delta-design-presentation-admin.md 1章
- 試験: ブラウザ
- 対応 AC: AC-023・AC-029・AC-035・AC-112
- Wave: W23
- 状態: ✅ 完了（2026-12-07。Wave 12。s10p3b。配線と試験更新。unit・browser 関連分 PASS）

### タスク T-099: 運営 render-mode-select.ts
- 種別: GUI
- 対象ファイル: src/presentation/admin/render-mode-select.ts
- テストファイル: tests/presentation/admin/render-mode-select.browser.test.ts
- 依存先: T-097
- 設計参照: delta-design-presentation-admin.md 1章
- 試験: ブラウザ
- 対応 AC: AC-031・AC-123
- Wave: W13
- 状態: ✅ 完了（2026-12-07。Wave 13。s10p3b。render-mode-select の試験を新規。統合試験は未実行）

### タスク T-100: 運営 render-save-status.ts・practice-messages.ts・practice-ui-state.ts
- 種別: GUI
- 対象ファイル: src/presentation/admin/render-save-status.ts、src/presentation/admin/practice-messages.ts、src/presentation/admin/practice-ui-state.ts
- テストファイル: tests/presentation/admin/render-save-status.browser.test.ts、tests/presentation/admin/practice-messages.browser.test.ts、tests/presentation/admin/practice-ui-state.browser.test.ts
- 依存先: T-067, T-068
- 設計参照: delta-design-presentation-admin.md 2章
- 試験: ブラウザ
- 対応 AC: AC-038・AC-039・AC-040・AC-041
- Wave: W13
- 状態: ✅ 完了（2026-12-07。Wave 13。s10p5d。試験PASS。試験は practice-screens.browser.test.ts に同居）

### タスク T-101: 運営 gender-buttons.ts
- 種別: GUI
- 対象ファイル: src/presentation/admin/gender-buttons.ts
- テストファイル: tests/presentation/admin/gender-buttons.browser.test.ts
- 依存先: T-012
- 設計参照: delta-design-presentation-admin.md 2章
- 試験: ブラウザ
- 対応 AC: AC-061・AC-062・AC-063
- Wave: W10
- 状態: ✅ 完了（2026-12-07。Wave 10。s10p5d。gender-buttons.ts。試験PASS。試験は practice-screens.browser.test.ts に同居）

### タスク T-102: 運営 participation-toggle.ts
- 種別: GUI
- 対象ファイル: src/presentation/admin/participation-toggle.ts
- テストファイル: tests/presentation/admin/participation-toggle.browser.test.ts
- 依存先: T-013
- 設計参照: delta-design-presentation-admin.md 2章
- 試験: ブラウザ
- 対応 AC: AC-048
- Wave: W11
- 状態: ✅ 完了（2026-12-07。Wave 11。s10p5d。participation-toggle.ts。試験PASS。試験は practice-screens.browser.test.ts に同居）

### タスク T-103: DrumRollModel（純粋ロジック）
- 種別: 新規
- 対象ファイル: src/presentation/admin/drum-roll-model.ts
- テストファイル: tests/presentation/admin/drum-roll-model.test.ts
- 依存先: なし
- 設計参照: delta-design-drum-roll.md 1章
- 試験: 単体
- 対応 AC: AC-066・AC-073・AC-103・AC-104
- Wave: W8
- 状態: ✅ 完了（2026-12-07。Wave 8。s10p5。試験PASS）

### タスク T-104: DrumRoll（DOM・入力・確定）
- 種別: GUI
- 対象ファイル: src/presentation/admin/drum-roll.ts
- テストファイル: tests/presentation/admin/drum-roll.browser.test.ts
- 依存先: T-103
- 設計参照: delta-design-drum-roll.md 2章
- 試験: ブラウザ
- 対応 AC: AC-066・AC-067・AC-068・AC-069・AC-071・AC-073・AC-074・AC-099・AC-104
- Wave: W9
- 状態: ✅ 完了（2026-12-07。Wave 9。s10p5d。drum-roll.ts。drum-roll.browser.test.ts 7件 PASS）

### タスク T-105: 運営 名簿の画面（render-practice-roster.ts・handler-practice-roster.ts）
- 種別: GUI
- 対象ファイル: src/presentation/admin/render-practice-roster.ts、src/presentation/admin/handler-practice-roster.ts
- テストファイル: tests/presentation/admin/render-practice-roster.browser.test.ts、tests/presentation/admin/handler-practice-roster.browser.test.ts
- 依存先: T-101, T-102, T-068, T-100
- 設計参照: delta-design-presentation-admin.md 2章
- 試験: ブラウザ
- 対応 AC: AC-048・AC-051・AC-061・AC-062・AC-063・AC-064・AC-065・AC-120・AC-135・AC-144
- Wave: W14
- 状態: ✅ 完了（2026-12-07。Wave 14。s10p5d。名簿画面。試験PASS。試験は practice-screens.browser.test.ts に同居）

### タスク T-106: 運営 試合の画面（render-practice-play.ts・render-practice-round.ts・handler-practice-play.ts）
- 種別: GUI
- 対象ファイル: src/presentation/admin/render-practice-play.ts、src/presentation/admin/render-practice-round.ts、src/presentation/admin/handler-practice-play.ts
- テストファイル: tests/presentation/admin/render-practice-play.browser.test.ts、tests/presentation/admin/render-practice-round.browser.test.ts、tests/presentation/admin/handler-practice-play.browser.test.ts
- 依存先: T-104, T-069, T-100
- 設計参照: delta-design-presentation-admin.md 2章・delta-design-drum-roll.md 3章
- 試験: ブラウザ
- 対応 AC: AC-049・AC-050・AC-053・AC-066・AC-067・AC-068・AC-069・AC-070・AC-071・AC-072・AC-105・AC-119
- Wave: W14
- 状態: ✅ 完了（2026-12-07。Wave 14。s10p5d。試合の画面。試験PASS。試験は practice-screens.browser.test.ts に同居）

### タスク T-107: 運営 対戦設定の画面（render-practice-settings.ts・handler-practice-settings.ts）
- 種別: GUI
- 対象ファイル: src/presentation/admin/render-practice-settings.ts、src/presentation/admin/handler-practice-settings.ts
- テストファイル: tests/presentation/admin/render-practice-settings.browser.test.ts、tests/presentation/admin/handler-practice-settings.browser.test.ts
- 依存先: T-068, T-100
- 設計参照: delta-design-presentation-admin.md 2章
- 試験: ブラウザ
- 対応 AC: AC-055・AC-056・AC-057・AC-058・AC-059・AC-060・AC-122・AC-137
- Wave: W14
- 状態: ✅ 完了（2026-12-07。Wave 14。s10p5d。設定画面。試験PASS。試験は practice-screens.browser.test.ts に同居）

### タスク T-108: 運営 成績の画面（render-practice-standings.ts）
- 種別: GUI
- 対象ファイル: src/presentation/admin/render-practice-standings.ts
- テストファイル: tests/presentation/admin/render-practice-standings.browser.test.ts
- 依存先: T-066, T-100
- 設計参照: delta-design-presentation-admin.md 2章
- 試験: ブラウザ
- 対応 AC: AC-070・AC-077
- Wave: W14
- 状態: ✅ 完了（2026-12-07。Wave 14。s10p5d。成績画面。試験PASS。試験は practice-screens.browser.test.ts に同居）

### タスク T-109: 運営 記録全消去の確認（render-practice-clear-confirm.ts）
- 種別: GUI
- 対象ファイル: src/presentation/admin/render-practice-clear-confirm.ts
- テストファイル: tests/presentation/admin/render-practice-clear-confirm.browser.test.ts
- 依存先: T-067
- 設計参照: delta-design-presentation-admin.md 2章
- 試験: ブラウザ
- 対応 AC: AC-130
- Wave: W12
- 状態: ✅ 完了（2026-12-07。Wave 12。s10p5d。全消去の確認。試験PASS。試験は practice-screens.browser.test.ts に同居）

### タスク T-110: 運営 練習の振り分け（render-practice.ts・handler-practice.ts）
- 種別: GUI
- 対象ファイル: src/presentation/admin/render-practice.ts、src/presentation/admin/handler-practice.ts
- テストファイル: tests/presentation/admin/render-practice.browser.test.ts、tests/presentation/admin/handler-practice.browser.test.ts
- 依存先: T-105, T-106, T-107, T-108, T-109, T-100
- 設計参照: delta-design-presentation-admin.md 2章
- 試験: ブラウザ
- 対応 AC: AC-044・AC-045・AC-047・AC-055
- Wave: W15
- 状態: ✅ 完了（2026-12-07。Wave 15。s10p5d。練習画面の骨格。試験PASS。試験は practice-screens.browser.test.ts に同居）

### タスク T-111: 運営 render-admin-app.ts（ヘッダー・モード切替・タブ5つ）
- 種別: GUI
- 対象ファイル: src/presentation/admin/render-admin-app.ts
- テストファイル: tests/presentation/admin/render-admin-app.browser.test.ts
- 依存先: T-097, T-099, T-110
- 設計参照: delta-design-presentation-admin.md 1章
- 試験: ブラウザ
- 対応 AC: AC-032・AC-033・AC-034・AC-035・AC-043
- Wave: W16
- 状態: ✅ 完了（2026-12-07。Wave 13。s10p11。練習のログイン必須化（AC-035）・タブ5つ。試験PASS）

### タスク T-112: 運営 handlers.ts・handler-dispatch.ts・handler-actions.ts・handler-forms.ts
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/handlers.ts、src/presentation/admin/handler-dispatch.ts、src/presentation/admin/handler-actions.ts、src/presentation/admin/handler-forms.ts
- テストファイル: tests/presentation/admin/handlers.browser.test.ts、tests/presentation/admin/handler-dispatch.browser.test.ts、tests/presentation/admin/handler-actions.browser.test.ts、tests/presentation/admin/handler-forms.browser.test.ts（既存の試験ファイルがある場合は既存の命名・場所に合わせて更新する）
- 依存先: T-097, T-111, T-110
- 設計参照: delta-design-presentation-admin.md 1章
- 試験: ブラウザ
- 対応 AC: AC-026・AC-031・AC-101
- Wave: W19
- 状態: ✅ 完了（2026-12-07。s10p11。試験を新作業場に更新。PASS）

### タスク T-113: 運営 render-share.ts・share-url.ts
- 種別: GUI
- 対象ファイル: src/presentation/admin/render-share.ts、src/presentation/admin/share-url.ts
- テストファイル: tests/presentation/admin/render-share.browser.test.ts、tests/presentation/admin/share-url.browser.test.ts
- 依存先: T-005
- 設計参照: delta-design-presentation-admin.md 1章
- 試験: ブラウザ
- 対応 AC: AC-094・AC-095
- Wave: W19
- 状態: ✅ 完了（2026-12-07。s10p11。チーム別URL・QR。main.ts で組み立て）

### タスク T-114: 運営 main.ts（起動順・後始末の束ね）
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/main.ts
- テストファイル: tests/presentation/admin/main.browser.test.ts（既存の試験ファイルがある場合は既存の命名・場所に合わせて更新する）
- 依存先: T-071, T-086, T-087, T-088, T-089, T-090, T-091, T-092, T-111, T-112, T-113, T-055, T-062
- 設計参照: delta-design-presentation-admin.md 1章
- 試験: ブラウザ
- 対応 AC: AC-024・AC-025・AC-026・AC-027・AC-034・AC-134・AC-136
- Wave: W20
- 状態: ✅ 完了（2026-12-07。s10p11。再読み込み時のモード復元（AC-125）。試験PASS。main.ts の組み立ての結合試験は未作成）

### タスク T-115: admin.css（追加のみ）
- 種別: GUI
- 対象ファイル: src/presentation/styles/admin.css、src/presentation/styles/base.css
- テストファイル: なし
- 依存先: T-104, T-100, T-101, T-102
- 設計参照: delta-design-presentation-admin.md 3章
- 試験: 試験なし（非プログラム成果物）
- 対応 AC: AC-063・AC-099
- Wave: W23
- 状態: ✅ 完了（2026-12-07。s10p11。見た目は追加のみ。実機の目視は未実施）

### タスク T-116: 運営の廃止ファイル削除（render-practice-score・sessions・handler-practice-remote・render-practice-dialog ほか）
- 種別: 削除
- 対象ファイル: src/presentation/admin/render-practice-score.ts、src/presentation/admin/render-practice-sessions.ts、src/presentation/admin/handler-practice-remote.ts、src/presentation/admin/render-practice-dialog.ts
- テストファイル: 対応する tests/ の廃止対象ファイルを同時に削除
- 依存先: T-111, T-110, T-114
- 設計参照: delta-design-presentation-admin.md 2章
- 試験: 試験なし（非プログラム成果物）
- 対応 AC: AC-043・AC-044・AC-066
- Wave: W21
- 状態: ✅ 完了（2026-12-07。Wave 21。s10p12。廃止ファイル4本は s10p5d が削除済み。参照 0 を検索で確認）

### タスク T-117: 閲覧 routing.ts・dom.ts・view-text.ts
- 種別: 既存変更
- 対象ファイル: src/presentation/viewer/routing.ts、src/presentation/viewer/dom.ts、src/presentation/viewer/view-text.ts
- テストファイル: tests/presentation/viewer/routing.browser.test.ts、tests/presentation/viewer/dom.browser.test.ts、tests/presentation/viewer/view-text.browser.test.ts（既存の試験ファイルがある場合は既存の命名・場所に合わせて更新する）
- 依存先: T-075
- 設計参照: delta-design-presentation-viewer.md 3章
- 試験: ブラウザ
- 対応 AC: AC-019・AC-022
- Wave: W15
- 状態: ✅ 完了（2026-12-07。Wave 15。s10p7b。routing.ts・view-text.ts を更新。dom.ts は変更なし）

### タスク T-118: PaddleTapCounter
- 種別: 新規
- 対象ファイル: src/presentation/viewer/paddle-tap-counter.ts
- テストファイル: tests/presentation/viewer/paddle-tap-counter.test.ts
- 依存先: なし
- 設計参照: delta-design-presentation-viewer.md 3章
- 試験: 単体
- 対応 AC: AC-082・AC-117・AC-143
- Wave: W11
- 状態: ✅ 完了（2026-12-07。Wave 11。s10p6。単体5ケース PASS）

### タスク T-119: 閲覧 paddle-icon.ts・paddle-icon.svg
- 種別: GUI
- 対象ファイル: src/presentation/viewer/paddle-icon.ts、src/presentation/viewer/paddle-icon.svg
- テストファイル: tests/presentation/viewer/paddle-icon.browser.test.ts
- 依存先: T-118
- 設計参照: delta-design-presentation-viewer.md 3章
- 試験: ブラウザ
- 対応 AC: AC-081・AC-082・AC-083・AC-117・AC-143
- Wave: W13
- 状態: ✅ 完了（2026-12-07。Wave 13。s10p7b。paddle-icon.ts・paddle-icon.svg（?raw）・render-header.ts。ブラウザ試験7ケース PASS（48px 以上・10回5秒以内・9回・5秒超・再描画後））

### タスク T-120: 閲覧 render-team-error.ts・render-unpublished.ts・render-state.ts
- 種別: GUI
- 対象ファイル: src/presentation/viewer/render-team-error.ts、src/presentation/viewer/render-unpublished.ts、src/presentation/viewer/render-state.ts
- テストファイル: tests/presentation/viewer/render-team-error.browser.test.ts、tests/presentation/viewer/render-unpublished.browser.test.ts、tests/presentation/viewer/render-state.browser.test.ts
- 依存先: T-075
- 設計参照: delta-design-presentation-viewer.md 3章
- 試験: ブラウザ
- 対応 AC: AC-013・AC-014・AC-015・AC-124
- Wave: W15
- 状態: ✅ 完了（2026-12-07。Wave 15。s10p7b。render-team-error.ts・render-unpublished.ts。ブラウザ試験7ケース PASS）

### タスク T-121: 閲覧 render-practice-today.ts
- 種別: GUI
- 対象ファイル: src/presentation/viewer/render-practice-today.ts
- テストファイル: tests/presentation/viewer/render-practice-today.browser.test.ts
- 依存先: T-076
- 設計参照: delta-design-presentation-viewer.md 3章
- 試験: ブラウザ
- 対応 AC: AC-075・AC-076・AC-079・AC-139・AC-140
- Wave: W12
- 状態: ✅ 完了（2026-12-07。Wave 12。s10p7b。render-practice-today.ts。ブラウザ試験10ケース PASS）

### タスク T-122: 閲覧 練習の画面（render-practice.ts・render-practice-standings.ts・practice-view-text.ts・handler-practice.ts）
- 種別: GUI
- 対象ファイル: src/presentation/viewer/render-practice.ts、src/presentation/viewer/render-practice-standings.ts、src/presentation/viewer/practice-view-text.ts、src/presentation/viewer/handler-practice.ts
- テストファイル: tests/presentation/viewer/render-practice.browser.test.ts、tests/presentation/viewer/render-practice-standings.browser.test.ts、tests/presentation/viewer/practice-view-text.browser.test.ts、tests/presentation/viewer/handler-practice.browser.test.ts
- 依存先: T-076, T-121
- 設計参照: delta-design-presentation-viewer.md 3章
- 試験: ブラウザ
- 対応 AC: AC-075・AC-077・AC-078・AC-080
- Wave: W16
- 状態: ✅ 完了（2026-12-07。Wave 16。s10p7b。render-practice.ts・render-practice-standings.ts・practice-view-text.ts。handler-practice.ts は作らず削除（DS-74））

### タスク T-123: 閲覧 render-app.ts・handlers.ts（タブ廃止・ヘッダー・モード別）
- 種別: GUI
- 対象ファイル: src/presentation/viewer/render-app.ts、src/presentation/viewer/handlers.ts
- テストファイル: tests/presentation/viewer/render-app.browser.test.ts、tests/presentation/viewer/handlers.browser.test.ts
- 依存先: T-117, T-119, T-120, T-122
- 設計参照: delta-design-presentation-viewer.md 3章
- 試験: ブラウザ
- 対応 AC: AC-019・AC-020・AC-076・AC-102・AC-127
- Wave: W19
- 状態: ✅ 完了（2026-12-07。Wave 19。s10p7b。render-app.ts・handlers.ts。タブ廃止、共通ヘッダー、名前選択は交流戦・練習の両方。browser 試験更新・PASS）

### タスク T-124: 閲覧 main.ts（起動順・チーム決定）
- 種別: 既存変更
- 対象ファイル: src/presentation/viewer/main.ts
- テストファイル: tests/presentation/viewer/main.browser.test.ts（既存の試験ファイルがある場合は既存の命名・場所に合わせて更新する）
- 依存先: T-123, T-093, T-094, T-081, T-082, T-083, T-084, T-085
- 設計参照: delta-design-presentation-viewer.md 3章
- 試験: ブラウザ
- 対応 AC: AC-011・AC-012・AC-013・AC-015・AC-016・AC-017・AC-018
- Wave: W21
- 状態: ✅ 完了（2026-12-07。Wave 21。s10p7b。main.ts（起動順・チーム決定）。provisional-team・Unavailable*Reader を削除。main の専用ブラウザ試験は未作成。実機の確認 ⏸（PENDING-030））

### タスク T-125: viewer.css（追加のみ）
- 種別: GUI
- 対象ファイル: src/presentation/styles/viewer.css
- テストファイル: なし
- 依存先: T-119, T-121
- 設計参照: delta-design-presentation-viewer.md 3章
- 試験: 試験なし（非プログラム成果物）
- 対応 AC: AC-099
- Wave: W23
- 状態: ✅ 完了（2026-12-07。Wave 23。s10p7b。viewer.css に追加のみ）

### タスク T-126: 閲覧の廃止ファイル削除（render-practice-list.ts・render-practice-detail.ts）
- 種別: 削除
- 対象ファイル: src/presentation/viewer/render-practice-list.ts、src/presentation/viewer/render-practice-detail.ts
- テストファイル: 対応する tests/ の廃止対象ファイルを同時に削除
- 依存先: T-122, T-124
- 設計参照: delta-design-presentation-viewer.md 3章
- 試験: 試験なし（非プログラム成果物）
- 対応 AC: AC-045・AC-080
- Wave: W22
- 状態: ✅ 完了（2026-12-07。Wave 22。s10p7b。render-practice-list.ts・render-practice-detail.ts と対応する試験を削除）

### タスク T-127: 開発者 dev-ui-state.ts・messages.ts
- 種別: 新規
- 対象ファイル: src/presentation/dev/dev-ui-state.ts、src/presentation/dev/messages.ts
- テストファイル: tests/presentation/dev/dev-ui-state.test.ts、tests/presentation/dev/messages.test.ts
- 依存先: T-079
- 設計参照: delta-design-dev-page.md 1章
- 試験: 単体
- 対応 AC: AC-086・AC-116
- Wave: W18
- 状態: ✅ 完了（2026-12-07。Wave 18。s10p6b。dev-ui-state.ts（入力中PINは状態に持たない）・messages.ts。単体 dev-ui-state 5・messages 10 ケース PASS）

### タスク T-128: 開発者 render-login.ts
- 種別: GUI
- 対象ファイル: src/presentation/dev/render-login.ts
- テストファイル: tests/presentation/dev/render-login.browser.test.ts
- 依存先: T-127, T-078
- 設計参照: delta-design-dev-page.md 1章
- 試験: ブラウザ
- 対応 AC: AC-084・AC-116
- Wave: W19
- 状態: ✅ 完了（2026-12-07。Wave 19。s10p6b。render-login.ts。render.browser.test.ts に収録）

### タスク T-129: 開発者 render-teams.ts
- 種別: GUI
- 対象ファイル: src/presentation/dev/render-teams.ts
- テストファイル: tests/presentation/dev/render-teams.browser.test.ts
- 依存先: T-127
- 設計参照: delta-design-dev-page.md 1章
- 試験: ブラウザ
- 対応 AC: AC-086・AC-087
- Wave: W19
- 状態: ✅ 完了（2026-12-07。Wave 19。s10p6b。render-teams.ts。同上）

### タスク T-130: 開発者 render-dialogs.ts
- 種別: GUI
- 対象ファイル: src/presentation/dev/render-dialogs.ts
- テストファイル: tests/presentation/dev/render-dialogs.browser.test.ts
- 依存先: T-127, T-079
- 設計参照: delta-design-dev-page.md 1・2章
- 試験: ブラウザ
- 対応 AC: AC-086・AC-088・AC-089・AC-090・AC-092・AC-111・AC-133
- Wave: W20
- 状態: ✅ 完了（2026-12-07。Wave 20。s10p6b。render-dialogs.ts。同上）

### タスク T-131: 開発者 render-qr-code.ts
- 種別: GUI
- 対象ファイル: src/presentation/dev/render-qr-code.ts
- テストファイル: tests/presentation/dev/render-qr-code.browser.test.ts
- 依存先: T-005
- 設計参照: delta-design-dev-page.md 1章
- 試験: ブラウザ
- 対応 AC: AC-091
- Wave: W20
- 状態: ✅ 完了（2026-12-07。Wave 20。s10p6b。render-qr-code.ts。黒モジュール描画を実ブラウザで確認）

### タスク T-132: 開発者 handlers.ts
- 種別: 新規
- 対象ファイル: src/presentation/dev/handlers.ts
- テストファイル: tests/presentation/dev/handlers.browser.test.ts
- 依存先: T-128, T-129, T-130, T-131
- 設計参照: delta-design-dev-page.md 1章
- 試験: ブラウザ
- 対応 AC: AC-084・AC-086・AC-088・AC-089・AC-090・AC-091
- Wave: W21
- 状態: ✅ 完了（2026-12-07。Wave 21。s10p6b。handlers.ts。handlers.browser.test.ts 12 ケース PASS）

### タスク T-133: 開発者 main.ts・dev/index.html
- 種別: 新規
- 対象ファイル: src/presentation/dev/main.ts、dev/index.html
- テストファイル: tests/presentation/dev/main.browser.test.ts
- 依存先: T-132, T-096
- 設計参照: delta-design-dev-page.md 1章
- 試験: ブラウザ
- 対応 AC: AC-081・AC-084・AC-116
- Wave: W23
- 状態: ✅ 完了（2026-12-07。Wave 23。s10p6b。main.ts・dev/index.html・public-url.ts。vite build 成功。main.browser.test.ts を追加（s10p10。4 ケース PASS））

### タスク T-134: vite.config.ts（dev エントリの追加）
- 種別: 既存変更
- 対象ファイル: vite.config.ts
- テストファイル: なし
- 依存先: T-133
- 設計参照: delta-design-dev-page.md 3章
- 試験: 試験なし（非プログラム成果物）
- 対応 AC: AC-098
- Wave: W24
- 状態: ✅ 完了（2026-12-07。Wave 24。s10p6b。vite.config.ts の input に dev を追加。vite build で確認）

### タスク T-135: tests/support 統合試験の準備（integration-seed・integration-seeder・admin-integration）
- 種別: 試験
- 対象ファイル: tests/support/integration-seed.ts、tests/support/integration-seeder.ts、tests/support/admin-integration.ts
- テストファイル: （対象ファイルに含む）
- 依存先: T-025
- 設計参照: delta-design-tests.md 3章
- 試験: 統合（CI の db-test で実施）
- 対応 AC: AC-004・AC-100
- Wave: W18
- 状態: ✅ 完了（2026-12-07。Wave 18。s10p10。統合試験の準備を team_login のトークン方式に更新。試験用チーム2つは globalSetup が登録。型・lint 0 件。実行は CI の db-test）

### タスク T-136: tests/support 練習の試験用部品（practice-builders・practice-handler-kit・practice-services-kit）
- 種別: 試験
- 対象ファイル: tests/support/practice-builders.ts、tests/support/practice-handler-kit.ts、tests/support/practice-services-kit.ts
- テストファイル: （対象ファイルに含む）
- 依存先: T-071, T-020
- 設計参照: delta-design-tests.md 3章
- 試験: 単体
- 対応 AC: AC-044
- Wave: W21
- 状態: ✅ 完了（2026-12-07。Wave 21。s10p12。practice-builders を PracticeRecord 用に。pairing-scenario を新規。handler-kit・services-kit は s10p5d の新版を使用）

### タスク T-137: tests/support 管理側の試験用部品（admin-handler-kit・admin-service-kit）
- 種別: 試験
- 対象ファイル: tests/support/admin-handler-kit.ts、tests/support/admin-service-kit.ts
- テストファイル: （対象ファイルに含む）
- 依存先: T-112, T-054
- 設計参照: delta-design-tests.md 3章
- 試験: 単体
- 対応 AC: AC-100
- Wave: W23
- 状態: ✅ 完了（2026-12-07。Wave 24。s10p11。practice-services-kit は s10p5d が新 PracticeRecordServices に更新済み。型エラー0（PENDING-036 解消））

### タスク T-138: 廃止した練習会の型・ポート・実装の削除と試験の削除（domain・application・infrastructure）
- 種別: 削除
- 対象ファイル: src/domain/practice/practice-session.ts、src/domain/practice/practice-session-id.ts、src/domain/practice/practice-session-name.ts、src/domain/practice/practice-session-summary.ts、src/domain/practice/practice-session-json.ts、src/domain/practice/practice-session-json-reader.ts、src/domain/practice/practice-date.ts、src/domain/ports/practice-session-repository.ts、src/application/admin/ports/admin-pin-store.ts、src/infrastructure/admin/session-storage-admin-pin-store.ts、src/application/admin/practice/practice-remote-service.ts、src/application/admin/ports/practice-upload-gateway.ts、src/application/admin/ports/practice-session-store.ts、src/infrastructure/admin/local-storage-practice-session-store.ts、src/infrastructure/admin/practice-store-index.ts、src/infrastructure/admin/supabase-practice-upload-gateway.ts、src/infrastructure/admin/practice-upload-result-mapper.ts、src/infrastructure/supabase/supabase-practice-session-repository.ts、src/infrastructure/supabase/practice-session-mapper.ts
- テストファイル: 対応する tests/ の廃止対象ファイルを同時に削除
- 依存先: T-114, T-124, T-071, T-080, T-075, T-076, T-116, T-126
- 設計参照: delta-design-existing-changes.md 1章・delta-design-tests.md 3章
- 試験: 試験なし（非プログラム成果物）
- 対応 AC: AC-043・AC-044
- Wave: W23
- 状態: ✅ 完了（2026-12-07。Wave 23。s10p12。旧練習会の型・ポート・実装・試験を削除。active・nextId・MAX_TOTAL・legacy-member-id・旧PairingContextBuilder・旧エラーコードも除去）

### タスク T-139: tests/support の旧部品削除（in-memory-practice-session-*・recording-practice-upload-gateway）
- 種別: 削除
- 対象ファイル: tests/support/in-memory-practice-session-repository.ts、tests/support/in-memory-practice-session-store.ts、tests/support/recording-practice-upload-gateway.ts
- テストファイル: 対応する tests/ の廃止対象ファイルを同時に削除
- 依存先: T-138, T-136
- 設計参照: delta-design-tests.md 3章
- 試験: 試験なし（非プログラム成果物）
- 対応 AC: AC-043
- Wave: W24
- 状態: ✅ 完了（2026-12-07。Wave 24。s10p12。旧部品6ファイル削除）

### タスク T-140: 統合試験: 2チーム分離・トークン失効・モード切替の公開反映
- 種別: 試験
- 対象ファイル: tests/integration/team-isolation.integration.test.ts、tests/integration/token-revocation.integration.test.ts、tests/integration/mode-switch.integration.test.ts
- テストファイル: （対象ファイルに含む）
- 依存先: T-135, T-086, T-075, T-083
- 設計参照: delta-design-tests.md 1・2章 S2・S5
- 試験: 統合（CI の db-test で実施）
- 対応 AC: AC-004・AC-021・AC-029・AC-100・AC-101・AC-123
- Wave: W20
- 状態: ✅ 完了（2026-12-07。Wave 20。s10p10。2チーム分離・トークン失効・モード切替の公開反映の統合試験を3ファイルで作成。型・lint 0 件。実行は CI）

### タスク T-141: 統合試験: 練習の自動保存・再送・公開反映
- 種別: 試験
- 対象ファイル: tests/integration/practice-autosave.integration.test.ts
- テストファイル: （対象ファイルに含む）
- 依存先: T-135, T-089, T-092, T-082, T-067
- 設計参照: delta-design-tests.md 1・2章 S6・S7
- 試験: 統合（CI の db-test で実施）
- 対応 AC: AC-036・AC-037・AC-038・AC-039・AC-040・AC-041・AC-042
- Wave: W20
- 状態: ✅ 完了（2026-12-07。Wave 20。s10p10。練習の保存・再送・公開反映の統合試験を RPC 直接で作成。実行は CI。PracticeSyncService まで通す結合は未（DS-95））

### タスク T-142: ブラウザ試験: 練習の一連の流れ・全画面のテーマ・コントラスト
- 種別: 試験
- 対象ファイル: tests/presentation/practice-flow.browser.test.ts、tests/presentation/all-screens-theme.browser.test.ts、tests/presentation/contrast.test.ts
- テストファイル: （対象ファイルに含む）
- 依存先: T-111, T-123, T-133
- 設計参照: delta-design-tests.md 3章
- 試験: ブラウザ
- 対応 AC: AC-099・AC-102
- Wave: W24
- 状態: ✅ 完了（2026-12-07。Wave 24。s10p12。練習の一連の流れ・全画面のテーマ・コントラストを新画面で。ブラウザ試験PASS）

### タスク T-143: 開発者ページ・パドルのブラウザ試験（10回タップ→dev/→ログイン）
- 種別: 試験
- 対象ファイル: tests/presentation/dev/dev-page-flow.browser.test.ts
- テストファイル: （対象ファイルに含む）
- 依存先: T-133, T-124
- 設計参照: delta-design-tests.md 2章 S3・S4
- 試験: ブラウザ
- 対応 AC: AC-081・AC-082・AC-083・AC-084・AC-115・AC-117
- Wave: W24
- 状態: ✅ 完了（2026-12-07。Wave 24。s10p10。パドル10回タップ→dev/→ログインのブラウザ試験を3ケースで作成。PASS）


### タスク T-144: 運営ヘッダーのチーム表示名（AC-088。Step11 動作確認 NG DP-13 からの差し戻し）
- 種別: 既存変更
- 対象ファイル: src/application/admin/mode-service.ts、src/presentation/admin/handler-actions.ts、src/presentation/admin/main.ts、src/presentation/admin/render-admin-app.ts、src/presentation/styles/admin.css
- テストファイル: tests/presentation/admin/render-admin-app.browser.test.ts、tests/application/admin/mode-service.browser.test.ts、tests/presentation/admin/handlers.integration.browser.test.ts
- 依存先: T-055, T-111, T-112, T-114
- 設計参照: delta-gui-design.md 2.5（共通ヘッダー）・design-sync-log.md DS-113〜115
- 試験: 単体・ブラウザ
- 対応 AC: AC-088
- Wave: W25（差し戻し）
- 状態: ✅ 完了（2026-12-07。s10。Step11 動作確認 NG（DP-13: ヘッダーにチーム表示名がない）からの差し戻し。ModeService が表示名を保持し、ヘッダー最上段に .team-name の1行で表示。記録: %TEMP%\s10-t144-record.md。3回目のレビューで PASS）
### タスク T-145: 練習画面・練習選択中の A-MODE でイベント管理の入口を出さない（AC-033。Step11 動作確認 NG MS-03 からの差し戻し）
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/render-admin-app.ts
- テストファイル: tests/presentation/admin/render-admin-app.browser.test.ts
- 依存先: T-111, T-144
- 設計参照: delta-gui-design.md 2.5（共通ヘッダー）・design-sync-log.md DS-116・117
- 試験: ブラウザ
- 対応 AC: AC-033
- Wave: W25（差し戻し）
- 状態: ✅ 完了（2026-12-07。s10。Step11 動作確認 NG（MS-03: 練習の画面に「イベント未選択」ボタンが出る）からの差し戻し。showEventEntry(ctx) をヘッダーの a.event-button と messageScreen の「イベント管理へ」に適用。練習が選択中の A-MODE でも出さない。交流戦・未選択では出す。記録: %TEMP%\s10-t144-record.md・s10-t144-146-fix1-record.md。3回目のレビューで PASS）
### タスク T-146: 練習の未送信キューの画面反映・端末の写し・チーム切替の隔離・ログアウト確認 DLG-10（AC-040・AC-041。Step11 動作確認 NG TP-022/023/024 からの差し戻し）
- 種別: 既存変更
- 対象ファイル: src/application/admin/practice/practice-change-replayer.ts（新規）、practice-record-workspace.ts、practice-sync-service.ts、src/application/admin/ports/practice-state-cache.ts（新規）、src/infrastructure/admin/local-storage-practice-state-cache.ts（新規）、supabase-practice-state-reader.ts、src/presentation/admin/device-copy-policy.ts（新規）、session-lifecycle.ts（新規）、handler-actions.ts、render-admin-app.ts、main.ts
- テストファイル: tests/application/admin/practice/practice-record-workspace-restore.test.ts（および .browser.test.ts）、supabase-practice-state-reader.test.ts、local-storage-practice-state-cache.test.ts、tests/presentation/admin/session-lifecycle.test.ts、handler-actions の試験、tests/support/practice-restore-kit.ts・practice-restore-scenarios.ts
- 依存先: T-067, T-092, T-111, T-112, T-114, T-144
- 設計参照: delta-design-practice-v2.md 2.2.1・delta-gui-design.md 2.5（DLG-10）・design-sync-log.md DS-118〜126
- 試験: 単体・ブラウザ（統合試験 test:integration は未実行）
- 対応 AC: AC-040・AC-041
- Wave: W25（差し戻し）
- 状態: ✅ 完了（2026-12-07。s10。Step11 動作確認 NG（TP-022/023/024: 再読み込み・開き直しで未送信の変更が画面に出ない・再ログインで送信が再開しない）からの差し戻し。fix1・fix2 を経て、設計準拠・コード品質レビューとも3回目で PASS。Low 指摘4件は PENDING-043〜046。記録: %TEMP%\s10-t146-record.md・s10-t144-146-fix1-record.md・s10-t144-146-fix2-record.md）
### タスク T-147: 練習の「今日」を日本時間（JST）にそろえる（AC-046・AC-131・AC-141。Step11 回帰 NG の差し戻し）
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/main.ts、src/presentation/admin/render-admin-app.ts
- テストファイル: tests/domain/practice/play-date.test.ts
- 依存先: T-006, T-111, T-146
- 設計参照: delta-design-practice-v2.md 2.2.1（練習の「今日」は日本時間）・delta-system-requirements.md S-7・design-sync-log.md DS-127・128
- 試験: 単体（端末の時刻帯を UTC・America/Los_Angeles・Asia/Tokyo・Pacific/Auckland に切り替え、JST の 0〜9 時の瞬間が JST の日付になること）
- 対応 AC: AC-046・AC-131・AC-141
- Wave: W26（差し戻し）
- 状態: ✅ 完了（2026-12-08。s10。Step11 回帰 NG（端末が UTC のとき JST の 0〜9 時に、作ったラウンドが Saved 後の再取得で消え、practice-setup・practice-roster・practice-viewer が NG）からの差し戻し。`deps.today` と `render-admin-app.ts` の `today` 既定値を `PlayDate.fromInstant`（JST）に変更。`formatLocalDate` は練習で使わなくなったが残置。記録: %TEMP%\s10-t147-record.md。レビューは2回目で PASS（1回目は試験の日本語が `?` に文字化けで FAIL）。Low 指摘は残置の `format-date.ts`（DS-128）と、時刻帯の担保が純関数の単体試験のみである点）
### タスク T-148: 開き直し・再ログイン時に、読み取り中に確定した変更を結果の先頭に重ねる・読み取りの採用順を揃える（AC-040・AC-041・AC-042。Step11 回帰 NG TP-023/024 の間欠からの差し戻し）
- 種別: 既存変更
- 対象ファイル: src/application/admin/practice/practice-record-workspace.ts
- テストファイル: tests/support/practice-restore-kit.ts、tests/support/practice-restore-scenarios.ts、tests/support/practice-services-kit.ts、tests/application/admin/practice/practice-record-workspace.test.ts、practice-record-roster-import-service.test.ts（sync スタブに `rejected: () => []` を追加）、tests/presentation/admin/handlers.browser.test.ts（typingPin の入力を `fill` に変更。DS-134）
- 依存先: T-146
- 設計参照: delta-design-practice-v2.md 2.2.1（読み取り中に確定した変更の重ね直しと読み取りの採用順）・design-sync-log.md DS-129〜134
- 試験: 単体・ブラウザ（共通シナリオ。開き直しで読み取り中にキュー送信が確定しても結果は 11 のまま／`refreshProgress` が先に完了しても古い `start` で上書きされない／再ログイン直後でも同様／別端末が後から変えたサーバーの最終状態へ収束／遅れて失敗した `start` が記録を空に戻さない）
- 対応 AC: AC-040・AC-041・AC-042
- Wave: W26（差し戻し）
- 状態: ✅ 完了（2026-12-08。s10。Step11 回帰 NG（TP-023/024 の間欠: 開き直し直後に送信済みの結果が 0 に見える）からの差し戻し。`readSeq`・`recordSeq`・`standingsSeq` の採用順、`queuedAtStart` による重ね直し、重ね直しがあり `Saved` なら `start` 後に1回再取得、`Failed` 側の採用順を実装。赤確認あり（修正前で追加3件が失敗。fix1 の2件は該当部分の一時無効化で失敗）。記録: %TEMP%\s10-t148-record.md・s10-t148-fix1-record.md。設計準拠レビューは1回目 FAIL（F-1 Medium）、再レビュー（%TEMP%\s10-t148-review2.md）で設計・コードとも PASS。Low 指摘は PENDING-049・050）
## 網羅性チェック結果
- チェック回数: 2回（1回目で未対応の項目を洗い出し、タスクを追加・修正して2回目で漏れなしを確認）
- 総タスク数: 143件、Wave 数: 24
- 循環依存: なし（トポロジカルソート成功）
- 同一ファイル競合（同じファイルを変更する2タスクに依存関係がない組）: 0件
- AC-001〜AC-144 の対応: 未対応 0件、範囲外の指定 0件。全144件が1つ以上のタスクに対応
- delta-program-structure.md（1章）・delta-design-existing-changes.md（1章）の新規・変更・削除ファイル（264件の記載ファイル名のうち、維持・変更なし・作らない旨のもの 54件を除く）: 未対応 0件
- 除外した維持・変更なしのファイル（機械照合の対象外にした根拠）: matchup-rules.ts（維持（変更なし））、pin-format.ts（変更なし）、math-pairing-random.ts（維持）、text-decoder-roster-csv-reader.ts（維持）、import-header-resolver.ts（維持）、import-text-decoder.ts（維持）、sheetjs-match-table-file-parser.ts（維持）、pairing-combinations.ts（維持）、pairing-cost.ts（維持）、pairing-evaluator.ts（維持）、pairing-limits.ts（維持）、pairing-planner.ts（維持）、pairing-random.ts（維持）、pairing-search.ts（維持）、gender.ts（維持）、matchup-kind.ts（維持）、pair-kind.ts（維持）、practice-member-name.ts（維持）、viewer-home-query.ts（変更なし）、round-navigation.ts（変更なし）、visibility-notifier.ts（変更なし）、read-query.ts（変更なし）、json-reader.ts（変更なし）、supabase-client-factory.ts（変更なし）、supabase-error-translator.ts（変更なし）、admin-rpc-payload-serializer.ts（変更なし）、matchup-policy.ts（作らない）、practice-retention.ts（作らない）、round-number.ts（改名前の名称（practice-round-number.ts））、supabase-practice-state-reader.ts（運営側（infrastructure/admin）の配置で covered）、render-qr-code.ts（運営は変更なし（開発者は新規で covered））、practice-session-id.ts（covered）、vite-env.d.ts（変更不要（vite/client で足りる））、render-home.ts（変更なし）、render-picker.ts（変更なし）、render-round.ts（変更なし）、render-round-nav.ts（変更なし）、render-progress.ts（変更なし（交流戦））、render-edit.ts（変更なし（交流戦））、render-import.ts（変更なし（交流戦））、render-settings.ts（変更なし（交流戦））、render-events.ts（変更なし（交流戦））、render-dialog.ts（変更なし（交流戦））、handler-rename.ts（変更なし（交流戦））、handler-support.ts（変更なし）、template-csv.ts（変更なし）、settings-form.ts（変更なし）、focus-memory.ts（変更なし）、in-memory-practice-session-repository(.test).ts（試験用部品の削除タスクで covered）、in-memory-practice-session-store(.test).ts（試験用部品の削除タスクで covered）、recording-practice-upload-gateway(.test).ts（試験用部品の削除タスクで covered）、practice-builders(.test).ts（試験用部品の更新タスクで covered）、dist-check.d.mts（covered）

## タスクサマリー
- 新規: 40件
- 既存変更: 42件
- DB: 6件
- CI: 1件
- スクリプト: 6件
- 試験: 17件
- 削除: 5件
- 文書: 1件
- GUI: 25件
- 合計: 143件（Wave 24）。Step11 動作確認 NG からの差し戻し T-144〜T-146（既存変更。Wave 25）と、回帰 NG からの差し戻し T-147・T-148（既存変更。Wave 26）を追加し、148件

## 手動確認が必要な点（実装時）
- 既存変更タスクの試験ファイルは、`tests/` の既存の名前（`.browser.test.ts`・`.integration.test.ts` など）に合わせる。上のテストファイル欄は設計の命名規則からの推定値。
- 削除タスク（T-138 ほか）は、`tsc` と lint が通ることを確認してから実行する（依存先にすべての置換タスクを入れてある）。
- tests/presentation 以下の既存ブラウザ試験のうち、運営・閲覧の個別ファイルの追従は、対応する画面タスク（W の GUI タスク）の「テストファイル」欄に含めた。
