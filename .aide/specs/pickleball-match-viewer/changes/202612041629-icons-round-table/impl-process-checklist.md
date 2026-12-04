# 工程チェック表

> impl-task-planning (aide-powers skill)「工程チェック表の生成（必須）」に従い、1工程=1行で生成した（変更WF 202612041629 フェーズ2 Step8 後半）。行キーはサブタスクID単位（サブタスクがない親タスクは親タスクID）。担当本人が自分の行のみを更新する。
> 入力は delta-task-list.md（親タスク19件・実装単位21件・W1〜W6）。実装単位21件×5工程＝105行。うち ➖ skip は 31行（非プログラム成果物・試験ファイル自体。理由は output に記載）。
> ⏸ 保留 の工程はない（試験用 Supabase を使う統合試験はこの変更の対象外）。
> 親タスク完了チェック行（`{親タスクID}::parent_check`）は、サブタスクを持つ親タスク（D-010・D-011）にだけ生成した（実行時の担当は design-review-agent。前提: 当該親タスクの全サブタスクの全工程が ✅ done）。
> 単体試験・実ブラウザ試験の run_test は、実行して合格させる（D-005 の run_test も試験ファイルを実行する）。D-016 の implement は、アイコン生成スクリプトの実行と生成物（32px・48px・180px）の目視確認を含む。

## 状態凡例
- ⬜ todo : 未着手（初期状態）
- 🔄 in-progress : 実行中（担当本人が作業開始直後に設定）
- ✅ done : 完了（PASS。担当本人が output に結果サマリを記入）
- ❌ failed : 失敗（FAIL。担当本人が output にエラー／指摘を記入）
- ➖ skip : 対象外（生成時に確定。output に判定理由）
- ⏸ 保留 : 実行不能・実行見送りで未完了（理由と再開条件を output に記入。完了扱い（✅ done）にしない。pending-issues.md に解消項目を登録する）

## プログラムコードタスク

