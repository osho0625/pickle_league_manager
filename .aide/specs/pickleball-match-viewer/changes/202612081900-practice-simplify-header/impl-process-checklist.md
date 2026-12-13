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
| D-001-1::implement | D-001-1 | practice-ui-state.ts: activePracticeModal（親 D-001） | 実装 | ✅ done | micro-impl-agent | PRACTICE_VIEWS 3値・SUSPENDED_PRACTICE_VIEWS・PracticeModal・activePracticeModal 実装 |
| D-001-1::write_test | D-001-1 | practice-ui-state.ts: activePracticeModal（親 D-001） | テスト実装 | ✅ done | micro-impl-agent | practice-ui-state.test.ts 11件作成 |
| D-001-1::run_test | D-001-1 | practice-ui-state.ts: activePracticeModal（親 D-001） | テスト実行 | ✅ done | micro-impl-agent | unit 全パス（routing と合わせ 114件） |
| D-001-1::spec_review | D-001-1 | practice-ui-state.ts: activePracticeModal（親 D-001） | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS（Critical/High/Medium なし。simp-w1-review.md） |
| D-001-1::quality_review | D-001-1 | practice-ui-state.ts: activePracticeModal（親 D-001） | コード品質レビュー | ✅ done | code-review-agent代行 | PASS（Critical/High/Medium なし。simp-w1-review.md） |
| D-002-1::implement | D-002-1 | icon-button.ts: renderIconButton（logout の絵・haspopup。親 D-002） | 実装 | ✅ done | micro-impl-agent | IconKind に logout・haspopup 追加 |
| D-002-1::write_test | D-002-1 | icon-button.ts: renderIconButton（logout の絵・haspopup。親 D-002） | テスト実装 | ✅ done | micro-impl-agent | icon-button.browser.test.ts に logout 48x48・haspopup 等を追加 |
| D-002-1::run_test | D-002-1 | icon-button.ts: renderIconButton（logout の絵・haspopup。親 D-002） | テスト実行 | ✅ done | micro-impl-agent | browser 21件全パス |
| D-002-1::spec_review | D-002-1 | icon-button.ts: renderIconButton（logout の絵・haspopup。親 D-002） | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS（Critical/High/Medium なし。simp-w1-review.md） |
| D-002-1::quality_review | D-002-1 | icon-button.ts: renderIconButton（logout の絵・haspopup。親 D-002） | コード品質レビュー | ✅ done | code-review-agent代行 | PASS（Critical/High/Medium なし。simp-w1-review.md） |
| D-003::implement | D-003 | admin routing.ts: #/events を既知から外す | 実装 | ✅ done | micro-impl-agent | ROUTE_OF_HASH から #/events を削除・コメント更新 |
| D-003::write_test | D-003 | admin routing.ts: #/events を既知から外す | テスト実装 | ✅ done | micro-impl-agent | routing.test.ts の #/events 期待を更新 |
| D-003::run_test | D-003 | admin routing.ts: #/events を既知から外す | テスト実行 | ✅ done | micro-impl-agent | unit 全パス |
| D-003::spec_review | D-003 | admin routing.ts: #/events を既知から外す | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS（Critical/High/Medium なし。simp-w1-review.md） |
| D-003::quality_review | D-003 | admin routing.ts: #/events を既知から外す | コード品質レビュー | ✅ done | code-review-agent代行 | PASS（Critical/High/Medium なし。simp-w1-review.md） |
| D-004::implement | D-004 | viewer routing.ts: 練習の #/total を今日に | 実装 | ✅ done | — | — |
| D-004::write_test | D-004 | viewer routing.ts: 練習の #/total を今日に | テスト実装 | ✅ done | — | — |
| D-004::run_test | D-004 | viewer routing.ts: 練習の #/total を今日に | テスト実行 | ✅ done | — | — |
| D-004::spec_review | D-004 | viewer routing.ts: 練習の #/total を今日に | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS（Critical/High/Medium なし。simp-w1-review.md） |
| D-004::quality_review | D-004 | viewer routing.ts: 練習の #/total を今日に | コード品質レビュー | ✅ done | code-review-agent代行 | PASS（Critical/High/Medium なし。simp-w1-review.md） |
| D-005::implement | D-005 | viewer render-practice-today.ts: 結果の列・結果の行を外す | 実装 | ✅ done | — | — |
| D-005::write_test | D-005 | viewer render-practice-today.ts: 結果の列・結果の行を外す | テスト実装 | ✅ done | — | — |
| D-005::run_test | D-005 | viewer render-practice-today.ts: 結果の列・結果の行を外す | テスト実行 | ✅ done | — | — |
| D-005::spec_review | D-005 | viewer render-practice-today.ts: 結果の列・結果の行を外す | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS（Critical/High/Medium なし。simp-w1-review.md） |
| D-005::quality_review | D-005 | viewer render-practice-today.ts: 結果の列・結果の行を外す | コード品質レビュー | ✅ done | code-review-agent代行 | PASS（Critical/High/Medium なし。simp-w1-review.md） |
| D-006::implement | D-006 | viewer render-practice.ts: 切替・通算成績を描かない | 実装 | ✅ done | — | — |
| D-006::write_test | D-006 | viewer render-practice.ts: 切替・通算成績を描かない | テスト実装 | ✅ done | — | — |
| D-006::run_test | D-006 | viewer render-practice.ts: 切替・通算成績を描かない | テスト実行 | ✅ done | — | — |
| D-006::spec_review | D-006 | viewer render-practice.ts: 切替・通算成績を描かない | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS（Critical/High/Medium なし。simp-w2-review.md） |
| D-006::quality_review | D-006 | viewer render-practice.ts: 切替・通算成績を描かない | コード品質レビュー | ✅ done | code-review-agent代行 | PASS（Critical/High/Medium なし。simp-w2-review.md） |
| D-007::implement | D-007 | viewer render-app.ts: renderPracticeMain の呼び出し | 実装 | ✅ done | micro-impl-agent | renderPracticeMain(practice) に変更（route を渡さない） |
| D-007::write_test | D-007 | viewer render-app.ts: renderPracticeMain の呼び出し | テスト実装 | ✅ done | micro-impl-agent | render-app 試験を更新（#/total でも今日・切替/通算なし）。viewer handlers 試験に #/total の期待は無く変更なし |
| D-007::run_test | D-007 | viewer render-app.ts: renderPracticeMain の呼び出し | テスト実行 | ✅ done | micro-impl-agent | viewer 配下 20ファイル 444件パス（render-app 含む） |
| D-007::spec_review | D-007 | viewer render-app.ts: renderPracticeMain の呼び出し | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS（Critical/High/Medium なし。simp-w4-review.md） |
| D-007::quality_review | D-007 | viewer render-app.ts: renderPracticeMain の呼び出し | コード品質レビュー | ✅ done | code-review-agent代行 | PASS（Critical/High/Medium なし。simp-w4-review.md） |
| D-008-1::implement | D-008-1 | handler-practice-settings.ts: openMemberSettings（親 D-008） | 実装 | ✅ done | — | — |
| D-008-1::write_test | D-008-1 | handler-practice-settings.ts: openMemberSettings（親 D-008） | テスト実装 | ✅ done | — | — |
| D-008-1::run_test | D-008-1 | handler-practice-settings.ts: openMemberSettings（親 D-008） | テスト実行 | ✅ done | — | — |
| D-008-1::spec_review | D-008-1 | handler-practice-settings.ts: openMemberSettings（親 D-008） | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS（Critical/High/Medium なし。simp-w1-review.md） |
| D-008-1::quality_review | D-008-1 | handler-practice-settings.ts: openMemberSettings（親 D-008） | コード品質レビュー | ✅ done | code-review-agent代行 | PASS（Critical/High/Medium なし。simp-w1-review.md） |
| D-008-2::implement | D-008-2 | handler-practice-settings.ts: closeMemberSettings（親 D-008） | 実装 | ✅ done | — | — |
| D-008-2::write_test | D-008-2 | handler-practice-settings.ts: closeMemberSettings（親 D-008） | テスト実装 | ✅ done | — | — |
| D-008-2::run_test | D-008-2 | handler-practice-settings.ts: closeMemberSettings（親 D-008） | テスト実行 | ✅ done | — | — |
| D-008-2::spec_review | D-008-2 | handler-practice-settings.ts: closeMemberSettings（親 D-008） | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS（Critical/High/Medium なし。simp-w1-review.md） |
| D-008-2::quality_review | D-008-2 | handler-practice-settings.ts: closeMemberSettings（親 D-008） | コード品質レビュー | ✅ done | code-review-agent代行 | PASS（Critical/High/Medium なし。simp-w1-review.md） |
| D-009::implement | D-009 | handler-practice-roster.ts: startEditMember | 実装 | ✅ done | — | — |
| D-009::write_test | D-009 | handler-practice-roster.ts: startEditMember | テスト実装 | ✅ done | — | — |
| D-009::run_test | D-009 | handler-practice-roster.ts: startEditMember | テスト実行 | ✅ done | — | — |
| D-009::spec_review | D-009 | handler-practice-roster.ts: startEditMember | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS（Critical/High/Medium なし。simp-w2-review.md） |
| D-009::quality_review | D-009 | handler-practice-roster.ts: startEditMember | コード品質レビュー | ✅ done | code-review-agent代行 | PASS（Critical/High/Medium なし。simp-w2-review.md） |
| D-010::implement | D-010 | handler-practice-play.ts: pickSwap | 実装 | ✅ done | — | — |
| D-010::write_test | D-010 | handler-practice-play.ts: pickSwap | テスト実装 | ✅ done | — | — |
| D-010::run_test | D-010 | handler-practice-play.ts: pickSwap | テスト実行 | ✅ done | — | — |
| D-010::spec_review | D-010 | handler-practice-play.ts: pickSwap | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS（Critical/High/Medium なし。simp-w2-review.md） |
| D-010::quality_review | D-010 | handler-practice-play.ts: pickSwap | コード品質レビュー | ✅ done | code-review-agent代行 | PASS（Critical/High/Medium なし。simp-w2-review.md） |
| D-011::implement | D-011 | render-practice-member-setting.ts: 見出しを出さない | 実装 | ✅ done | — | — |
| D-011::write_test | D-011 | render-practice-member-setting.ts: 見出しを出さない | テスト実装 | ✅ done | — | — |
| D-011::run_test | D-011 | render-practice-member-setting.ts: 見出しを出さない | テスト実行 | ✅ done | — | — |
| D-011::spec_review | D-011 | render-practice-member-setting.ts: 見出しを出さない | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS（Critical/High/Medium なし。simp-w2-review.md） |
| D-011::quality_review | D-011 | render-practice-member-setting.ts: 見出しを出さない | コード品質レビュー | ✅ done | code-review-agent代行 | PASS（Critical/High/Medium なし。simp-w2-review.md） |
| D-012::implement | D-012 | render-practice-round.ts: 組み合わせだけ・名前をボタンに | 実装 | ✅ done | — | — |
| D-012::write_test | D-012 | render-practice-round.ts: 組み合わせだけ・名前をボタンに | テスト実装 | ✅ done | — | — |
| D-012::run_test | D-012 | render-practice-round.ts: 組み合わせだけ・名前をボタンに | テスト実行 | ✅ done | — | — |
| D-012::spec_review | D-012 | render-practice-round.ts: 組み合わせだけ・名前をボタンに | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS（Critical/High/Medium なし。simp-w2-review.md） |
| D-012::quality_review | D-012 | render-practice-round.ts: 組み合わせだけ・名前をボタンに | コード品質レビュー | ✅ done | code-review-agent代行 | PASS（Critical/High/Medium なし。simp-w2-review.md） |
| D-013::implement | D-013 | handler-tabs.ts: EVENTS_HASH の分岐を外す | 実装 | ✅ done | — | — |
| D-013::write_test | D-013 | handler-tabs.ts: EVENTS_HASH の分岐を外す | テスト実装 | ✅ done | — | — |
| D-013::run_test | D-013 | handler-tabs.ts: EVENTS_HASH の分岐を外す | テスト実行 | ✅ done | — | — |
| D-013::spec_review | D-013 | handler-tabs.ts: EVENTS_HASH の分岐を外す | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS（Critical/High/Medium なし。simp-w3-review.md） |
| D-013::quality_review | D-013 | handler-tabs.ts: EVENTS_HASH の分岐を外す | コード品質レビュー | ✅ done | code-review-agent代行 | PASS（Critical/High/Medium なし。simp-w3-review.md） |
| D-014-1::implement | D-014-1 | render-tab-bars.ts: renderModeToggle（親 D-014） | 実装 | ✅ done | — | — |
| D-014-1::write_test | D-014-1 | render-tab-bars.ts: renderModeToggle（親 D-014） | テスト実装 | ✅ done | — | — |
| D-014-1::run_test | D-014-1 | render-tab-bars.ts: renderModeToggle（親 D-014） | テスト実行 | ✅ done | — | — |
| D-014-1::spec_review | D-014-1 | render-tab-bars.ts: renderModeToggle（親 D-014） | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS（Critical/High/Medium なし。simp-w2-review.md） |
| D-014-1::quality_review | D-014-1 | render-tab-bars.ts: renderModeToggle（親 D-014） | コード品質レビュー | ✅ done | code-review-agent代行 | PASS（Critical/High/Medium なし。simp-w2-review.md） |
| D-015::implement | D-015 | screen-memory.ts: コメント更新・記憶が成績の試験 | 実装 | ✅ done | — | — |
| D-015::write_test | D-015 | screen-memory.ts: コメント更新・記憶が成績の試験 | テスト実装 | ✅ done | — | — |
| D-015::run_test | D-015 | screen-memory.ts: コメント更新・記憶が成績の試験 | テスト実行 | ✅ done | — | — |
| D-015::spec_review | D-015 | screen-memory.ts: コメント更新・記憶が成績の試験 | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS（Critical/High/Medium なし。simp-w3-review.md） |
| D-015::quality_review | D-015 | screen-memory.ts: コメント更新・記憶が成績の試験 | コード品質レビュー | ✅ done | code-review-agent代行 | PASS（Critical/High/Medium なし。simp-w3-review.md） |
| D-016-1::implement | D-016-1 | handler-practice-modal.ts: closePracticeModal（親 D-016） | 実装 | ✅ done | — | — |
| D-016-1::write_test | D-016-1 | handler-practice-modal.ts: closePracticeModal（親 D-016） | テスト実装 | ✅ done | — | — |
| D-016-1::run_test | D-016-1 | handler-practice-modal.ts: closePracticeModal（親 D-016） | テスト実行 | ✅ done | — | — |
| D-016-1::spec_review | D-016-1 | handler-practice-modal.ts: closePracticeModal（親 D-016） | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS（Critical/High/Medium なし。simp-w3-review.md） |
| D-016-1::quality_review | D-016-1 | handler-practice-modal.ts: closePracticeModal（親 D-016） | コード品質レビュー | ✅ done | code-review-agent代行 | PASS（Critical/High/Medium なし。simp-w3-review.md） |
| D-017-1::implement | D-017-1 | render-practice-modal.ts: renderPracticeModal（親 D-017） | 実装 | ✅ done | micro-impl-agent | render-practice-modal.ts 新規（PRACTICE_MODAL_ID・renderPracticeModal） |
| D-017-1::write_test | D-017-1 | render-practice-modal.ts: renderPracticeModal（親 D-017） | テスト実装 | ✅ done | micro-impl-agent | render-practice-modal.browser.test.ts 新規 26件（構造・⚙・✐・null・48px・フォーカス） |
| D-017-1::run_test | D-017-1 | render-practice-modal.ts: renderPracticeModal（親 D-017） | テスト実行 | ✅ done | micro-impl-agent | browser 全パス（modal 26件。roster・play と合わせ 48件） |
| D-017-1::spec_review | D-017-1 | render-practice-modal.ts: renderPracticeModal（親 D-017） | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS（Critical/High/Medium なし。simp-w3-review.md） |
| D-017-1::quality_review | D-017-1 | render-practice-modal.ts: renderPracticeModal（親 D-017） | コード品質レビュー | ✅ done | code-review-agent代行 | PASS（Critical/High/Medium なし。simp-w3-review.md） |
| D-018::implement | D-018 | render-practice-roster.ts: 行の展開を廃止 | 実装 | ✅ done | micro-impl-agent | RosterRenderInput から settings 除去・行展開と renderEditRow 廃止・⚙✐に haspopup |
| D-018::write_test | D-018 | render-practice-roster.ts: 行の展開を廃止 | テスト実装 | ✅ done | micro-impl-agent | render-practice-roster.browser.test.ts を更新（展開なし・haspopup・追加フォーム順） |
| D-018::run_test | D-018 | render-practice-roster.ts: 行の展開を廃止 | テスト実行 | ✅ done | micro-impl-agent | browser 全パス |
| D-018::spec_review | D-018 | render-practice-roster.ts: 行の展開を廃止 | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS（Critical/High/Medium なし。simp-w3-review.md） |
| D-018::quality_review | D-018 | render-practice-roster.ts: 行の展開を廃止 | コード品質レビュー | ✅ done | code-review-agent代行 | PASS（Critical/High/Medium なし。simp-w3-review.md） |
| D-019::implement | D-019 | render-practice-play.ts: 入力の型 | 実装 | ✅ done | micro-impl-agent | PlayRenderInput から onScore・reducedMotion 除去・renderRoundCard へ swapFirst のみ |
| D-019::write_test | D-019 | render-practice-play.ts: 入力の型 | テスト実装 | ✅ done | micro-impl-agent | render-practice-play.browser.test.ts 新規 11件 |
| D-019::run_test | D-019 | render-practice-play.ts: 入力の型 | テスト実行 | ✅ done | micro-impl-agent | browser 全パス |
| D-019::spec_review | D-019 | render-practice-play.ts: 入力の型 | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS（Critical/High/Medium なし。simp-w3-review.md） |
| D-019::quality_review | D-019 | render-practice-play.ts: 入力の型 | コード品質レビュー | ✅ done | code-review-agent代行 | PASS（Critical/High/Medium なし。simp-w3-review.md） |
| D-020::implement | D-020 | render-practice.ts（admin）: 入力の型 | 実装 | ✅ done | micro-impl-agent | PracticeRenderInput から onScore・reducedMotion を外し renderRoster/renderPlay の新入力に |
| D-020::write_test | D-020 | render-practice.ts（admin）: 入力の型 | テスト実装 | ✅ done | micro-impl-agent | render-practice 試験を更新（入力型・試合画面に結果/操作なし・名簿に展開なし） |
| D-020::run_test | D-020 | render-practice.ts（admin）: 入力の型 | テスト実行 | ✅ done | micro-impl-agent | render-practice.browser.test.ts パス |
| D-020::spec_review | D-020 | render-practice.ts（admin）: 入力の型 | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS（Critical/High/Medium なし。simp-w4-review.md） |
| D-020::quality_review | D-020 | render-practice.ts（admin）: 入力の型 | コード品質レビュー | ✅ done | code-review-agent代行 | PASS（Critical/High/Medium なし。simp-w4-review.md） |
| D-021::implement | D-021 | handler-practice.ts: 操作の振り分け | 実装 | ✅ done | micro-impl-agent | 振り分け整理（旧4アクション削除・practice-modal-close 追加・practice-view で swapFirst 解除） |
| D-021::write_test | D-021 | handler-practice.ts: 操作の振り分け | テスト実装 | ✅ done | micro-impl-agent | handler-practice・handler-dispatch 試験を更新（トグル廃止・モーダル閉じ・削除アクション無視・standings 無視） |
| D-021::run_test | D-021 | handler-practice.ts: 操作の振り分け | テスト実行 | ✅ done | micro-impl-agent | handler-practice・handler-dispatch パス |
| D-021::spec_review | D-021 | handler-practice.ts: 操作の振り分け | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS（Critical/High/Medium なし。simp-w4-review.md） |
| D-021::quality_review | D-021 | handler-practice.ts: 操作の振り分け | コード品質レビュー | ✅ done | code-review-agent代行 | PASS（Critical/High/Medium なし。simp-w4-review.md） |
| D-022::implement | D-022 | render-admin-app.ts: ヘッダー・NoEvent | 実装 | ✅ done | micro-impl-agent | ヘッダーを3部品（チーム名・renderModeToggle・ログアウトアイコン）に。headerStatusText・showEventEntry・formatClock import 削除。NoEvent は「現在のイベントがありません」 |
| D-022::write_test | D-022 | render-admin-app.ts: ヘッダー・NoEvent | テスト実装 | ✅ done | micro-impl-agent | render-admin-app.browser.test.ts を更新（AC-043・044・047・051〜053） |
| D-022::run_test | D-022 | render-admin-app.ts: ヘッダー・NoEvent | テスト実行 | ✅ done | micro-impl-agent | render-admin-app・dom の2ファイル 162件全パス |
| D-022::spec_review | D-022 | render-admin-app.ts: ヘッダー・NoEvent | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS（Critical/High/Medium なし。simp-w4-review.md） |
| D-022::quality_review | D-022 | render-admin-app.ts: ヘッダー・NoEvent | コード品質レビュー | ✅ done | code-review-agent代行 | PASS（Critical/High/Medium なし。simp-w4-review.md） |
| D-023::implement | D-023 | render-admin-app.ts: 練習の画面・モーダルの描画・フォーカス | 実装 | ✅ done | micro-impl-agent | renderPracticeModal を root.append・showModal、モーダル本文の scrollTop を引き継ぎ、restoreFocus の第4引数を「確認ダイアログまたはモーダルが開いている」に、練習でどちらも無いとき returnFocusKey を null に |
| D-023::write_test | D-023 | render-admin-app.ts: 練習の画面・モーダルの描画・フォーカス | テスト実装 | ✅ done | micro-impl-agent | render-admin-app.browser.test.ts にモーダル describe を追加（開閉・種別・フォーカス移動・背景不可・復帰1回・スクロール保持・onScore なし） |
| D-023::run_test | D-023 | render-admin-app.ts: 練習の画面・モーダルの描画・フォーカス | テスト実行 | ✅ done | micro-impl-agent | render-admin-app.browser.test.ts 150件全パス |
| D-023::spec_review | D-023 | render-admin-app.ts: 練習の画面・モーダルの描画・フォーカス | 設計準拠レビュー | ✅ done | review-agent（代行） | PASS: H-3 どおり。Medium 以上なし |
| D-023::quality_review | D-023 | render-admin-app.ts: 練習の画面・モーダルの描画・フォーカス | コード品質レビュー | ✅ done | review-agent（代行） | PASS: showModal は毎回新しい dialog に1回のみ。復帰は1回で消費。Low 指摘のみ（simp-w5-review.md） |
| D-024::implement | D-024 | main.ts: practiceActions・commitScore の import | 実装 | ✅ done | micro-impl-agent | practiceActions を { today } のみにし commitScore の import を削除（onScore を渡さない） |
| D-024::write_test | D-024 | main.ts: practiceActions・commitScore の import | テスト実装 | ➖ skip | — | コンポジションルート。直接の試験は無く、型検査・lint・ビルドで担保する（run_test 工程で実行） |
| D-024::run_test | D-024 | main.ts: practiceActions・commitScore の import | テスト実行 | ✅ done | micro-impl-agent | typecheck: main.ts にエラーなし（残りは D-029・D-030 の試験の4件）。eslint 0 件。handler-practice-play 試験13件パス。npm run build は残りの型エラー（D-029・D-030）で未通過 |
| D-024::spec_review | D-024 | main.ts: practiceActions・commitScore の import | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS（Critical/High/Medium なし。simp-w6a-review.md） |
| D-024::quality_review | D-024 | main.ts: practiceActions・commitScore の import | コード品質レビュー | ✅ done | code-review-agent代行 | PASS（Critical/High/Medium なし。simp-w6a-review.md） |
| D-025::implement | D-025 | handlers.ts: Esc・外側タップ・選択の解除 | 実装 | ✅ done | micro-impl-agent | onCancel を PRACTICE_MODAL_ID なら closePracticeModal・それ以外は closeDialog に振り分け。onClick 先頭で dialog 自身の click を closePracticeModal へ。refresh() で route!==practice または view!==play なら swapFirst=null / fix: M-2 背景タップは押し始め（pointerdown）も dialog 自身のときだけ閉じる（判定後に戻す） |
| D-025::write_test | D-025 | handlers.ts: Esc・外側タップ・選択の解除 | テスト実装 | ✅ done | micro-impl-agent | handlers.browser.test.ts: #/events 直指定・ヘッダー判定・DLG-7 を状態設定で開く方式へ更新、練習用モーダルの Esc・cancel・背景・中身・✐3経路破棄・⚙3経路保持・swapFirst 解除を追加。handlers.integration: .top-tab を .mode-toggle-option（aria-pressed）へ、イベント管理3試験を削除 / fix_test: M-1 イベント管理3試験を handler-actions の ActionContext 経由で書き戻し（integration は CI で実行）、M-2 背景は pointerdown→click・欄で押し始めて背景で離す場合は閉じない試験を追加、Low 別名削除・試験名修正・reopen の検証強化 |
| D-025::run_test | D-025 | handlers.ts: Esc・外側タップ・選択の解除 | テスト実行 | ✅ done | micro-impl-agent | handlers.browser.test.ts 68件全パス。integration は実Supabase が必要なため未実行 / fix 後: handlers.browser.test.ts 70件全パス、typecheck・lint で integration を確認 |
| D-025::spec_review | D-025 | handlers.ts: Esc・外側タップ・選択の解除 | 設計準拠レビュー | ✅ done | design-review-agent代行 | 再レビュー PASS（Medium 以上なし）。M-1: 統合試験3件は delta-design-tests.md T-2 と一致、M-2: 押し始め条件は設計書2か所と一致。Low: 設計書にモーダルの border-top 3px の注記なし（simp-w6-review2.md） |
| D-025::quality_review | D-025 | handlers.ts: Esc・外側タップ・選択の解除 | コード品質レビュー | ✅ done | code-review-agent代行 | 再レビュー PASS（Medium 以上なし）。handlers.browser 70件パス。Low: 背景で押し始め→中身で離すと閉じる・統合試験は未実行（simp-w6-review2.md） |
| D-026::implement | D-026 | admin.css: 追加フォーム・タブバーの幅・成績の見出し | 実装 | ✅ done | micro-impl-agent | admin.css: C-1（追加フォーム gap 8px・性別 48px）・C-2（tabbar max-width 720px 中央）・C-3（caption） |
| D-026::write_test | D-026 | admin.css: 追加フォーム・タブバーの幅・成績の見出し | テスト実装 | ✅ done | micro-impl-agent | admin-layout.browser.test.ts に追加フォーム・下部タブ・見出しの試験を追加（1024/360/320px） |
| D-026::run_test | D-026 | admin.css: 追加フォーム・タブバーの幅・成績の見出し | テスト実行 | ✅ done | micro-impl-agent | 追加分 全パス。旧 scoreRow 8件は D-029 の担当範囲（.practice-score-row 廃止済み）で失敗のまま |
| D-026::spec_review | D-026 | admin.css: 追加フォーム・タブバーの幅・成績の見出し | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS（Critical/High/Medium なし。simp-w4-review.md） |
| D-026::quality_review | D-026 | admin.css: 追加フォーム・タブバーの幅・成績の見出し | コード品質レビュー | ✅ done | code-review-agent代行 | PASS（Critical/High/Medium なし。simp-w4-review.md） |
| D-027::implement | D-027 | admin.css: ヘッダーと切替 | 実装 | ✅ done | micro-impl-agent | admin.css C-4: ヘッダー（1段・高さ62px・sticky）・.team-name 省略・.mode-toggle／.mode-toggle-option（✓・focus-visible）・.header-logout。旧 .admin-header .row・.event-button・.header-button・.status-row・.top-tabs・.top-tab 系を削除 |
| D-027::write_test | D-027 | admin.css: ヘッダーと切替 | テスト実装 | ✅ done | micro-impl-agent | admin-layout.browser.test.ts にヘッダーの試験を追加（高さ・重なり・はみ出し・48px・右端・✓・省略・sticky・交流戦同一・削除セレクタ。1024/360/320px）。旧 .header-button 残存の試験は削除し、残らない試験に置換 |
| D-027::run_test | D-027 | admin.css: ヘッダーと切替 | テスト実行 | ✅ done | micro-impl-agent | 追加分 全パス（64件中56件パス）。失敗8件は旧 scoreRow（D-029 の範囲）。ヘッダー高さ実測 62px（1024/360/320px とも） |
| D-027::spec_review | D-027 | admin.css: ヘッダーと切替 | 設計準拠レビュー | ✅ done | review-agent（代行） | PASS: C-4 どおり。旧規則の残りなし・62px |
| D-027::quality_review | D-027 | admin.css: ヘッダーと切替 | コード品質レビュー | ✅ done | review-agent（代行） | PASS: 試験・文字コード問題なし。Low 指摘のみ（simp-w5-review.md） |
| D-028::implement | D-028 | admin.css: 練習用モーダル | 実装 | ✅ done | micro-impl-agent | admin.css C-5: .sheet.practice-modal（余白0・白背景・overflow hidden）・[open] flex縦・.practice-modal-body（中だけ縦スクロール）・footer・.practice-member-setting・選択中の✓ / fix: render-practice-member-setting.ts の先頭のスイッチに autofocus（初期フォーカスの修正） |
| D-028::write_test | D-028 | admin.css: 練習用モーダル | テスト実装 | ✅ done | micro-impl-agent | admin-layout.browser.test.ts にモーダル寸法の試験を追加（1024/360/320px・収まり・85%以下・本体だけスクロール・閉じる48px以上・白背景・✓・非表示・初期フォーカス） |
| D-028::run_test | D-028 | admin.css: 練習用モーダル | テスト実行 | ✅ done | micro-impl-agent | 追加分13件中12件パス。1件失敗: 「⚙で先頭の操作部品に初期フォーカス」（実際は .practice-modal-body に移る。render-practice-modal.ts 側の修正が必要でD-028の範囲外）。旧S-5の8件はD-029の範囲 / fix 後: 初期フォーカスの試験を含め admin-layout の追加分13件全パス（旧S-5の8件のみ失敗のまま） |
| D-028::spec_review | D-028 | admin.css: 練習用モーダル | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS（Medium 以上なし）。C-5・AC-011〜016 と一致、autofocus は他所へ影響なし。Low: .sheet の border-top 3px が残る（simp-w6-review2.md） |
| D-028::quality_review | D-028 | admin.css: 練習用モーダル | コード品質レビュー | ✅ done | code-review-agent代行 | PASS（Medium 以上なし）。追加13件パス・旧S-5の8件のみ失敗（D-029）。Low: 3px 枠の試験なし・design-sync-log.md が CRLF（simp-w6-review2.md） |
| D-029::implement | D-029 | admin.css: 名前ボタン・コートのカード・不要な規則の整理 | 実装 | ✅ done | micro-impl-agent | 名前ボタン・.practice-pairs・旧規則（.practice-score-row 等）の整理は admin.css に反映済み（HEAD 6f3f830 に既に含まれていたことを確認） |
| D-029::write_test | D-029 | admin.css: 名前ボタン・コートのカード・不要な規則の整理 | テスト実装 | ✅ done | micro-impl-agent | admin-layout 試験: 対戦表の名前ボタン・組み合わせの並び・削除/残すセレクタの節。mountNameButtons（新 RoundCardInput）、mountRoster は settings なし |
| D-029::run_test | D-029 | admin.css: 名前ボタン・コートのカード・不要な規則の整理 | テスト実行 | ✅ done | micro-impl-agent | admin-layout 85件全パス。typecheck 残りは D-030 の2件（practice-screens・practice-flow の onScore）。lint 0件 |
| D-029::spec_review | D-029 | admin.css: 名前ボタン・コートのカード・不要な規則の整理 | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS（Medium 以上なし。simp-w7-review.md） |
| D-029::quality_review | D-029 | admin.css: 名前ボタン・コートのカード・不要な規則の整理 | コード品質レビュー | ✅ done | code-review-agent代行 | PASS（Medium 以上なし。simp-w7-review.md） |
| D-030::implement | D-030 | 練習の結合試験の更新（試験のみ） | 実装 | ✅ done | micro-impl-agent | practice-screens（24件）・practice-flow（1件）を新仕様へ。onScore・reducedMotion を外し、名前2回タップの入れ替え・⚙/✐モーダル・成績は view=standings 直接設定。結果入力は commitScore の関数試験で残す |
| D-030::write_test | D-030 | 練習の結合試験の更新（試験のみ） | テスト実装 | ➖ skip | — | 成果物が試験コードのため、implement 工程で更新する（別のテスト実装は無い） |
| D-030::run_test | D-030 | 練習の結合試験の更新（試験のみ） | テスト実行 | ✅ done | micro-impl-agent | 2ファイル 25件全パス。全体: typecheck 0件・lint 0件・unit 149ファイル2641件・browser 82ファイル1962件 全パス |
| D-030::spec_review | D-030 | 練習の結合試験の更新（試験のみ） | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS（Medium 以上なし）。名前2回タップの入れ替え・⚙/✐モーダル・下部タブ3項目・結果入力手段なしを実画面操作で確認。成績は直接設定。Low: 待機に setTimeout 30ms（既存方式）（simp-w8-review.md） |
| D-030::quality_review | D-030 | 練習の結合試験の更新（試験のみ） | コード品質レビュー | ✅ done | code-review-agent代行 | PASS（Medium 以上なし）。4試験218件パス・UTF-8（BOMなし）・CRLF 維持・文字化けなし。Low: 成績の更新待ちが固定30ms（simp-w8-review.md） |
| D-031::implement | D-031 | テーマ・コントラストの試験の更新（試験のみ） | 実装 | ✅ done | micro-impl-agent | all-screens-theme（89件）・contrast（104件）を新仕様へ。.top-tab→.mode-toggle-option・ヘッダー3部品・練習モーダル（⚙/✐）・名前ボタン選択を追加。比の基準は変更なし |
| D-031::write_test | D-031 | テーマ・コントラストの試験の更新（試験のみ） | テスト実装 | ➖ skip | — | 成果物が試験コードのため、implement 工程で更新する（別のテスト実装は無い） |
| D-031::run_test | D-031 | テーマ・コントラストの試験の更新（試験のみ） | テスト実行 | ✅ done | micro-impl-agent | 2ファイル 193件全パス。全体: typecheck 0件・lint 0件・unit 149ファイル2641件・browser 82ファイル1962件 全パス |
| D-031::spec_review | D-031 | テーマ・コントラストの試験の更新（試験のみ） | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS（Medium 以上なし）。ヘッダー3部品・長い名前の省略・モーダル白背景・#/total で通算成績が出ないことを確認。比の基準（17.74・6.7・枠3:1）は変更なし（simp-w8-review.md） |
| D-031::quality_review | D-031 | テーマ・コントラストの試験の更新（試験のみ） | コード品質レビュー | ✅ done | code-review-agent代行 | PASS（Medium 以上なし）。追加試験は CSS の規則から値を取り出す既存方式。文字化けなし（simp-w8-review.md） |

