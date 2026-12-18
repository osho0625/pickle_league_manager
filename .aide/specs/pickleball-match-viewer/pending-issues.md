# 未対応の問題一覧

## 概要
- プロジェクト: pickleball-match-viewer
- 最終更新: 2026-12-18 13:27（変更WF 202612181031-viewer-my-match-nav の Step13 で PENDING-057 の備考に追記し、PENDING-060 を追加。既存の記述は変更なし）。以前: 2026-12-17 18:50（変更WF 202612171444-viewer-my-match-and-draw の Step13 で PENDING-057 の備考に追記し、対応済みの PENDING-058 を削除）。以前: 2026-12-16 13:15（バグ修正WF 202612161123-no-event-create-entry の Step11 で PENDING-059 を追加し、PENDING-057 の備考に追記。既存の記述は変更なし）。以前: 2026-12-10 18:00（変更WF 202612081900-practice-simplify-header の Step11 で PENDING-054・055 を追加。既存の記述は変更なし）。以前: 2026-12-08 18:00（変更WF 202612081030-admin-tabs-practice-ui の Step11 で PENDING-051〜053 を追加。既存の記述は変更なし）。以前: 2026-12-07 23:30（変更WF 202612071524-team-mode-redesign の Step11 差し戻し（T-144〜146）の再レビュー3回目の Low 指摘として PENDING-043〜046 を追加。既存の記述は変更なし）。以前: 2026-12-07 14:25（変更WF 202612051511-practice-pairing の Step13・フェーズ3 で PENDING-011 を追加。既存の記述は変更なし）。以前: 2026-12-07 09:58（変更WF 202612051511-practice-pairing の Step10 の締めで PENDING-009 を追加し、PENDING-001 に追記。既存の記述は変更なし）。以前: 2026-12-04 23:40（変更WF 202612042124-rename-member-propagation の Step11 で PENDING-008 を追加し、PENDING-001 に追記・PENDING-007 の備考を更新。既存の記述は変更なし）。以前: 2026-12-04 18:58（変更WF 202612041629-icons-round-table の最終フェーズで PENDING-006 を追加。既存の記述は変更なし）。以前: 2026-12-04 15:31（変更WF 202612041255-viewer-round-navigation の最終フェーズで PENDING-004・PENDING-005 を追加。既存の記述は変更なし）。以前: 2026-12-04 15:27（PENDING-004 を追加）。以前: 2026-12-04（変更WF 202612041255-viewer-round-navigation の D-026 で PENDING-001 に統合試験の保留を追記。既存の記述は変更なし）。以前: 2026-12-03 17:28（変更WF最終フェーズで PENDING-003 を追加し、PENDING-001・002 の状態を確認。内容の変更なし）。以前: 2026-12-02 のユーザー決定を反映（PENDING-001 の実行方針をローカル Supabase に変更し、実機確認の範囲を追記）。以前: 2026-12-05（フェーズ7の統合試験を PENDING-001 の対象3に追記）

## 問題一覧

### PENDING-001: DBテスト（npm run test:db）と統合試験を、Docker が使える PC のローカル Supabase で実行し結果を確認する
- 発生日時: 2026-12-01 20:50
- 発見元ワークフロー: 実装ワークフロー（fs-impl-phase4-execution）
- 発見元ドキュメントフォルダ: .aide/specs/pickleball-match-viewer
- 発見フェーズ: フェーズ2（Supabase DB。タスク54〜57）・フェーズ3（共通インフラ。タスク60・63〜65）
- 種別: その他（試験の実行保留。ユーザー判断）
- 重要度: 高（実装WFの最終チェック前に解消が必要な残件）
- 詳細: 社内SSLプロキシの証明書が期限切れで、試験用Supabase（DB接続・API）へのTLS検証に失敗し、DB接続を伴う試験を実行できない。ユーザーが「DB接続テストは今回飛ばす。実運用は社内プロキシを通らない」と判断したため、次の試験は実行せず保留とした。工程チェック表の該当 run_test 行は `⏸ 保留` にしてあり、`✅ done` にしていない。
  - 対象1（pgTAP）: `supabase/tests/database/01〜06`（`npm run test:db`）
  - 対象2（同時実行確認）: `scripts/verify-db-concurrency.mjs`（`npm run verify:db-concurrency`）
  - 対象3（統合試験）: `*.integration.test.ts`（`npm run test:integration`）。現時点で作成済みのもの: `tests/infrastructure/supabase/` の `supabase-client-factory`・`supabase-event-repository`・`supabase-match-table-repository`・`supabase-event-change-notifier`。フェーズ4で追加: `tests/application/viewer/viewer-sync-service.integration.browser.test.ts`（7件）・`tests/presentation/viewer/handlers.integration.browser.test.ts`（9件。実ブラウザ＋試験用Supabase。`npm run test:integration` の `integration-browser` プロジェクトで実行。対応する run_test 行は 68.1・84.1）。フェーズ5（運営基盤。2026-12-02）で追加（計64件。対応する run_test 行は 93.1〜93.10・94.1〜94.10・95.1・96.1〜96.6・99.1・100.1・101.1）: `tests/infrastructure/admin/supabase-admin-command-gateway.integration.test.ts`（28件）・`tests/application/admin/admin-session.integration.test.ts`（6件。5回連続の誤PINで試験用DBが60秒ロックされ、ロック解除を実時間で待つ）・`tests/application/admin/authorized-command-executor.integration.test.ts`（6件）・`tests/application/admin/authorized-command-executor.integration.browser.test.ts`（2件。実ブラウザ＋実sessionStorage）・`tests/application/admin/admin-workspace.integration.test.ts`（9件。実Realtime）・`tests/application/admin/undo/restore-round-operation.integration.test.ts`（5件）・`restore-slot-name-operation.integration.test.ts`（4件）・`restore-match-table-operation.integration.test.ts`（4件）。フェーズ6（運営ユースケースサービス。2026-12-03）で追加（計48件。対応する run_test 行は 109.1・109.2・110.1〜110.4・111.1〜111.3・112.1〜112.7）: `tests/application/admin/match-table-import-service.integration.test.ts`（8件。実パーサー・実ファイルで保存・上書き・Undo復元・競合）・`match-table-edit-service.integration.test.ts`（14件）・`round-switch-service.integration.test.ts`（10件）・`event-admin-service.integration.test.ts`（15件。現在イベントを書き換える）。フェーズ7（運営ページ プレゼンテーション。2026-12-05）で追加（計16件。対応する run_test 行は 131.1）: `tests/presentation/admin/handlers.integration.browser.test.ts`（実ブラウザ＋試験用Supabase。`npm run test:integration` の `integration-browser` プロジェクトで実行。ログイン・進行と取り消し・名前編集・休憩者割当・取込上書きと取り消し・設定と名簿・未保存確認・イベント管理・共有。誤PINは1回だけ入力する）。あわせて運営ページの実機確認（testing/manual-test-plan.md の MT-017〜MT-019。ユーザー確認待ち）も、この環境で行う。以後のフェーズで増える統合試験も同じ項目に追記する。あわせて、閲覧ページの実機確認（testing/manual-test-plan.md の MT-005〜MT-012。ユーザー確認待ち）も、この環境で行う
- 前提（2026-12-02 のユーザー決定で、ローカル Supabase 前提に変更。上の「社内プロキシ」「試験用DB」の記述は発生時点の経緯）:
  - Docker が使える PC（Docker Desktop は従業員250人以上の企業の業務利用で有料ライセンスが必要）で、`npx supabase start` → `npx supabase db reset` を実行する（dev-environment.md 10章）
  - 試験用PINをローカルDBに `select private.set_admin_pin('<試験用PIN>');` で登録し、`.env.test.local` の `SUPABASE_TEST_URL`・`SUPABASE_TEST_PUBLISHABLE_KEY` を `supabase status` のローカルの値に、`SUPABASE_TEST_ADMIN_PIN` を試験用PINにする（手順: `.aide/specs/pickleball-match-viewer/testing/test-db-pin-registration.md`）
  - `SUPABASE_TEST_DB_URL` に `supabase status` の DB URL を設定する（TLS不要）。pgTAP は `npm run test:db` のほか `npx supabase test db` も使える
  - 本番プロジェクト（Ref `veidurlusytdgczwrlyr`）では統合試験を実行しない。試験用クラウドプロジェクト（Ref `omotrddiogwgnsbqgfxq`）は一時停止中で使用しない
- 確認してほしいこと:
  1. 対象1〜3がすべて成功すること。失敗があれば原因を直し、工程チェック表の該当 run_test 行を `✅ done` に更新する
  2. `tests/fixtures/get-snapshot.json` は、`get_snapshot` の契約（infra-interface-design.md 2.5）から作った値である（試験用DBに接続できないため、実DBの出力そのものではない）。統合試験の成功で契約どおりの形が返ることを確認し、差があれば fixture と `SnapshotMapper` を直す
  3. 新方式の公開キー（`sb_publishable_`）で RPC・Realtime が動くこと（infra-interface-design.md 5.3 の 3）、`abortSignal` によるタイムアウトが効くこと（同 6）
- 再現手順: `npm run test:db` を社内プロキシ経由で実行するとTLS検証に失敗する
- 期待動作: 全試験が成功する
- 実際の動作: 未実行（保留）
- 関連ファイル: supabase/tests/database/01〜06、scripts/run-db-tests.mjs、scripts/verify-db-concurrency.mjs、tests/**/*.integration.test.ts、tests/support/integration-*.ts、tests/fixtures/get-snapshot.json、.aide/specs/pickleball-match-viewer/impl-process-checklist.md（⏸ 保留の行）
- 推奨対応ワークフロー: 変更（試験の実行と、失敗した場合の修正）。実装WFの最終チェック（fs-impl-phase5）の前に解消する
- 対応状況: 未対応
- 備考: フェーズ2の run_test 行には、保留前に記録された「実DBで全PASS」という結果が残っている。今回の再実行では確認できていないため、`⏸ 保留` に戻し、過去記録として出力欄に残した。統合試験は `--no-file-parallelism` で直列に実行する（`npm run test:integration` に反映済み。現在イベントを書き換えるため）。統合試験は試験用DBへ試験データ（イベント）を追加する。削除用のRPCは無いため、必要なら試験用プロジェクトのダッシュボードで削除する（ローカル Supabase では `supabase db reset` で消える）
- 追記 2026-12-02（ユーザー決定。この PENDING は閉じない）:
  - 実行方針: DBテスト（`npm run test:db`）と統合試験（`npm run test:integration`）は、後日、Docker が使える PC でローカルの Supabase（`supabase start`）を立ち上げて実行する。それまで実装WFのフェーズ4（fs-impl-phase4）は「試験待ち」で停止する。再開時は 試験実行 → Step2 → 後処理 → fs-impl-phase5。
  - 背景: 試験用プロジェクト（Ref `omotrddiogwgnsbqgfxq`）は一時停止中。Free プランの2枠を、本番（Ref `veidurlusytdgczwrlyr`）と別組織のプロジェクトが使っているため。本番は東京リージョン、マイグレーション6本適用済み、本番PIN登録済み、GitHub Pages に公開済み（Actions 3ジョブ成功、run 46812308877）。
  - 実機確認（ユーザーが本番環境で testing/manual-test-plan.md の MT-005〜019 を実施し「問題なく動いた」と回答）で確かめられた範囲: 閲覧ページ（名前選択・自分の試合・全コート表示・自動反映・通信断の表示・スマホ表示）、運営ページ（ログイン・取込・進行・編集・設定・共有・イベント管理・スマホ操作）の通常操作。manual-test-plan.md では MT-005〜012・014・015・017・019 を合格として記録した。
  - まだ確かめていない範囲（統合試験・DBテストで確かめる）:
    1. PIN を5回続けて誤ったときのロックと、60秒後の復帰（実機確認では PIN を壊すような操作をしていない前提。実施したかはユーザーに未確認）
    2. 同時操作の競合（複数端末の同時保存、競合メッセージ、`verify:db-concurrency` の2接続確認）
    3. Undo の細部（期限切れ・置換・失敗後の再試行・復元の中身）
    4. RPC の拒否系（PIN 無効・PIN 未設定・ロック中の正しいPIN・範囲外の値・存在しない対象など、画面からは出しにくい拒否）
    5. pgTAP（RLS・権限・`private` スキーマ非公開）と、`tests/fixtures/get-snapshot.json` が実DBの `get_snapshot` と一致すること
  - MT-004・MT-013・MT-016・MT-018 は統合試験の実行そのものなので、本番での実機確認の対象外。manual-test-plan.md では保留のままにした。
  - 解消後の作業: 対象1〜3が全件成功したら、該当 run_test 行（工程チェック表）を `✅ done` に更新し、この PENDING を削除する（pending-issues-management の delete モード）。
- 追記 2026-12-03（変更WF ui-roster-open-propagation。実装WF Step10・W12 の D-069。ユーザー指示による追記。既存の記述は変更していない。この PENDING は閉じない）:
  - 経緯: 変更WF「名簿の自動作成・OPEN の伝播・白テーマ・全コート行列表」（changes/202612021415-ui-roster-open-propagation）で、新しいマイグレーション2本（7本目 `20261202100000_roster_absent_column.sql`・8本目 `20261202100100_rpc_import_and_open_propagation.sql`）と関連の試験を作成した。ユーザー判断（approach.md R1・R2）で、ローカル Supabase の `npm run test:db`・`npm run test:integration` を通さずに本番へ適用して公開する。そのため、次の試験は作成とレビューまで行い、実行は保留にした（工程チェック表 impl-process-checklist.md の該当 run_test 行は `⏸ 保留`）。
  - 対象1（pgTAP）に追加: 新規 `supabase/tests/database/07_rpc_roster_import_and_open_propagation.test.sql`（plan 116。新RPC3本・補助関数2本・`admin_assign_rest_player` の再定義と権限）。更新した既存の試験: `01_rls_and_grants.test.sql`（plan 140。列 `absent_from_round` の直接 UPDATE 拒否と CHECK・新RPC3本の実行権限・`private` 補助関数の到達不能）・`03_rpc_read.test.sql`（plan 38。`get_snapshot` の `roster.members`・`absent`）・`04_rpc_admin_event_and_settings.test.sql`（plan 148。旧RPC `admin_replace_roster` の互換と、`admin_*` が13関数になった件数）・`05_rpc_admin_match_table.test.sql`（plan 113。欠席者の割当拒否）・`06_atomicity_and_idempotency.test.sql`（plan 64。ロック順の検査を新RPCにも拡張）。実行は `npm run test:db`。
  - 対象3（統合試験）に追加（新RPC3本に対応するゲートウェイ・取込・編集・Undo の統合試験。作成・更新したもの）: `tests/application/admin/undo/restore-open-slots-operation.integration.test.ts`（新規）・`restore-match-table-operation.integration.test.ts`・`tests/application/admin/match-table-edit-service.integration.test.ts`・`match-table-import-service.integration.test.ts`・`event-admin-service.integration.test.ts`・`tests/infrastructure/admin/supabase-admin-command-gateway.integration.test.ts`・`tests/infrastructure/supabase/supabase-event-repository.integration.test.ts`・`tests/application/admin/authorized-command-executor.integration.test.ts`・`tests/presentation/viewer/handlers.integration.browser.test.ts`・`tests/presentation/admin/handlers.integration.browser.test.ts`。投入ヘルパー `tests/support/integration-seeder.ts` の `importMatchTable`（新RPC `admin_import_match_table` を呼ぶ）も、これらの統合試験の実行で確かめる。なお、上の対象3の旧記載のうち `restore-slot-name-operation.integration.test.ts` は、本変更で `RestoreSlotNameOperation` を廃止したため削除済み（実行対象から外れる）。
  - 今回の実行では検証されない振る舞い（統合試験が成功応答を要するため）: ゲートウェイの成功応答の読み取り（取込・OPEN 化・復元の戻り）、`RestoreOpenSlotsOperation` の一部スキップの通知（`onSkipped`）、`MatchTableImportService.commit` の直前の再取得、`MatchTableEditService.openSlot` の変更なし（NO_CHANGE）。補う手段は、本番の動作確認スクリプト（RPC 側）と、公開後の手動試験 MT-024・MT-025（delta-design-rollout-tests.md R10）。
  - 追加の確認: 本番で実行する動作確認（`scripts/smoke-prod-rpc.mjs`）は代替であり、この PENDING の解消条件（ローカル Supabase での成功）を満たさない。解消条件は従来どおり、対象1〜3の全件成功。実行して失敗した場合は、本番のデータ・RPC を直す修正を新しい変更ワークフローで行う。
