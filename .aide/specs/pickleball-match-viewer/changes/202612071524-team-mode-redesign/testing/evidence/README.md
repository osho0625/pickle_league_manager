# 動作確認試験の証跡（変更WF 202612071524-team-mode-redesign）

## 内容
- `results/`: 試験書ごとの結果 JSON（`test-*-test-plan.json`）と `summary.json`。
- `shots/`: スクリーンショット（236枚）。ファイル名は試験項目ID＋連番（例: `MS-01-1.png`）。
- `*.mjs`・`lib/`・`data/`: 証跡取得スクリプト（Playwright）。`evidence-team-mode.yml`: GitHub Actions のワークフロー。

## 実行方法
1. 一時ブランチ `evidence/team-mode` に変更を push する（main には入れない）。ワークフロー `evidence-team-mode`（`.github/workflows/evidence-team-mode.yml`。このフォルダの `evidence-team-mode.yml` が原本）が起動する。`workflow_dispatch` でも実行できる。
2. ワークフローは次の順で進む。ローカルの使い捨て Supabase を起動（`supabase start`、`supabase db reset`）、公開キーを埋め込んで `npm run build`、`vite preview`（127.0.0.1:4173）で配信、`node .../evidence/run-all.mjs` を実行。
3. `run-all.mjs` は試験用チーム（A・B）と PIN を乱数で作り（環境変数・メモリのみ。ファイル・ログに出さない）、各試験スクリプトを順に実行して `results/` に結果 JSON と `summary.json` を書く。特定のスクリプトだけ実行するには引数にファイル名を渡す（例: `node run-all.mjs mode-select.mjs`）。
4. 結果 JSON とスクリーンショットは artifact `evidence-team-mode`（保持14日）として回収する。本番の DB・秘密情報には触れない。
- 画面サイズ: スマホ 390x844、PC 1280x800。時刻帯: Asia/Tokyo。ブラウザ: Playwright chromium。

## 最終の実行
- run: https://github.com/osho0625/pickle_league_manager/actions/runs/47885695176（コミット bb1c05e の製品）
- 経緯: 初回 run 47845171320（NG 34）→ 切り分けでスクリプト修正と製品修正（T-144〜T-148）→ run 47861465571・47869610580・47881916459（DP-01 が1回だけ初回表示の時間切れ。再実行で OK）→ 47885695176（NG 0）。

## 結果の集計
| 試験書 | 項目数 | OK | NG | 未実施 |
|---|---|---|---|---|
| test-data-migration-test-plan | 11 | 11 | 0 | 0 |
| test-dev-page-test-plan | 20 | 20 | 0 | 0 |
| test-exchange-match-test-plan | 7 | 6 | 0 | 1 |
| test-mode-select-test-plan | 10 | 10 | 0 | 0 |
| test-practice-play-test-plan | 37 | 37 | 0 | 0 |
| test-practice-roster-test-plan | 13 | 11 | 0 | 2 |
| test-practice-setup-test-plan | 8 | 8 | 0 | 0 |
| test-practice-viewer-test-plan | 11 | 11 | 0 | 0 |
| test-team-login-test-plan | 15 | 14 | 0 | 1 |
| test-viewer-team-url-test-plan | 13 | 12 | 0 | 1 |
| 合計 | 145 | 140 | 0 | 5 |

OK の項目にも「実施範囲の注記」がある（実機スマホ・本番 GitHub Pages・実環境で未確認の部分）。内容は各試験書の「確認結果」と、結果 JSON の `scope` に記載した。

## 未実施 5 件の理由とユーザー確認が必要な手順
| 項目 | 理由 | ユーザーが確認する手順 |
|---|---|---|
| EM-02（交流戦） | 本番切替済みの実環境と「切替前の記録」が必要。同等の画面確認は DM-02（移行後の状態を kpc-yokohama に模擬投入）で実施済み | 本番切替後、手順書 `docs/release-team-cutover.md` の手順6（スモーク・実機確認）と一緒に、試験書 EM-02 の手順で大会「テスト」の内容を切替前の記録と見比べる |
| RST-06（練習の名簿） | 実機スマホでの親指タップ・明るい環境での目視が必要。ボタンの大きさは RST-04 の確認内容に記録 | 実機スマホ（明るい場所）で試験書 RST-06 の手順どおりに名前横のトグルを親指で操作する |
| RST-12（練習の名簿） | 日付が変わるまでの実時間の待ちが必要。ブラウザの時計を進めてもサーバー側の日付は進まず検証にならない | 前日に名簿・参加トグルを設定し、日本時間で翌日になってから運営ページを開いて試験書 RST-12 の手順で確認する |
| TL-11（チームログイン） | 一晩以上（目安24時間以上）経過した実機スマホが必要で、CI のブラウザでは再現できない | ログイン済みのスマホを一晩以上放置したあと、運営ページを開き直し試験書 TL-11 の手順で確認する |
| VU-02（公開URL） | スマホのカメラで QR を読み取る操作は自動化できない。QR が指す URL の表示は VU-12・VU-13 で確認済み | 実機スマホのカメラで共有画面の QR を読み取り、試験書 VU-02 の手順で公開ページが開くか確認する |
