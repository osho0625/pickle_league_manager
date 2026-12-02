# 実装WF 進捗

## 関連

- [設計進捗](design-progress.md)
- [実装プロセスチェックリスト](impl-process-checklist.md)

## ステータス

| # | フェーズ | 状態 | 完了日時 |
|---|---|---|---|
| 1 | 設計ゲート確認 | ✅ 完了 | 2026-11-30 17:35 |
| 2 | 実装準備 | ✅ 完了 | 2026-11-30 18:20 |
| 3 | GUIモックアップ | ✅ 完了 | 2026-11-30 18:20 |
| 4 | 実装実行 | 🔧 作業中 | — |
| 5 | 最終確認 | ⬜ 未着手 | — |
| 6 | ドキュメント生成 | ⬜ 未着手 | — |
| 7 | 完全性チェック | ⬜ 未着手 | — |

## フェーズ1: 設計ゲート確認

- スキル: `fs-impl-phase1-gate`
- 状態: ✅ 完了
- 完了日時: 2026-11-30 17:35

### 成果物

| 成果物 | 作成者(skill/agent) | レビュアー(skill/agent) | レビュー結果 |
|---|---|---|---|
| fs-impl-phase1-report.txt | fs-impl-phase1-gate | design-gate | APPROVED |
| design-gate-check-history.md | design-gate | — (なし) | — (なし) |

## フェーズ2: 実装準備

- スキル: `fs-impl-phase2-preparation`
- 状態: ✅ 完了
- 完了日時: 2026-11-30 18:20

### 成果物

| 成果物 | 作成者(skill/agent) | レビュアー(skill/agent) | レビュー結果 |
|---|---|---|---|
| impl-task-list.md | fs-impl-phase2-preparation（impl-task-planning） | — (なし。ユーザー事前承認指示により承認扱い) | — (なし) |
| impl-process-checklist.md | fs-impl-phase2-preparation（impl-task-planning） | — (なし) | — (なし) |
| testing/manual-test-plan.md | fs-impl-phase2-preparation（test-doc-initializer-prompt） | — (なし) | — (なし) |
| fs-impl-phase2-report.txt | fs-impl-phase2-preparation | — (なし) | — (なし) |
| package.json / package-lock.json / .gitignore / vendor/sheetjs/ | fs-impl-phase2-preparation（env-builder-prompt） | — (なし) | — (なし) |

## フェーズ4 途中経過
- 2026-11-30 15:13 フェーズ0（基盤設定）完了。次はフェーズ1（shared・ドメイン）から再開。フェーズ4は未完了（状態: 作業中）。
- 2026-11-30 15:50 **フェーズ1（共通基盤: shared・ドメイン層・テスト補助。タスク8〜51）完了。次はフェーズ2（Supabase DB。タスク52〜）から再開。** フェーズ4は未完了（状態: 作業中）。
  - 実装単位 82件（親タスク44・サブタスク38）の全工程行が ✅ done（非プログラム成果物は実装・設計準拠レビューのみ、他は ➖ skip）。親タスク完了チェック9件（9・15・33・35・36・37・43・44・48）は漏れなし。
  - 検証: `npm run typecheck`・`npm run lint`・`npm test`（unit 32ファイル542件）がすべて終了コード0。
  - 設計同期（design-sync）: object-design-shared-logic-domain.md と function-spec-shared-logic.md に15件＋4件を追記（すべて軽微。NotRestPlayerError.name→playerName、RoundOutOfRangeError.roundCount の null 許容など）。ユーザー事前承認指示により AI が安全側で判断。