- 追記 2026-12-04（変更WF 202612041255-viewer-round-navigation。実装 Step10・W5〜W7 の D-026。既存の記述は変更していない。この PENDING は閉じない。対応状況は「未対応」のまま）:
  - 対象3（統合試験）に追加: `tests/presentation/viewer/handlers.integration.browser.test.ts`（変更WF 202612041255-viewer-round-navigation で更新。実ブラウザ＋ローカル Supabase。`npm run test:integration` の `integration-browser` プロジェクトで実行）。旧 `allCourts_*` 3件（自動スクロール・行列表）を削除し、現在ラウンド画面の追従と固定表示（AC-014・015・016。固定なしの追従・固定ありで動かない・戻るで新しい現在ラウンドへ・固定が基準に追いついたら追従に戻る・タブ移動で初期表示）、自分の試合のラウンドカード（AC-021・025・026。次の試合への追従・固定ありで動かない・名前の選び直しで次の試合に戻る）の統合試験を追加した。作成とレビューまでを行い、run_test は保留（工程チェック表 changes/202612041255-viewer-round-navigation/impl-process-checklist.md の D-019::run_test は `⏸ 保留`）。解消条件（ローカル Supabase で全件成功）は従来どおり。
  - 補う手段（この変更の範囲）: 固定表示の整理 `ViewerHomeQuery.settlePins` と `resolveRoundNavigation`・`settlePinnedRound` の単体試験（`tests/application/viewer/viewer-home-query.test.ts`・`round-navigation.test.ts`）、`show-round` の操作の実ブラウザ試験（`tests/presentation/viewer/handlers.browser.test.ts`）、`render-app`・`render-home`・`render-round` の実ブラウザ試験、動作確認 Step で作る MT-027（運営が現在ラウンドを進めたときの追従の実機確認）。取得済みスナップショットに対する `refresh` から `settlePins` が呼ばれる経路は、統合試験の実行までは実ブラウザ単体では確かめられない。
- 追記 2026-12-04（変更WF 202612042124-rename-member-propagation。実装 Step10・Step11。既存の記述は変更していない。この PENDING は閉じない。対応状況は「未対応」のまま）:
  - 対象1（pgTAP）に追加: 新規 `supabase/tests/database/08_rpc_rename_member.test.sql`（plan 103。新RPC `admin_rename_member`・`admin_restore_rename_member` と補助関数 `private.rewrite_roster`）。更新した既存の試験: `01_rls_and_grants.test.sql`（plan 150。新RPC2本の実行権限・`private.rewrite_roster` の到達不能）・`04_rpc_admin_event_and_settings.test.sql`（plan 152。`admin_*` が15関数になった件数）・`06_atomicity_and_idempotency.test.sql`（plan 68。ロック順の検査を新RPCにも拡張）。新規マイグレーション9は `supabase/migrations/20261204220000_rpc_rename_member.sql`。構文は libpg-query で確認したのみで、DBでは実行していない。TS 側 `RenamePlan` と SQL の判定の乖離は、共通ケース表（C1〜C18）を `rename-plan.test.ts` と 08 で同じ番号・期待値で検証する設計だが、08 の実行は保留。
  - 対象3（統合試験）に追加・更新（作成・レビューまで。実行は保留）: `tests/application/admin/undo/restore-rename-operation.integration.test.ts`（新規・8件）・`tests/application/admin/match-table-edit-service.integration.test.ts`（6件追加）・`tests/infrastructure/admin/supabase-admin-command-gateway.integration.test.ts`・`tests/presentation/admin/handlers.integration.browser.test.ts`（3件更新）。
  - 今回の実行では検証されない振る舞い: 新RPCの成功応答の形（`admin_rename_member`・`admin_restore_rename_member` の戻り）と実DBでの保存・取り消し。補う手段: ローカルの開発サーバー＋Chrome＋偽サーバー（SQL の判定を JS に写したもの。実DBではない）での画面の確認（変更WF の testing/ 配下の試験書。15件OK）と、リリース時にオーケストレータが本番で行う確認（PINを使わない範囲）、公開後のスマホ実機（PENDING-008。MT-030〜032）。
- 追記 2026-12-07（変更WF 202612051511-practice-pairing。実装 Step10・Wave 15〜18 の D-001〜D-004・D-063・D-064・D-106・D-108。既存の記述は変更していない。この PENDING は閉じない。対応状況は「未対応」のまま）:
  - 対象1（pgTAP）に追加・更新（作成・レビューまで。実行は保留。工程チェック表 changes/202612051511-practice-pairing/impl-process-checklist.md の D-001-1〜D-001-10・D-002・D-003・D-004 の run_test は `⏸ 保留`）: 新規マイグレーション10本目 `supabase/migrations/20261205200000_practice_sessions.sql`（テーブル practice_sessions・RLS・補助関数3本・読み取り RPC 3本・PIN つき書き込み RPC 2本）。新規 `supabase/tests/database/09_rpc_practice_sessions.test.sql`（plan 136。構造・許可と拒否・アップロード〔新規・上書き・不正入力・500件〕・削除・読み取り・PIN ロック共有 AC-100・PIN 検証が先）。更新した既存の試験: `01_rls_and_grants.test.sql`（plan 195）・`04_rpc_admin_event_and_settings.test.sql`（plan 156。`admin_*` の関数の件数）。実行手順: 試験用 DB に `supabase db push` のうえ `npm run test:db`（SUPABASE_TEST_DB_URL が必要）。
  - 対象3（統合試験）に追加・更新（作成・型検査・lint までは通過。実行は保留。該当 run_test は `⏸ 保留`）: 新規 `tests/infrastructure/supabase/supabase-practice-session-repository.integration.test.ts`（5件。D-063。AC-054・056・058・059・062）・新規 `tests/infrastructure/admin/supabase-practice-upload-gateway.integration.test.ts`（5件。D-064。AC-050〜056・100。ロックを起こす試験は他の統合試験を巻き込むため入れず pgTAP に任せる＝DS-18）。更新: `tests/presentation/admin/handlers.integration.browser.test.ts`（D-106。AdminServices に practice を追加。既存の観点は不変）・`tests/presentation/viewer/handlers.integration.browser.test.ts`（D-108。practice・practiceView を追加。既存の観点は不変）。
  - 今回の実行では検証されない振る舞い: 新 RPC 5本の成功応答の形と実 DB での保存・上書き・削除、PIN ロックの共有（AC-100）、公開キーでの直接書き込みの拒否。補う手段: 単体・実ブラウザの試験（実クラス・実 localStorage の通し試験 practice-flow.browser.test.ts を含む）と、リリース時にオーケストレータが本番で行う PIN を使わない範囲の確認。

### PENDING-002: mockups/admin-login.html の区切り線に暗い色（#3A4552）が残っている
- 発生日時: 2026-12-03
- 発見元ワークフロー: 変更ワークフロー（fs-change-phase2-impl。実装WF Step10・W13）
- 発見元ドキュメントフォルダ: .aide/specs/pickleball-match-viewer/changes/202612021415-ui-roster-open-propagation
- 発見フェーズ: Step10（D-078 のモック確認中）
- 種別: その他（スコープ外。モックの色の残り）
- 重要度: 低（使い捨てのモック。`<hr>` の線の色だけ。背景・文字は白テーマ）
- 詳細: `mockups/admin-login.html` 10行の `<hr style="border-color:#3A4552;...">` が旧ダークテーマの色のまま。モックの一覧に admin-login は含まれていなかった（D-070〜D-079 の対象外）ため、今回は変更していない。同じ指定があった `viewer-home.html` は D-078 で `var(--line)` に直した。
- 解消案: 次にモックを触るとき `border-color:var(--line)` にする。
- 対応状況: 未対応（2026-12-03 の変更WF最終フェーズで状態を確認。変更なし）

### PENDING-003: ユーザー実施の動作確認36項目（運営PINとスマホの実機操作が必要なもの）を、画面の公開後に実施する
- 発生日時: 2026-12-03 17:28
- 発見元ワークフロー: 変更ワークフロー（fs-change-phase2-impl の Step11。fs-change-phase3-final-check で登録）
- 発見元ドキュメントフォルダ: .aide/specs/pickleball-match-viewer/changes/202612021415-ui-roster-open-propagation
- 発見フェーズ: フェーズ2 Step11（動作確認。ユーザー承認はユーザーの包括的な委任指示『Kiroの判断でどんどん進めて、WFを回し切って欲しい』による。SKILL の完了条件からの逸脱としてフェーズ2レポートに明記済み）
- 種別: その他（動作確認の実施保留。ユーザー判断）
- 重要度: 中（公開後すぐに実施する。問題があれば変更WFで対応）
- 詳細: 運営PIN（ユーザーだけが知る）の入力やスマホの実機操作が要る動作確認36項目は、AIでは実施できないため未実施。試験書の確認結果欄は「ユーザー実施待ち」。AI実施41項目（全77項目のうち）は実施済み。
  - 試験書（`.aide/specs/pickleball-match-viewer/changes/202612021415-ui-roster-open-propagation/testing/` 配下）: `test-function-list.md`（実施順の一覧・受入基準との対応表）、`test-rollout-db-smoke-test-plan.md`、`test-white-theme-test-plan.md`、`test-now-here-text-test-plan.md`、`test-all-court-table-test-plan.md`、`test-roster-auto-create-test-plan.md`、`test-open-propagation-test-plan.md`、`test-regression-viewer-admin-test-plan.md`。試験データは `testing/data/`（test-4r2c.csv・test-30r6c.csv・test-104names.csv・test-8names.csv）。
  - ユーザー実施の項目ID（36項目）: F6 rollout-db-smoke: RO-06・RO-07・RO-09（3） ／ F1 white-theme: WT-05・WT-06・WT-07・WT-08・WT-09（5） ／ F2 now-here-text: NH-06・NH-07（2） ／ F3 all-court-table: AT-11・AT-12（2） ／ F4 roster-auto-create: RA-01・RA-02・RA-05・RA-07・RA-08・RA-09・RA-11・RA-12（8） ／ F5 open-propagation: OP-01・OP-03・OP-05・OP-06・OP-08・OP-09・OP-10・OP-12（8） ／ F7 regression-viewer-admin: RG-04・RG-05・RG-06・RG-07・RG-08・RG-10・RG-11・RG-12（8）。合計3+5+2+2+8+8+8=36。
  - あわせて再確認: RA-06（AI の環境では実施不可。RA-05 の後にユーザーが再確認する）。
  - 実施の順序と注意: `test-function-list.md` の「試験の実施順」に従う（RA-01 で試験専用イベントを作り、手順4で「コート数を2にする」。RG-07 は OP-01 の前に実施。試験専用イベントは RO-09 で削除し、元の現在イベントに戻す）。本番に作るのは名前に「試験用」を含むイベントだけ。
  - 関連: `testing/manual-test-plan.md` の MT-020〜MT-026（公開後に実機で確認する項目）と内容が重なる。
- 再現手順: 該当なし（動作確認の実施）
- 期待動作: 36項目すべてが試験書の期待結果どおりになる
- 実際の動作: 未実施
- 関連ファイル: 上記の試験書、`scripts/smoke-prod-rpc.mjs`（RO-06・RO-07 で使う。PIN はユーザー）、`.aide/specs/pickleball-match-viewer/testing/manual-test-plan.md`、`.aide/tmp/fs-change-phase2-report.txt` の Step11（実施結果の記録。WF完了後に削除されるため、要点は本項目に転記済み）
- 推奨対応ワークフロー: 変更（問題が見つかった場合の修正）。実施自体はユーザーが画面の公開後に行う
- 対応状況: 未対応
- 備考: PENDING-001（DB試験・統合試験の保留）の解消条件とは別で、本項目の成功は PENDING-001 の解消条件を満たさない。

### PENDING-004: ユーザー実施の動作確認23項目（運営PINとスマホの実機操作が必要なもの）を、画面の公開後に実施する
- 発生日時: 2026-12-04 15:27
- 発見元ワークフロー: 変更ワークフロー（fs-change-phase2-impl の Step11。fs-change-phase3-final-check で登録）
- 発見元ドキュメントフォルダ: .aide/specs/pickleball-match-viewer/changes/202612041255-viewer-round-navigation
- 発見フェーズ: フェーズ2 Step11（動作確認。ユーザー承認はユーザーの委任指示『私の判断で最後まで進めてよい』による。SKILL の完了条件〔動作確認が全てOK・ユーザー個別承認〕からの逸脱としてフェーズ2レポートに明記済み）
- 種別: その他（動作確認の実施保留。ユーザー判断）
- 重要度: 中（公開後すぐに実施する。問題があれば変更WFで対応）
- 詳細: 運営PIN（ユーザーだけが知る）の入力・試験用イベントの用意・スマホの実機操作が要る動作確認23項目は、AIでは実施できないため未実施。試験書の確認結果欄は「ユーザー実施待ち」（一部は、受信した応答の現在ラウンドだけをブラウザ内で書き換える方法での「AI参考確認」を記録済み。参考確認は運営の実運用での確認の代わりにはならない）。全43項目のうち AI実施20項目は実施済み（OK 19・NG 0・実施不可1〔CR-07。本番に名簿0件のイベントが無いため〕）。
  - 試験書（`.aide/specs/pickleball-match-viewer/changes/202612041255-viewer-round-navigation/testing/` 配下）: `test-function-list.md`（機能 F1〜F4・試験書にしないものの担保手段・MT-027〜029 との対応）、`test-現在ラウンド画面-test-plan.md`、`test-ラウンド切替-test-plan.md`、`test-自分の試合ラウンド移動-test-plan.md`、`test-閲覧既存機能リグレッション-test-plan.md`。エビデンス（スクリーンショット24枚）は `testing/evidence/`。
  - ユーザー実施の項目ID（23項目）: 現在ラウンド画面: CR-09・CR-10・CR-11・CR-12（4） ／ ラウンド切替: RN-09・RN-10・RN-11・RN-12・RN-13・RN-14（6） ／ 自分の試合ラウンド移動: MH-02・MH-03・MH-04・MH-05・MH-06・MH-07・MH-08・MH-09・MH-10・MH-11・MH-12（11） ／ 閲覧既存機能リグレッション: RG-04・RG-05（2）。合計 4+6+11+2=23。
  - あわせて再確認: CR-07（実施不可。名簿が0件のイベントで「名前を選べない表示」を確認する）。MH-04（欠席のラウンドの表示。欠席者が必要）・MH-10（試合表に無い名前。小林などを使う）は、本番データでは作れないため、試験用イベントを用意して確認する。
  - 関連: `testing/manual-test-plan.md` の MT-027〜029（公開後に実機で確認する項目）と内容が重なる。追従の統合試験（AC-014・015・025・026）はローカル Supabase が無く PENDING-001 で保留中のため、RN-10・RN-11・RN-12・MH-08・MH-09 が運営の実運用での追従の確認になる。