| 行キー | タスクID | タスク | 工程 | 状態 | 実行エージェント | output |
|--------|---------|--------|------|------|----------------|--------|
| D-002::implement | D-002 | view-text.ts（vsText・表の題と列見出し） | 実装 | ✅ done | 実行者（サブエージェント不可のため代行） | vsText=vs＋6キー追加。view-text.test.ts 更新・unit 全パス（view-text＋contrast 153件） |
| D-002::write_test | D-002 | view-text.ts（vsText・表の題と列見出し） | テスト実装 | ✅ done | 実行者（サブエージェント不可のため代行） | vsText=vs＋6キー追加。view-text.test.ts 更新・unit 全パス（view-text＋contrast 153件） |
| D-002::run_test | D-002 | view-text.ts（vsText・表の題と列見出し） | テスト実行 | ✅ done | 実行者（サブエージェント不可のため代行） | vsText=vs＋6キー追加。view-text.test.ts 更新・unit 全パス（view-text＋contrast 153件）（run_test: 実行して全パス） |
| D-002::spec_review | D-002 | view-text.ts（vsText・表の題と列見出し） | 設計準拠レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | 設計準拠レビュー PASS（自己レビュー・設計の該当セクションと全項目照合。差分は設計同期 S-1〜S-5 に記録） |
| D-002::quality_review | D-002 | view-text.ts（vsText・表の題と列見出し） | コード品質レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | 品質レビュー PASS（命名・型・docstring・マジックナンバー定数化・else 網羅・ダミー実装なし・デッドコードなし・エラー処理確認。lint/typecheck 合格） |
| D-004::implement | D-004 | render-round.ts / renderRound（表形式） | 実装 | ✅ done | 実行者（サブエージェント不可のため代行） | <table> 化（entryOf/nameCell/vsCell/courtHead/courtRow/courtTable）。browser 試験 38件合格 |
| D-004::write_test | D-004 | render-round.ts / renderRound（表形式） | テスト実装 | ✅ done | 実行者（サブエージェント不可のため代行） | <table> 化（entryOf/nameCell/vsCell/courtHead/courtRow/courtTable）。browser 試験 38件合格 |
| D-004::run_test | D-004 | render-round.ts / renderRound（表形式） | テスト実行 | ✅ done | 実行者（サブエージェント不可のため代行） | <table> 化（entryOf/nameCell/vsCell/courtHead/courtRow/courtTable）。browser 試験 38件合格（run_test: 実行して全パス） |
| D-004::spec_review | D-004 | render-round.ts / renderRound（表形式） | 設計準拠レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | 設計準拠レビュー PASS（自己レビュー・設計の該当セクションと全項目照合。差分は設計同期 S-1〜S-5 に記録） |
| D-004::quality_review | D-004 | render-round.ts / renderRound（表形式） | コード品質レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | 品質レビュー PASS（命名・型・docstring・マジックナンバー定数化・else 網羅・ダミー実装なし・デッドコードなし・エラー処理確認。lint/typecheck 合格） |
| D-005::implement | D-005 | render-app.browser.test.ts（期待の更新） | 実装 | ✅ done | 実行者（サブエージェント不可のため代行） | table.round-table 1つ・table.all-table なしに更新＋行の高さ試験2件追加。browser 合格 |
| D-005::write_test | D-005 | render-app.browser.test.ts（期待の更新） | テスト実装 | ➖ skip | — | 試験ファイル自体のため、別のテスト実装は不要 |
| D-005::run_test | D-005 | render-app.browser.test.ts（期待の更新） | テスト実行 | ✅ done | 実行者（サブエージェント不可のため代行） | table.round-table 1つ・table.all-table なしに更新＋行の高さ試験2件追加。browser 合格（run_test: 実行して全パス） |
| D-005::spec_review | D-005 | render-app.browser.test.ts（期待の更新） | 設計準拠レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | 設計準拠レビュー PASS（自己レビュー・設計の該当セクションと全項目照合。差分は設計同期 S-1〜S-5 に記録） |
| D-005::quality_review | D-005 | render-app.browser.test.ts（期待の更新） | コード品質レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | 品質レビュー PASS（命名・型・docstring・マジックナンバー定数化・else 網羅・ダミー実装なし・デッドコードなし・エラー処理確認。lint/typecheck 合格） |
| D-007::implement | D-007 | dist-check.mjs / checkIconLinks | 実装 | ✅ done | 実行者（サブエージェント不可のため代行） | checkIconLinks を実装。dist-check.test.ts 合格（unit） |
| D-007::write_test | D-007 | dist-check.mjs / checkIconLinks | テスト実装 | ✅ done | 実行者（サブエージェント不可のため代行） | checkIconLinks を実装。dist-check.test.ts 合格（unit） |
| D-007::run_test | D-007 | dist-check.mjs / checkIconLinks | テスト実行 | ✅ done | 実行者（サブエージェント不可のため代行） | checkIconLinks を実装。dist-check.test.ts 合格（unit）（run_test: 実行して全パス） |
| D-007::spec_review | D-007 | dist-check.mjs / checkIconLinks | 設計準拠レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | 設計準拠レビュー PASS（自己レビュー・設計の該当セクションと全項目照合。差分は設計同期 S-1〜S-5 に記録） |
| D-007::quality_review | D-007 | dist-check.mjs / checkIconLinks | コード品質レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | 品質レビュー PASS（命名・型・docstring・マジックナンバー定数化・else 網羅・ダミー実装なし・デッドコードなし・エラー処理確認。lint/typecheck 合格） |
| D-008::implement | D-008 | check-dist.mjs（アイコンの検査の組み込み） | 実装 | ✅ done | 実行者（サブエージェント不可のため代行） | check-dist.mjs にアイコン検査を組み込み。check-dist.test.ts（異常系5件追加）合格 |
| D-008::write_test | D-008 | check-dist.mjs（アイコンの検査の組み込み） | テスト実装 | ✅ done | 実行者（サブエージェント不可のため代行） | check-dist.mjs にアイコン検査を組み込み。check-dist.test.ts（異常系5件追加）合格 |
| D-008::run_test | D-008 | check-dist.mjs（アイコンの検査の組み込み） | テスト実行 | ✅ done | 実行者（サブエージェント不可のため代行） | check-dist.mjs にアイコン検査を組み込み。check-dist.test.ts（異常系5件追加）合格（run_test: 実行して全パス） |
| D-008::spec_review | D-008 | check-dist.mjs（アイコンの検査の組み込み） | 設計準拠レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | 設計準拠レビュー PASS（自己レビュー・設計の該当セクションと全項目照合。差分は設計同期 S-1〜S-5 に記録） |
| D-008::quality_review | D-008 | check-dist.mjs（アイコンの検査の組み込み） | コード品質レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | 品質レビュー PASS（命名・型・docstring・マジックナンバー定数化・else 網羅・ダミー実装なし・デッドコードなし・エラー処理確認。lint/typecheck 合格） |
| D-010-1::implement | D-010-1 | icon-design.mjs / iconFileName | 実装 | ✅ done | 実行者（サブエージェント不可のため代行） | iconFileName 実装・試験合格 |
| D-010-1::write_test | D-010-1 | icon-design.mjs / iconFileName | テスト実装 | ✅ done | 実行者（サブエージェント不可のため代行） | iconFileName 実装・試験合格 |
| D-010-1::run_test | D-010-1 | icon-design.mjs / iconFileName | テスト実行 | ✅ done | 実行者（サブエージェント不可のため代行） | iconFileName 実装・試験合格（run_test: 実行して全パス） |
| D-010-1::spec_review | D-010-1 | icon-design.mjs / iconFileName | 設計準拠レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | 設計準拠レビュー PASS（自己レビュー・設計の該当セクションと全項目照合。差分は設計同期 S-1〜S-5 に記録） |
| D-010-1::quality_review | D-010-1 | icon-design.mjs / iconFileName | コード品質レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | 品質レビュー PASS（命名・型・docstring・マジックナンバー定数化・else 網羅・ダミー実装なし・デッドコードなし・エラー処理確認。lint/typecheck 合格） |
| D-010-2::implement | D-010-2 | icon-design.mjs / contrastRatio | 実装 | ✅ done | 実行者（サブエージェント不可のため代行） | contrastRatio 実装・試験合格 |
| D-010-2::write_test | D-010-2 | icon-design.mjs / contrastRatio | テスト実装 | ✅ done | 実行者（サブエージェント不可のため代行） | contrastRatio 実装・試験合格 |
| D-010-2::run_test | D-010-2 | icon-design.mjs / contrastRatio | テスト実行 | ✅ done | 実行者（サブエージェント不可のため代行） | contrastRatio 実装・試験合格（run_test: 実行して全パス） |
| D-010-2::spec_review | D-010-2 | icon-design.mjs / contrastRatio | 設計準拠レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | 設計準拠レビュー PASS（自己レビュー・設計の該当セクションと全項目照合。差分は設計同期 S-1〜S-5 に記録） |
| D-010-2::quality_review | D-010-2 | icon-design.mjs / contrastRatio | コード品質レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | 品質レビュー PASS（命名・型・docstring・マジックナンバー定数化・else 網羅・ダミー実装なし・デッドコードなし・エラー処理確認。lint/typecheck 合格） |
| D-010-3::implement | D-010-3 | icon-design.mjs / buildIconHtml | 実装 | ✅ done | 実行者（サブエージェント不可のため代行） | buildIconHtml 実装・試験合格（icon-design.test.ts 51件中） |
| D-010-3::write_test | D-010-3 | icon-design.mjs / buildIconHtml | テスト実装 | ✅ done | 実行者（サブエージェント不可のため代行） | buildIconHtml 実装・試験合格（icon-design.test.ts 51件中） |
| D-010-3::run_test | D-010-3 | icon-design.mjs / buildIconHtml | テスト実行 | ✅ done | 実行者（サブエージェント不可のため代行） | buildIconHtml 実装・試験合格（icon-design.test.ts 51件中）（run_test: 実行して全パス） |
| D-010-3::spec_review | D-010-3 | icon-design.mjs / buildIconHtml | 設計準拠レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | 設計準拠レビュー PASS（自己レビュー・設計の該当セクションと全項目照合。差分は設計同期 S-1〜S-5 に記録） |
| D-010-3::quality_review | D-010-3 | icon-design.mjs / buildIconHtml | コード品質レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | 品質レビュー PASS（命名・型・docstring・マジックナンバー定数化・else 網羅・ダミー実装なし・デッドコードなし・エラー処理確認。lint/typecheck 合格） |
| D-011-1::implement | D-011-1 | png-decoder.ts / decodePng | 実装 | ✅ done | 実行者（サブエージェント不可のため代行） | decodePng 実装・png-decoder.test.ts 13件合格 |
| D-011-1::write_test | D-011-1 | png-decoder.ts / decodePng | テスト実装 | ✅ done | 実行者（サブエージェント不可のため代行） | decodePng 実装・png-decoder.test.ts 13件合格 |
| D-011-1::run_test | D-011-1 | png-decoder.ts / decodePng | テスト実行 | ✅ done | 実行者（サブエージェント不可のため代行） | decodePng 実装・png-decoder.test.ts 13件合格（run_test: 実行して全パス） |
| D-011-1::spec_review | D-011-1 | png-decoder.ts / decodePng | 設計準拠レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | 設計準拠レビュー PASS（自己レビュー・設計の該当セクションと全項目照合。差分は設計同期 S-1〜S-5 に記録） |
| D-011-1::quality_review | D-011-1 | png-decoder.ts / decodePng | コード品質レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | 品質レビュー PASS（命名・型・docstring・マジックナンバー定数化・else 網羅・ダミー実装なし・デッドコードなし・エラー処理確認。lint/typecheck 合格） |
| D-012::implement | D-012 | make-icons.mjs（アイコン作成スクリプト） | 実装 | ✅ done | 実行者（サブエージェント不可のため代行） | make-icons.mjs 実装。make-icons.test.ts（--dry-run・引数誤り）合格。実描画は D-016 で実行 |
| D-012::write_test | D-012 | make-icons.mjs（アイコン作成スクリプト） | テスト実装 | ✅ done | 実行者（サブエージェント不可のため代行） | make-icons.mjs 実装。make-icons.test.ts（--dry-run・引数誤り）合格。実描画は D-016 で実行 |
| D-012::run_test | D-012 | make-icons.mjs（アイコン作成スクリプト） | テスト実行 | ✅ done | 実行者（サブエージェント不可のため代行） | make-icons.mjs 実装。make-icons.test.ts（--dry-run・引数誤り）合格。実描画は D-016 で実行（run_test: 実行して全パス） |
| D-012::spec_review | D-012 | make-icons.mjs（アイコン作成スクリプト） | 設計準拠レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | 設計準拠レビュー PASS（自己レビュー・設計の該当セクションと全項目照合。差分は設計同期 S-1〜S-5 に記録） |
| D-012::quality_review | D-012 | make-icons.mjs（アイコン作成スクリプト） | コード品質レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | 品質レビュー PASS（命名・型・docstring・マジックナンバー定数化・else 網羅・ダミー実装なし・デッドコードなし・エラー処理確認。lint/typecheck 合格） |
| D-016::implement | D-016 | public/icons 6枚（生成物）と icon-assets.test.ts | 実装 | ✅ done | 実行者（サブエージェント不可のため代行） | make:icons で PNG 6枚を作成し 32/180px を目視（運が読める・穴の開いたボール・色OK）。使用フォント: Yu Gothic UI。icon-assets.test.ts 18件合格 |
| D-016::write_test | D-016 | public/icons 6枚（生成物）と icon-assets.test.ts | テスト実装 | ✅ done | 実行者（サブエージェント不可のため代行） | make:icons で PNG 6枚を作成し 32/180px を目視（運が読める・穴の開いたボール・色OK）。使用フォント: Yu Gothic UI。icon-assets.test.ts 18件合格 |
| D-016::run_test | D-016 | public/icons 6枚（生成物）と icon-assets.test.ts | テスト実行 | ✅ done | 実行者（サブエージェント不可のため代行） | make:icons で PNG 6枚を作成し 32/180px を目視（運が読める・穴の開いたボール・色OK）。使用フォント: Yu Gothic UI。icon-assets.test.ts 18件合格（run_test: 実行して全パス） |
| D-016::spec_review | D-016 | public/icons 6枚（生成物）と icon-assets.test.ts | 設計準拠レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | 設計準拠レビュー PASS（自己レビュー・設計の該当セクションと全項目照合。差分は設計同期 S-1〜S-5 に記録） |
| D-016::quality_review | D-016 | public/icons 6枚（生成物）と icon-assets.test.ts | コード品質レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | 品質レビュー PASS（命名・型・docstring・マジックナンバー定数化・else 網羅・ダミー実装なし・デッドコードなし・エラー処理確認。lint/typecheck 合格） |
| D-010::parent_check | D-010 | icon-design.mjs（親タスク） | 親タスク完了チェック | ✅ done | 実行者（サブエージェント不可のため代行） | 親タスク完了チェック: 設計セクション全体と実装を照合、漏れ 0 件 |
| D-011::parent_check | D-011 | png-decoder.ts（親タスク） | 親タスク完了チェック | ✅ done | 実行者（サブエージェント不可のため代行） | 親タスク完了チェック: 設計セクション全体と実装を照合、漏れ 0 件 |