- 2026-12-01 20:50 **フェーズ2（Supabase DB。タスク52〜58）の締め: DB試験を保留に変更。** 52・53・58は完了。54〜57は実装・テスト実装・設計準拠レビュー・コード品質レビュー・親タスク完了チェックは完了だが、DB接続を伴う試験（`npm run test:db`・`npm run verify:db-concurrency`）の run_test 行を `⏸ 保留` にした（社内SSLプロキシのTLS不可。ユーザー判断。pending-issues.md PENDING-001）。以前に記録された「実DBで全PASS」は今回再現確認できていないため、過去記録として工程行に残した。
- 2026-12-01 20:50 **フェーズ3（共通インフラ: Supabase読み取り・購読。タスク59〜65）完了（DB・統合試験は保留）。次はフェーズ4（閲覧ページ）から再開。** フェーズ4（実装実行）は未完了（状態: 作業中）。
  - 実装: `src/infrastructure/supabase/` に SupabaseErrorTranslator・SupabaseClientFactory・SnapshotMapper・SupabaseEventRepository・SupabaseMatchTableRepository・SupabaseEventChangeNotifier と補助2ファイル（json-reader・read-query）。tests/fixtures/get-snapshot.json。
  - 単体試験: translator 33・factory 15・mapper 69・json-reader 43・read-query 10＝170件パス。全体 `npm test`（unit 40ファイル733件）、`npm run typecheck`、`npm run lint` はすべて終了コード0。
  - 統合試験（実行保留）: factory 3・event-repository 9・match-table-repository 6・event-change-notifier 10＝28件を作成・レビュー済み。run_test 行は `⏸ 保留`（60.1・63.1〜63.3・64.1・65.1・65.2）。skip・only・モックは使っていない。
  - 設計同期: object-design-shared-logic-infrastructure.md に6件（すべて軽微）、program-structure.md に補助2ファイル、infra-interface-design.md 5.3 の6を確認済みに更新。ユーザー事前承認指示により AI が安全側で判断。
  - 保留した試験の一覧と解消条件: pending-issues.md PENDING-001（実装WFの最終チェック前に解消）。
- 2026-12-02 **タスクリストのフェーズ4（閲覧ページ UC-001〜009。タスク66〜85）完了（ユーザー確認待ち・DB/統合試験は保留）。次はフェーズ5（運営基盤）から再開。** 実装WFのフェーズ4（実装実行）は、タスクリストのフェーズ5〜8が未着手のため未完了（状態: 作業中）。
  - 実装: src/application/viewer・src/infrastructure/viewer・src/presentation/viewer・src/presentation/styles・index.html。親タスク20件中18件完了、68（ViewerSyncService）と84（操作ハンドラ）は run_test が `⏸ 保留`（取得済みデータが必要な統合試験。PENDING-001）。
  - 検証: `npm run typecheck`・`npm run lint`・`npm test`（unit 43ファイル789件）・`npm run test:browser`（11ファイル184件）・`npm run build` がすべて終了コード0。統合試験16件（viewer-sync-service・handlers）は作成・レビュー済みで実行保留。
  - ユーザー確認待ち: 閲覧ページの実機確認（testing/manual-test-plan.md の MT-005〜MT-012。タスクリストのマイルストーン M2a）。AIは実施していない。
  - 設計同期: function-spec-viewer-page.md に8件、program-structure.md に `*.integration.browser.test.ts` を追記（すべて軽微）。
  - git操作は未実施（指示により）。後処理（phase-report-check write・git-commit-workflow）はフェーズ5〜8完了後の本フェーズ終了時に実施する。