- 再現手順: 該当なし（動作確認の実施）
- 期待動作: 23項目すべてが試験書の期待結果どおりになる
- 実際の動作: 未実施
- 関連ファイル: 上記の試験書、`.aide/specs/pickleball-match-viewer/testing/manual-test-plan.md`（MT-027〜029）、`.aide/tmp/fs-change-phase2-report.txt` の Step11（実施結果の記録。WF完了後に削除されるため、要点は本項目に転記済み）、`src/presentation/viewer/`・`src/application/viewer/round-navigation.ts`
- 推奨対応ワークフロー: 変更（問題が見つかった場合の修正）。実施自体はユーザーが画面の公開後に行う
- 対応状況: 未対応
- 備考: PENDING-001（DB試験・統合試験の保留）・PENDING-003（変更WF 202612021415 のユーザー実施36項目）とは別の項目。本項目の成功は、それらの解消条件を満たさない。delta-design.md 懸念事項 #9（未開始のときの戻るボタンの名前「現在ラウンドに戻る」）・#10（最後の出場ラウンドで「今の試合」カードとラウンドカードが同じラウンドを重ねる表示）は、実機で違和感があれば変更WFで対応する。

### PENDING-005: 企画・経緯の履歴文書3本への変更WF 202612041255 の履歴注記が未追記（設計書の訂正追加）
- 発生日時: 2026-12-04 15:31
- 発見元ワークフロー: 変更ワークフロー（fs-change-phase3-final-check の pending-issues-management（check）で検出）
- 発見元ドキュメントフォルダ: .aide/specs/pickleball-match-viewer/changes/202612041255-viewer-round-navigation
- 発見フェーズ: フェーズ2 Step12（設計書反映）。違反履歴 #31（R-2）で自己申告済み
- 種別: 設計書訂正追加（プログラムは正しく動作している。履歴の文書の注記の追記）
- 重要度: 低（現行の仕様は user-requirements.md・gui-design.md が正で、経緯は changes/202612041255-viewer-round-navigation/history.md と doc-index.md の参照ガイドに記載済み）
- 詳細: delta-design.md「更新が必要な設計資料」に挙がっていた、企画・経緯の履歴の文書（planning-proposal.md 2.1「全コートのラウンド別一覧」・handover-notes.md・session-notes.md）に、変更WF 202612041255 の履歴注記（全コート一覧の行列表が「現在ラウンド」画面に置き換わった旨）を追記していない（全行を読んで反映するところまで進められなかった）。doc-index.md の planning-proposal.md・handover-notes.md の説明文も更新していない。あわせて、design-gate-check-history.md の「コア4ファイルの SHA-256」（フェーズ1の設計ゲート時点の値）は、本変更で user-requirements.md・program-structure.md を更新したため現在の値と一致しない（ゲートの記録としては正しく、次の変更WFの設計ゲートで更新される）。
- 再現手順: 該当なし
- 期待動作: 履歴文書に、現行の仕様ではなくなった記述（全コート一覧の行列表）への履歴注記が付く
- 実際の動作: 未追記
- 関連ファイル: .aide/specs/pickleball-match-viewer/planning-proposal.md・handover-notes.md・session-notes.md・doc-index.md、changes/202612041255-viewer-round-navigation/delta-design.md（更新が必要な設計資料の表）
- 推奨対応ワークフロー: 変更（次に設計書を触る変更WFの Step12 でまとめて追記する。単独の対応は不要）
- 対応状況: 未対応
- 備考: 前の変更WF（202612021415）では同種の履歴注記を追加している（doc-index.md の handover-notes.md の行を参照）。

### PENDING-006: ユーザー実施の動作確認6項目（スマホ実機・マウスでの title の吹き出し・運営PINが必要なもの）を、画面の公開後に実施する
- 発生日時: 2026-12-04 18:58
- 発見元ワークフロー: 変更ワークフロー（fs-change-phase2-impl の Step11。fs-change-phase3-final-check で登録）
- 発見元ドキュメントフォルダ: .aide/specs/pickleball-match-viewer/changes/202612041629-icons-round-table
- 発見フェーズ: フェーズ2 Step11（動作確認。ユーザー承認はユーザーの委任指示『私の判断で最後まで進めてよい』による。SKILL の完了条件〔ユーザー承認・動作確認が全てOK〕からの逸脱としてフェーズ2レポートに明記済み）
- 種別: その他（動作確認の実施保留。ユーザー判断）
- 重要度: 中（公開後すぐに実施する。問題があれば変更WFで対応）
- 詳細: 実機（iPhone・Android）・パソコンのマウス・運営PINが必要な動作確認6項目は、AI では実施できないため未実施。試験書の確認結果欄は「ユーザー実施待ち（公開後に実施）」。全体38項目のうち AI 実施32項目は実施済み（OK 32・NG 0・実施不可0）。アイコンの見え方はオーケストレータも画像で目視確認済み（運営用＝濃い紺に白い「運」、閲覧用＝青に黄色いピックルボール）。
  - 試験書（`.aide/specs/pickleball-match-viewer/changes/202612041629-icons-round-table/testing/` 配下）: `test-function-list.md`、`test-現在ラウンドの表-test-plan.md`、`test-省略した名前の全文確認-test-plan.md`、`test-アプリのアイコン-test-plan.md`、`test-配信物の検査とビルド-test-plan.md`、`test-閲覧と運営の既存機能リグレッション-test-plan.md`。エビデンスは `testing/evidence/`（スクリーンショット・ai-results.json・dc-results.json・実行スクリプト ai-run.mjs・dc-run.mjs）。
  - ユーザー実施の項目ID（6項目）: RT-12（スマホ実機で現在ラウンドの表が読みやすく、横にずれないこと）、NF-04（パソコンのマウスを名前のマスに合わせると全文の吹き出しが出る）、IC-07（iPhone Safari で「ホーム画面に追加」したときに閲覧用アイコンが出る）、IC-08（Android Chrome で同じ確認）、IC-09（スマホで運営ページをホーム画面に追加して「運」のアイコンが出る）、IC-10（運営PINでログインした状態のタブのアイコン）。
  - 注意点: iOS は apple-touch-icon のキャッシュが強い。表示が古い場合は、ホーム画面のアイコンを削除して追加し直す。title の吹き出し（NF-04）はタッチ・キーボードでは出ない（設計で記録済みの制約。gui-design.md 4.7）。公開後の CI（ubuntu の Chrome）で `npm run test:browser` が通ることもあわせて確認する（delta-design.md 懸念事項 #1）。
- 再現手順: 該当なし（動作確認の実施）
- 期待動作: 6項目すべてが試験書の期待結果どおりになる
- 実際の動作: 未実施
- 関連ファイル: 上記の試験書、`public/icons/*.png`、`index.html`、`admin/index.html`、`src/presentation/viewer/render-round.ts`、`src/presentation/styles/viewer.css`、`.aide/specs/pickleball-match-viewer/gui-design.md`（4.7・4.10）
- 推奨対応ワークフロー: 変更（問題が見つかった場合の修正）。実施自体はユーザーが画面の公開後に行う
- 対応状況: 未対応
- 備考: PENDING-001（DB試験・統合試験の保留）・PENDING-003・PENDING-004（前の変更WFのユーザー実施項目）とは別の項目。本項目の成功は、それらの解消条件を満たさない。
### PENDING-007: 実ブラウザ試験 handler-actions.browser.test.ts の saveQrImage_withCanvas_downloadsPngNamedForViewer が、全試験を一度に実行したときだけ不安定に失敗する
- 発生日時: 2026-12-04 22:30
- 発見元ワークフロー: 変更ワークフロー（fs-change-phase2-impl の Step10。変更WF 202612042124-rename-member-propagation の W1〜W4 完了時の `npm run test:browser`）
- 発見元ドキュメントフォルダ: .aide/specs/pickleball-match-viewer/changes/202612042124-rename-member-propagation
- 発見フェーズ: フェーズ2 Step10（W4 完了時のまとめ実行）
- 種別: 不具合（試験の不安定。本変更とは無関係）
- 重要度: 低（単独で実行すると全件合格する。プログラムの動作の不具合ではなく試験のタイミング）
- 詳細: 全 42 ファイルを並列で実行した1回目に `saveQrImage_withCanvas_downloadsPngNamedForViewer` が「ダウンロードされたファイルの一覧が空（期待は pickle-league-viewer-qr.png の1件）」で失敗した。同じファイル（90件）を単独で実行すると全件合格した。QR 画像のダウンロード（Blob の非同期処理）を待つ時間が、他の試験と同時に実行して負荷が高いときに足りないと推測している（未調査）。本変更（DLG-9・名前変更）が触れていない箇所。
- 再現手順: `npm run test:browser < nul` を全件で実行する（毎回は再現しない）
- 期待動作: 全件実行でも安定して合格する
- 実際の動作: 全件実行で1回失敗した（単独実行では合格）
- 関連ファイル: tests/presentation/admin/handler-actions.browser.test.ts（copyUrl・saveQrImage）、src/presentation/admin/handler-actions.ts（saveQrImage）
- 推奨対応ワークフロー: バグ修正（待ち方を、固定時間でなく「ダウンロードの完了を待つ」条件に改める）
- 対応状況: 未対応
- 備考: 本変更の W5 以降の `npm run test:browser` で再発した場合は、この項目の頻度を更新する。2026-12-04 23:2x の Step11 工程①（全件実行）では再発せず、43ファイル・1153件が全件合格した。
- 追記（2026-12-07 変更WF 202612051511-practice-pairing の Step11 工程①）: 全件実行の1回目に、別の実ブラウザ試験 tests/presentation/admin/handlers.browser.test.ts の indAdminHandlers_toggleButton_switchesBetweenMaskedAndPlainKeepingInput（PIN の表示切替）も1件失敗した。失敗時の画面（.vitest/attachments/failure-screenshots/handlers.browser.test.ts/）は、PIN 欄が伏せ字のまま「表示」ボタンの状態だった。当該試験は本変更で変更しておらず（git diff に差分なし）、切替の処理（handler-dispatch.ts の toggle-pin）も本変更で変わっていない。単独で5回連続実行して全回合格し、全件の2回目と3回目も合格したため、負荷が高いときだけ起きる既存の不安定（タイミング）と判断した。試験は変更していない。原因は未調査。頻度が上がるなら、PENDING-007 本体と同様に待ち方を条件待ちへ改める。

### PENDING-008: ユーザー実施の動作確認（スマホ実機での DLG-9 の3択・取り消し・拒否の知らせ・欠席表示など）を、リリースと公開の後に実施する
- 発生日時: 2026-12-04 23:40
- 発見元ワークフロー: 変更ワークフロー（fs-change-phase2-impl の Step11。fs-change-phase3-final-check で状態を確認）
- 発見元ドキュメントフォルダ: .aide/specs/pickleball-match-viewer/changes/202612042124-rename-member-propagation
- 発見フェーズ: フェーズ2 Step11（動作確認。ユーザー承認はユーザーの委任指示『私の判断で最後まで進めてよい』による。SKILL の完了条件からの逸脱としてフェーズ2レポートに明記済み）
- 種別: その他（動作確認の実施保留。ユーザー判断）
- 重要度: 中（リリース・公開後すぐに実施する。問題があれば変更WFで対応）
- 詳細: 運営PIN（ユーザーだけが知る）・実DB・スマホ実機が要る動作確認は AI では実施できないため未実施。AI 実施の15件（ローカルの開発サーバー＋Chrome＋偽サーバー）は全件 OK。偽サーバーは SQL の判定を JS に写したもので、実DBの確認の代わりにはならない。
  - 試験書（`.aide/specs/pickleball-match-viewer/changes/202612042124-rename-member-propagation/testing/` 配下）: `test-function-list.md`、`test-範囲を選んで名前を変更-test-plan.md`、`test-名前変更の拒否-test-plan.md`、`test-名前変更の取り消し-test-plan.md`、`test-保存の安全性と既存機能-test-plan.md`。手順書は `testing/manual-test-plan.md`（MT-030〜032）と `testing/procedures/MT-030.md`。
  - ユーザー実施の項目ID: RM-10（閲覧ページで、旧名の本人の画面が R2 以降「欠席」・名前一覧から山田が消える・休憩者の一覧と割当候補の変化）、RM-12（スマホ実機で3択を押せる）、RM-07 の手順3（新しい名前が休憩者・割当候補に出る）、SF-07（運営の既存操作と新しい名前変更をスマホ実機で一通り）。あわせて MT-030〜032 の手順をスマホ実機で行う（範囲の確認画面の3択・取り消し・拒否の知らせ・欠席表示）。
  - リリース時にオーケストレータが AI で行う確認（PINを使わない範囲。SF-02〜04）: 新RPC2本に誤ったPINを渡すと PIN_INVALID になる／公開キーでの直接書き込みが permission denied になる／`get_snapshot` の応答の形が従来と同じ。
  - 保留（PENDING-001）: pgTAP（01・04・06・08）と統合試験（SF-01）。
- 再現手順: 該当なし（動作確認の実施）
- 期待動作: 試験書・MT-030〜032 の期待結果どおりになる
- 実際の動作: 未実施
- 関連ファイル: 上記の試験書、`supabase/migrations/20261204220000_rpc_rename_member.sql`、`src/presentation/admin/handler-rename.ts`・`render-dialog.ts`、`.aide/specs/pickleball-match-viewer/testing/manual-test-plan.md`（MT-030〜032）
- 推奨対応ワークフロー: 変更（問題が見つかった場合の修正）。実施自体はユーザーがリリース・公開後に行う
- 対応状況: 未対応
- 備考: PENDING-001・PENDING-003・PENDING-004・PENDING-006 とは別の項目。本項目の成功はそれらの解消条件を満たさない。

