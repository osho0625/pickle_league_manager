# 工程チェック表

## 状態凡例
- ⬜ todo : 未着手（初期状態）
- 🔄 in-progress : 実行中（担当本人が作業開始直後に設定）
- ✅ done : 完了（PASS。担当本人が output に結果サマリを記入）
- ❌ failed : 失敗（FAIL。担当本人が output にエラー／指摘を記入）
- ➖ skip : 対象外（生成時に確定。output に判定理由）

## プログラムコードタスク

| 行キー | タスクID | タスク | 工程 | 状態 | 実行エージェント | output |
|--------|---------|--------|------|------|----------------|--------|
| D-001::implement | D-001 | 試験用ダミー公開キーの差し替え（REQ-C-016） | 実装 | ✅ done | micro-impl-agent | tests/infrastructure/supabase/supabase-client-factory.test.ts の PUBLISHABLE_KEY をダミー値に差し替え |
| D-001::write_test | D-001 | 試験用ダミー公開キーの差し替え（REQ-C-016） | テスト実装 | ✅ done | micro-impl-agent | 同ファイルに AC-080 の試験1件を追加 |
| D-001::run_test | D-001 | 試験用ダミー公開キーの差し替え（REQ-C-016） | テスト実行 | ✅ done | micro-impl-agent | vitest unit 24件パス |
| D-001::spec_review | D-001 | 試験用ダミー公開キーの差し替え（REQ-C-016） | 設計準拠レビュー | ✅ done | design-review | 設計準拠OK（W1設計レビュー: Medium以上なし） |
| D-001::quality_review | D-001 | 試験用ダミー公開キーの差し替え（REQ-C-016） | コード品質レビュー | ✅ done | code-review-agent | PASS: ダミー値は数字なし・旧値の残存なし。AC-080試験あり |
| D-003::implement | D-003 | 練習の画面状態（PRACTICE_VIEWS・全消去項目の削除） | 実装 | ✅ done | micro-impl-agent | src/presentation/admin/practice-ui-state.ts: PRACTICE_VIEWS 追加・clear* 3項目を削除 |
| D-003::write_test | D-003 | 練習の画面状態（PRACTICE_VIEWS・全消去項目の削除） | テスト実装 | ✅ done | micro-impl-agent | tests/presentation/admin/practice-ui-state.test.ts 新規（7件） |
| D-003::run_test | D-003 | 練習の画面状態（PRACTICE_VIEWS・全消去項目の削除） | テスト実行 | ✅ done | micro-impl-agent | vitest unit 全パス |
| D-003::spec_review | D-003 | 練習の画面状態（PRACTICE_VIEWS・全消去項目の削除） | 設計準拠レビュー | ✅ done | design-review | 設計準拠OK（W1設計レビュー: Medium以上なし） |
| D-003::quality_review | D-003 | 練習の画面状態（PRACTICE_VIEWS・全消去項目の削除） | コード品質レビュー | ✅ done | code-review-agent | PASS: PRACTICE_VIEWSから型を導出。clear*3項目の削除を試験で確認 |
| D-004::implement | D-004 | routing（parseAdminHash の新規則・MatchScreenRoute・hashOfRoute・isKnownAdminHash） | 実装 | ✅ done | micro-impl-agent | src/presentation/admin/routing.ts: 新規則・MatchScreenRoute・hashOfRoute・isKnownAdminHash |
| D-004::write_test | D-004 | routing（parseAdminHash の新規則・MatchScreenRoute・hashOfRoute・isKnownAdminHash） | テスト実装 | ✅ done | micro-impl-agent | tests/presentation/admin/routing.test.ts を新規則の表に更新 |
| D-004::run_test | D-004 | routing（parseAdminHash の新規則・MatchScreenRoute・hashOfRoute・isKnownAdminHash） | テスト実行 | ✅ done | micro-impl-agent | vitest unit 全パス |
| D-004::spec_review | D-004 | routing（parseAdminHash の新規則・MatchScreenRoute・hashOfRoute・isKnownAdminHash） | 設計準拠レビュー | ✅ done | design-review | 設計準拠OK（W1設計レビュー: Medium以上なし） |
| D-004::quality_review | D-004 | routing（parseAdminHash の新規則・MatchScreenRoute・hashOfRoute・isKnownAdminHash） | コード品質レビュー | ✅ done | code-review-agent | PASS: 4規則を設計どおり実装。ハッシュ×モード表・prototype名・旧#/modeを試験 |
| D-005::implement | D-005 | ModeService（状態・restore・reset・loadFailed・restoreFromServer の RestoreResult） | 実装 | ✅ done | src/application/admin/mode-service.ts | — |
| D-005::write_test | D-005 | ModeService（状態・restore・reset・loadFailed・restoreFromServer の RestoreResult） | テスト実装 | ✅ done | tests/application/admin/mode-service.browser.test.ts | — |
| D-005::run_test | D-005 | ModeService（状態・restore・reset・loadFailed・restoreFromServer の RestoreResult） | テスト実行 | ✅ done | mode-service 31件パス | — |
| D-005::spec_review | D-005 | ModeService（状態・restore・reset・loadFailed・restoreFromServer の RestoreResult） | 設計準拠レビュー | ✅ done | design-review | 設計準拠OK（W1設計レビュー: Medium以上なし） |
| D-005::quality_review | D-005 | ModeService（状態・restore・reset・loadFailed・restoreFromServer の RestoreResult） | コード品質レビュー | ✅ done | code-review-agent | PASS: RestoreResult4種・世代・failedToLoadが設計どおり。低: 再取得成功後にloadFailedが残りうる |
| D-006::implement | D-006 | ModeService（select の先行切替・selectInitial・flush・hasUnsynced） | 実装 | ✅ done | — | — |
| D-006::write_test | D-006 | ModeService（select の先行切替・selectInitial・flush・hasUnsynced） | テスト実装 | ✅ done | — | — |
| D-006::run_test | D-006 | ModeService（select の先行切替・selectInitial・flush・hasUnsynced） | テスト実行 | ✅ done | — | — |
| D-006::spec_review | D-006 | ModeService（select の先行切替・selectInitial・flush・hasUnsynced） | 設計準拠レビュー | ✅ done | design-review | 設計準拠OK（W2設計レビュー: Medium以上なし） |
| D-006::quality_review | D-006 | ModeService（select の先行切替・selectInitial・flush・hasUnsynced） | コード品質レビュー | ✅ done | code-review-agent | PASS: 先行切替・drain/世代/inflight 競合を確認、試験45件パス |
| D-007::implement | D-007 | session-lifecycle（mode.reset への置き換え） | 実装 | ✅ done | — | — |
| D-007::write_test | D-007 | session-lifecycle（mode.reset への置き換え） | テスト実装 | ✅ done | — | — |
| D-007::run_test | D-007 | session-lifecycle（mode.reset への置き換え） | テスト実行 | ✅ done | — | — |
| D-007::spec_review | D-007 | session-lifecycle（mode.reset への置き換え） | 設計準拠レビュー | ✅ done | design-review | 設計準拠OK（W2設計レビュー: Medium以上なし） |
| D-007::quality_review | D-007 | session-lifecycle（mode.reset への置き換え） | コード品質レビュー | ✅ done | code-review-agent | PASS: reset 置換のみ |
| D-008-1::implement | D-008-1 | icon-button（アイコンボタン）／renderIconButton | 実装 | ✅ done | src/presentation/admin/icon-button.ts | — |
| D-008-1::write_test | D-008-1 | icon-button（アイコンボタン）／renderIconButton | テスト実装 | ✅ done | tests/presentation/admin/icon-button.browser.test.ts | — |
| D-008-1::run_test | D-008-1 | icon-button（アイコンボタン）／renderIconButton | テスト実行 | ✅ done | icon-button 13件パス | — |
| D-008-1::spec_review | D-008-1 | icon-button（アイコンボタン）／renderIconButton | 設計準拠レビュー | ✅ done | design-review | 設計準拠OK（W1設計レビュー: Medium以上なし） |
| D-008-1::quality_review | D-008-1 | icon-button（アイコンボタン）／renderIconButton | コード品質レビュー | ✅ done | code-review-agent | PASS: createElementNSでinnerHTML不使用。aria-label・aria-hidden・expandedを試験 |
| D-009-1::implement | D-009-1 | render-practice-controls（renderSwitch・renderMemberButtons の移動）／renderSwitch | 実装 | ✅ done | src/presentation/admin/render-practice-controls.ts | — |
| D-009-1::write_test | D-009-1 | render-practice-controls（renderSwitch・renderMemberButtons の移動）／renderSwitch | テスト実装 | ✅ done | tests/presentation/admin/render-practice-controls.browser.test.ts | — |
| D-009-1::run_test | D-009-1 | render-practice-controls（renderSwitch・renderMemberButtons の移動）／renderSwitch | テスト実行 | ✅ done | render-practice-controls 8件パス | — |
| D-009-1::spec_review | D-009-1 | render-practice-controls（renderSwitch・renderMemberButtons の移動）／renderSwitch | 設計準拠レビュー | ✅ done | design-review | 設計準拠OK（W1設計レビュー: Medium以上なし） |
| D-009-1::quality_review | D-009-1 | render-practice-controls（renderSwitch・renderMemberButtons の移動）／renderSwitch | コード品質レビュー | ✅ done | code-review-agent | PASS: 移動のみ。aria-pressed・許可/禁止の文字を試験 |
| D-009-2::implement | D-009-2 | render-practice-controls（renderSwitch・renderMemberButtons の移動）／renderMemberButtons | 実装 | ✅ done | src/presentation/admin/render-practice-controls.ts | — |
| D-009-2::write_test | D-009-2 | render-practice-controls（renderSwitch・renderMemberButtons の移動）／renderMemberButtons | テスト実装 | ✅ done | tests/presentation/admin/render-practice-controls.browser.test.ts | — |
| D-009-2::run_test | D-009-2 | render-practice-controls（renderSwitch・renderMemberButtons の移動）／renderMemberButtons | テスト実行 | ✅ done | render-practice-controls 8件パス | — |
| D-009-2::spec_review | D-009-2 | render-practice-controls（renderSwitch・renderMemberButtons の移動）／renderMemberButtons | 設計準拠レビュー | ✅ done | design-review | 設計準拠OK（W1設計レビュー: Medium以上なし） |
| D-009-2::quality_review | D-009-2 | render-practice-controls（renderSwitch・renderMemberButtons の移動）／renderMemberButtons | コード品質レビュー | ✅ done | code-review-agent | PASS: 移動のみ。id・data-*・aria-pressedを試験 |
| D-010::implement | D-010 | ui-state（modeSaving・modeError の削除・DialogContext の mode） | 実装 | ✅ done | — | — |
| D-010::write_test | D-010 | ui-state（modeSaving・modeError の削除・DialogContext の mode） | テスト実装 | ✅ done | — | — |
| D-010::run_test | D-010 | ui-state（modeSaving・modeError の削除・DialogContext の mode） | テスト実行 | ✅ done | — | — |
| D-010::spec_review | D-010 | ui-state（modeSaving・modeError の削除・DialogContext の mode） | 設計準拠レビュー | ✅ done | design-review | 設計準拠OK（W2設計レビュー: Medium以上なし） |
| D-010::quality_review | D-010 | ui-state（modeSaving・modeError の削除・DialogContext の mode） | コード品質レビュー | ✅ done | code-review-agent | PASS: 削除と型追加のみ |
| D-011::implement | D-011 | participation-toggle（トグルスイッチ化） | 実装 | ✅ done | src/presentation/admin/participation-toggle.ts | — |
| D-011::write_test | D-011 | participation-toggle（トグルスイッチ化） | テスト実装 | ✅ done | tests/presentation/admin/participation-toggle.browser.test.ts | — |
| D-011::run_test | D-011 | participation-toggle（トグルスイッチ化） | テスト実行 | ✅ done | participation-toggle 10件パス | — |
| D-011::spec_review | D-011 | participation-toggle（トグルスイッチ化） | 設計準拠レビュー | ✅ done | design-review | 設計準拠OK（W1設計レビュー: Medium以上なし） |
| D-011::quality_review | D-011 | participation-toggle（トグルスイッチ化） | コード品質レビュー | ✅ done | code-review-agent | PASS: aria-checked・aria-label維持。track=aria-hidden、✓は参加時のみ |
| D-012::implement | D-012 | practice-messages（SAVE_TEXT の縮小） | 実装 | ✅ done | micro-impl(W1-C) | practice-messages.ts: SAVE_TEXT を loadFailed・awaitingLogin のみに縮小 |
| D-012::write_test | D-012 | practice-messages（SAVE_TEXT の縮小） | テスト実装 | ✅ done | micro-impl(W1-C) | tests/presentation/admin/practice-messages.test.ts（新規） |
| D-012::run_test | D-012 | practice-messages（SAVE_TEXT の縮小） | テスト実行 | ✅ done | micro-impl(W1-C) | unit 3/3 pass |
| D-012::spec_review | D-012 | practice-messages（SAVE_TEXT の縮小） | 設計準拠レビュー | ✅ done | design-review | 設計準拠OK（W1設計レビュー: Medium以上なし） |
| D-012::quality_review | D-012 | practice-messages（SAVE_TEXT の縮小） | コード品質レビュー | ✅ done | code-review-agent | PASS: SAVE_TEXTを2キーに削減。試験あり |
| D-013::implement | D-013 | render-save-status（成功時は null） | 実装 | ✅ done | — | — |
| D-013::write_test | D-013 | render-save-status（成功時は null） | テスト実装 | ✅ done | — | — |
| D-013::run_test | D-013 | render-save-status（成功時は null） | テスト実行 | ✅ done | — | — |
| D-013::spec_review | D-013 | render-save-status（成功時は null） | 設計準拠レビュー | ✅ done | design-review | 設計準拠OK（W2設計レビュー: Medium以上なし） |
| D-013::quality_review | D-013 | render-save-status（成功時は null） | コード品質レビュー | ✅ done | code-review-agent | PASS: null 返却と試験 |
| D-014-1::implement | D-014-1 | render-practice-member-setting（名簿の⚙のパネル）／renderMemberSetting | 実装 | ✅ done | — | — |
| D-014-1::write_test | D-014-1 | render-practice-member-setting（名簿の⚙のパネル）／renderMemberSetting | テスト実装 | ✅ done | — | — |
| D-014-1::run_test | D-014-1 | render-practice-member-setting（名簿の⚙のパネル）／renderMemberSetting | テスト実行 | ✅ done | — | — |
| D-014-1::spec_review | D-014-1 | render-practice-member-setting（名簿の⚙のパネル）／renderMemberSetting | 設計準拠レビュー | ✅ done | design-review | 設計準拠OK（W2設計レビュー: Medium以上なし） |
| D-014-1::quality_review | D-014-1 | render-practice-member-setting（名簿の⚙のパネル）／renderMemberSetting | コード品質レビュー | ✅ done | code-review-agent | PASS: textContent で名前表示 |
| D-015::implement | D-015 | render-practice-settings（対戦設定は全体のみ） | 実装 | ✅ done | — | — |
| D-015::write_test | D-015 | render-practice-settings（対戦設定は全体のみ） | テスト実装 | ✅ done | — | — |
| D-015::run_test | D-015 | render-practice-settings（対戦設定は全体のみ） | テスト実行 | ✅ done | — | — |
| D-015::spec_review | D-015 | render-practice-settings（対戦設定は全体のみ） | 設計準拠レビュー | ✅ done | design-review | 設計準拠OK（W3設計レビュー: Medium以上なし） |
| D-015::quality_review | D-015 | render-practice-settings（対戦設定は全体のみ） | コード品質レビュー | ✅ done | code-review-agent | PASS: rules のみの入力・不要 import なし。試験4件。低: CSS の .practice-members-settings 残存は D-037 |
| D-016::implement | D-016 | render-practice-roster（行の構成・⚙パネル・一括ボタンの削除） | 実装 | ✅ done | — | — |
| D-016::write_test | D-016 | render-practice-roster（行の構成・⚙パネル・一括ボタンの削除） | テスト実装 | ✅ done | — | — |
| D-016::run_test | D-016 | render-practice-roster（行の構成・⚙パネル・一括ボタンの削除） | テスト実行 | ✅ done | — | — |
| D-016::spec_review | D-016 | render-practice-roster（行の構成・⚙パネル・一括ボタンの削除） | 設計準拠レビュー | ✅ done | design-review | 設計準拠OK（W3設計レビュー: Medium以上なし） |
| D-016::quality_review | D-016 | render-practice-roster（行の構成・⚙パネル・一括ボタンの削除） | コード品質レビュー | ✅ done | code-review-agent | PASS: 行構成・aria-label・aria-expanded を試験。低: 修正行 li.practice-member と通常行 li.practice-member-item のクラス不統一 |
| D-017::implement | D-017 | render-practice-round（結果入力の1行・結果表示の削除） | 実装 | ✅ done | micro-impl(W1-C) | render-practice-round.ts: 結果入力を1行（renderPairBlock/renderDrum/practice-score-row）、結果表示・結果を消す削除 |
| D-017::write_test | D-017 | render-practice-round（結果入力の1行・結果表示の削除） | テスト実装 | ✅ done | micro-impl(W1-C) | tests/presentation/admin/render-practice-round.browser.test.ts（新規） |
| D-017::run_test | D-017 | render-practice-round（結果入力の1行・結果表示の削除） | テスト実行 | ✅ done | micro-impl(W1-C) | browser 7/7 pass（1行のCSS配置の360/320px確認はD-039） |
| D-017::spec_review | D-017 | render-practice-round（結果入力の1行・結果表示の削除） | 設計準拠レビュー | ✅ done | design-review | 設計準拠OK（W1設計レビュー: Medium以上なし） |
| D-017::quality_review | D-017 | render-practice-round（結果入力の1行・結果表示の削除） | コード品質レビュー | ✅ done | code-review-agent | PASS: 5部品1行・結果文言とボタンの削除を試験。デッドコードなし |
| D-018-1::implement | D-018-1 | render-tab-bars（上部タブ・下部タブバー）／renderTopTabs | 実装 | ✅ done | — | — |
| D-018-1::write_test | D-018-1 | render-tab-bars（上部タブ・下部タブバー）／renderTopTabs | テスト実装 | ✅ done | — | — |
| D-018-1::run_test | D-018-1 | render-tab-bars（上部タブ・下部タブバー）／renderTopTabs | テスト実行 | ✅ done | — | — |
| D-018-1::spec_review | D-018-1 | render-tab-bars（上部タブ・下部タブバー）／renderTopTabs | 設計準拠レビュー | ✅ done | design-review | 設計準拠OK（W2設計レビュー: Medium以上なし） |
| D-018-1::quality_review | D-018-1 | render-tab-bars（上部タブ・下部タブバー）／renderTopTabs | コード品質レビュー | ✅ done | code-review-agent | PASS: tablist/tab/aria-selected 確認 |
| D-018-2::implement | D-018-2 | render-tab-bars（上部タブ・下部タブバー）／renderBottomTabBar（MATCH_TAB_ITEMS・PRACTICE_TAB_ITEMS を含む） | 実装 | ✅ done | — | — |
| D-018-2::write_test | D-018-2 | render-tab-bars（上部タブ・下部タブバー）／renderBottomTabBar（MATCH_TAB_ITEMS・PRACTICE_TAB_ITEMS を含む） | テスト実装 | ✅ done | — | — |
| D-018-2::run_test | D-018-2 | render-tab-bars（上部タブ・下部タブバー）／renderBottomTabBar（MATCH_TAB_ITEMS・PRACTICE_TAB_ITEMS を含む） | テスト実行 | ✅ done | — | — |
| D-018-2::spec_review | D-018-2 | render-tab-bars（上部タブ・下部タブバー）／renderBottomTabBar（MATCH_TAB_ITEMS・PRACTICE_TAB_ITEMS を含む） | 設計準拠レビュー | ✅ done | design-review | 設計準拠OK（W2設計レビュー: Medium以上なし） |
| D-018-2::quality_review | D-018-2 | render-tab-bars（上部タブ・下部タブバー）／renderBottomTabBar（MATCH_TAB_ITEMS・PRACTICE_TAB_ITEMS を含む） | コード品質レビュー | ✅ done | code-review-agent | PASS: aria-controls は practice-panel(tabpanel)と対応 |
| D-019::implement | D-019 | render-practice（切替ボタン列・全消去ボタンの廃止・保存状態の任意化） | 実装 | ✅ done | micro-impl(W4-A) | render-practice.ts |
| D-019::write_test | D-019 | render-practice（切替ボタン列・全消去ボタンの廃止・保存状態の任意化） | テスト実装 | ✅ done | micro-impl(W4-A) | render-practice.browser.test.ts（新規） |
| D-019::run_test | D-019 | render-practice（切替ボタン列・全消去ボタンの廃止・保存状態の任意化） | テスト実行 | ✅ done | micro-impl(W4-A) | browser 7/7 pass |
| D-019::spec_review | D-019 | render-practice（切替ボタン列・全消去ボタンの廃止・保存状態の任意化） | 設計準拠レビュー | ⬜ todo | — | — |
| D-019::quality_review | D-019 | render-practice（切替ボタン列・全消去ボタンの廃止・保存状態の任意化） | コード品質レビュー | ⬜ todo | — | — |
| D-020::implement | D-020 | render-admin-app（上部タブ・A-MODE 廃止・練習の下部タブバー） | 実装 | ⬜ todo | — | — |
| D-020::write_test | D-020 | render-admin-app（上部タブ・A-MODE 廃止・練習の下部タブバー） | テスト実装 | ⬜ todo | — | — |
| D-020::run_test | D-020 | render-admin-app（上部タブ・A-MODE 廃止・練習の下部タブバー） | テスト実行 | ⬜ todo | — | — |
| D-020::spec_review | D-020 | render-admin-app（上部タブ・A-MODE 廃止・練習の下部タブバー） | 設計準拠レビュー | ⬜ todo | — | — |
| D-020::quality_review | D-020 | render-admin-app（上部タブ・A-MODE 廃止・練習の下部タブバー） | コード品質レビュー | ⬜ todo | — | — |
| D-024::implement | D-024 | handler-practice-roster（全員参加の削除・削除時のパネルを閉じる） | 実装 | ✅ done | — | — |
| D-024::write_test | D-024 | handler-practice-roster（全員参加の削除・削除時のパネルを閉じる） | テスト実装 | ✅ done | — | — |
| D-024::run_test | D-024 | handler-practice-roster（全員参加の削除・削除時のパネルを閉じる） | テスト実行 | ✅ done | — | — |
| D-024::spec_review | D-024 | handler-practice-roster（全員参加の削除・削除時のパネルを閉じる） | 設計準拠レビュー | ✅ done | design-review | 設計準拠OK（W2設計レビュー: Medium以上なし） |
| D-024::quality_review | D-024 | handler-practice-roster（全員参加の削除・削除時のパネルを閉じる） | コード品質レビュー | ✅ done | code-review-agent | PASS: パネル閉じ処理確認 |
| D-025::implement | D-025 | handler-practice-play（結果を消すの削除） | 実装 | ✅ done | micro-impl(W1-C) | handler-practice-play.ts: clearResult 削除 |
| D-025::write_test | D-025 | handler-practice-play（結果を消すの削除） | テスト実装 | ✅ done | micro-impl(W1-C) | tests/presentation/admin/handler-practice-play.browser.test.ts（新規） |
| D-025::run_test | D-025 | handler-practice-play（結果を消すの削除） | テスト実行 | ✅ done | micro-impl(W1-C) | browser 5/5 pass |
| D-025::spec_review | D-025 | handler-practice-play（結果を消すの削除） | 設計準拠レビュー | ✅ done | design-review | 設計準拠OK（W1設計レビュー: Medium以上なし） |
| D-025::quality_review | D-025 | handler-practice-play（結果を消すの削除） | コード品質レビュー | ✅ done | code-review-agent | PASS: clearResult削除。commitScoreの動作を試験 |
| D-026::implement | D-026 | handler-practice（振り分けの整理・syncStandingsRefresh・data-member） | 実装 | ✅ done | micro-impl(W3-B) | handler-practice.ts: practice-view を PRACTICE_VIEWS で検証、syncStandingsRefresh 追加、全員参加・結果を消す・全消去を削除、settings-open は data-member |
| D-026::write_test | D-026 | handler-practice（振り分けの整理・syncStandingsRefresh・data-member） | テスト実装 | ✅ done | micro-impl(W3-B) | tests/presentation/admin/handler-practice.browser.test.ts（新規） |
| D-026::run_test | D-026 | handler-practice（振り分けの整理・syncStandingsRefresh・data-member） | テスト実行 | ✅ done | micro-impl(W3-B) | browser 23/23 pass |
| D-026::spec_review | D-026 | handler-practice（振り分けの整理・syncStandingsRefresh・data-member） | 設計準拠レビュー | ✅ done | design-review | 設計準拠OK（W3設計レビュー: Medium以上なし） |
| D-026::quality_review | D-026 | handler-practice（振り分けの整理・syncStandingsRefresh・data-member） | コード品質レビュー | ✅ done | code-review-agent | PASS: practice-view は PRACTICE_VIEWS 検証、未知の practice-* 無視、sync の開始・停止を fake timer で試験。低: settings-open が withMember 未使用 |
| D-027-1::implement | D-027-1 | LocalStorageBottomScreenMemory（端末の記憶）／load（コンストラクタを含む） | 実装 | ✅ done | — | — |
| D-027-1::write_test | D-027-1 | LocalStorageBottomScreenMemory（端末の記憶）／load（コンストラクタを含む） | テスト実装 | ✅ done | — | — |
| D-027-1::run_test | D-027-1 | LocalStorageBottomScreenMemory（端末の記憶）／load（コンストラクタを含む） | テスト実行 | ✅ done | — | — |
| D-027-1::spec_review | D-027-1 | LocalStorageBottomScreenMemory（端末の記憶）／load（コンストラクタを含む） | 設計準拠レビュー | ✅ done | design-review | 設計準拠OK（W2設計レビュー: Medium以上なし） |
| D-027-1::quality_review | D-027-1 | LocalStorageBottomScreenMemory（端末の記憶）／load（コンストラクタを含む） | コード品質レビュー | ✅ done | code-review-agent | PASS: 異常系で例外なし |
| D-027-2::implement | D-027-2 | LocalStorageBottomScreenMemory（端末の記憶）／save | 実装 | ✅ done | — | — |
| D-027-2::write_test | D-027-2 | LocalStorageBottomScreenMemory（端末の記憶）／save | テスト実装 | ✅ done | — | — |
| D-027-2::run_test | D-027-2 | LocalStorageBottomScreenMemory（端末の記憶）／save | テスト実行 | ✅ done | — | — |
| D-027-2::spec_review | D-027-2 | LocalStorageBottomScreenMemory（端末の記憶）／save | 設計準拠レビュー | ✅ done | design-review | 設計準拠OK（W2設計レビュー: Medium以上なし） |
| D-027-2::quality_review | D-027-2 | LocalStorageBottomScreenMemory（端末の記憶）／save | コード品質レビュー | ✅ done | code-review-agent | PASS: 他チーム・他タブ保持 |
| D-028-1::implement | D-028-1 | screen-memory（記憶の橋渡し）／rememberedMatchScreen | 実装 | ✅ done | micro-impl(W3-B) | src/presentation/admin/screen-memory.ts: rememberedMatchScreen |
| D-028-1::write_test | D-028-1 | screen-memory（記憶の橋渡し）／rememberedMatchScreen | テスト実装 | ✅ done | micro-impl(W3-B) | tests/presentation/admin/screen-memory.browser.test.ts（新規） |
| D-028-1::run_test | D-028-1 | screen-memory（記憶の橋渡し）／rememberedMatchScreen | テスト実行 | ✅ done | micro-impl(W3-B) | screen-memory 43件パス |
| D-028-1::spec_review | D-028-1 | screen-memory（記憶の橋渡し）／rememberedMatchScreen | 設計準拠レビュー | ✅ done | design-review | 設計準拠OK（W3設計レビュー: Medium以上なし） |
| D-028-1::quality_review | D-028-1 | screen-memory（記憶の橋渡し）／rememberedMatchScreen | コード品質レビュー | ✅ done | code-review-agent | PASS: 許可リスト+find で __proto__ 安全。試験あり |
| D-028-2::implement | D-028-2 | screen-memory（記憶の橋渡し）／rememberedPracticeView | 実装 | ✅ done | micro-impl(W3-B) | screen-memory.ts: rememberedPracticeView |
| D-028-2::write_test | D-028-2 | screen-memory（記憶の橋渡し）／rememberedPracticeView | テスト実装 | ✅ done | micro-impl(W3-B) | screen-memory.browser.test.ts |
| D-028-2::run_test | D-028-2 | screen-memory（記憶の橋渡し）／rememberedPracticeView | テスト実行 | ✅ done | micro-impl(W3-B) | screen-memory 43件パス |
| D-028-2::spec_review | D-028-2 | screen-memory（記憶の橋渡し）／rememberedPracticeView | 設計準拠レビュー | ✅ done | design-review | 設計準拠OK（W3設計レビュー: Medium以上なし） |
| D-028-2::quality_review | D-028-2 | screen-memory（記憶の橋渡し）／rememberedPracticeView | コード品質レビュー | ✅ done | code-review-agent | PASS: 許可リスト+find で __proto__ 安全。試験あり |
| D-028-3::implement | D-028-3 | screen-memory（記憶の橋渡し）／rememberScreens | 実装 | ✅ done | micro-impl(W3-B) | screen-memory.ts: rememberScreens |
| D-028-3::write_test | D-028-3 | screen-memory（記憶の橋渡し）／rememberScreens | テスト実装 | ✅ done | micro-impl(W3-B) | screen-memory.browser.test.ts |
| D-028-3::run_test | D-028-3 | screen-memory（記憶の橋渡し）／rememberScreens | テスト実行 | ✅ done | micro-impl(W3-B) | screen-memory 43件パス |
| D-028-3::spec_review | D-028-3 | screen-memory（記憶の橋渡し）／rememberScreens | 設計準拠レビュー | ✅ done | design-review | 設計準拠OK（W3設計レビュー: Medium以上なし） |
| D-028-3::quality_review | D-028-3 | screen-memory（記憶の橋渡し）／rememberScreens | コード品質レビュー | ✅ done | code-review-agent | PASS: 同値は書かない（書込回数を試験）。状態を持たない |
| D-031-1::implement | D-031-1 | handler-tabs（上部タブの操作）／switchTab | 実装 | ✅ done | micro-impl-agent | src/presentation/admin/handler-tabs.ts に実装（設計どおり。W4b） |
| D-031-1::write_test | D-031-1 | handler-tabs（上部タブの操作）／switchTab | テスト実装 | ✅ done | micro-impl-agent | tests/presentation/admin/handler-tabs.browser.test.ts（31件） |
| D-031-1::run_test | D-031-1 | handler-tabs（上部タブの操作）／switchTab | テスト実行 | ✅ done | micro-impl-agent | vitest browser 31/31 パス・eslint 0件 |
| D-031-1::spec_review | D-031-1 | handler-tabs（上部タブの操作）／switchTab | 設計準拠レビュー | ⬜ todo | — | — |
| D-031-1::quality_review | D-031-1 | handler-tabs（上部タブの操作）／switchTab | コード品質レビュー | ⬜ todo | — | — |
| D-031-2::implement | D-031-2 | handler-tabs（上部タブの操作）／entryHash | 実装 | ✅ done | micro-impl-agent | src/presentation/admin/handler-tabs.ts に実装（設計どおり。W4b） |
| D-031-2::write_test | D-031-2 | handler-tabs（上部タブの操作）／entryHash | テスト実装 | ✅ done | micro-impl-agent | tests/presentation/admin/handler-tabs.browser.test.ts（31件） |
| D-031-2::run_test | D-031-2 | handler-tabs（上部タブの操作）／entryHash | テスト実行 | ✅ done | micro-impl-agent | vitest browser 31/31 パス・eslint 0件 |
| D-031-2::spec_review | D-031-2 | handler-tabs（上部タブの操作）／entryHash | 設計準拠レビュー | ⬜ todo | — | — |
| D-031-2::quality_review | D-031-2 | handler-tabs（上部タブの操作）／entryHash | コード品質レビュー | ⬜ todo | — | — |
| D-031-3::implement | D-031-3 | handler-tabs（上部タブの操作）／retryModeSync | 実装 | ✅ done | micro-impl-agent | src/presentation/admin/handler-tabs.ts に実装（設計どおり。W4b） |
| D-031-3::write_test | D-031-3 | handler-tabs（上部タブの操作）／retryModeSync | テスト実装 | ✅ done | micro-impl-agent | tests/presentation/admin/handler-tabs.browser.test.ts（31件） |
| D-031-3::run_test | D-031-3 | handler-tabs（上部タブの操作）／retryModeSync | テスト実行 | ✅ done | micro-impl-agent | vitest browser 31/31 パス・eslint 0件 |
| D-031-3::spec_review | D-031-3 | handler-tabs（上部タブの操作）／retryModeSync | 設計準拠レビュー | ⬜ todo | — | — |
| D-031-3::quality_review | D-031-3 | handler-tabs（上部タブの操作）／retryModeSync | コード品質レビュー | ⬜ todo | — | — |
| D-031-4::implement | D-031-4 | handler-tabs（上部タブの操作）／reportModeOutcome | 実装 | ✅ done | micro-impl-agent | src/presentation/admin/handler-tabs.ts に実装（設計どおり。W4b） |
| D-031-4::write_test | D-031-4 | handler-tabs（上部タブの操作）／reportModeOutcome | テスト実装 | ✅ done | micro-impl-agent | tests/presentation/admin/handler-tabs.browser.test.ts（31件） |
| D-031-4::run_test | D-031-4 | handler-tabs（上部タブの操作）／reportModeOutcome | テスト実行 | ✅ done | micro-impl-agent | vitest browser 31/31 パス・eslint 0件 |
| D-031-4::spec_review | D-031-4 | handler-tabs（上部タブの操作）／reportModeOutcome | 設計準拠レビュー | ⬜ todo | — | — |
| D-031-4::quality_review | D-031-4 | handler-tabs（上部タブの操作）／reportModeOutcome | コード品質レビュー | ⬜ todo | — | — |
| D-032::implement | D-032 | handler-actions（login・logout の変更・selectMode の削除） | 実装 | ⬜ todo | — | — |
| D-032::write_test | D-032 | handler-actions（login・logout の変更・selectMode の削除） | テスト実装 | ⬜ todo | — | — |
| D-032::run_test | D-032 | handler-actions（login・logout の変更・selectMode の削除） | テスト実行 | ⬜ todo | — | — |
| D-032::spec_review | D-032 | handler-actions（login・logout の変更・selectMode の削除） | 設計準拠レビュー | ⬜ todo | — | — |
| D-032::quality_review | D-032 | handler-actions（login・logout の変更・selectMode の削除） | コード品質レビュー | ⬜ todo | — | — |
| D-033::implement | D-033 | handler-dispatch（switch-tab・DLG-8 の mode） | 実装 | ⬜ todo | — | — |
| D-033::write_test | D-033 | handler-dispatch（switch-tab・DLG-8 の mode） | テスト実装 | ⬜ todo | — | — |
| D-033::run_test | D-033 | handler-dispatch（switch-tab・DLG-8 の mode） | テスト実行 | ⬜ todo | — | — |
| D-033::spec_review | D-033 | handler-dispatch（switch-tab・DLG-8 の mode） | 設計準拠レビュー | ⬜ todo | — | — |
| D-033::quality_review | D-033 | handler-dispatch（switch-tab・DLG-8 の mode） | コード品質レビュー | ⬜ todo | — | — |
| D-034::implement | D-034 | handlers（refresh の復元・記憶・ハッシュ書き換え・online・tick） | 実装 | ⬜ todo | — | — |
| D-034::write_test | D-034 | handlers（refresh の復元・記憶・ハッシュ書き換え・online・tick） | テスト実装 | ⬜ todo | — | — |
| D-034::run_test | D-034 | handlers（refresh の復元・記憶・ハッシュ書き換え・online・tick） | テスト実行 | ⬜ todo | — | — |
| D-034::spec_review | D-034 | handlers（refresh の復元・記憶・ハッシュ書き換え・online・tick） | 設計準拠レビュー | ⬜ todo | — | — |
| D-034::quality_review | D-034 | handlers（refresh の復元・記憶・ハッシュ書き換え・online・tick） | コード品質レビュー | ⬜ todo | — | — |
| D-035::implement | D-035 | handlers.integration 試験の更新 | 実装 | ⬜ todo | — | — |
| D-035::write_test | D-035 | handlers.integration 試験の更新 | テスト実装 | ⬜ todo | — | — |
| D-035::run_test | D-035 | handlers.integration 試験の更新 | テスト実行 | ⬜ todo | — | — |
| D-035::spec_review | D-035 | handlers.integration 試験の更新 | 設計準拠レビュー | ⬜ todo | — | — |
| D-035::quality_review | D-035 | handlers.integration 試験の更新 | コード品質レビュー | ⬜ todo | — | — |
| D-037::implement | D-037 | admin.css ①（上部タブ・下部タブバーのボタン・A-MODE／切替ボタン列／一括ボタンの削除） | 実装 | ⬜ todo | — | — |
| D-037::write_test | D-037 | admin.css ①（上部タブ・下部タブバーのボタン・A-MODE／切替ボタン列／一括ボタンの削除） | テスト実装 | ⬜ todo | — | — |
| D-037::run_test | D-037 | admin.css ①（上部タブ・下部タブバーのボタン・A-MODE／切替ボタン列／一括ボタンの削除） | テスト実行 | ⬜ todo | — | — |
| D-037::spec_review | D-037 | admin.css ①（上部タブ・下部タブバーのボタン・A-MODE／切替ボタン列／一括ボタンの削除） | 設計準拠レビュー | ⬜ todo | — | — |
| D-037::quality_review | D-037 | admin.css ①（上部タブ・下部タブバーのボタン・A-MODE／切替ボタン列／一括ボタンの削除） | コード品質レビュー | ⬜ todo | — | — |
| D-038::implement | D-038 | admin.css ②（トグルスイッチ・アイコンボタン・名簿の行） | 実装 | ⬜ todo | — | — |
| D-038::write_test | D-038 | admin.css ②（トグルスイッチ・アイコンボタン・名簿の行） | テスト実装 | ⬜ todo | — | — |
| D-038::run_test | D-038 | admin.css ②（トグルスイッチ・アイコンボタン・名簿の行） | テスト実行 | ⬜ todo | — | — |
| D-038::spec_review | D-038 | admin.css ②（トグルスイッチ・アイコンボタン・名簿の行） | 設計準拠レビュー | ⬜ todo | — | — |
| D-038::quality_review | D-038 | admin.css ②（トグルスイッチ・アイコンボタン・名簿の行） | コード品質レビュー | ⬜ todo | — | — |
| D-039::implement | D-039 | admin.css ③（結果入力の1行グリッド） | 実装 | ⬜ todo | — | — |
| D-039::write_test | D-039 | admin.css ③（結果入力の1行グリッド） | テスト実装 | ⬜ todo | — | — |
| D-039::run_test | D-039 | admin.css ③（結果入力の1行グリッド） | テスト実行 | ⬜ todo | — | — |
| D-039::spec_review | D-039 | admin.css ③（結果入力の1行グリッド） | 設計準拠レビュー | ⬜ todo | — | — |
| D-039::quality_review | D-039 | admin.css ③（結果入力の1行グリッド） | コード品質レビュー | ⬜ todo | — | — |
| D-040::implement | D-040 | contrast.test の更新（新しい部品のコントラスト） | 実装 | ⬜ todo | — | — |
| D-040::write_test | D-040 | contrast.test の更新（新しい部品のコントラスト） | テスト実装 | ⬜ todo | — | — |
| D-040::run_test | D-040 | contrast.test の更新（新しい部品のコントラスト） | テスト実行 | ⬜ todo | — | — |
| D-040::spec_review | D-040 | contrast.test の更新（新しい部品のコントラスト） | 設計準拠レビュー | ⬜ todo | — | — |
| D-040::quality_review | D-040 | contrast.test の更新（新しい部品のコントラスト） | コード品質レビュー | ⬜ todo | — | — |
| D-041::implement | D-041 | all-screens-theme の更新（全画面の白テーマ） | 実装 | ⬜ todo | — | — |
| D-041::write_test | D-041 | all-screens-theme の更新（全画面の白テーマ） | テスト実装 | ⬜ todo | — | — |
| D-041::run_test | D-041 | all-screens-theme の更新（全画面の白テーマ） | テスト実行 | ⬜ todo | — | — |
| D-041::spec_review | D-041 | all-screens-theme の更新（全画面の白テーマ） | 設計準拠レビュー | ⬜ todo | — | — |
| D-041::quality_review | D-041 | all-screens-theme の更新（全画面の白テーマ） | コード品質レビュー | ⬜ todo | — | — |
| D-042::implement | D-042 | practice-screens 試験の更新 | 実装 | ⬜ todo | — | — |
| D-042::write_test | D-042 | practice-screens 試験の更新 | テスト実装 | ⬜ todo | — | — |
| D-042::run_test | D-042 | practice-screens 試験の更新 | テスト実行 | ⬜ todo | — | — |
| D-042::spec_review | D-042 | practice-screens 試験の更新 | 設計準拠レビュー | ⬜ todo | — | — |
| D-042::quality_review | D-042 | practice-screens 試験の更新 | コード品質レビュー | ⬜ todo | — | — |
| D-043::implement | D-043 | practice-flow 試験の更新（練習の一連の流れ） | 実装 | ⬜ todo | — | — |
| D-043::write_test | D-043 | practice-flow 試験の更新（練習の一連の流れ） | テスト実装 | ⬜ todo | — | — |
| D-043::run_test | D-043 | practice-flow 試験の更新（練習の一連の流れ） | テスト実行 | ⬜ todo | — | — |
| D-043::spec_review | D-043 | practice-flow 試験の更新（練習の一連の流れ） | 設計準拠レビュー | ⬜ todo | — | — |
| D-043::quality_review | D-043 | practice-flow 試験の更新（練習の一連の流れ） | コード品質レビュー | ⬜ todo | — | — |