- 2026-12-02 **タスクリストのフェーズ5（運営基盤: 認証・PIN付き実行・Undo・運営インフラ。タスク86〜101）完了（DB/統合試験は保留）。次はフェーズ6（運営ユースケースサービス。タスク102〜）から再開。** 実装WFのフェーズ4（実装実行）は、タスクリストのフェーズ6〜8が未着手のため未完了（状態: 作業中）。
  - 再開時の照合: 前回中断（コミット 9dccb19 "wip"）時点で実装・試験・工程行（implement〜quality_review）は記録済みだったが、タスクリストのステータス（⬜ todo のまま）と親タスク完了チェック行が未記録だった。ファイルの存在・試験件数・skip/only/モック不使用を実物で確認し、親タスク完了チェック11件（90・91・92・93・94・95・96・98・99・100・101。いずれも漏れなし）を実施して工程チェック表に追加、タスクリストを更新した。
  - 実装: src/application/admin（admin-operation-error・admin-session・admin-session-model・pin-format・authorized-command-executor・admin-workspace・admin-workspace-model・admin-workspace-fetch・ports3・undo4）、src/infrastructure/admin（admin-rpc-payload-serializer・admin-rpc-result-mapper・session-storage-admin-pin-store・supabase-admin-command-gateway）。親タスク16件中9件 ✅ done（86〜92・97・98）、7件 ⏸ 保留（93〜96・99〜101。統合試験の run_test のみ保留）。
  - 検証: `npm run typecheck`・`npm run lint`・`npm test`（unit 50ファイル881件。うち管理系7ファイル92件）・`npm run test:browser`（17ファイル307件。うち管理系6ファイル123件）・`npm run build` がすべて終了コード0。
  - 統合試験（作成・レビュー済み・実行保留）: 計64件（gateway 28・session 6・executor 6＋integration.browser 2・workspace 9・restore-round 5・restore-slot-name 4・restore-match-table 4）。pending-issues.md PENDING-001 の対象3に追記。
  - 設計同期: object-design-admin-page-application.md（7件）・object-design-admin-page-infrastructure.md（5件）・program-structure.md（新規ファイル4件ほか）。すべて軽微。ユーザー事前承認指示により AI が安全側で判断。
  - git操作は未実施（指示により）。
- 2026-12-03 **タスクリストのフェーズ6（運営ユースケースサービス: 取込・編集・切替・イベント管理。タスク102〜112）完了（DB/統合試験は保留）。次はフェーズ7（運営ページ プレゼンテーション）から再開。** 実装WFのフェーズ4（実装実行）は、タスクリストのフェーズ7〜8が未着手のため未完了（状態: 作業中）。
  - 実装: src/infrastructure/admin（import-text-decoder・import-header-resolver・sheetjs-match-table-file-parser）、src/application/admin（match-table-import-service・match-table-edit-service・round-switch-service・event-admin-service。admin-operation-error に fromDataAccessError・fromDomainError を追加）、tests/fixtures（UTF-8 CSV・Shift_JIS CSV・xlsx・不正CSV と生成スクリプト）。親タスク11件中 102〜108 の7件が ✅ done、109〜112 の4件が ⏸ 保留（統合試験の run_test のみ保留）。
  - SheetJS 読込方式（運用ルール#9の決定）: vendor の xlsx.mini.min.js（UMD）を維持し、loadSheetJsModule（import() の戻り→default→globalThis.XLSX）で取得。実Chrome（Vitestブラウザ）と本番ビルド（遅延チャンク257,155バイト）の両方で動作確認。設計書は design-sync で反映済み。
  - 検証: `npm run typecheck`・`npm run lint`・`npm test`（unit 54ファイル926件）・`npm run test:browser`（22ファイル418件）・`npm run build` がすべて終了コード0。
  - 統合試験（作成・レビュー済み・実行保留）: 計48件（import 9・edit 14・round-switch 10・event-admin 15）。pending-issues.md PENDING-001 の対象3に追記。
  - ユーザー確認待ち: 実際の Excel 保存ファイル（UTF-8 CSV・Shift_JIS CSV・xlsx）の取込（manual-test-plan.md MT-015。運営ページ=フェーズ7完成後）、フェーズ6の統合試験（MT-016）。
  - 設計同期: object-design-admin-page-infrastructure.md（8件）・object-design-admin-page-application.md（9件）・program-structure.md 第13章（4件）。すべて軽微。ユーザー事前承認指示により AI が安全側で判断。
  - git操作は未実施（指示により）。