### PENDING-009: 変更WF practice-pairing の記録ファイル3本（delta-task-list.md・impl-process-checklist.md・design-sync-log.md）が原因不明で消失し、復元版に置き換えた（復元版は原本と同一ではない）
- 発生日時: 2026-12-06 16:35 頃以降（発見: 2026-12-07 朝。復元: 2026-12-07 09:58）
- 発見元ワークフロー: 変更ワークフロー（fs-change-phase2-impl の Step10 の締め作業中）
- 発見元ドキュメントフォルダ: .aide/specs/pickleball-match-viewer/changes/202612051511-practice-pairing
- 発見フェーズ: フェーズ2 Step10（Wave 19 の D-110 の記録更新の直後〜締め）
- 種別: その他（記録の消失と復元。原因不明）
- 重要度: 中（成果物の記録の信頼性。ソース・試験・差分設計には影響しない）
- 詳細: 消失した3本は、delta-task-list.md（111,804 byte）・impl-process-checklist.md（351,352 byte）・design-sync-log.md（26,356 byte）。changes_dir は git 未追跡のため履歴から戻せない。リポジトリ内と Temp のスクリプトを検索したが、これらを削除する処理は見つからなかった（原因は特定できていない）。ユーザーの全判断の委任に基づき、オーケストレータの判断で、残っている一次記録から復元した。
  - 復元の出所: 生成スクリプト gen.mjs・tasks-a/b/c.mjs（Temp の p2 フォルダ。Step8 の生成物を再生成し、Wave 構成表 W1〜W19 が既知の構成と一致することを確認）に、Wave 1〜19 の記録更新スクリプトと入力（book.ps1・pp_upd2.mjs＋pp_in_w6〜w10.json・drv11〜14.ps1 ほか・w15.json・w16.json・w17rec.ps1・w17rec2.ps1・w18-docs.mjs〔設計書・動作確認表の更新部分を除く〕・d110_upd.ps1）を実行順に再適用。design-sync-log.md の DS-1〜DS-11 は Kiro のエディタ履歴（History/-8062f7d/9fRO.md）の旧版、DS-13〜DS-22 は各スクリプトの文面。レポート .aide/tmp/fs-change-phase2-report.txt の Step10 の記録と照合した。
  - 復元版は原本と同一ではない: (1) delta-task-list.md は原本より約8KB小さい（原本にあった個別の補足〔実装メモなど〕は復元できていない可能性）。(2) 親タスク完了チェック行（44件）は末尾の節にまとめた。Wave 1〜5 の14件の文面は推定。(3) DS-12 は原本の文面が残っておらず、D-069・D-077 の記録から推定して復元した（行内に推定と明記）。(4) 手で直した行があった場合は反映されていない。各ファイルの先頭に、復元版であることと出所・推定箇所を明記した。
  - 復元前の changes_dir 全体のバックアップ: C:\Users\00200406281\AppData\Local\Temp\pp-backup-20261207093427\（復元後のバックアップは Step10 の締めで別に作成）。
- 再現手順: 該当なし（原因不明）
- 期待動作: 記録ファイルが変更WFの終了まで残る
- 実際の動作: 3本が消えた。復元版で代替した
- 関連ファイル: changes/202612051511-practice-pairing/delta-task-list.md・impl-process-checklist.md・design-sync-log.md、.aide/tmp/fs-change-phase2-report.txt、.aide/violation-history.md（#104〜#106）
- 推奨対応ワークフロー: 変更（Step11 以降で記録を使う前に、ユーザーが復元版を許容するか決める。再発したときは原因の調査〔エディタ・同期ツール・ウイルス対策のログなど〕を行う）
- 対応状況: 未対応
- 備考: PENDING-001（試験の保留）とは別の項目。Step11 以降は、changes_dir を作業の前後でバックアップしてから進めること。

### PENDING-010: ユーザー実施の動作確認9件（練習・ペア決めの機能。スマホ実機・実ファイル・本番が必要なもの）と、リリース時に AI が実施する4件を、リリースと公開の後に実施する
- 発見元ドキュメントフォルダ: .aide/specs/pickleball-match-viewer/changes/202612051511-practice-pairing
- 発見フェーズ: Step11（試験の実施。2026-12-07）
- 種別: 保留（この環境では実施できない試験）
- 重要度: 中（公開前の品質確認。AI 実施の124件は全件 OK）
- 詳細:
  - ユーザー実施（試験書の実施者が「ユーザー」の9件）: UP-17（本番で、PIN付きのアップロード〜閲覧ページの練習タブでの表示〜PIN付きの削除。test-アップロードと読み込みと削除）、RS-08（Excel 保存の実ファイルが文字化けなく取り込める）・RS-15（名簿の追加・修正の操作感。test-名簿）、HS-21（点数ボタンの大きさ・押しやすさ）・HS-22（入れ替えの操作が実機で迷わない。test-手直しと点数の記録）、DB-06（既存の交流戦の閲覧・運営の操作に変わりがない。test-既存機能への影響と本番の保護）、LC-17（ブラウザを閉じて開き直しても続きができる。test-練習画面の入口と端末への保存）、SG-13（スマホで参加者を選び、コート数を入れて「試合を始める」まで行える。test-試合開始とラウンド進行）、VW-17（スマホで練習タブが見やすく、タップしやすい。test-閲覧ページの練習タブと通算成績）
  - リリース時に AI が実施（別扱い。4件）: DB-01（練習会のアップロード・削除が誤った PIN を拒否する）・DB-02（公開キー anon で練習会のテーブルを直接書き換えられない）・DB-03（練習会の一覧・取得・成績の取得が空の結果を正常に返す）・DB-04（既存の get_snapshot の応答の形が従来と同じ）。本番または Docker のあるローカル Supabase に対して、リリース作業の中で実施する（PENDING-001 と関連）
- 試験書の場所: .aide/specs/pickleball-match-viewer/changes/202612051511-practice-pairing/testing/（8本）。結果は同フォルダ evidence/results/summary-final.json
- 解消条件: 9件を実施して試験書の結果欄を OK／NG で更新する。DB-01〜04 はリリース時に実施して結果欄を更新する。NG があれば変更WFで修正する
- 備考: PENDING-001・PENDING-003・PENDING-004・PENDING-006・PENDING-008 とは別の項目。本項目の成功は、それらの解消条件を満たさない。Step11 のユーザー承認は委任に基づく承認（ユーザーは全判断を委任済み）
### PENDING-002: mockups/admin-login.html の区切り線に暗い色（#3A4552）が残っている
- 発生日時: 2026-12-03
- 発見元ワークフロー: 変更ワークフロー（fs-change-phase2-impl。実装WF Step10・W13）
- 発見元ドキュメントフォルダ: .aide/specs/pickleball-match-viewer/changes/202612021415-ui-roster-open-propagation
- 発見フェーズ: Step10（D-078 のモック確認中）
- 種別: その他（スコープ外。モックの色の残り）
- 重要度: 低（使い捨てのモック。`<hr>` の線の色だけ。背景・文字は白テーマ）
- 詳細: `mockups/admin-login.html` 10行の `<hr style="border-color:#3A4552;...">` が旧ダークテーマの色のまま。モックの一覧に admin-login は含まれていなかった（D-070〜D-079 の対象外）ため、今回は変更していない。同じ指定があった `viewer-home.html` は D-078 で `var(--line)` に直した。
- 解消案: 次にモックを触るとき `border-color:var(--line)` にする。
### PENDING-011: 変更WF practice-pairing の設計書反映（Step12）で未反映だった6項目（設計書の訂正追加）
- 発生日時: 2026-12-07 14:25
- 発見元ワークフロー: 変更ワークフロー（fs-change-phase2-impl。Step12 の設計書反映）
- 発見元ドキュメントフォルダ: .aide/specs/pickleball-match-viewer/changes/202612051511-practice-pairing
- 発見フェーズ: Step12（設計書反映。2026-12-07）
- 種別: 設計書訂正追加（プログラムは正しく動作している）
- 重要度: 低（設計書の整理・統合。動作への影響なし。末尾追記の章で内容は読める）
- 詳細: 設計書反映を、サブエージェントを起動できない環境で実行者が代行し、時間の制約から既存設計書の全行は読まず、練習機能の差分を各設計書の末尾「練習機能の追加」の章へ追記する形にとどめた（違反 #127〜#131）。次の6項目が未反映。
  1. usecases/usecase-analysis.md への UC-040〜045 の評価（利用しやすさの評価）の追記。
  2. ubiquitous-language.md の用語表本体への統合（現状は末尾追記の章のみ）。
  3. 末尾追記の章の既存表・一覧への統合（layered-architecture.md・infra-interface-design.md・object-design-* 5本・function-spec-* 3本〔admin-page・viewer-page・shared-logic〕）。before→after の書き換え統合と、末尾章との二重管理の解消。
  4. 全設計書の通読による、既存記述との矛盾の確認（Step12 では検索による確認のみ）。
  5. testing/manual-test-plan.md の MT-043〜047 と MT-052〜056 が同一内容で重複している。整理する。
  6. gui-design.md 3.1 の画面遷移図（mermaid）に練習画面を追加する（現状は 3.5 の文章で代替）。
- 関連ファイル: .aide/specs/pickleball-match-viewer/ 配下の上記設計書、changes/202612051511-practice-pairing/design-sync-log.md（DS-1〜27）、history.md
- 推奨対応ワークフロー: 変更（設計書訂正追加）
- 対応状況: 未対応
- 備考: 最終フェーズ後処理の pending-issues-management(present) の対応方針は、ユーザーの全判断の委任に基づき「保留」と記録した。

### PENDING-012: チーム制マイグレーション（20261210100000_team_mode.sql）の節 J・K と commit; が未作成
- 発生日時: 2026-12-07 18:30
- 発見元ワークフロー: 変更ワークフロー（fs-change-phase2-impl。Step10 の s10p1）
- 発見元ドキュメントフォルダ: .aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign
- 発見フェーズ: Step10（タスク実装ループ）
- 種別: 未実装（時間切れ）
- 重要度: 高（T-028・T-029 が済むまで db-test が通らない。begin のまま終わる）
- 詳細: マイグレーションは節 F〜I までで、末尾は節 J 以降のプレースホルダ行。T-028（節J。practice_* RPC 11本＋practice_get_state＋get_practice_view）、T-029（節K。末尾検査・commit;・権限の最終確認）、T-033（rehearse-migration.mjs・prod-like-seed.sql）、T-031（run-db-tests.mjs・verify-db-concurrency.mjs の追従）、pgTAP T-034〜T-043 が未着手。
- 関連ファイル: pickle_league_manager/supabase/migrations/20261210100000_team_mode.sql、delta-task-list.md
- 推奨対応workflow: 変更（Step10 の続き）
- 対応状況: 未対応
- 追記（2026-12-07。記録担当2）: 節J（T-028）・節K と commit;（T-029）は s10p1b が作成済み。残りは T-033・pgTAP T-034〜T-036・T-038〜T-042 のみ。実行確認は PENDING-014
### PENDING-013: チーム制マイグレーションの SQL の実行試験が未実施（CI の db-test が初回の実行になる）
- 発生日時: 2026-12-07 18:30
- 発見元ワークフロー: 変更ワークフロー（fs-change-phase2-impl。Step10 の s10p1）
- 発見元ドキュメントフォルダ: .aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign
- 発見フェーズ: Step10（タスク実装ループ）
- 種別: 検証未実施
- 重要度: 中
- 詳細: ローカルに PostgreSQL・Docker がなく、SQL は libpg-query による構文解析（SQL 全文・plpgsql 本文とも OK）までしか確認していない。pgcrypto の extensions. 修飾と、\u0001 を含む正規表現（set_team_pin・operator_pin_issue）が実行時に通るかは CI の db-test で確認が必要。PENDING-001（DB テスト実行）と関連する。
- 関連ファイル: pickle_league_manager/supabase/migrations/20261210100000_team_mode.sql
- 推奨対応workflow: 変更（CI の db-test 結果の確認）
- 対応状況: 未対応
- 追記（2026-12-07。記録担当3）: CI（draft PR #1、run 47798056108、コミット 7d348ab）で db reset が通り、新しい 20261210100000_team_mode.sql を含む11本のマイグレーションの適用は成功した。pgTAP 13_practice_v2 は 171件 PASS。残りは 01〜08 の実行確認（PENDING-014・017）

### PENDING-014: チーム制マイグレーションの節A〜K と pgTAP 13 を CI の db-test で実行して確認する
- 発生日時: 2026-12-07 19:10
- 発見元ワークフロー: 変更ワークフロー（fs-change-phase2-impl。Step10 の記録担当2）
- 発見元ドキュメントフォルダ: .aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign
- 発見フェーズ: Step10（タスク実装ループ）
- 種別: 検証未実施
- 重要度: 高
- 詳細: 節A〜K は libpg-query の構文解析（SQL 全文234文・plpgsql 関数41本・節K の do ブロック）までしか確認していない。型の暗黙キャスト・plpgsql の実行時エラーがありうる。13_practice_v2（plan 171）の初回実行と、practice_save_round の保持（1万件超の削除。order by play_date, round_no, court_no limit N の副問い合わせ）の実行時間（目安は数十〜数百 ms）も確認する。既存の pgTAP 01〜08 は旧署名のままで、T-038〜T-042 が済むまで db-test は失敗する。PENDING-013 と関連
- 関連ファイル: pickle_league_manager/supabase/migrations/20261210100000_team_mode.sql、pickle_league_manager/supabase/tests/database/13_practice_v2.test.sql
- 推奨対応workflow: 変更（CI の db-test 結果の確認）
- 対応状況: 未対応
- 追記（2026-12-07。記録担当3）: pgTAP の plan は機械カウンタで合わせたが、カウンタは「statement が 1 件の検査」と「[+N] 注記」が前提で、注記の N の誤りは見逃す。CI の結果が正。13_practice_v2 は CI で 171件 PASS 済み（コミット 7d348ab）

### PENDING-015: 節K の権限の最終確認が、Supabase プラットフォーム側の既定権限で誤検知しないか確認する
- 発生日時: 2026-12-07 19:10
- 発見元ワークフロー: 変更ワークフロー（fs-change-phase2-impl。Step10 の記録担当2）
- 発見元ドキュメントフォルダ: .aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign
- 発見フェーズ: Step10（タスク実装ループ）
- 種別: 検証未実施
- 重要度: 中
- 詳細: 節K は teams・practice_*・private の3表に anon・authenticated の権限がないことなどを検査する。supabase_admin 所有の default privileges により anon に権限が付くテーブルがあると誤検知しうる。各節で明示的に revoke all しているため通る想定だが、CI の db reset で確認する。誤検知なら検査の条件側を直す（権限を緩めない）
- 関連ファイル: pickle_league_manager/supabase/migrations/20261210100000_team_mode.sql
- 推奨対応workflow: 変更（CI の db-test 結果の確認）
- 対応状況: 未対応
- 追記（2026-12-07。記録担当3）: 01 の table_privs_are（権限なし）の検査も、Supabase の default privileges の影響を受けうる。CI の結果で確認する

