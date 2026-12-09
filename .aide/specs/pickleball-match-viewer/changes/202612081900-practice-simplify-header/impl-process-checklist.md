# 工程チェック表（変更WF 202612081900-practice-simplify-header）

## 状態凡例
- ⬜ todo : 未着手（初期状態）
- 🔄 in-progress : 実行中（担当本人が作業開始直後に設定）
- ✅ done : 完了（PASS。担当本人が output に結果サマリを記入）
- ❌ failed : 失敗（FAIL。担当本人が output にエラー／指摘を記入）
- ➖ skip : 対象外（生成時に確定。output に判定理由）

> 行キーはサブタスクID単位（サブタスクがある親タスクは親IDでは行を作らない）。サブタスクのない親タスクは親IDで行を作る。
> 工程キーと担当: implement／write_test／run_test＝micro-impl-agent、spec_review＝design-review-agent、quality_review＝code-review-agent。親タスク完了チェック（`{親ID}::parent_check`）は、サブタスクを持つ親タスク（D-001・D-002・D-008・D-014・D-016・D-017）の全サブタスクが完了したときに実行時に追加される。

## プログラムコードタスク

| 行キー | タスクID | タスク | 工程 | 状態 | 実行エージェント | output |
|--------|---------|--------|------|------|----------------|--------|
| D-001-1::implement | D-001-1 | practice-ui-state.ts: activePracticeModal（親 D-001） | 実装 | ⬜ todo | — | — |
| D-001-1::write_test | D-001-1 | practice-ui-state.ts: activePracticeModal（親 D-001） | テスト実装 | ⬜ todo | — | — |
| D-001-1::run_test | D-001-1 | practice-ui-state.ts: activePracticeModal（親 D-001） | テスト実行 | ⬜ todo | — | — |
| D-001-1::spec_review | D-001-1 | practice-ui-state.ts: activePracticeModal（親 D-001） | 設計準拠レビュー | ⬜ todo | — | — |
| D-001-1::quality_review | D-001-1 | practice-ui-state.ts: activePracticeModal（親 D-001） | コード品質レビュー | ⬜ todo | — | — |
| D-002-1::implement | D-002-1 | icon-button.ts: renderIconButton（logout の絵・haspopup。親 D-002） | 実装 | ⬜ todo | — | — |
| D-002-1::write_test | D-002-1 | icon-button.ts: renderIconButton（logout の絵・haspopup。親 D-002） | テスト実装 | ⬜ todo | — | — |
| D-002-1::run_test | D-002-1 | icon-button.ts: renderIconButton（logout の絵・haspopup。親 D-002） | テスト実行 | ⬜ todo | — | — |
| D-002-1::spec_review | D-002-1 | icon-button.ts: renderIconButton（logout の絵・haspopup。親 D-002） | 設計準拠レビュー | ⬜ todo | — | — |
| D-002-1::quality_review | D-002-1 | icon-button.ts: renderIconButton（logout の絵・haspopup。親 D-002） | コード品質レビュー | ⬜ todo | — | — |
| D-003::implement | D-003 | admin routing.ts: #/events を既知から外す | 実装 | ⬜ todo | — | — |
| D-003::write_test | D-003 | admin routing.ts: #/events を既知から外す | テスト実装 | ⬜ todo | — | — |
| D-003::run_test | D-003 | admin routing.ts: #/events を既知から外す | テスト実行 | ⬜ todo | — | — |
| D-003::spec_review | D-003 | admin routing.ts: #/events を既知から外す | 設計準拠レビュー | ⬜ todo | — | — |
| D-003::quality_review | D-003 | admin routing.ts: #/events を既知から外す | コード品質レビュー | ⬜ todo | — | — |
| D-004::implement | D-004 | viewer routing.ts: 練習の #/total を今日に | 実装 | ⬜ todo | — | — |
| D-004::write_test | D-004 | viewer routing.ts: 練習の #/total を今日に | テスト実装 | ⬜ todo | — | — |
| D-004::run_test | D-004 | viewer routing.ts: 練習の #/total を今日に | テスト実行 | ⬜ todo | — | — |
| D-004::spec_review | D-004 | viewer routing.ts: 練習の #/total を今日に | 設計準拠レビュー | ⬜ todo | — | — |
| D-004::quality_review | D-004 | viewer routing.ts: 練習の #/total を今日に | コード品質レビュー | ⬜ todo | — | — |
| D-005::implement | D-005 | viewer render-practice-today.ts: 結果の列・結果の行を外す | 実装 | ⬜ todo | — | — |
| D-005::write_test | D-005 | viewer render-practice-today.ts: 結果の列・結果の行を外す | テスト実装 | ⬜ todo | — | — |
| D-005::run_test | D-005 | viewer render-practice-today.ts: 結果の列・結果の行を外す | テスト実行 | ⬜ todo | — | — |
| D-005::spec_review | D-005 | viewer render-practice-today.ts: 結果の列・結果の行を外す | 設計準拠レビュー | ⬜ todo | — | — |
| D-005::quality_review | D-005 | viewer render-practice-today.ts: 結果の列・結果の行を外す | コード品質レビュー | ⬜ todo | — | — |
| D-006::implement | D-006 | viewer render-practice.ts: 切替・通算成績を描かない | 実装 | ⬜ todo | — | — |
| D-006::write_test | D-006 | viewer render-practice.ts: 切替・通算成績を描かない | テスト実装 | ⬜ todo | — | — |
| D-006::run_test | D-006 | viewer render-practice.ts: 切替・通算成績を描かない | テスト実行 | ⬜ todo | — | — |
| D-006::spec_review | D-006 | viewer render-practice.ts: 切替・通算成績を描かない | 設計準拠レビュー | ⬜ todo | — | — |
| D-006::quality_review | D-006 | viewer render-practice.ts: 切替・通算成績を描かない | コード品質レビュー | ⬜ todo | — | — |
| D-007::implement | D-007 | viewer render-app.ts: renderPracticeMain の呼び出し | 実装 | ⬜ todo | — | — |
| D-007::write_test | D-007 | viewer render-app.ts: renderPracticeMain の呼び出し | テスト実装 | ⬜ todo | — | — |
| D-007::run_test | D-007 | viewer render-app.ts: renderPracticeMain の呼び出し | テスト実行 | ⬜ todo | — | — |
| D-007::spec_review | D-007 | viewer render-app.ts: renderPracticeMain の呼び出し | 設計準拠レビュー | ⬜ todo | — | — |
| D-007::quality_review | D-007 | viewer render-app.ts: renderPracticeMain の呼び出し | コード品質レビュー | ⬜ todo | — | — |
| D-008-1::implement | D-008-1 | handler-practice-settings.ts: openMemberSettings（親 D-008） | 実装 | ⬜ todo | — | — |
| D-008-1::write_test | D-008-1 | handler-practice-settings.ts: openMemberSettings（親 D-008） | テスト実装 | ⬜ todo | — | — |
| D-008-1::run_test | D-008-1 | handler-practice-settings.ts: openMemberSettings（親 D-008） | テスト実行 | ⬜ todo | — | — |
| D-008-1::spec_review | D-008-1 | handler-practice-settings.ts: openMemberSettings（親 D-008） | 設計準拠レビュー | ⬜ todo | — | — |
| D-008-1::quality_review | D-008-1 | handler-practice-settings.ts: openMemberSettings（親 D-008） | コード品質レビュー | ⬜ todo | — | — |
| D-008-2::implement | D-008-2 | handler-practice-settings.ts: closeMemberSettings（親 D-008） | 実装 | ⬜ todo | — | — |
| D-008-2::write_test | D-008-2 | handler-practice-settings.ts: closeMemberSettings（親 D-008） | テスト実装 | ⬜ todo | — | — |
| D-008-2::run_test | D-008-2 | handler-practice-settings.ts: closeMemberSettings（親 D-008） | テスト実行 | ⬜ todo | — | — |
| D-008-2::spec_review | D-008-2 | handler-practice-settings.ts: closeMemberSettings（親 D-008） | 設計準拠レビュー | ⬜ todo | — | — |
| D-008-2::quality_review | D-008-2 | handler-practice-settings.ts: closeMemberSettings（親 D-008） | コード品質レビュー | ⬜ todo | — | — |
| D-009::implement | D-009 | handler-practice-roster.ts: startEditMember | 実装 | ⬜ todo | — | — |
| D-009::write_test | D-009 | handler-practice-roster.ts: startEditMember | テスト実装 | ⬜ todo | — | — |
| D-009::run_test | D-009 | handler-practice-roster.ts: startEditMember | テスト実行 | ⬜ todo | — | — |
| D-009::spec_review | D-009 | handler-practice-roster.ts: startEditMember | 設計準拠レビュー | ⬜ todo | — | — |
| D-009::quality_review | D-009 | handler-practice-roster.ts: startEditMember | コード品質レビュー | ⬜ todo | — | — |
| D-010::implement | D-010 | handler-practice-play.ts: pickSwap | 実装 | ⬜ todo | — | — |
| D-010::write_test | D-010 | handler-practice-play.ts: pickSwap | テスト実装 | ⬜ todo | — | — |
| D-010::run_test | D-010 | handler-practice-play.ts: pickSwap | テスト実行 | ⬜ todo | — | — |
| D-010::spec_review | D-010 | handler-practice-play.ts: pickSwap | 設計準拠レビュー | ⬜ todo | — | — |
| D-010::quality_review | D-010 | handler-practice-play.ts: pickSwap | コード品質レビュー | ⬜ todo | — | — |
| D-011::implement | D-011 | render-practice-member-setting.ts: 見出しを出さない | 実装 | ⬜ todo | — | — |
| D-011::write_test | D-011 | render-practice-member-setting.ts: 見出しを出さない | テスト実装 | ⬜ todo | — | — |
| D-011::run_test | D-011 | render-practice-member-setting.ts: 見出しを出さない | テスト実行 | ⬜ todo | — | — |
| D-011::spec_review | D-011 | render-practice-member-setting.ts: 見出しを出さない | 設計準拠レビュー | ⬜ todo | — | — |
| D-011::quality_review | D-011 | render-practice-member-setting.ts: 見出しを出さない | コード品質レビュー | ⬜ todo | — | — |
| D-012::implement | D-012 | render-practice-round.ts: 組み合わせだけ・名前をボタンに | 実装 | ⬜ todo | — | — |
| D-012::write_test | D-012 | render-practice-round.ts: 組み合わせだけ・名前をボタンに | テスト実装 | ⬜ todo | — | — |
| D-012::run_test | D-012 | render-practice-round.ts: 組み合わせだけ・名前をボタンに | テスト実行 | ⬜ todo | — | — |
| D-012::spec_review | D-012 | render-practice-round.ts: 組み合わせだけ・名前をボタンに | 設計準拠レビュー | ⬜ todo | — | — |
| D-012::quality_review | D-012 | render-practice-round.ts: 組み合わせだけ・名前をボタンに | コード品質レビュー | ⬜ todo | — | — |
| D-013::implement | D-013 | handler-tabs.ts: EVENTS_HASH の分岐を外す | 実装 | ⬜ todo | — | — |
| D-013::write_test | D-013 | handler-tabs.ts: EVENTS_HASH の分岐を外す | テスト実装 | ⬜ todo | — | — |
| D-013::run_test | D-013 | handler-tabs.ts: EVENTS_HASH の分岐を外す | テスト実行 | ⬜ todo | — | — |
| D-013::spec_review | D-013 | handler-tabs.ts: EVENTS_HASH の分岐を外す | 設計準拠レビュー | ⬜ todo | — | — |
| D-013::quality_review | D-013 | handler-tabs.ts: EVENTS_HASH の分岐を外す | コード品質レビュー | ⬜ todo | — | — |
| D-014-1::implement | D-014-1 | render-tab-bars.ts: renderModeToggle（親 D-014） | 実装 | ⬜ todo | — | — |
| D-014-1::write_test | D-014-1 | render-tab-bars.ts: renderModeToggle（親 D-014） | テスト実装 | ⬜ todo | — | — |
| D-014-1::run_test | D-014-1 | render-tab-bars.ts: renderModeToggle（親 D-014） | テスト実行 | ⬜ todo | — | — |
| D-014-1::spec_review | D-014-1 | render-tab-bars.ts: renderModeToggle（親 D-014） | 設計準拠レビュー | ⬜ todo | — | — |
| D-014-1::quality_review | D-014-1 | render-tab-bars.ts: renderModeToggle（親 D-014） | コード品質レビュー | ⬜ todo | — | — |
| D-015::implement | D-015 | screen-memory.ts: コメント更新・記憶が成績の試験 | 実装 | ⬜ todo | — | — |
| D-015::write_test | D-015 | screen-memory.ts: コメント更新・記憶が成績の試験 | テスト実装 | ⬜ todo | — | — |
| D-015::run_test | D-015 | screen-memory.ts: コメント更新・記憶が成績の試験 | テスト実行 | ⬜ todo | — | — |
| D-015::spec_review | D-015 | screen-memory.ts: コメント更新・記憶が成績の試験 | 設計準拠レビュー | ⬜ todo | — | — |
| D-015::quality_review | D-015 | screen-memory.ts: コメント更新・記憶が成績の試験 | コード品質レビュー | ⬜ todo | — | — |
| D-016-1::implement | D-016-1 | handler-practice-modal.ts: closePracticeModal（親 D-016） | 実装 | ⬜ todo | — | — |
| D-016-1::write_test | D-016-1 | handler-practice-modal.ts: closePracticeModal（親 D-016） | テスト実装 | ⬜ todo | — | — |
| D-016-1::run_test | D-016-1 | handler-practice-modal.ts: closePracticeModal（親 D-016） | テスト実行 | ⬜ todo | — | — |
| D-016-1::spec_review | D-016-1 | handler-practice-modal.ts: closePracticeModal（親 D-016） | 設計準拠レビュー | ⬜ todo | — | — |
| D-016-1::quality_review | D-016-1 | handler-practice-modal.ts: closePracticeModal（親 D-016） | コード品質レビュー | ⬜ todo | — | — |
| D-017-1::implement | D-017-1 | render-practice-modal.ts: renderPracticeModal（親 D-017） | 実装 | ⬜ todo | — | — |
| D-017-1::write_test | D-017-1 | render-practice-modal.ts: renderPracticeModal（親 D-017） | テスト実装 | ⬜ todo | — | — |
| D-017-1::run_test | D-017-1 | render-practice-modal.ts: renderPracticeModal（親 D-017） | テスト実行 | ⬜ todo | — | — |
| D-017-1::spec_review | D-017-1 | render-practice-modal.ts: renderPracticeModal（親 D-017） | 設計準拠レビュー | ⬜ todo | — | — |
| D-017-1::quality_review | D-017-1 | render-practice-modal.ts: renderPracticeModal（親 D-017） | コード品質レビュー | ⬜ todo | — | — |
| D-018::implement | D-018 | render-practice-roster.ts: 行の展開を廃止 | 実装 | ⬜ todo | — | — |
| D-018::write_test | D-018 | render-practice-roster.ts: 行の展開を廃止 | テスト実装 | ⬜ todo | — | — |
| D-018::run_test | D-018 | render-practice-roster.ts: 行の展開を廃止 | テスト実行 | ⬜ todo | — | — |
| D-018::spec_review | D-018 | render-practice-roster.ts: 行の展開を廃止 | 設計準拠レビュー | ⬜ todo | — | — |
| D-018::quality_review | D-018 | render-practice-roster.ts: 行の展開を廃止 | コード品質レビュー | ⬜ todo | — | — |
| D-019::implement | D-019 | render-practice-play.ts: 入力の型 | 実装 | ⬜ todo | — | — |
| D-019::write_test | D-019 | render-practice-play.ts: 入力の型 | テスト実装 | ⬜ todo | — | — |
| D-019::run_test | D-019 | render-practice-play.ts: 入力の型 | テスト実行 | ⬜ todo | — | — |
| D-019::spec_review | D-019 | render-practice-play.ts: 入力の型 | 設計準拠レビュー | ⬜ todo | — | — |
| D-019::quality_review | D-019 | render-practice-play.ts: 入力の型 | コード品質レビュー | ⬜ todo | — | — |
| D-020::implement | D-020 | render-practice.ts（admin）: 入力の型 | 実装 | ⬜ todo | — | — |
| D-020::write_test | D-020 | render-practice.ts（admin）: 入力の型 | テスト実装 | ⬜ todo | — | — |
| D-020::run_test | D-020 | render-practice.ts（admin）: 入力の型 | テスト実行 | ⬜ todo | — | — |
| D-020::spec_review | D-020 | render-practice.ts（admin）: 入力の型 | 設計準拠レビュー | ⬜ todo | — | — |
| D-020::quality_review | D-020 | render-practice.ts（admin）: 入力の型 | コード品質レビュー | ⬜ todo | — | — |
| D-021::implement | D-021 | handler-practice.ts: 操作の振り分け | 実装 | ⬜ todo | — | — |
| D-021::write_test | D-021 | handler-practice.ts: 操作の振り分け | テスト実装 | ⬜ todo | — | — |
| D-021::run_test | D-021 | handler-practice.ts: 操作の振り分け | テスト実行 | ⬜ todo | — | — |
| D-021::spec_review | D-021 | handler-practice.ts: 操作の振り分け | 設計準拠レビュー | ⬜ todo | — | — |
| D-021::quality_review | D-021 | handler-practice.ts: 操作の振り分け | コード品質レビュー | ⬜ todo | — | — |
| D-022::implement | D-022 | render-admin-app.ts: ヘッダー・NoEvent | 実装 | ⬜ todo | — | — |
| D-022::write_test | D-022 | render-admin-app.ts: ヘッダー・NoEvent | テスト実装 | ⬜ todo | — | — |
| D-022::run_test | D-022 | render-admin-app.ts: ヘッダー・NoEvent | テスト実行 | ⬜ todo | — | — |
| D-022::spec_review | D-022 | render-admin-app.ts: ヘッダー・NoEvent | 設計準拠レビュー | ⬜ todo | — | — |
| D-022::quality_review | D-022 | render-admin-app.ts: ヘッダー・NoEvent | コード品質レビュー | ⬜ todo | — | — |
| D-023::implement | D-023 | render-admin-app.ts: 練習の画面・モーダルの描画・フォーカス | 実装 | ⬜ todo | — | — |
| D-023::write_test | D-023 | render-admin-app.ts: 練習の画面・モーダルの描画・フォーカス | テスト実装 | ⬜ todo | — | — |
| D-023::run_test | D-023 | render-admin-app.ts: 練習の画面・モーダルの描画・フォーカス | テスト実行 | ⬜ todo | — | — |
| D-023::spec_review | D-023 | render-admin-app.ts: 練習の画面・モーダルの描画・フォーカス | 設計準拠レビュー | ⬜ todo | — | — |
| D-023::quality_review | D-023 | render-admin-app.ts: 練習の画面・モーダルの描画・フォーカス | コード品質レビュー | ⬜ todo | — | — |
| D-024::implement | D-024 | main.ts: practiceActions・commitScore の import | 実装 | ⬜ todo | — | — |
| D-024::write_test | D-024 | main.ts: practiceActions・commitScore の import | テスト実装 | ➖ skip | — | コンポジションルート。直接の試験は無く、型検査・lint・ビルドで担保する（run_test 工程で実行） |
| D-024::run_test | D-024 | main.ts: practiceActions・commitScore の import | テスト実行 | ⬜ todo | — | — |
| D-024::spec_review | D-024 | main.ts: practiceActions・commitScore の import | 設計準拠レビュー | ⬜ todo | — | — |
| D-024::quality_review | D-024 | main.ts: practiceActions・commitScore の import | コード品質レビュー | ⬜ todo | — | — |
| D-025::implement | D-025 | handlers.ts: Esc・外側タップ・選択の解除 | 実装 | ⬜ todo | — | — |
| D-025::write_test | D-025 | handlers.ts: Esc・外側タップ・選択の解除 | テスト実装 | ⬜ todo | — | — |
| D-025::run_test | D-025 | handlers.ts: Esc・外側タップ・選択の解除 | テスト実行 | ⬜ todo | — | — |
| D-025::spec_review | D-025 | handlers.ts: Esc・外側タップ・選択の解除 | 設計準拠レビュー | ⬜ todo | — | — |
| D-025::quality_review | D-025 | handlers.ts: Esc・外側タップ・選択の解除 | コード品質レビュー | ⬜ todo | — | — |
| D-026::implement | D-026 | admin.css: 追加フォーム・タブバーの幅・成績の見出し | 実装 | ⬜ todo | — | — |
| D-026::write_test | D-026 | admin.css: 追加フォーム・タブバーの幅・成績の見出し | テスト実装 | ⬜ todo | — | — |
| D-026::run_test | D-026 | admin.css: 追加フォーム・タブバーの幅・成績の見出し | テスト実行 | ⬜ todo | — | — |
| D-026::spec_review | D-026 | admin.css: 追加フォーム・タブバーの幅・成績の見出し | 設計準拠レビュー | ⬜ todo | — | — |
| D-026::quality_review | D-026 | admin.css: 追加フォーム・タブバーの幅・成績の見出し | コード品質レビュー | ⬜ todo | — | — |
| D-027::implement | D-027 | admin.css: ヘッダーと切替 | 実装 | ⬜ todo | — | — |
| D-027::write_test | D-027 | admin.css: ヘッダーと切替 | テスト実装 | ⬜ todo | — | — |
| D-027::run_test | D-027 | admin.css: ヘッダーと切替 | テスト実行 | ⬜ todo | — | — |
| D-027::spec_review | D-027 | admin.css: ヘッダーと切替 | 設計準拠レビュー | ⬜ todo | — | — |
| D-027::quality_review | D-027 | admin.css: ヘッダーと切替 | コード品質レビュー | ⬜ todo | — | — |
| D-028::implement | D-028 | admin.css: 練習用モーダル | 実装 | ⬜ todo | — | — |
| D-028::write_test | D-028 | admin.css: 練習用モーダル | テスト実装 | ⬜ todo | — | — |
| D-028::run_test | D-028 | admin.css: 練習用モーダル | テスト実行 | ⬜ todo | — | — |
| D-028::spec_review | D-028 | admin.css: 練習用モーダル | 設計準拠レビュー | ⬜ todo | — | — |
| D-028::quality_review | D-028 | admin.css: 練習用モーダル | コード品質レビュー | ⬜ todo | — | — |
| D-029::implement | D-029 | admin.css: 名前ボタン・コートのカード・不要な規則の整理 | 実装 | ⬜ todo | — | — |
| D-029::write_test | D-029 | admin.css: 名前ボタン・コートのカード・不要な規則の整理 | テスト実装 | ⬜ todo | — | — |
| D-029::run_test | D-029 | admin.css: 名前ボタン・コートのカード・不要な規則の整理 | テスト実行 | ⬜ todo | — | — |
| D-029::spec_review | D-029 | admin.css: 名前ボタン・コートのカード・不要な規則の整理 | 設計準拠レビュー | ⬜ todo | — | — |
| D-029::quality_review | D-029 | admin.css: 名前ボタン・コートのカード・不要な規則の整理 | コード品質レビュー | ⬜ todo | — | — |
| D-030::implement | D-030 | 練習の結合試験の更新（試験のみ） | 実装 | ⬜ todo | — | — |
| D-030::write_test | D-030 | 練習の結合試験の更新（試験のみ） | テスト実装 | ➖ skip | — | 成果物が試験コードのため、implement 工程で更新する（別のテスト実装は無い） |
| D-030::run_test | D-030 | 練習の結合試験の更新（試験のみ） | テスト実行 | ⬜ todo | — | — |
| D-030::spec_review | D-030 | 練習の結合試験の更新（試験のみ） | 設計準拠レビュー | ⬜ todo | — | — |
| D-030::quality_review | D-030 | 練習の結合試験の更新（試験のみ） | コード品質レビュー | ⬜ todo | — | — |
| D-031::implement | D-031 | テーマ・コントラストの試験の更新（試験のみ） | 実装 | ⬜ todo | — | — |
| D-031::write_test | D-031 | テーマ・コントラストの試験の更新（試験のみ） | テスト実装 | ➖ skip | — | 成果物が試験コードのため、implement 工程で更新する（別のテスト実装は無い） |
| D-031::run_test | D-031 | テーマ・コントラストの試験の更新（試験のみ） | テスト実行 | ⬜ todo | — | — |
| D-031::spec_review | D-031 | テーマ・コントラストの試験の更新（試験のみ） | 設計準拠レビュー | ⬜ todo | — | — |
| D-031::quality_review | D-031 | テーマ・コントラストの試験の更新（試験のみ） | コード品質レビュー | ⬜ todo | — | — |

## 非プログラム成果物タスク

なし（すべてのタスクが src／tests のコードまたは CSS。CSS も実ブラウザの寸法の試験で検証するため、プログラムコードタスクとして扱う）。