- 2026-12-05 **タスクリストのフェーズ7（運営ページ プレゼンテーション。タスク113〜133）完了（ユーザー確認待ち・DB/統合試験は保留）。次はフェーズ8（公開・検査・運用）から再開。** 実装WFのフェーズ4（実装実行）は、タスクリストのフェーズ8が未着手のため未完了（状態: 作業中）。
  - 実装: src/presentation/admin（24ファイル。描画 renderAdminApp ほか7画面＋ダイアログ、ハンドラ handlers・handler-support・handler-actions・handler-forms・handler-dispatch、ui-state・focus-memory、純粋関数 routing・messages・login-state・settings-form・template-csv・share-url、dom、render-qr-code、main）、src/presentation/styles/admin.css、admin/index.html。親タスク21件中20件 ✅ done、131（bindAdminHandlers）は run_test のみ ⏸ 保留。
  - 検証: `npm run typecheck`・`npm run lint`・`npm test`（unit 61ファイル1047件）・`npm run test:browser`（39ファイル907件）・`npm run build` がすべて終了コード0。運営ページの試験は unit 121件（7ファイル）・browser 489件（17ファイル）。
  - ビルド成果物の確認: 閲覧ページの静的チャンク（main 23KB・共通 244KB）に運営コード・SheetJS・qrcode が含まれない。運営ページ admin-*.js 85KB、SheetJS（257KB）と qrcode（23KB）は動的 import の別チャンク。
  - 統合試験（作成・レビュー済み・実行保留）: tests/presentation/admin/handlers.integration.browser.test.ts 16件。pending-issues.md PENDING-001 の対象3に追記。
  - ユーザー確認待ち: 運営ページの動作確認（testing/manual-test-plan.md の MT-017〜MT-019、MT-014・MT-015。手順書 procedures/MT-017.md・MT-018.md）。AIは実施していない。
  - 設計同期: function-spec-admin-page.md に12件、program-structure.md に新規6ファイル（ui-state・focus-memory・handler-support・handler-actions・handler-forms・handler-dispatch）を追記（すべて軽微）。ユーザー事前承認指示によりAIが安全側で判断。
  - git操作は未実施（指示により）。後処理（phase-report-check write・git-commit-workflow）はフェーズ8完了後の本フェーズ終了時に実施する。- 2026-12-05 **タスクリストのフェーズ8（公開・検査・運用。タスク134〜136）完了。タスクリストの全フェーズ（0〜8）完了（DB/統合試験は保留、ユーザー確認待ち）。次は fs-impl-phase4 の後処理と fs-impl-phase5-final-check。**
  - 実装: scripts/check-dist.mjs・scripts/lib/dist-check.mjs（+ .d.mts）、.github/workflows/deploy.yml、docs/operations-checklist.md。試験: tests/scripts/dist-check.test.ts・check-dist.test.ts（21件）。
  - 検証: `npm run typecheck`・`npm run lint`・`npm test`（unit 63ファイル1068件）・`npm run test:browser`（39ファイル907件）・`npm run build`・`npm run check:dist` がすべて終了コード0。check:dist は実 dist で成功し、混入を入れた複製で失敗（陽性）。
  - 設計同期: program-structure.md 9章・scripts 構成、infra-interface-design.md 2.7（禁止パターンを値の形で検出、実ブラウザ試験ジョブ追加）、doc-index.md に運用手順書を登録。すべて軽微。ユーザー事前承認指示によりAIが安全側で判断。
  - ユーザー作業: GitHub Secrets・Pages Source・本番Supabase・PIN登録・マイグレーション適用（docs/operations-checklist.md 1章・8章）。Actions の実行確認はユーザーの push 後。
  - git操作は未実施（指示により）。後処理（phase-report-check write・git-commit-workflow）は未実施。


## フェーズ4 完了判定（後処理時）

- 判定日: 2026-12-02
- 判定: **✅ 完了にしない（状態は 🔧 作業中のまま）**。ステータステーブルは変更していない。
- 根拠（fs-impl-phase4-execution SKILL.md の完了条件）: Step1 の完了条件は「impl-process-checklist.md の全工程行が ✅ done（または ➖ skip）」。現在は run_test 行が `⏸ 保留` の工程が残っている（SKILL.md 凡例: ⏸ 保留は完了扱いにしない）。Step2（動作確認Step）は未実施。
- 完了条件の残り:
  1. DB・統合試験の run_test（pending-issues.md PENDING-001）を、社内プロキシを通らない環境で実行して全PASSにする。対象: pgTAP（supabase/tests/database/01〜06）、verify-db-concurrency、統合試験（フェーズ3の28件、フェーズ4の16件、フェーズ5の64件、フェーズ6の48件、フェーズ7の16件）。工程行 54・55.1〜55.4・56.1・57.1〜57.10・60.1・63.1〜63.3・64.1・65.1・65.2・68.1・84.1・93〜96・99〜101・109〜112・131 の run_test を ✅ done にする。
  2. Step2 工程①: リグレッションテスト実行（regression-test-prompt.md 使用）で全パス確認。
  3. Step2 工程②③: 動作確認試験書の作成と manual-test-review-agent による APPROVED。
  4. Step2 工程④: 試験実行（実機確認 MT-005〜MT-019 を含む。AIは未実施でユーザー確認待ち）。
  5. Step2: ユーザー承認（エビデンス付き報告に対する「承認」）。testing/test-{機能名}-test-plan.md の存在確認。
  6. 上記後の後処理: phase-report-check(write)（progress-updater サブエージェントに委譲）→ user-profile-management(update) → git-commit-workflow。