### PENDING-016: 練習の画面・試験の DOM の id と属性が数値 ID を前提にしている箇所を、MemberId の uuid 化（T-012）後に実行して確認する
- 発生日時: 2026-12-07 19:10
- 発見元ワークフロー: 変更ワークフロー（fs-change-phase2-impl。Step10 の記録担当2）
- 発見元ドキュメントフォルダ: .aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign
- 発見フェーズ: Step10（タスク実装ループ）
- 種別: 検証未実施
- 重要度: 中
- 詳細: test:browser は未実行。practice-member-edit-2 のような DOM の id や data-member='2' が数値前提の箇所が、実行時に失敗するおそれがある（型検査は通る）。T-105〜T-108・T-121 で画面を作り直すときに一緒に更新する。対象: tests/presentation/admin/*practice*.browser.test.ts、tests/presentation/viewer/render-practice-detail.browser.test.ts、src/presentation の render-practice-*
- 関連ファイル: pickle_league_manager/src/presentation/admin/（練習の描画）、pickle_league_manager/tests/presentation/
- 推奨対応workflow: 変更（練習画面の作り直しと同時）
- 対応状況: 未対応
- 追記（2026-12-07。記録担当3）: s10p4b が practice の browser 試験（handler-practice-play ほか）を result 前提に更新したが、未実行。s10p3b の browser 全体実行では practice 系（handler-practice*・render-practice* ほか）に失敗がある

### PENDING-017: pgTAP 06〜08 が旧署名のまま（T-042 未着手）で、05 から除いた異常系の置換も未実施
- 発生日時: 2026-12-07 19:40
- 発見元ワークフロー: 変更ワークフロー（fs-change-phase2-impl。Step10 の記録担当3）
- 発見元ドキュメントフォルダ: .aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign
- 発見フェーズ: Step10（タスク実装ループ）
- 種別: 実装漏れ
- 重要度: 高
- 詳細: 06_atomicity_and_idempotency・07_rpc_roster_import_and_open_propagation・08_rpc_rename_member は旧署名（p_pin・private.set_admin_pin・events.team_id なし・app_state(id)）のため CI の db-test で失敗する。T-042 で 04 と同じ手順（teams・app_state・team_pin・team_login でトークン作成→pg_temp.tok で呼ぶ）で更新し、07 に admin_import_match_table の異常系（範囲・重複・欠番・予約語・上限。約40ケース）の置換を足す。T-034〜T-036（10〜12）も未作成
- 関連ファイル: pickle_league_manager/supabase/tests/database/
- 推奨対応workflow: 変更（Step10 の続き。T-042）
- 対応状況: 未対応
- 追記（2026-12-07。記録担当4）: T-042（06〜08）は s10p1d が更新し、07 に admin_import_match_table の異常系（11件＋NULL）を置換した。T-034〜T-036（10〜12）・T-033（リハーサル）も作成済み。残りは実行確認。CI（draft PR #1、run 47802214209、コミット d8e3c6a）の結果: pgTAP 01（264）・02（141）・03（54）・05（36）・13（171）が PASS（計666件）。04 は「permission denied for function tok」（試験内の補助関数の権限）で失敗。06〜08 はこのコミットの後に更新（s10p1d）のため結果は次回の CI で確認する。10〜12・リハーサルも次回の CI で確認する
- 追記（2026-12-07。記録担当5）: CI（draft PR #1、run 47804897471、コミット 9b9a5fe）の結果: pgTAP 12 ファイル 1085 件のうち 01・02・03・05・07・10・11・12・13 が PASS。04 は「permission denied for function tok」。06 は計画 40 件に対して実行 56 件（plan 数の不一致）。08 は「function like(text, unknown, unknown) does not exist」。移行リハーサルは pgTAP の失敗で未実行。04・06・08 の修正と、リハーサルの実行確認が残る
- 追記（記録担当6）: s10p8 が CI の失敗3件を修正（04: 補助関数 pg_temp.tok() を anon 行で使わない、06: plan 40→56、08: like()→alike() と plan 104→105）。機械突き合わせは全12ファイルで plan と検査数が一致、構文は libpg-query で OK。実行は CI の再実行で確認が必要。06 の revision 検査は緩めた（DS候補9）ため、意図どおりかも CI で確認する

### PENDING-018: 運営画面の再読み込み時に、サーバー側の現在モードを取得する手段がない
- 発生日時: 2026-12-07 19:40
- 発見元ワークフロー: 変更ワークフロー（fs-change-phase2-impl。Step10 の記録担当3）
- 発見元ドキュメントフォルダ: .aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign
- 発見フェーズ: Step10（タスク実装ループ）
- 種別: 設計との差
- 重要度: 中
- 詳細: restore 後は mode が unselected になり、常に #/mode が開く（設計は前回のモードの画面を開く）。サーバー側の現在モードを返す RPC（または team_login/check_token の応答への項目追加）が必要か判断する。DS-32
- 関連ファイル: pickle_league_manager/src/application/admin/mode-service.ts、src/presentation/admin/routing.ts
- 推奨対応workflow: 変更（設計判断後に実装）
- 対応状況: 未対応

### PENDING-019: 統合試験（*.integration*.test.ts）が試験用DB・チーム登録（TEST_TEAM_ID）前提で未実行
- 発生日時: 2026-12-07 19:40
- 発見元ワークフロー: 変更ワークフロー（fs-change-phase2-impl。Step10 の記録担当3）
- 発見元ドキュメントフォルダ: .aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign
- 発見フェーズ: Step10（タスク実装ループ）
- 種別: 検証未実施
- 重要度: 中
- 詳細: admin-session・authorized-command-executor・supabase-admin-command-gateway・handlers の統合試験は、試験用DBへの接続とチーム（integration-test）の登録が前提。ローカルでは未実行。PENDING-001 と同じ環境で、チーム登録の手順も含めて確認する
- 関連ファイル: pickle_league_manager/tests/support/admin-integration.ts、tests/application/admin/*.integration*.test.ts
- 推奨対応workflow: 変更（CI または Docker の PC で確認）
- 対応状況: 未対応

### PENDING-020: 旧練習会の PracticeSession.recordScore（±ボタン）は画面の置き換えまでの暫定
- 発生日時: 2026-12-07 19:40
- 発見元ワークフロー: 変更ワークフロー（fs-change-phase2-impl。Step10 の記録担当3）
- 発見元ドキュメントフォルダ: .aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign
- 発見フェーズ: Step10（タスク実装ループ）
- 種別: 暫定対応
- 重要度: 低
- 詳細: T-011 で ScoreValue 化した際、旧練習会側は MatchResult 経由（入っていない側は 0。0〜30 に丸め）の暫定にした。T-105〜T-108（画面の作り直し）と T-138（旧練習会の削除）で解消する
- 関連ファイル: pickle_league_manager/src/domain/practice/practice-session.ts
- 推奨対応workflow: 変更（T-138 と同時）
- 対応状況: 未対応

### PENDING-021: 運営ページの練習側の差し替え（T-068〜T-071・T-088・T-089・T-092・T-100〜T-102・T-104〜T-115）が未着手
- 発生日時: 2026-12-07 20:00
- 発見元ワークフロー: 変更ワークフロー（fs-change-phase2-impl。Step10 の記録担当4）
- 発見元ドキュメントフォルダ: .aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign
- 発見フェーズ: Step10（タスク実装ループ）
- 種別: 実装漏れ
- 重要度: 高
- 詳細: T-068（PracticeWorkspace 新版）は、現行 practice-workspace.ts が旧画面（handler-practice*・render-practice*）で使われるため、置換すると旧画面の型が一斉に壊れる。T-105〜T-110 とセットで差し替える担当の割り当てが必要。T-088・T-089・T-092 は着手可能（T-064 完了）だが T-080・T-092 は T-022 に依存。tests/domain/practice/practice-record.test.ts の 'MF'（PairKind に合わない）の型エラー3件は s10p4b の範囲で未解消
- 関連ファイル: pickle_league_manager/src/application/admin/practice/、src/presentation/admin/
- 推奨対応workflow: 変更（Step10 の続き）
- 対応状況: 未対応
- 追記（記録担当5）: T-088・T-089（serializer・mapper・gateway・state reader）は s10p5b で完了。PracticeStateReader.read は GatewayResult を返す（DS-55）。残りは T-068〜T-071・T-092・T-100〜T-102・T-104〜T-115・T-138（旧画面の一括置換。まとまった枠で担当を割り当てる）。依存の T-088・T-089 は満たされた
- 追記（記録担当6）: s10p5c が T-068〜T-071 を新規ファイル PracticeRecord*（旧画面を残したまま）で追加（DS-69）。T-070 は試験未作成（PENDING-029）。画面の一括差し替え（T-100〜T-115）・T-138 の手順: 新画面を PracticeRecordServices で作る→main.ts を切り替える→旧画面・旧 Workspace・practice-session 系を削除→新クラスを旧名へ改名。まとまった枠で担当を割り当てる
- 追記（記録担当7）: s10p5d が運営の練習画面（T-100〜T-110）を新ワークスペースに差し替え、main.ts を PracticeRecordServices に接続。旧クラス・旧ファイルの削除は T-138・T-116 で行う。残作業は PENDING-035

### PENDING-022: 閲覧・開発者ページの画面系（T-023・T-075・T-076・T-080〜T-082・T-117・T-119〜T-134）が未着手
- 発生日時: 2026-12-07 20:00
- 発見元ワークフロー: 変更ワークフロー（fs-change-phase2-impl。Step10 の記録担当4）
- 発見元ドキュメントフォルダ: .aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign
- 発見フェーズ: Step10（タスク実装ループ）
- 種別: 実装漏れ
- 重要度: 高
- 詳細: T-023（EventRepository 等の team 引数）はポート変更で運営側（T-056〜T-061）と Supabase 実装（T-083〜T-085）の型が一斉に壊れるため担当をまたぐ。T-075・T-076 は T-023 に依存。T-127〜T-134（開発者ページ・main.ts・dev/index.html・vite 入力）は T-078・T-079・T-096 が揃っており着手可能。閲覧の既存試験4本（all-screens-theme.browser ほか）は暫定のチームID provisional-team を渡している（T-124・T-123 周辺で置換）
- 関連ファイル: pickle_league_manager/src/application/viewer/、src/presentation/viewer/、src/presentation/dev/
- 推奨対応workflow: 変更（Step10 の続き）
- 対応状況: 未対応
- 追記（記録担当5）: T-023・T-075・T-127〜T-134 は完了。閲覧 main.ts は暫定（provisional-team と UnavailableTeamReader・UnavailablePracticeViewReader）で、実機では取得に失敗する。T-081・T-082（SupabaseTeamReader・SupabasePracticeViewReader）と T-124（TeamResolver による起動順）で置き換える。残りは T-076・T-080〜T-082・T-117・T-119〜T-126
- 追記（記録担当6）: s10p7b が T-076・T-081・T-082・T-117・T-119〜T-126 を完了。閲覧 main.ts は暫定部品を外して SupabaseTeamReader・SupabasePracticeViewReader に接続済み（実機は未確認。PENDING-030）。閲覧側の残りは T-080 のみ。T-082 の統合試験は CI

### PENDING-023: DevTeamEntry.mode と T-096 の統合試験
- 発生日時: 2026-12-07 20:00
- 発見元ワークフロー: 変更ワークフロー（fs-change-phase2-impl。Step10 の記録担当4）
- 発見元ドキュメントフォルダ: .aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign
- 発見フェーズ: Step10（タスク実装ループ）
- 種別: 設計との差
- 重要度: 中
- 詳細: dev_list_teams の戻りに mode がなく、SupabaseDevGateway は常に unselected を返す。dev 一覧にモードを出すなら dev_list_teams に mode を追加、出さないなら一覧から外す（T-129 の前に決める。DS-47）。supabase-dev-gateway.integration.test.ts は未作成（CI の db-test で作成・実行）
- 関連ファイル: pickle_league_manager/src/infrastructure/dev/、supabase/migrations/
- 推奨対応workflow: 変更（設計判断後に実装）
- 対応状況: 未対応

### PENDING-024: T-043 の tests/ 側の廃止対象が残っている
- 発生日時: 2026-12-07 20:00
- 発見元ワークフロー: 変更ワークフロー（fs-change-phase2-impl。Step10 の記録担当4）
- 発見元ドキュメントフォルダ: .aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign
- 発見フェーズ: Step10（タスク実装ループ）
- 種別: 実装漏れ
- 重要度: 低
- 詳細: 09_rpc_practice_sessions.test.sql は削除済み。残りは tests/infrastructure/supabase/supabase-practice-session-repository.test.ts。対応する src（SupabasePracticeSessionRepository など）の削除と一緒に行う。完了後に T-043 を ✅ にする
- 関連ファイル: pickle_league_manager/tests/infrastructure/supabase/
- 推奨対応workflow: 変更（T-138 と同時）
- 対応状況: 未対応
- 追記（記録担当6）: tests 側の削除（tests/infrastructure/supabase/supabase-practice-session-repository.test.ts ほか）は s10p5c が旧ファイルを残したため、画面差し替えと T-138 の後に実施する

### PENDING-025: PracticeRpcSerializer の importMembers 要素形の確認
- 発生日時: 2026-12-07 21:00
- 発見元ワークフロー: 変更ワークフロー（fs-change-phase2-impl。Step10 の記録担当5）
- 発見元ドキュメントフォルダ: .aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign
- 発見フェーズ: Step10（タスク実装ループ）
- 種別: 設計との差
- 重要度: 中
- 詳細: p_members の各要素を upsert と同じ {id,name,gender,position} と仮定した（SQL の項目は未確認。DS-58）。CI の db-test で確認する
- 関連ファイル: pickle_league_manager/src/infrastructure/admin/practice-rpc-serializer.ts
- 推奨対応workflow: 変更（CI の結果で確認）
- 対応状況: 未対応

### PENDING-026: T-133 の main.browser.test.ts が未作成
- 発生日時: 2026-12-07 21:00
- 発見元ワークフロー: 変更ワークフロー（fs-change-phase2-impl。Step10 の記録担当5）
- 発見元ドキュメントフォルダ: .aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign
- 発見フェーズ: Step10（タスク実装ループ）
- 種別: 実装漏れ
- 重要度: 中
- 詳細: 開発者ページの main.ts は Supabase 接続設定を要するため試験未作成。起動の統合は CI 側または別担当で行う
- 関連ファイル: pickle_league_manager/tests/presentation/dev/
- 推奨対応workflow: 変更（Step10 の続き）
- 対応状況: 未対応

### PENDING-027: scripts/check-dist.mjs・scripts/lib/dist-check.mjs の dev エントリ対応
- 発生日時: 2026-12-07 21:00
- 発見元ワークフロー: 変更ワークフロー（fs-change-phase2-impl。Step10 の記録担当5）
- 発見元ドキュメントフォルダ: .aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign
- 発見フェーズ: Step10（タスク実装ループ）
- 種別: 実装漏れ
- 重要度: 中
- 詳細: 設計3章の対応。担当範囲外のため未編集。現状は dev/index.html を必須とせず、アイコン検査の pages にも入っていない。dev/index.html のアイコンは運営と同じ3リンクなので、検査に追加すればそのまま通る見込み
- 関連ファイル: pickle_league_manager/scripts/check-dist.mjs、scripts/lib/dist-check.mjs
- 推奨対応workflow: 変更（Step10 の続き）
- 対応状況: 未対応
- 追記（記録担当6）: s10p8 が dist-check.mjs・check-dist.mjs を dev エントリ対応に更新（dev/index.html を必須エントリ化、アイコン検査・3バンドル検査）。実ビルドで check:dist 成功。本件は解消

### PENDING-028: T-023・T-075 の差分設計への追記と integration 系試験の確認
- 発生日時: 2026-12-07 21:00
- 発見元ワークフロー: 変更ワークフロー（fs-change-phase2-impl。Step10 の記録担当5）
- 発見元ドキュメントフォルダ: .aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign
- 発見フェーズ: Step10（タスク実装ループ）
- 種別: 設計との差
- 重要度: 低
- 詳細: DS-64〜DS-66 を差分設計 presentation-viewer 1章へ追記する。tests/infrastructure/supabase/*.integration.test.ts・tests/application/admin/*.integration.test.ts はチーム引数を integration-test に置換しただけ。シード（integration-seed）が team_id 付きの行を作るかは CI の db-test・integration で確認する
- 関連ファイル: pickle_league_manager/tests/infrastructure/supabase/、tests/application/admin/
- 推奨対応workflow: 変更（CI の結果で確認）
- 対応状況: 未対応

### PENDING-029: PracticeRecord* の試験未作成と30秒再取得
- 発生日時: 2026-12-07 21:30
- 発見元ワークフロー: 変更ワークフロー（fs-change-phase2-impl。Step10 の記録担当6）
- 発見元ドキュメントフォルダ: .aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign
- 発見フェーズ: Step10（タスク実装ループ）
- 種別: 実装漏れ
- 重要度: 中
- 詳細: PracticeRecordRosterImportService の試験（T-070 の write_test）、PracticeRecordWorkspace の reload・refreshProgress・同期購読（Saved 遷移で refreshProgress）の試験が未作成。30秒ごとの成績の再取得は未実装（成績タブ側のタイマーとして呼ぶ。T-105〜T-110 で対応）
- 関連ファイル: pickle_league_manager/src/application/admin/practice/practice-record-*.ts、tests/application/admin/practice/
- 推奨対応workflow: 変更（Step10 の続き）
- 対応状況: 未対応
- 追記（記録担当7）: T-070 の試験（practice-record-roster-import-service.test.ts 10ケース）は s10p9 が作成し PASS。この部分は解消。PracticeRecordWorkspace の reload・refreshProgress の試験と、30秒再取得の確認は PENDING-035 に引き継ぐ

### PENDING-030: 閲覧ページの統合試験と実機確認
- 発生日時: 2026-12-07 21:30
- 発見元ワークフロー: 変更ワークフロー（fs-change-phase2-impl。Step10 の記録担当6）
- 発見元ドキュメントフォルダ: .aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign
- 発見フェーズ: Step10（タスク実装ループ）
- 種別: 実装漏れ
- 重要度: 中
- 詳細: T-081・T-082 の統合試験（supabase-team-reader.integration.test.ts・supabase-practice-view-reader.integration.test.ts）は CI の db-test で作成・実施。閲覧 main.ts は main.browser.test.ts が未作成で、実機の通し確認（?team= あり・なし・存在しない・記憶のチームが削除済み・練習／交流戦／未公開の切り替え・15秒ポーリング）が残る
- 関連ファイル: pickle_league_manager/tests/infrastructure/supabase/、src/presentation/viewer/main.ts
- 推奨対応workflow: 変更（CI の結果・実機で確認）
- 対応状況: 未対応

### PENDING-031: 閲覧ページの掃除と T-080 との重複整理
- 発生日時: 2026-12-07 21:30
- 発見元ワークフロー: 変更ワークフロー（fs-change-phase2-impl。Step10 の記録担当6）
- 発見元ドキュメントフォルダ: .aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign
- 発見フェーズ: Step10（タスク実装ループ）
- 種別: 設計との差
- 重要度: 低
- 詳細: viewer.css の旧 .tabs・.tab・.practice-list・.practice-header 系の規則が未使用（追加のみの方針で未削除）。ViewerSyncService の fetchDetail のコメントに文字化け1箇所（T-075 由来）。T-080（PracticeRowMapper）を作る担当は、toPracticeView（DS-73）との重複を整理する（閲覧バンドルに運営のコードを入れない）
- 関連ファイル: pickle_league_manager/src/presentation/viewer/styles/viewer.css、src/application/viewer/viewer-sync-service.ts、src/infrastructure/supabase/supabase-practice-view-reader.ts
- 推奨対応workflow: 変更（Step10 の続き）
- 対応状況: 未対応

### PENDING-032: T-047 の backup-prod-json.mjs が未作成
- 発生日時: 2026-12-07 21:30
- 発見元ワークフロー: 変更ワークフロー（fs-change-phase2-impl。Step10 の記録担当6）
- 発見元ドキュメントフォルダ: .aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign
- 発見フェーズ: Step10（タスク実装ループ）
- 種別: 実装漏れ
- 重要度: 中
- 詳細: T-047 の対象3本のうち scripts/backup-prod-json.mjs が未作成。smoke-prod-rpc.mjs・snapshot-prod-before.mjs は完了。T-047 は一部完了
- 関連ファイル: pickle_league_manager/scripts/backup-prod-json.mjs
- 推奨対応workflow: 変更（Step10 の続き）
- 対応状況: 未対応
- 追記（記録担当7）: s10p9 が scripts/backup-prod-json.mjs・scripts/lib/prod-backup.mjs を作成（17ケース PASS）。本件は解消。実接続の確認は PENDING-037

### PENDING-033: check-secret-leak の実行時間と unit の1件失敗
- 発生日時: 2026-12-07 21:30
- 発見元ワークフロー: 変更ワークフロー（fs-change-phase2-impl。Step10 の記録担当6）
- 発見元ドキュメントフォルダ: .aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign
- 発見フェーズ: Step10（タスク実装ループ）
- 種別: 設計との差
- 重要度: 低
- 詳細: s10p7b の全体 unit で tests/scripts/check-secret-leak.test.ts が1件失敗（26秒。リポジトリ全体の走査。s10p8 の範囲の単体は PASS。他担当の変更の影響か環境かは未切り分け）。git log --all -p の量による実リポジトリでの実行時間も未測定
- 関連ファイル: pickle_league_manager/scripts/check-secret-leak.mjs、tests/scripts/check-secret-leak.test.ts
- 推奨対応workflow: 変更（Step10 の最終確認）
- 対応状況: 未対応
- 追記（記録担当7）: s10p9 が原因を、子プロセス（node・git）を起動する各ケースが全体の並列実行で既定の5秒を超えることと判断し、describe に timeout: 30_000 を設定。全体の npm test での再確認が残る。なお失敗が続く場合は vitest.config.ts の unit の testTimeout を延ばす案がある

### PENDING-034: 運営の practice-state-mapper.ts を practice-row-mapper.ts の共用関数へ置換
- 発生日時: 2026-12-07 22:30
- 発見元ワークフロー: 変更ワークフロー（fs-change-phase2-impl。Step10 の記録担当7）
- 発見元ドキュメントフォルダ: .aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign
- 発見フェーズ: Step10（タスク実装ループ）
- 種別: 設計との差
- 重要度: 低
- 詳細: 閲覧と運営で同じ行変換を二重に持つ（DS-89）。点数が範囲外のときの扱いが閲覧は例外、運営は未入力扱いで異なるため、置換時に挙動の揃え方を決める。eslint の許可は追加済み
- 関連ファイル: pickle_league_manager/src/infrastructure/admin/practice-state-mapper.ts、src/infrastructure/supabase/practice-row-mapper.ts
- 推奨対応workflow: 変更（Step10 の続き）
- 対応状況: 未対応

### PENDING-035: 運営の練習画面の残作業（試験・CSS・旧ファイル・ルート）
- 発生日時: 2026-12-07 22:30
- 発見元ワークフロー: 変更ワークフロー（fs-change-phase2-impl。Step10 の記録担当7）
- 発見元ドキュメントフォルダ: .aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign
- 発見フェーズ: Step10（タスク実装ループ）
- 種別: 実装漏れ
- 重要度: 中
- 詳細: (1) handlers.browser.test.ts・handler-actions.browser.test.ts・render-admin-app.browser.test.ts・all-screens-theme.browser.test.ts・handlers.integration.browser.test.ts の型エラー（PracticeUiState の dialog 系・旧 services.practice 前提。T-111・T-112 で更新）。(2) practice-layout（360px 幅）・practice-flow（通し）相当の browser 試験が未作成。(3) admin.css（T-115）未着手: .save-status・.gender-buttons・.toggle・.drum-roll*・.court-card。(4) 旧 PracticeWorkspace・PracticeRoundService と tests/support の in-memory-practice-session-*・recording-practice-upload-gateway・practice-builders は未削除（T-138・T-116）。(5) #/practice が未ログインでも開ける旧仕様（T-111）。(6) main.ts の restore タイミングとモード連動（T-114）。(7) タブを離れた後のドラムロール確定待ちは再描画後も 400ms 後に onCommit が走る（destroy は呼ばない）
- 関連ファイル: pickle_league_manager/src/presentation/admin/、tests/presentation/admin/、tests/support/
- 推奨対応workflow: 変更（Step10 の続き）
- 対応状況: 未対応
- 追記（記録担当8）: s10p11・s10p12 で (1) 運営の browser 試験の型エラー更新・(3) admin.css・(4) 旧クラス・旧ファイルの削除・(5) 練習のログイン必須化・(6) モード復元は対応済み。(2) 360px 幅の通し試験は practice-flow.browser.test.ts を追加済み。残りは PENDING-041（結合試験・実機確認）

### PENDING-036: T-137 admin-handler-kit.ts の型エラー1件（T-136 待ち）
- 発生日時: 2026-12-07 22:30
- 発見元ワークフロー: 変更ワークフロー（fs-change-phase2-impl。Step10 の記録担当7）
- 発見元ドキュメントフォルダ: .aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign
- 発見フェーズ: Step10（タスク実装ループ）
- 種別: 実装漏れ
- 重要度: 中
- 詳細: tests/support/admin-handler-kit.ts(60,5): Property 'sync' is missing in type 'PracticeServices' but required in type 'PracticeRecordServices'。practice-services-kit.ts（T-136）が未更新。T-136 完了後に admin-handler-kit の practice を新しい kit の戻りに合わせる。T-137 は未完了
- 関連ファイル: pickle_league_manager/tests/support/admin-handler-kit.ts、tests/support/practice-services-kit.ts
- 推奨対応workflow: 変更（Step10 の続き）
- 対応状況: 未対応
- 追記（記録担当8）: s10p5d の practice-services-kit 更新で型エラーは解消済み。T-137 は ✅ 完了。本件は解消

### PENDING-037: 統合試験・backup-prod-json の実環境での確認
- 発生日時: 2026-12-07 22:30
- 発見元ワークフロー: 変更ワークフロー（fs-change-phase2-impl。Step10 の記録担当7）
- 発見元ドキュメントフォルダ: .aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign
- 発見フェーズ: Step10（タスク実装ループ）
- 種別: 実装漏れ
- 重要度: 中
- 詳細: CI の db-test で確認: globalSetup の private.set_team_pin・private.set_dev_pin_hash 呼び出し（$2a$・gen_salt('bf', 10)）、app_state の insert が team_id だけで通ること、supabase status -o env の ANON_KEY の変数名（CLI 3.5.0 で PUBLISHABLE_KEY に変わっていると失敗）、get_team の revision が setMode で +1 になること、practice_clear_all 後に公開ビューへ反映されること。T-083〜T-085・T-092 の統合試験も CI。backup-prod-json.mjs の実接続は本番作業（切替手順の手順2）。統合試験は同じ DB を共有するため --no-file-parallelism が前提
- 関連ファイル: pickle_league_manager/tests/support/integration-global-setup.mjs、tests/integration/、.github/workflows/deploy.yml、scripts/backup-prod-json.mjs
- 推奨対応workflow: 変更（CI の結果・本番作業で確認）
- 対応状況: 未対応

### PENDING-038: 未使用になったファイルの整理（match-score・team・match-table-repository 系）
- 発生日時: 2026-12-07 23:30
- 発見元ワークフロー: 変更ワークフロー（fs-change-phase2-impl。Step10 の記録担当8）
- 発見元ドキュメントフォルダ: .aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign
- 発見フェーズ: Step10（タスク実装ループ）
- 種別: 実装漏れ
- 重要度: 低
- 詳細: 利用側がなくなったが未削除: src/domain/practice/match-score.ts（+test）、src/domain/team/team.ts（+test）、src/domain/ports/match-table-repository.ts、src/infrastructure/supabase/supabase-match-table-repository.ts（+integration test）。ADR・設計上の扱いを確認してから削除するか判断が必要（s10p12）
- 関連ファイル: pickle_league_manager/src/domain/practice/match-score.ts、src/domain/team/team.ts、src/domain/ports/match-table-repository.ts、src/infrastructure/supabase/supabase-match-table-repository.ts
- 推奨対応workflow: 変更（Step10 の続き）
- 対応状況: 未対応

### PENDING-039: ドラムロールの選択されていない数字のコントラスト不足（約2.58:1）
- 発生日時: 2026-12-07 23:30
- 発見元ワークフロー: 変更ワークフロー（fs-change-phase2-impl。Step10 の記録担当8）
- 発見元ドキュメントフォルダ: .aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign
- 発見フェーズ: Step10（タスク実装ループ）
- 種別: 設計との差
- 重要度: 中
- 詳細: .drum-roll__item（color var(--sub)・opacity 0.55）の選択されていない数字は白背景上で約 2.58:1（#9ca2a9）。選択行は 17.74:1。隣の数字の文字として 3:1 以上にするなら opacity を 0.75 前後以上にする。contrast.test.ts は選択行のみ検査しており、非選択の検査も追加したい（s10p12 の指摘）
- 関連ファイル: pickle_league_manager/src/presentation/styles/admin.css、tests/presentation/styles/contrast.test.ts
- 推奨対応workflow: 変更（Step10 の続き）
- 対応状況: 解消（2026-12-07。s10fin。admin.css の .drum-roll__item の opacity を 0.55 → 0.85 に変更し、非選択の数字は約 5.1:1 になった。contrast.test.ts に非選択の数字の検査を追加）

### PENDING-040: PracticeRound.playDate・PracticeMatch.id の null 許容の必須化と古いコメント
- 発生日時: 2026-12-07 23:30
- 発見元ワークフロー: 変更ワークフロー（fs-change-phase2-impl。Step10 の記録担当8）
- 発見元ドキュメントフォルダ: .aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign
- 発見フェーズ: Step10（タスク実装ループ）
- 種別: 設計との差
- 重要度: 低
- 詳細: 旧練習会の互換で null 許容のまま（DS-104）。「旧練習会〔T-138 で削除〕」のコメントと round-plan.ts の PracticeSession 参照コメント（DS-105）も未更新
- 関連ファイル: pickle_league_manager/src/domain/practice/、round-plan.ts
- 推奨対応workflow: 変更（Step10 の続き）
- 対応状況: 未対応

### PENDING-041: main.ts の組み立ての結合試験・360px 幅の実機確認
- 発生日時: 2026-12-07 23:30
- 発見元ワークフロー: 変更ワークフロー（fs-change-phase2-impl。Step10 の記録担当8）
- 発見元ドキュメントフォルダ: .aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign
- 発見フェーズ: Step10（タスク実装ループ）
- 種別: 実装漏れ
- 重要度: 中
- 詳細: (1) main.ts の共有 URL・restoreFromServer のつなぎの結合試験が未作成（T-114）。(2) 実機・360px 幅でのドラムロールと CSS の目視確認が未実施（T-115）。(3) all-screens-theme の admin 練習の試験が nav.tabbar を期待していないかの確認（browser は全件 PASS）
- 関連ファイル: pickle_league_manager/src/presentation/admin/main.ts、src/presentation/styles/admin.css
- 推奨対応workflow: 変更（Step10 の続き）
- 対応状況: 未対応

### PENDING-042: admin_set_current_round など他の RPC の events 二重 UPDATE
- 発生日時: 2026-12-07 22:50
- 発見元ワークフロー: 変更ワークフロー（fs-change-phase2-impl。Step10 の CI 反復。s10it3）
- 発見元ドキュメントフォルダ: .aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign
- 発見フェーズ: Step10（タスク実装ループ）
- 種別: 設計不備
- 重要度: 低
- 詳細: admin_import_match_table は events の UPDATE を1回にまとめた（DS-109）。admin_set_current_round など他の RPC も touch_event の前後で events を2回 UPDATE し、Realtime の通知が2回になる。閲覧側は通知を合流するため影響は軽微で未変更。旧マイグレーションも同じ構造（交流戦の既存の振る舞い）
- 関連ファイル: pickle_league_manager/supabase/migrations/20261210100000_team_mode.sql
- 推奨対応workflow: 変更
- 対応状況: 未対応
### PENDING-043: A→B→A と戻ったときの飛行中変更の二重送信（PracticeSyncService）
- 発生日時: 2026-12-07 23:30
- 発見元ワークフロー: 変更ワークフロー（fs-change-phase2-impl。Step11 動作確認 NG からの差し戻し T-144〜146 の再レビュー3回目）
- 発見元ドキュメントフォルダ: .aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign
- 発見フェーズ: Step10（差し戻し分のタスク実装ループ・再レビュー3回目。PASS 判定の Low 指摘）
- 種別: 設計不備
- 重要度: 低
- 詳細: practice-sync-service.ts:79-96・200-266（restore・pump・settleStale）。A の送信中に A→B→A と戻ると、restore(A) が保存済みキュー（送信中の先頭を含む）を再読込し、古い pump の終了後に同じ先頭を再送し得る（upsert 系は冪等。saveRound などは Conflict 拒否として A に出る可能性）。範囲は同一リクエスト飛行中の往復のみ。試験なし。修正方向: settleStale で this.teamId === teamId のとき this.queue からも先頭を外して persist する、または restore 時に送信中 ID をキューから除く
- 関連ファイル: pickle_league_manager/src/application/admin/practice/practice-sync-service.ts、pickle_league_manager/src/presentation/admin/session-lifecycle.ts、pickle_league_manager/src/infrastructure/admin/supabase-practice-state-reader.ts
- 推奨対応workflow: 変更
- 対応状況: 未対応
### PENDING-044: 古い送信の TOKEN_INVALID／LOCKED が現在のセッションに反映される競合
- 発生日時: 2026-12-07 23:30
- 発見元ワークフロー: 変更ワークフロー（fs-change-phase2-impl。Step11 動作確認 NG からの差し戻し T-144〜146 の再レビュー3回目）
- 発見元ドキュメントフォルダ: .aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign
- 発見フェーズ: Step10（差し戻し分のタスク実装ループ・再レビュー3回目。PASS 判定の Low 指摘）
- 種別: 設計不備
- 重要度: 低
- 詳細: authorized-command-executor.ts の run（呼び出し元 practice-sync-service.ts:268-271）。古い pump の送信が TOKEN_INVALID／LOCKED で終わると、executor が現在のセッション（別チーム B）に onTokenRejected／onLocked を適用し、B がログアウトされ得る。A のトークンはログアウトで失効依頼済みで、送信が失効後にサーバーへ届く競合が前提のため発生は稀。修正方向: 送信時のトークンと現在のトークンが違うときは session へ反映しない
- 関連ファイル: pickle_league_manager/src/application/admin/practice/practice-sync-service.ts、pickle_league_manager/src/presentation/admin/session-lifecycle.ts、pickle_league_manager/src/infrastructure/admin/supabase-practice-state-reader.ts
- 推奨対応workflow: 変更
- 対応状況: 未対応
### PENDING-045: Locked／Verifying 中の読み取り完了で UNEXPECTED になり start() が Failed になる
- 発生日時: 2026-12-07 23:30
- 発見元ワークフロー: 変更ワークフロー（fs-change-phase2-impl。Step11 動作確認 NG からの差し戻し T-144〜146 の再レビュー3回目）
- 発見元ドキュメントフォルダ: .aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign
- 発見フェーズ: Step10（差し戻し分のタスク実装ループ・再レビュー3回目。PASS 判定の Low 指摘）
- 種別: 設計不備
- 重要度: 低
- 詳細: supabase-practice-state-reader.ts:22-27。Locked／Verifying の一瞬で teamId() が null になる間に読み取りが終わると UNEXPECTED の失敗を返し、start() は Failed になる。ログアウト中は無害で、再ログインで start() が再実行されるため実害は小さい。修正方向: teamId() が null の間の完了は破棄として扱い、Failed にしない（または再ログイン後の再読み込みに任せる旨を設計に明記する）
- 関連ファイル: pickle_league_manager/src/application/admin/practice/practice-sync-service.ts、pickle_league_manager/src/presentation/admin/session-lifecycle.ts、pickle_league_manager/src/infrastructure/admin/supabase-practice-state-reader.ts
- 推奨対応workflow: 変更
- 対応状況: 未対応
### PENDING-046: ページ再読み込み後に別チームでログインすると前チームの写しが端末に残る
- 発生日時: 2026-12-07 23:30
- 発見元ワークフロー: 変更ワークフロー（fs-change-phase2-impl。Step11 動作確認 NG からの差し戻し T-144〜146 の再レビュー3回目）
- 発見元ドキュメントフォルダ: .aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign
- 発見フェーズ: Step10（差し戻し分のタスク実装ループ・再レビュー3回目。PASS 判定の Low 指摘）
- 種別: 設計不備
- 重要度: 低
- 詳細: session-lifecycle.ts:34-35。lastTeamId はメモリのみ。トークン無効（TokenRejected）で A が落ち、ページ再読み込み後に B でログインすると lastTeamId=null のため A の写し（pickle.admin.practiceState.v1.<A>）が消えない。共有端末では名簿の名前・成績が端末に残る。修正方向: 起動時に localStorage の写しのキーを走査し、ログインしたチーム以外を消す（PracticeStateCache に keys／clearOthers を追加）。設計では DS-124 のとおり「トークン無効では残す」としており、扱いの確定が要る
- 関連ファイル: pickle_league_manager/src/application/admin/practice/practice-sync-service.ts、pickle_league_manager/src/presentation/admin/session-lifecycle.ts、pickle_league_manager/src/infrastructure/admin/supabase-practice-state-reader.ts
- 推奨対応workflow: 変更
- 対応状況: 未対応
### PENDING-047: ユーザーの実機確認が必要な試験5件が未実施（EM-02・RST-06・RST-12・TL-11・VU-02）
- 発生日時: 2026-12-08 04:00
- 発見元ワークフロー: 変更ワークフロー（fs-change-phase2-impl。Step11 動作確認・試験実行）
- 発見元ドキュメントフォルダ: .aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign
- 発見フェーズ: Step11（CI 上の Playwright 実動作確認。最終 run 47885695176 で OK 140・NG 0・未実施 5）
- 種別: 実機確認（ユーザー対応）
- 重要度: 中
- 詳細: CI のブラウザでは再現できない 5 件が未実施。試験書は pickle_league_manager/.aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign/testing/ 配下。運営ログインの PIN は別途伝達（試験書・本書には書かない）。実施したら各試験書の「確認結果」「試験実施日時」を更新し、test-function-list.md の集計も更新する
  1. EM-02（test-exchange-match-test-plan.md。AC-100）本番切替後の旧記録の表示: 本番の kpc-yokohama の運営ページにログインし、モード「交流戦」を選ぶ。進行・名簿・設定の各画面で、大会「テスト」のラウンド数・コート数・名簿の人数・現在ラウンド・全試合の4つの名前（OPEN を含む）を、docs/release-team-cutover.md の「切替前の記録」と見比べて一致を確認する（本番切替が済んでいることが前提。同等の確認は DM-02 で模擬実施済み）
  2. RST-06（test-practice-roster-test-plan.md。AC-063）実機スマホでのタップしやすさ: スマホで運営ページの名簿の追加画面を開き、「男」「女」「未設定」を親指で各5回ずつ順にタップし、押し間違い（隣のボタンが反応する）がないこと、明るい環境で文字が読めることを確認する（ボタンの大きさは RST-04 に記録済み）
  3. RST-12（同。AC-121）日付をまたいだ表示: 何人かを参加、他を不参加にして運営ページを閉じ、翌日（日付が変わった後）に運営ページを開いて名簿を表示し、前日の参加/不参加と見比べて、トグルが勝手に戻っていないことを確認する（実時間の待ちが必要）
  4. TL-11（test-team-login-test-plan.md。AC-113）一晩以上経過後のログイン保持: スマホでチームAにログインして運営ページを閉じ、一晩以上（目安24時間以上、可能なら数日）そのままにして開く。ログイン画面が出ず、PIN 入力なしで前回モードの画面が表示され、書き込み操作もできることを確認する
  5. VU-02（test-viewer-team-url-test-plan.md。AC-012）スマホのカメラで QR を読む: 運営ページの共有画面（または開発者ページのチームQR）で QR を表示し、記憶のないスマホのカメラで読み取って開く。URL に ?team=チームAのID が含まれ、VU-01 と同じ公開内容が表示されることを確認する（QR が指す URL の表示は VU-12・VU-13 で確認済み）
- 関連ファイル: pickle_league_manager/.aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign/testing/test-function-list.md、同 testing/test-exchange-match-test-plan.md・test-practice-roster-test-plan.md・test-team-login-test-plan.md・test-viewer-team-url-test-plan.md
- 推奨対応workflow: ユーザーによる実機確認（変更ワークフロー完了後。結果が NG なら変更ワークフロー）
- 対応状況: 未対応（ユーザーへ確認依頼）
### PENDING-048: 証跡の DP-01 が1回だけ初回表示で時間切れした（不安定）
- 発生日時: 2026-12-08 04:00
- 発見元ワークフロー: 変更ワークフロー（fs-change-phase2-impl。Step11 試験実行）
- 発見元ドキュメントフォルダ: .aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign
- 発見フェーズ: Step11（CI 上の Playwright 実動作確認の繰り返し実行）
- 種別: 試験の不安定
- 重要度: 低
- 詳細: 開発者ページの試験 DP-01（初回表示）が、複数回の実行のうち1回だけ時間切れで NG になった。再実行では OK。原因は未調査（CI の負荷による待ち時間不足の可能性。DP-02 は同じ時期に、ヘッダーの差し替え中に boundingBox が null になるレースで NG になり、checkPaddle の待機で直した前例がある）。再発したら待機条件（読み込み完了・ヘッダーの安定）を見直す
- 関連ファイル: pickle_league_manager/.aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign/testing/evidence/dev-page.mjs
- 推奨対応workflow: 変更
- 対応状況: 未対応
### PENDING-049: 読み取り中（Loading）に入力した変更が、読み取り中に送信確定まで進むと結果で消える窓がある
- 発生日時: 2026-12-08 04:00
- 発見元ワークフロー: 変更ワークフロー（fs-change-phase2-impl。Step11 差し戻し T-148 の再レビュー）
- 発見元ドキュメントフォルダ: .aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign
- 発見フェーズ: Step10（差し戻し分の再レビュー。設計・コードとも PASS 判定の Low-2）
- 種別: 設計不備（既存の挙動）
- 重要度: 低
- 詳細: practice-record-workspace.ts の start() の読み取り中（loadStatus が Loading）に apply した変更が、読み取り中に送信確定まで進むと、queuedAtStart にも読み取り後の pendingChanges() にも無いため、読み取り結果で消える。T-148 の差分の範囲外で、以前からある挙動。Loading 中の入力は画面上ほぼ起きない想定。対応するなら、apply 時にも控えに加える（読み取り中に積んだ変更の ID を控える）か、Loading 中は入力を受けない
- 関連ファイル: pickle_league_manager/src/application/admin/practice/practice-record-workspace.ts
- 推奨対応workflow: 変更
- 対応状況: 未対応
### PENDING-050: handlers.browser.test.ts の userEvent 往復が全体実行で遅い（backButtonOnEvents 6〜7秒ほか）
- 発生日時: 2026-12-08 04:00
- 発見元ワークフロー: 変更ワークフロー（fs-change-phase2-impl。Step10 の typingPin 不安定の調査）
- 発見元ドキュメントフォルダ: .aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign
- 発見フェーズ: Step10（差し戻し分の試験の安定化。DS-134）
- 種別: 試験の遅さ
- 重要度: 低
- 詳細: typingPin・toggleButton・enterWithValid… は userEvent.fill と DOM の .click() に変えて 5.4／6.5 秒と 2.1／2.6 秒に短縮した（15 秒の上限に対し余裕を回復）。同じファイルの backButtonOnEvents が全体実行で 6.6〜7.5 秒、boot_withConfig が約 5.8 秒かかる（userEvent の往復による）。15 秒には余裕があるが、試験数が増えれば同様の対処（fill・.click() への置き換え、または vitest.config.ts の browser project の testTimeout・並列数の見直し）が要る
- 関連ファイル: pickle_league_manager/tests/presentation/admin/handlers.browser.test.ts、pickle_league_manager/vitest.config.ts
- 推奨対応workflow: 変更
- 対応状況: 未対応
### PENDING-051: 実機・本番での確認が必要な未実施の動作確認（PRR-10 と、各試験書で「実機・本番未確認」とした部分）
- 発生日時: 2026-12-08 18:00
- 発見元ワークフロー: 変更ワークフロー（fs-change-phase2-impl。Step11 動作確認・設計同期）
- 発見元ドキュメントフォルダ: pickle_league_manager/.aide/specs/pickleball-match-viewer/changes/202612081030-admin-tabs-practice-ui
- 発見フェーズ: Step11（工程④ 動作確認の実行。CI run 48014914176。60項目中 OK 58・NG 0・未実施 2〔PRR-10・RGH-A1〕）
- 種別: 実機確認の未実施
- 重要度: 中
- 詳細: (1) PRR-10（test-practice-roster-v2-test-plan.md。AC-039）変更前の版で人ごとの設定を入れた移行データで、設定が消えず同じ内容で表示され組み合わせに使われること。画面操作の証跡では実施できず（移行リハーサルが DB を作り直す）、DB 試験（npm run test:db）と移行リハーサルで保持を確認しただけ。実環境の既存データでの確認はユーザーが行う。(2) 各試験書の scope に「実機・本番未確認」とある部分: スマホ実機のタップ・指の操作・明るい屋外での見え方（PRR-02、PPL-07、RGH-10）、長押しの手動操作（PPL-07）、公開ページの反映待ち（ATT-05 は各操作後に数秒＋最後に35秒の確認）、本番 GitHub Pages・時刻帯 Asia/Tokyo の実環境、変更前画面との画像比較（RGH-06）、1万試合の状態（RGH-A4 は試験データのみ）。いずれも CI の使い捨て環境と画面幅・タッチ・時刻帯の再現までで、実機では未実施。(3) RGH-A1（混入検査）は開発者の PC で実行済み（OK・注記付き）。git の全履歴の検出は 2 件で、試験書の期待の「1件」と差がある。25463a0 は、以前からある 1 件（cff640c）をダミー値に差し替えたコミットの削除行で、新しい混入ではない。最新のファイルに検出なし（AC-079 を満たす）
- 関連ファイル: pickle_league_manager/.aide/specs/pickleball-match-viewer/changes/202612081030-admin-tabs-practice-ui/testing/test-practice-roster-v2-test-plan.md、同 testing/test-regression-and-hygiene-test-plan.md、同 testing/evidence/README.md
- 推奨対応workflow: ユーザーによる実機確認（変更ワークフロー完了後。結果が NG なら変更ワークフロー）
- 対応状況: 未対応（ユーザーへ確認依頼）
### PENDING-052: 削除した人の名前の控え・下部タブまわりのレビュー Low（3件）
- 発生日時: 2026-12-08 18:00
- 発見元ワークフロー: 変更ワークフロー（fs-change-phase2-impl。Step11 動作確認・設計同期）
- 発見元ドキュメントフォルダ: pickle_league_manager/.aide/specs/pickleball-match-viewer/changes/202612081030-admin-tabs-practice-ui
- 発見フェーズ: Step11 差し戻し D-044〜D-046 の独立レビュー（設計・コードとも PASS。Low の指摘）
- 種別: 設計不備・コードの重複（軽微）
- 重要度: 低
- 詳細: (1) サーバーで、削除した人 A がラウンドにいる状態で同じラウンドの別の人 B を A と同じ名前に改名すると、試合に同名が 2 つ入り、practice-state-mapper が同じ合成 ID を割り当てて PracticeRound.of が DUPLICATE になり、読み込み全体が失敗しうる（非常にまれ）。サーバーが名簿との重複しか見ないことが原因。修正方向: サーバーの改名で、今日のラウンド内の重複も検査する（または同一ラウンド内で同名が重なるときの扱いを設計で定める）。(2) formerNames は削除後に消えない（今日のラウンドが無くなっても残る）。成長は人数分までで影響は小さい。(3) 名前の 3 段フォールバック（名簿 → 控え →「（削除した人）」）が render-practice-round.ts と practice-record.ts の displayNameOf の 2 か所にある。presentation も record.displayNameOf を渡す形に寄せるか、共通関数に 1 本化する。また、合成 ID の性質（ffffffff 始まり・uuid 形式・別名で別 ID）と、同名の人を再追加した場合の試験が無い。あわせて、下部タブの表示が練習（button）と交流戦（a）で別実装の部分（line-height の継承差が原因で D-046 を要した）は、共通の部品にまとめると差が出にくい
- 関連ファイル: pickle_league_manager/src/infrastructure/admin/practice-state-mapper.ts、src/presentation/admin/render-practice-round.ts、src/domain/practice/practice-record.ts、src/presentation/admin/render-tab-bars.ts、supabase/migrations/20261210100000_team_mode.sql（名簿の改名の RPC）
- 推奨対応workflow: 変更
- 対応状況: 未対応
### PENDING-053: AC-052 の要件（名前は最大2行まで）と実装の差（長い名前は3行以上になる）
- 発生日時: 2026-12-08 18:00
- 発見元ワークフロー: 変更ワークフロー（fs-change-phase2-impl。Step11 動作確認・設計同期）
- 発見元ドキュメントフォルダ: pickle_league_manager/.aide/specs/pickleball-match-viewer/changes/202612081030-admin-tabs-practice-ui
- 発見フェーズ: Step10・Step11（W8 レビューの Low、試験書レビュー Round 1 の指摘 4、PPL-04）
- 種別: 要件と実装の差
- 重要度: 低
- 詳細: AC-052 は「左右のペアの名前は、長いときは名前のところだけが最大2行まで折り返し、省略（「…」）されず全文が見える」。実装（admin.css S-5）は、名前を省略しないことを優先し、行数で打ち切らない（overflow-wrap: anywhere）。幅 360px で約5文字（320px は約3文字）を超える名前は 3 行以上になり、20 文字の名前は 4〜5 行になりうる。試験は行数を見ず、PPL-04 も行数で合否を判定しない。ユーザーが実機（360px）で長い名前の見え方を確認し、「全文が読める」を許容するか、名前の長さ・文字の大きさ・折り返し方を見直すか（要件の変更）を決める
- 関連ファイル: pickle_league_manager/.aide/specs/pickleball-match-viewer/changes/202612081030-admin-tabs-practice-ui/delta-design-ac-decisions.md（D-C1）、同 design-sync-log.md（DS-9）、pickle_league_manager/src/presentation/styles/admin.css
- 推奨対応workflow: ユーザー判断のうえ変更
- 対応状況: 未対応（ユーザーへ確認依頼）
### PENDING-054: 実機・本番での確認が必要な未実施の動作確認（HDR-13 と、各試験書で「実機・本番未確認」とした部分）
- 発生日時: 2026-12-10 18:00
- 発見元ワークフロー: 変更ワークフロー（fs-change-phase2-impl。Step11 動作確認・設計同期）
- 発見元ドキュメントフォルダ: pickle_league_manager/.aide/specs/pickleball-match-viewer/changes/202612081900-practice-simplify-header
- 発見フェーズ: Step11（工程④ 動作確認の実行。CI run 48502413057。76項目中 OK 75・NG 0・未実施 1〔HDR-13〕）
- 種別: 実機確認の未実施
- 重要度: 中
- 詳細: (1) HDR-13（test-admin-header-v2-test-plan.md）: 交流戦は現在のイベント「テスト」を使い続け、変更前から保存されている試合表・名簿・設定が残っていること。本番（GitHub Pages・kpc-yokohama）と別端末の公開ページが必要で、使い捨てのローカル環境では再現できず未実施。ローカルでは HDR-02・HDR-12 でイベント「テスト」入りのチームの交流戦5画面が開くことだけ確認した。(2) 各試験書の scope に「実機・本番未確認」とある主なもの: 指での押し間違い・タップの感触（HDR-05、PPP-18、ROM-02、ROM-04）、実機の小さいスマホでのヘッダー（HDR-03）、屋外の明るさでの見え方（ROM-14、REG-08）、実機の幅 360px・320px での名前ボタンの見え方（PPP-02、PPP-05、REG-01）、変更前の画面との見比べ（REG-02、VNR-04）、本番の kpc-yokohama の実際の結果入り記録が公開ページに出ないこと（VNR-02）、白黒表示（PPP-10）。いずれも CI の使い捨て環境と画面幅・タッチ・色の測定までの確認。(3) 名簿の追加フォームの重なりと、練習の「試合」の見切れが、本番の実機で解消したことの確認（本変更の C-1 で直した部分。CI では画面幅の再現まで）
- 関連ファイル: pickle_league_manager/.aide/specs/pickleball-match-viewer/changes/202612081900-practice-simplify-header/testing/test-admin-header-v2-test-plan.md、同 testing/test-practice-play-pairs-test-plan.md、同 testing/test-practice-roster-modal-test-plan.md、同 testing/test-regression-test-plan.md、同 testing/test-viewer-practice-no-result-test-plan.md、同 testing/evidence/README.md
- 推奨対応workflow: ユーザーによる実機確認（変更ワークフロー完了後。結果が NG なら変更ワークフロー）
- 対応状況: 未対応（ユーザーへ確認依頼）
### PENDING-055: 練習の簡素化・ヘッダー変更のレビュー Low（4件）
- 発生日時: 2026-12-10 18:00
- 発見元ワークフロー: 変更ワークフロー（fs-change-phase2-impl。Step10 実装レビュー・Step11 動作確認）
- 発見元ドキュメントフォルダ: pickle_league_manager/.aide/specs/pickleball-match-viewer/changes/202612081900-practice-simplify-header
- 発見フェーズ: Step10 のレビュー（simp-w6-review2.md の L-1・L-2 ほか）、Step11 の切り分け（simp-tri1.md の副次的な所見・D-032 の記録）
- 種別: 軽微な挙動・設計の不足
- 重要度: 低
- 詳細: (1) 名前を選ぶと画面が描き直され、開いていた過去ラウンドの `<details>` が閉じる。要件に規定がなく、試験側で吸収した（PPP-13）。開閉状態を描き直しで保持する改善候補。(2) 別端末が後から変えた結果は、`practice_save_round` がラウンド全体を delete → insert で置き換えるため、送った側の内容が後勝ちになる（D-032 の送信仕様の帰結。DS-005 に記録）。(3) `.sheet` の `border-top: 3px solid var(--accent)` が練習のモーダルにも残り、この3pxの枠を押す・離すと背景扱いでモーダルが閉じる。背景で押し始めて本文の中で離したときも閉じる（入力を壊さないため許容）。C-5 に border-top の扱いを一文足すか、枠を外すかを決める。(4) 未使用の `.practice-score` 規則が admin.css に残っている可能性（C-8 の不要な規則の整理の漏れ）。使われていなければ削除する
- 関連ファイル: pickle_league_manager/src/presentation/admin/handlers.ts、src/presentation/admin/render-practice-round.ts、src/presentation/styles/admin.css、supabase/migrations/20261210100000_team_mode.sql（practice_save_round）、pickle_league_manager/.aide/specs/pickleball-match-viewer/changes/202612081900-practice-simplify-header/delta-design-css-layout.md（C-5・C-8）
- 推奨対応workflow: 変更
- 対応状況: 未対応

### PENDING-056: プロダクト仕様書（deliverable-specs）が無い
- 発生日時: 2026-12-16 10:02
- 発見元ワークフロー: 変更WF（202612111000-login-dropdown-qr-tab）
- 発見元ドキュメントフォルダ: changes/202612111000-login-dropdown-qr-tab
- 発見フェーズ: Phase2 Step11（ai-verification）・Step13（manual-test-plan）
- 種別: 設計書訂正追加
- 重要度: 中
- 詳細: ai-verification と manual-test-plan はプロダクト仕様書を根拠にするため BLOCKED となる。今回はユーザー承認により AI用動作確認試験書を変更要求の AC-001〜047 を根拠に作成し、確認手順書の更新は見送った。
- 関連ファイル: pickleball-match-viewer/deliverable-specs/（不在）, pickleball-match-viewer/testing/
- 推奨対応ワークフロー: 設計逆引き（fs-reverse-phase4-user-req の Step2）
- 対応状況: 未対応
- 備考: PENDING-057 の前提

### PENDING-057: 確認手順書（manual-test-plan.md）に今回の変更が未反映
- 発生日時: 2026-12-16 10:02
- 発見元ワークフロー: 変更WF（202612111000-login-dropdown-qr-tab）
- 発見元ドキュメントフォルダ: changes/202612111000-login-dropdown-qr-tab
- 発見フェーズ: Phase2 Step13
- 種別: 設計書訂正追加
- 重要度: 中
- 詳細: ログインのチーム選択（ドロップダウン）、運営ページの「共有」→「QR」と練習のQRタブ、イベント無しでもQR表示、練習コート数の初期値3、運営ヘッダーのパドル（10回/5秒で開発者ページ）の確認項目が入っていない。PENDING-056 の解消後に manual-test-plan スキルで差分の更新を行う。
- 関連ファイル: pickleball-match-viewer/testing/manual-test-plan.md
- 推奨対応ワークフロー: 変更
- 対応状況: 未対応
- 備考: PENDING-056 に依存。バグ修正WF 202612161123-no-event-create-entry の反映待ちも追加: 「イベントが無いチームでイベントを作る」（NoEvent の本文の「イベントを作る」→ DLG-7 で作成 → 現在のイベントになり設定タブへ）の確認項目が入っていない（今回の WF の Step11 では、プロダクト仕様書が無く manual-test-plan スキルが BLOCKED になるため見送った）。変更WF 202612171444-viewer-my-match-and-draw（閲覧ページの2画面化）の確認項目も未反映: 切替「自分の試合」「ドロー表」の表示と選択状態・URL・戻る、自分の試合の基準ラウンド1枚のカード〔縦3行・休憩・欠席・未開始・終了〕、前後切替がドロー表だけにあること、選択名ボタン「{名前} さんの試合を表示中」（交流戦・練習）、練習の自分のカードの縦3行（同 Step13 で manual-test-plan スキルが BLOCKED のため見送った）。変更WF 202612181031-viewer-my-match-nav（自分の試合の前後切替・この後の予定）の確認項目も未反映: 自分の試合のカード末尾の「← 前」「n / N」「次 →」と端の無効、戻るボタン（開始後「現在のラウンドに戻る」・未開始「最初の試合に戻る」）、固定表示の保持・追従・解除（名前の選び直し・画面の切替・再読み込み）とドロー表との独立、「この後の予定」から基準ラウンドを除くこと（同 Step13 で manual-test-plan スキルが BLOCKED のため見送った）

### PENDING-059: NoEvent からのイベント作成の許容した挙動（再試行で名前が変わらない・作成済みで現在でないイベントが残り得る）
- 発生日時: 2026-12-16 13:15
- 発見元ワークフロー: バグ修正WF（202612161123-no-event-create-entry）
- 発見元ドキュメントフォルダ: bugfix/202612161123-no-event-create-entry
- 発見フェーズ: Phase2 Step11
- 種別: その他
- 重要度: 低
- 詳細: NoEvent の本文から作る DLG-7 で、現在化だけ失敗して再試行すると、作成は冪等（同じイベントIDなら作成済みとして成功）なため、再試行の前に名前を直しても作成済みイベントの名前は変わらない（設定タブで変更できる）。また、現在化の失敗後にキャンセルすると、作成済みで現在のイベントではないイベントが1件残り得る。いずれも fix-design.md・fix-plan.md で許容した挙動。利用者から混乱の声が出たら、再試行時の名前の反映（作成済みイベントの改名）や、作成済みイベントの選択の入口を検討する。
- 関連ファイル: src/presentation/admin/handler-actions.ts（createEvent）, src/application/admin/event-admin-service.ts（createAsCurrentEvent）
- 推奨対応ワークフロー: 変更
- 対応状況: 未対応

### PENDING-060: 自分の試合の前後切替の独立レビュー Low（3件）
- 発生日時: 2026-12-18 13:27
- 発見元ワークフロー: 変更WF（202612181031-viewer-my-match-nav）
- 発見元ドキュメントフォルダ: changes/202612181031-viewer-my-match-nav
- 発見フェーズ: Phase2（独立レビュアーの Low 所見）。Step13 で登録
- 種別: その他
- 重要度: 低
- 詳細: (1) 現在ラウンドが roundCount を超えた場合の試験が無い（`NextMatchFinder.find` が使う基準と `navigation.baseRound` が食い違う可能性がある。実運用で発生するかは未確認）。(2) 未開始で一度も出場しない人の戻るボタンの文言が「最初の試合に戻る」になる。(3) 基準と同じ固定の解除を `refresh` 単体で検証するブラウザ試験が無い（統合試験が代替している）。
- 関連ファイル: src/domain/query/next-match-finder.ts, src/application/viewer/viewer-home-query.ts, src/presentation/viewer/render-home.ts, tests/presentation/viewer/handlers.browser.test.ts
- 推奨対応ワークフロー: 変更
- 対応状況: 未対応
