# 動作確認の証跡（practice-simplify-header）

変更WF 202612081900-practice-simplify-header の Step11 動作確認で取得した証跡です。PIN の実値は記録していません。

## 実行方法

- 一時ブランチ `evidence/team-mode` への push（または手動実行）で、GitHub Actions のワークフロー `evidence-practice-simplify.yml` が動きます。このブランチは main に入れません。
- CI は使い捨てのローカル Supabase（`supabase start`）を起動し、全マイグレーションを適用してアプリをビルド・配信（`vite preview`）します。続けて `run-all.mjs` が試験用チームを作り（seed）、次の5本を Playwright（Chromium）で順に実行して `results/summary.json` を書きます。
  - `admin-header-v2.mjs`（test-admin-header-v2-test-plan）
  - `practice-play-pairs.mjs`（test-practice-play-pairs-test-plan）
  - `practice-roster-modal.mjs`（test-practice-roster-modal-test-plan）
  - `regression.mjs`（test-regression-test-plan）
  - `viewer-practice-no-result.mjs`（test-viewer-practice-no-result-test-plan）
- 試験用の PIN は実行ごとに乱数で作り、環境変数とメモリだけで扱います。ファイルとログには出しません。本番の DB・秘密情報には触れません。
- 結果 JSON とスクリーンショットは artifact `evidence-practice-simplify` として回収し、`results/`（JSON 6 件）と `shots/`（PNG 148 枚）に置いています。

## 最終実行

- CI run 48502413057: https://github.com/osho0625/pickle_league_manager/actions/runs/48502413057
- 集計: 76 項目中 OK 75、NG 0、未実施 1。

| 試験書 | 項目数 | OK | NG | 未実施 |
|---|---|---|---|---|
| test-admin-header-v2-test-plan | 17 | 16 | 0 | 1（HDR-13） |
| test-practice-play-pairs-test-plan | 25 | 25 | 0 | 0 |
| test-practice-roster-modal-test-plan | 17 | 17 | 0 | 0 |
| test-regression-test-plan | 10 | 10 | 0 | 0 |
| test-viewer-practice-no-result-test-plan | 7 | 7 | 0 | 0 |
| 合計 | 76 | 75 | 0 | 1 |

## run 履歴

| run | 結果 | 内容 |
|---|---|---|
| 48495062864 | NG 4 | PPP-13・ROM-12（スクリプトの誤り）、REG-03（試験書の期待が古い。失敗文言は「チームIDまたはPINが正しくありません」）、PPP-A4（製品の不具合）。切り分け記録: simp-tri1.md |
| （修正） | - | スクリプト3件・試験書1件を修正。製品の不具合 PPP-A4 は D-032 で修正（practice-change-factory.ts の saveRound が全試合を結果なしで送っていた。AC-042・U-1） |
| 48499438955 | NG 2 | HDR-A3（D-032 のアプリケーション層1ファイル変更を例外とする記録の修正）、ROM-03（CSV 取込のタイミング依存）。切り分け記録: simp-tri2.md |
| 48502413057 | NG 0 | 最終。OK 75、未実施 1 |

PR の CI は run 48499431782（コミット d1288d2）で全ジョブ成功しています。

## 未実施の理由

- HDR-13（交流戦は現在のイベント「テスト」を使い続け、データは残っている）: 本番環境（GitHub Pages・kpc-yokohama の、変更前から保存されている試合表・名簿・設定）と別端末の公開ページが必要です。使い捨てのローカル環境では再現できないため実施していません。ローカルでは、イベント「テスト」を入れたチームで交流戦の5画面が開くことを HDR-02・HDR-12 で確認しています。本番・実機の確認は pending-issues.md に登録しています。