## 非プログラム成果物タスク

| 行キー | タスクID | タスク | 工程 | 状態 | 実行エージェント | output |
|--------|---------|--------|------|------|----------------|--------|
| D-001::implement | D-001 | 変更前の manifest 記録（testing/baseline-manifest.json） | 実装 | ✅ done | 実行者（サブエージェント不可のため代行） | baseline-manifest.json を作成（index.html の imports・静的チャンク2・dist 10ファイル） |
| D-001::spec_review | D-001 | 変更前の manifest 記録（testing/baseline-manifest.json） | 設計準拠レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | 設計準拠レビュー PASS（自己レビュー・設計の該当セクションと全項目照合。差分は設計同期 S-1〜S-5 に記録） |
| D-001::write_test | D-001 | 変更前の manifest 記録（testing/baseline-manifest.json） | テスト実装 | ➖ skip | — | 非プログラム成果物のため対象外（証跡（実行結果の記録）で、実行ロジックなし） |
| D-001::run_test | D-001 | 変更前の manifest 記録（testing/baseline-manifest.json） | テスト実行 | ➖ skip | — | 非プログラム成果物のため対象外（証跡（実行結果の記録）で、実行ロジックなし） |
| D-001::quality_review | D-001 | 変更前の manifest 記録（testing/baseline-manifest.json） | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外（証跡（実行結果の記録）で、実行ロジックなし） |
| D-003::implement | D-003 | viewer.css（現在ラウンドの表） | 実装 | ✅ done | 実行者（サブエージェント不可のため代行） | .round-table 系を追加し旧クラスを削除。色の直書きなし（contrast.test.ts 合格） |
| D-003::spec_review | D-003 | viewer.css（現在ラウンドの表） | 設計準拠レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | 設計準拠レビュー PASS（自己レビュー・設計の該当セクションと全項目照合。差分は設計同期 S-1〜S-5 に記録） |
| D-003::write_test | D-003 | viewer.css（現在ラウンドの表） | テスト実装 | ➖ skip | — | 非プログラム成果物のため対象外（CSS（実行ロジックなし。値は D-004 の実ブラウザ試験と contrast.test.ts が検査）） |
| D-003::run_test | D-003 | viewer.css（現在ラウンドの表） | テスト実行 | ➖ skip | — | 非プログラム成果物のため対象外（CSS（実行ロジックなし。値は D-004 の実ブラウザ試験と contrast.test.ts が検査）） |
| D-003::quality_review | D-003 | viewer.css（現在ラウンドの表） | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外（CSS（実行ロジックなし。値は D-004 の実ブラウザ試験と contrast.test.ts が検査）） |
| D-006::implement | D-006 | dist-check.d.mts（型宣言） | 実装 | ✅ done | 実行者（サブエージェント不可のため代行） | DIST_BASE・ICON_*・IconFileInfo・checkIconLinks を宣言。typecheck 合格 |
| D-006::spec_review | D-006 | dist-check.d.mts（型宣言） | 設計準拠レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | 設計準拠レビュー PASS（自己レビュー・設計の該当セクションと全項目照合。差分は設計同期 S-1〜S-5 に記録） |
| D-006::write_test | D-006 | dist-check.d.mts（型宣言） | テスト実装 | ➖ skip | — | 非プログラム成果物のため対象外（型宣言（実行ロジックなし。型は D-007 の試験と typecheck が検査）） |
| D-006::run_test | D-006 | dist-check.d.mts（型宣言） | テスト実行 | ➖ skip | — | 非プログラム成果物のため対象外（型宣言（実行ロジックなし。型は D-007 の試験と typecheck が検査）） |
| D-006::quality_review | D-006 | dist-check.d.mts（型宣言） | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外（型宣言（実行ロジックなし。型は D-007 の試験と typecheck が検査）） |
| D-009::implement | D-009 | icon-design.d.mts（型宣言） | 実装 | ✅ done | 実行者（サブエージェント不可のため代行） | icon-design.d.mts を作成。typecheck 合格 |
| D-009::spec_review | D-009 | icon-design.d.mts（型宣言） | 設計準拠レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | 設計準拠レビュー PASS（自己レビュー・設計の該当セクションと全項目照合。差分は設計同期 S-1〜S-5 に記録） |
| D-009::write_test | D-009 | icon-design.d.mts（型宣言） | テスト実装 | ➖ skip | — | 非プログラム成果物のため対象外（型宣言（実行ロジックなし。型は D-010 の試験と typecheck が検査）） |
| D-009::run_test | D-009 | icon-design.d.mts（型宣言） | テスト実行 | ➖ skip | — | 非プログラム成果物のため対象外（型宣言（実行ロジックなし。型は D-010 の試験と typecheck が検査）） |
| D-009::quality_review | D-009 | icon-design.d.mts（型宣言） | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外（型宣言（実行ロジックなし。型は D-010 の試験と typecheck が検査）） |
| D-013::implement | D-013 | package.json（make:icons） | 実装 | ✅ done | 実行者（サブエージェント不可のため代行） | package.json に make:icons を追加 |
| D-013::spec_review | D-013 | package.json（make:icons） | 設計準拠レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | 設計準拠レビュー PASS（自己レビュー・設計の該当セクションと全項目照合。差分は設計同期 S-1〜S-5 に記録） |
| D-013::write_test | D-013 | package.json（make:icons） | テスト実装 | ➖ skip | — | 非プログラム成果物のため対象外（JSON の設定（実行ロジックなし）） |
| D-013::run_test | D-013 | package.json（make:icons） | テスト実行 | ➖ skip | — | 非プログラム成果物のため対象外（JSON の設定（実行ロジックなし）） |
| D-013::quality_review | D-013 | package.json（make:icons） | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外（JSON の設定（実行ロジックなし）） |
| D-014::implement | D-014 | index.html（アイコンの link） | 実装 | ✅ done | 実行者（サブエージェント不可のため代行） | index.html にアイコンの link 3本を追加 |
| D-014::spec_review | D-014 | index.html（アイコンの link） | 設計準拠レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | 設計準拠レビュー PASS（自己レビュー・設計の該当セクションと全項目照合。差分は設計同期 S-1〜S-5 に記録） |
| D-014::write_test | D-014 | index.html（アイコンの link） | テスト実装 | ➖ skip | — | 非プログラム成果物のため対象外（HTML（実行ロジックなし。参照は D-016 の icon-assets.test.ts と D-019 が検査）） |
| D-014::run_test | D-014 | index.html（アイコンの link） | テスト実行 | ➖ skip | — | 非プログラム成果物のため対象外（HTML（実行ロジックなし。参照は D-016 の icon-assets.test.ts と D-019 が検査）） |
| D-014::quality_review | D-014 | index.html（アイコンの link） | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外（HTML（実行ロジックなし。参照は D-016 の icon-assets.test.ts と D-019 が検査）） |
| D-015::implement | D-015 | admin/index.html（アイコンの link） | 実装 | ✅ done | 実行者（サブエージェント不可のため代行） | admin/index.html にアイコンの link 3本を追加 |
| D-015::spec_review | D-015 | admin/index.html（アイコンの link） | 設計準拠レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | 設計準拠レビュー PASS（自己レビュー・設計の該当セクションと全項目照合。差分は設計同期 S-1〜S-5 に記録） |
| D-015::write_test | D-015 | admin/index.html（アイコンの link） | テスト実装 | ➖ skip | — | 非プログラム成果物のため対象外（HTML（実行ロジックなし。参照は D-016 の icon-assets.test.ts と D-019 が検査）） |
| D-015::run_test | D-015 | admin/index.html（アイコンの link） | テスト実行 | ➖ skip | — | 非プログラム成果物のため対象外（HTML（実行ロジックなし。参照は D-016 の icon-assets.test.ts と D-019 が検査）） |
| D-015::quality_review | D-015 | admin/index.html（アイコンの link） | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外（HTML（実行ロジックなし。参照は D-016 の icon-assets.test.ts と D-019 が検査）） |
| D-017::implement | D-017 | mockups/style.css | 実装 | ✅ done | 実行者（サブエージェント不可のため代行） | mockups/style.css を表形式に更新（.vs は運営モックが使うため残す。設計同期 S-2） |
| D-017::spec_review | D-017 | mockups/style.css | 設計準拠レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | 設計準拠レビュー PASS（自己レビュー・設計の該当セクションと全項目照合。差分は設計同期 S-1〜S-5 に記録） |
| D-017::write_test | D-017 | mockups/style.css | テスト実装 | ➖ skip | — | 非プログラム成果物のため対象外（使い捨てのモック CSS（実行ロジックなし）） |
| D-017::run_test | D-017 | mockups/style.css | テスト実行 | ➖ skip | — | 非プログラム成果物のため対象外（使い捨てのモック CSS（実行ロジックなし）） |
| D-017::quality_review | D-017 | mockups/style.css | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外（使い捨てのモック CSS（実行ロジックなし）） |
| D-018::implement | D-018 | mockups/viewer-round.html | 実装 | ✅ done | 実行者（サブエージェント不可のため代行） | mockups/viewer-round.html の4か所を表に更新。360px で console エラーなし・「今ここ」なし・白背景を確認 |
| D-018::spec_review | D-018 | mockups/viewer-round.html | 設計準拠レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | 設計準拠レビュー PASS（自己レビュー・設計の該当セクションと全項目照合。差分は設計同期 S-1〜S-5 に記録） |
| D-018::write_test | D-018 | mockups/viewer-round.html | テスト実装 | ➖ skip | — | 非プログラム成果物のため対象外（使い捨てのモック HTML（実行ロジックなし）） |
| D-018::run_test | D-018 | mockups/viewer-round.html | テスト実行 | ➖ skip | — | 非プログラム成果物のため対象外（使い捨てのモック HTML（実行ロジックなし）） |
| D-018::quality_review | D-018 | mockups/viewer-round.html | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外（使い捨てのモック HTML（実行ロジックなし）） |
| D-019::implement | D-019 | build-check-evidence.md（ビルド・check:dist・manifest の確認） | 実装 | ✅ done | 実行者（サブエージェント不可のため代行） | build・check:dist 成功。dist の link は /pickle_league_manager/ 始まり。manifest 同一構成（build-check-evidence.md） |
| D-019::spec_review | D-019 | build-check-evidence.md（ビルド・check:dist・manifest の確認） | 設計準拠レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | 設計準拠レビュー PASS（自己レビュー・設計の該当セクションと全項目照合。差分は設計同期 S-1〜S-5 に記録） |
| D-019::write_test | D-019 | build-check-evidence.md（ビルド・check:dist・manifest の確認） | テスト実装 | ➖ skip | — | 非プログラム成果物のため対象外（証跡（実行結果の記録）で、実行ロジックなし） |
| D-019::run_test | D-019 | build-check-evidence.md（ビルド・check:dist・manifest の確認） | テスト実行 | ➖ skip | — | 非プログラム成果物のため対象外（証跡（実行結果の記録）で、実行ロジックなし） |
| D-019::quality_review | D-019 | build-check-evidence.md（ビルド・check:dist・manifest の確認） | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外（証跡（実行結果の記録）で、実行ロジックなし） |
