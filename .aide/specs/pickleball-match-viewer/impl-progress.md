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