| D-032::implement | D-032 | practice-change-factory.ts: saveRound を結果つきで送る（Step11 差し戻し） | 実装 | ✅ done | micro-impl-agent | practice-change-factory.ts の saveRound が matchArgs の結果をそのまま送る。関数コメントを更新。他の経路（replayer・sync-service・serializer）は変更不要（simp-d032-record.md） |
| D-032::write_test | D-032 | practice-change-factory.ts: saveRound を結果つきで送る（Step11 差し戻し） | テスト実装 | ✅ done | micro-impl-agent | 単体試験2件を追加。src を変えずに実行して2件失敗（score が 9/11 のはずが null）を確認（simp-d032-record.md） |
| D-032::run_test | D-032 | practice-change-factory.ts: saveRound を結果つきで送る（Step11 差し戻し） | テスト実行 | ✅ done | micro-impl-agent | 修正後 7件パス。全体: typecheck 0件・lint 0件・npm test 149ファイル2643件・npm run test:browser 82ファイル1962件 全パス |
| D-032::spec_review | D-032 | practice-change-factory.ts: saveRound を結果つきで送る（Step11 差し戻し） | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS（simp-d032-review.md） |
| D-032::quality_review | D-032 | practice-change-factory.ts: saveRound を結果つきで送る（Step11 差し戻し） | コード品質レビュー | ✅ done | code-review-agent代行 | PASS（simp-d032-review.md） |
## 非プログラム成果物タスク

なし（すべてのタスクが src／tests のコードまたは CSS。CSS も実ブラウザの寸法の試験で検証するため、プログラムコードタスクとして扱う）。