- 経緯: タスクリスト全136件の実装は完了（コミット 33e8edb、main へ a41ff3a でマージ・push 済み）。ただしこれは実装コードの保全であり、本フェーズの完了条件の充足を意味しない。
- 本判定時に phase-report-check(write) の進捗表更新（progress-updater への委譲）は実施していない（完了条件未達のため）。違反の自己申告のみ実施（.aide/violation-history.md #1〜#5）。

## フェーズ4 停止記録（2026-12-02 ユーザー決定の反映）

- **本番公開済み・実機確認合格。フェーズ4は PENDING-001（ローカル Supabase での DB/統合試験）待ちで停止。再開時は試験実行 → Step2 → 後処理 → fs-impl-phase5。**
- 本番: Ref `veidurlusytdgczwrlyr`（東京）。マイグレーション6本適用済み、本番PIN登録済み、GitHub Pages に公開済み（Actions 3ジョブ成功、run 46812308877）。docs/operations-checklist.md に反映済み。
- 実機確認: ユーザーが本番環境で testing/manual-test-plan.md の MT-005〜019 を実施し、「問題なく動いた」と回答。manual-test-plan.md には MT-005〜012・014・015・017・019 を「合格（ユーザー確認 2026-12-02、本番環境）」と記録した。MT-004・013・016・018 は統合試験の実行そのもので、本番での実機確認の対象外のため保留のまま（PASS 12／未実施 7）。
- 試験の実行方針: DBテスト（`npm run test:db`）と統合試験（`npm run test:integration`）は、後日、Docker が使える PC でローカルの Supabase（`supabase start`）を立ち上げて実行する（dev-environment.md 10章）。試験用クラウドプロジェクト（Ref `omotrddiogwgnsbqgfxq`）は一時停止中（Free 枠2つを本番と別組織のプロジェクトが使用）で、使わない。
- 設計同期（design-sync。分類: 軽微。ユーザー決定による試験環境の変更）: dev-environment.md（6・7・9・10章をローカル Supabase 前提に更新。Docker Desktop の有料ライセンス注記を追加）、program-structure.md（scripts・試験の実行・環境変数）、infra-interface-design.md（pgTAP の実行方法）、function-spec-supabase-schema-and-rpc.md（試験の実行方法）、testing/test-db-pin-registration.md（全面改訂）、testing/procedures/MT-005・MT-017・MT-018。コードの変更は無い（scripts/lib/tls-option.mjs はローカルホストなら TLS を使わない実装済み）。
- 未更新で残る記述: impl-process-checklist.md の `⏸ 保留` 行の出力欄（「社内SSLプロキシのため保留」「社内プロキシを通らない環境で再開」）は当時の記録のため変更していない。再開条件は PENDING-001（ローカル Supabase）を正とする。layered-architecture.md・object-design-*.md・function-spec-*.md の「試験用Supabase（環境）」は、ローカル Supabase を含む意味で読む（layered-architecture.md 129行に「Supabase CLI のローカル環境」を含む旨の記載あり）。
- 完了条件の残り: (1) PENDING-001 の試験実行と全PASS、(2) Step2 工程①〜④とユーザー承認（実機確認 MT-005〜019 のうち本番確認済みの分は、Step2 の証跡に使えるかを再開時に確認）、(3) 後処理（phase-report-check(write)・user-profile-management(update)・git-commit-workflow）。
- git操作は未実施（指示により）。