## 非プログラム成果物タスク（廃止・型定義のみ・試験補助・組み立てのみ）

| 行キー | タスクID | タスク | 工程 | 状態 | 実行エージェント | output |
|--------|---------|--------|------|------|----------------|--------|
| D-002::implement | D-002 | BottomScreenMemory ポート（型定義） | 実装 | ✅ done | micro-impl-agent | src/application/admin/ports/bottom-screen-memory.ts 新規（型検査エラーなし） |
| D-002::write_test | D-002 | BottomScreenMemory ポート（型定義） | テスト実装 | ➖ skip | — | 型定義のみ（実行ロジックなし） |
| D-002::run_test | D-002 | BottomScreenMemory ポート（型定義） | テスト実行 | ➖ skip | — | 型定義のみ（型検査で確認） |
| D-002::spec_review | D-002 | BottomScreenMemory ポート（型定義） | 設計準拠レビュー | ✅ done | design-review | 設計準拠OK（W1設計レビュー: Medium以上なし） |
| D-002::quality_review | D-002 | BottomScreenMemory ポート（型定義） | コード品質レビュー | ➖ skip | — | 型定義のみ（spec_review で確認） |
| D-021::implement | D-021 | 廃止: render-mode-select.browser.test.ts | 実装 | ⬜ todo | — | — |
| D-021::write_test | D-021 | 廃止: render-mode-select.browser.test.ts | テスト実装 | ➖ skip | — | 廃止のためテスト・コード品質の工程は対象外（実装は削除と参照の確認） |
| D-021::run_test | D-021 | 廃止: render-mode-select.browser.test.ts | テスト実行 | ➖ skip | — | 廃止のためテスト・コード品質の工程は対象外（実装は削除と参照の確認） |
| D-021::spec_review | D-021 | 廃止: render-mode-select.browser.test.ts | 設計準拠レビュー | ⬜ todo | — | — |
| D-021::quality_review | D-021 | 廃止: render-mode-select.browser.test.ts | コード品質レビュー | ➖ skip | — | 廃止のためテスト・コード品質の工程は対象外（実装は削除と参照の確認） |
| D-022::implement | D-022 | 廃止: render-mode-select.ts | 実装 | ⬜ todo | — | — |
| D-022::write_test | D-022 | 廃止: render-mode-select.ts | テスト実装 | ➖ skip | — | 廃止のためテスト・コード品質の工程は対象外（実装は削除と参照の確認） |
| D-022::run_test | D-022 | 廃止: render-mode-select.ts | テスト実行 | ➖ skip | — | 廃止のためテスト・コード品質の工程は対象外（実装は削除と参照の確認） |
| D-022::spec_review | D-022 | 廃止: render-mode-select.ts | 設計準拠レビュー | ⬜ todo | — | — |
| D-022::quality_review | D-022 | 廃止: render-mode-select.ts | コード品質レビュー | ➖ skip | — | 廃止のためテスト・コード品質の工程は対象外（実装は削除と参照の確認） |
| D-023::implement | D-023 | 廃止: render-practice-clear-confirm.ts | 実装 | ⬜ todo | — | — |
| D-023::write_test | D-023 | 廃止: render-practice-clear-confirm.ts | テスト実装 | ➖ skip | — | 廃止のためテスト・コード品質の工程は対象外（実装は削除と参照の確認） |
| D-023::run_test | D-023 | 廃止: render-practice-clear-confirm.ts | テスト実行 | ➖ skip | — | 廃止のためテスト・コード品質の工程は対象外（実装は削除と参照の確認） |
| D-023::spec_review | D-023 | 廃止: render-practice-clear-confirm.ts | 設計準拠レビュー | ⬜ todo | — | — |
| D-023::quality_review | D-023 | 廃止: render-practice-clear-confirm.ts | コード品質レビュー | ➖ skip | — | 廃止のためテスト・コード品質の工程は対象外（実装は削除と参照の確認） |
| D-029::implement | D-029 | handler-support（AdminServices に screenMemory を追加） | 実装 | ✅ done | — | — |
| D-029::write_test | D-029 | handler-support（AdminServices に screenMemory を追加） | テスト実装 | ➖ skip | — | 型の追加のみ（実行ロジックなし） |
| D-029::run_test | D-029 | handler-support（AdminServices に screenMemory を追加） | テスト実行 | ➖ skip | — | 型の追加のみ（型検査で確認） |
| D-029::spec_review | D-029 | handler-support（AdminServices に screenMemory を追加） | 設計準拠レビュー | ✅ done | design-review | 設計準拠OK（W2設計レビュー: Medium以上なし） |
| D-029::quality_review | D-029 | handler-support（AdminServices に screenMemory を追加） | コード品質レビュー | ➖ skip | — | 型の追加のみ（spec_review で確認） |
| D-030::implement | D-030 | 試験補助 admin-handler-kit（screenMemory の組み立て） | 実装 | ✅ done | micro-impl(W3-B) | tests/support/admin-handler-kit.ts: screenMemory（実 localStorage）・clearBottomScreenMemory 追加 |
| D-030::write_test | D-030 | 試験補助 admin-handler-kit（screenMemory の組み立て） | テスト実装 | ➖ skip | — | 試験補助（それ自体は試験の対象にしない） |
| D-030::run_test | D-030 | 試験補助 admin-handler-kit（screenMemory の組み立て） | テスト実行 | ➖ skip | — | 使う試験（handler-tabs・handlers）で確認 |
| D-030::spec_review | D-030 | 試験補助 admin-handler-kit（screenMemory の組み立て） | 設計準拠レビュー | ✅ done | design-review | 設計準拠OK（W3設計レビュー: Medium以上なし） |
| D-030::quality_review | D-030 | 試験補助 admin-handler-kit（screenMemory の組み立て） | コード品質レビュー | ➖ skip | — | 試験補助（spec_review で確認） |
| D-036::implement | D-036 | main（記憶の組み立て・onTeamLoggedIn・modeLoadFailed） | 実装 | ⬜ todo | — | — |
| D-036::write_test | D-036 | main（記憶の組み立て・onTeamLoggedIn・modeLoadFailed） | テスト実装 | ➖ skip | — | コンポジションルート（組み立てのみ） |
| D-036::run_test | D-036 | main（記憶の組み立て・onTeamLoggedIn・modeLoadFailed） | テスト実行 | ➖ skip | — | handlers.integration と Step11 の動作確認で確認 |
| D-036::spec_review | D-036 | main（記憶の組み立て・onTeamLoggedIn・modeLoadFailed） | 設計準拠レビュー | ⬜ todo | — | — |
| D-036::quality_review | D-036 | main（記憶の組み立て・onTeamLoggedIn・modeLoadFailed） | コード品質レビュー | ⬜ todo | — | — |
