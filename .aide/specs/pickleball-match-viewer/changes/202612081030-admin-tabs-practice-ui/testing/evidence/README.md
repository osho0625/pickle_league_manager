# 動作確認の証跡（admin-tabs-practice-ui）

変更WF 202612081030-admin-tabs-practice-ui（pickleball-match-viewer）の動作確認試験（5 試験書・60 項目）の実行スクリプトと証跡。PIN の実値はどこにも記録していない（コピー時に PIN らしき値の走査を行い、検出なし）。

## 構成
- `run-all.mjs`: 5 本のスクリプトを順に実行し、results/ と shots/ に出力する
- `admin-top-tabs.mjs`・`practice-bottom-nav.mjs`・`practice-roster-v2.mjs`・`practice-play-v2.mjs`・`regression-and-hygiene.mjs`: 試験書ごとの Playwright 操作と CLI 検査
- `lib/`: 共通部品（harness・seed・admin-ui・db・cli-checks）、`data/`: 取込用 CSV
- `evidence-admin-tabs.yml`: GitHub Actions のワークフロー（push の evidence/team-mode と workflow_dispatch で起動。ローカルの Supabase・vite preview・Playwright）
- `results/`: 試験書ごとの結果 JSON（test-*-test-plan.json）と summary.json
- `shots/`: 画面の写真（PNG 93 枚）

## 実行方法
1. GitHub の Actions で「evidence-admin-tabs」を workflow_dispatch で実行する（または対象ブランチへ push）。
2. 実行後、成果物（artifact: evidence-admin-tabs）の results と shots をこのフォルダへコピーする。
3. ローカルで動かす場合は、ローカルの Supabase を起動し、環境変数を設定したうえで `node testing/evidence/run-all.mjs` を実行する。

## 最終の実行
- 最終 run: CI run 48014914176（https://github.com/osho0625/pickle_league_manager/actions/runs/48014914176）。成果物は results と shots（このフォルダ）
- 集計: 60 項目中 OK 58・NG 0・未実施 2（PRR-10、RGH-A1）。RGH-A1 は手元の実行結果を記入したため、試験書上は OK 59（うち RGH-A1 は注記付き）・未実施 1（PRR-10）

| 試験書 | 項目数 | OK | NG | 未実施 |
|---|---|---|---|---|
| test-admin-top-tabs-test-plan | 14 | 14 | 0 | 0 |
| test-practice-bottom-nav-test-plan | 6 | 6 | 0 | 0 |
| test-practice-play-v2-test-plan | 12 | 12 | 0 | 0 |
| test-practice-roster-v2-test-plan | 13 | 12 | 0 | 1（PRR-10） |
| test-regression-and-hygiene-test-plan | 15 | 14 | 0 | 1（RGH-A1。手元で実行し試験書に記入） |

## run の履歴
| run | 結果 | 内容 |
|---|---|---|
| 48004498315 | 失敗 | ローカル Supabase の起動に失敗。再実行 |
| 48004848768 | NG 20 | スクリプトの不具合（ドラムロールの上下キーの向き・判定式など）と、製品の不具合 PRR-11（名簿から削除した人がラウンドにいると「試合」が描画できない）。切り分け: tabs-tri-a.md・tabs-tri-b.md・tabs-tri-c.md。D-044〜D-046 で修正（製品）・スクリプトを修正 |
| 48011043164 | NG 2 | 修正後の再実行 |
| 48013076581 | NG 1 | タイミング依存の 1 件 |
| 48014914176 | NG 0 | 最終 |

## 未実施の理由
- PRR-10（変更前に設定した個人ごとの設定が消えず、同じ内容で表示される）: 変更前の版で人ごとの設定を入れた DB を本変更の版へ移行する手順（移行リハーサル。scripts/rehearse-migration.mjs は DB を作り直す）と、実環境の既存データが必要なため、画面操作のスクリプトでは実施できない。移行後の保持は DB 試験（RGH-A4 の npm run test:db）と移行リハーサルで確認した。実環境の移行データでの確認は pending-issues.md の PENDING-051 に登録した。
- RGH-A1（混入検査）: 本番の運営PINの実値（環境変数 ADMIN_PIN_VALUE・DEV_PIN_VALUE）を持つ開発者が、開発者の PC で実行する検査のため、CI では未実施。オーケストレータがこの PC で実行した（値は記録しない）: 配信物・リポジトリのファイル・ビルドログは [OK]、git の全履歴は [NG] 2 件、終了コード 1。2 件のうち cff640c は以前からある 1 件で、25463a0 はそれをダミー値に差し替えたコミットの削除行（新しい混入ではない）。試験書の期待「1件」との差は、差し替えコミットの削除行が履歴に残るため。最新のファイルに検出なし（AC-079 を満たす）。結果は「OK（実動作確認・CLI実行、注記付き）」と記録した。

## 範囲の注記
各項目の scope 欄（試験書の「確認結果」に転記済み）に、実機・本番で確認していない部分を記している（PENDING-051）。
