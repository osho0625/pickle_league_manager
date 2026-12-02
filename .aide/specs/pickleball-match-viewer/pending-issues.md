# 未対応の問題一覧

## 概要
- プロジェクト: pickleball-match-viewer
- 最終更新: 2026-12-02 のユーザー決定を反映（PENDING-001 の実行方針をローカル Supabase に変更し、実機確認の範囲を追記）。以前: 2026-12-05（フェーズ7の統合試験を PENDING-001 の対象3に追記）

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
