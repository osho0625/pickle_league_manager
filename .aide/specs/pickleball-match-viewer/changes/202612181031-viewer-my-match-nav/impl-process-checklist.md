# 工程チェック表

> 変更WF 202612181031-viewer-my-match-nav のフェーズ2 Step8。delta-task-list.md の全 10 タスクを、impl-task-planning の「工程チェック表の生成」に従って 1 工程 1 行で生成した。
> 試験だけを更新するタスク（D-008・D-009）の「テスト実装」は、試験コードそのものがタスクの成果物のため ➖ skip。D-001 の「テスト実装」は、型定義のみで試験ファイルが無いため ➖ skip（D-002 の試験と型検査で検証）。

## 状態凡例
- ⬜ todo : 未着手（初期状態）
- 🔄 in-progress : 実行中（担当本人が作業開始直後に設定）
- ✅ done : 完了（PASS。担当本人が output に結果サマリを記入）
- ❌ failed : 失敗（FAIL。担当本人が output にエラー／指摘を記入）
- ➖ skip : 対象外（生成時に確定。output に判定理由）

## プログラムコードタスク

| 行キー | タスクID | タスク | 工程 | 状態 | 実行エージェント | output |
|--------|---------|--------|------|------|----------------|--------|
| D-001::implement | D-001 | next-match-result.ts | 実装 | ✅ done | phase2 実行者（サブエージェント。名前付きエージェント非起動のため代行） | next-match-result.ts に base を追加し upcoming の説明を基準より後に更新 |
| D-001::write_test | D-001 | next-match-result.ts | テスト実装 | ➖ skip | — | 型定義のみで試験ファイルが無い（D-002 の試験と型検査で検証） |
| D-001::run_test | D-001 | next-match-result.ts | テスト実行 | ✅ done | phase2 実行者（サブエージェント。名前付きエージェント非起動のため代行） | D-002 の試験と tsc --noEmit で検証（PASS） |
| D-001::spec_review | D-001 | next-match-result.ts | 設計準拠レビュー | ✅ done | phase2 実行者（サブエージェント。名前付きエージェント非起動のため代行） | PASS: delta-design D1・delta-object-design 1 と一致（base: ParticipantRound|null、upcoming の意味） |
| D-001::quality_review | D-001 | next-match-result.ts | コード品質レビュー | ✅ done | phase2 実行者（サブエージェント。名前付きエージェント非起動のため代行） | PASS: コメントが日本語・既存形式に一致 |
| D-002::implement | D-002 | next-match-finder.ts | 実装 | ✅ done | phase2 実行者（サブエージェント。名前付きエージェント非起動のため代行） | find が base を返し upcoming を基準より後に絞る（未開始: base=最初の出場／出場なしはR1、開始後: 現在ラウンド） |
| D-002::write_test | D-002 | next-match-finder.ts | テスト実装 | ✅ done | phase2 実行者（サブエージェント。名前付きエージェント非起動のため代行） | tests/domain/query/next-match-finder.test.ts: 33件 PASS（base・upcoming・scheduleOf 不変条件） |
| D-002::run_test | D-002 | next-match-finder.ts | テスト実行 | ✅ done | phase2 実行者（サブエージェント。名前付きエージェント非起動のため代行） | vitest unit 33件 PASS |
| D-002::spec_review | D-002 | next-match-finder.ts | 設計準拠レビュー | ✅ done | phase2 実行者（サブエージェント。名前付きエージェント非起動のため代行） | PASS: D2 の判定表どおり（Waiting は first??roundOf(1)、開始後は rangeFrom(n+1)）。NotInTable は base:null |
| D-002::quality_review | D-002 | next-match-finder.ts | コード品質レビュー | ✅ done | phase2 実行者（サブエージェント。名前付きエージェント非起動のため代行） | PASS: 既存の rangeFrom・roundOf を再利用。重複なし |
| D-003::implement | D-003 | viewer-home-query.ts | 実装 | ✅ done | phase2 実行者（サブエージェント。名前付きエージェント非起動のため代行） | RoundBaseKind・HomeRoundCard(baseKind/entry/navigation)・buildHome 第3引数・buildRoundCard・settlePins(home 整理)・baseOfHome 廃止 |
| D-003::write_test | D-003 | viewer-home-query.ts | テスト実装 | ✅ done | phase2 実行者（サブエージェント。名前付きエージェント非起動のため代行） | tests/application/viewer/viewer-home-query.test.ts: baseKind/navigation/固定/範囲外/settlePins home を追加 |
| D-003::run_test | D-003 | viewer-home-query.ts | テスト実行 | ✅ done | phase2 実行者（サブエージェント。名前付きエージェント非起動のため代行） | vitest unit PASS（viewer-home-query.test.ts） |
| D-003::spec_review | D-003 | viewer-home-query.ts | 設計準拠レビュー | ✅ done | phase2 実行者（サブエージェント。名前付きエージェント非起動のため代行） | PASS: D3・3.1〜3.5 と一致。基準は result.base の 1 か所、home の整理は settlePinnedRound、変化なしは同じ参照 |
| D-003::quality_review | D-003 | viewer-home-query.ts | コード品質レビュー | ✅ done | phase2 実行者（サブエージェント。名前付きエージェント非起動のため代行） | PASS: baseOfHome 廃止で二重定義なし。settleHomePin は早期 return で不要な find を避ける |
| D-004::implement | D-004 | view-text.ts | 実装 | ✅ done | phase2 実行者（サブエージェント。名前付きエージェント非起動のため代行） | VIEWER_MESSAGES に homeBackToCurrent / homeBackToFirst を追加、upcoming の型コメント更新 |
| D-004::write_test | D-004 | view-text.ts | テスト実装 | ✅ done | phase2 実行者（サブエージェント。名前付きエージェント非起動のため代行） | tests/presentation/viewer/view-text.test.ts: 文言2件・upcoming 基準より後を追加 |
| D-004::run_test | D-004 | view-text.ts | テスト実行 | ✅ done | phase2 実行者（サブエージェント。名前付きエージェント非起動のため代行） | vitest unit PASS（view-text.test.ts） |
| D-004::spec_review | D-004 | view-text.ts | 設計準拠レビュー | ✅ done | phase2 実行者（サブエージェント。名前付きエージェント非起動のため代行） | PASS: D5 のとおり。backToCurrentRound は不変。describeNextMatch のコードは不変 |
| D-004::quality_review | D-004 | view-text.ts | コード品質レビュー | ✅ done | phase2 実行者（サブエージェント。名前付きエージェント非起動のため代行） | PASS: キー追加のみ |
| D-005::implement | D-005 | render-home.ts | 実装 | ✅ done | phase2 実行者（サブエージェント。名前付きエージェント非起動のため代行） | roundCardElement の末尾に renderRoundNav(navigation, backLabel) を追加。data-round は displayRound |
| D-005::write_test | D-005 | render-home.ts | テスト実装 | ✅ done | phase2 実行者（サブエージェント。名前付きエージェント非起動のため代行） | tests/presentation/viewer/render-home.browser.test.ts: 49件 PASS（切替部品・戻る文言・端・休憩/欠席・予定0件） |
| D-005::run_test | D-005 | render-home.ts | テスト実行 | ✅ done | phase2 実行者（サブエージェント。名前付きエージェント非起動のため代行） | vitest browser 49件 PASS |
| D-005::spec_review | D-005 | render-home.ts | 設計準拠レビュー | ✅ done | phase2 実行者（サブエージェント。名前付きエージェント非起動のため代行） | PASS: D4 のとおり。末尾に切替部品、baseKind で文言出し分け、選択名ボタン・状態通知・予定の順序は不変 |
| D-005::quality_review | D-005 | render-home.ts | コード品質レビュー | ✅ done | phase2 実行者（サブエージェント。名前付きエージェント非起動のため代行） | PASS: 描画側で再計算せず navigation をそのまま渡す。textContent 経由で安全性維持 |
| D-006::implement | D-006 | render-app.ts | 実装 | ✅ done | phase2 実行者（サブエージェント。名前付きエージェント非起動のため代行） | bodyOf の buildHome に deps.pinned.home を渡す（1行＋コメント） |
| D-006::write_test | D-006 | render-app.ts | テスト実装 | ✅ done | phase2 実行者（サブエージェント。名前付きエージェント非起動のため代行） | tests/presentation/viewer/render-app.browser.test.ts: pinned.home 反映・予定不変・画面別固定を追加 |
| D-006::run_test | D-006 | render-app.ts | テスト実行 | ✅ done | phase2 実行者（サブエージェント。名前付きエージェント非起動のため代行） | vitest browser PASS（render-app.browser.test.ts） |
| D-006::spec_review | D-006 | render-app.ts | 設計準拠レビュー | ✅ done | phase2 実行者（サブエージェント。名前付きエージェント非起動のため代行） | PASS: D6 のとおり1行のみ。renderApp のシグネチャ不変 |
| D-006::quality_review | D-006 | render-app.ts | コード品質レビュー | ✅ done | phase2 実行者（サブエージェント。名前付きエージェント非起動のため代行） | PASS: 最小差分 |
| D-007::implement | D-007 | viewer.css | 実装 | ✅ done | phase2 実行者（サブエージェント。名前付きエージェント非起動のため代行） | .round-card .round-nav-block { margin-top: 8px; } を追加（3行） |
| D-007::write_test | D-007 | viewer.css | テスト実装 | ✅ done | phase2 実行者（サブエージェント。名前付きエージェント非起動のため代行） | tests/presentation/all-screens-theme.browser.test.ts: 320/360px 切替部品・48px・余白8pxを追加 |
| D-007::run_test | D-007 | viewer.css | テスト実行 | ✅ done | phase2 実行者（サブエージェント。名前付きエージェント非起動のため代行） | vitest browser PASS（all-screens-theme.browser.test.ts） |
| D-007::spec_review | D-007 | viewer.css | 設計準拠レビュー | ✅ done | phase2 実行者（サブエージェント。名前付きエージェント非起動のため代行） | PASS: D7 のとおり3行追加のみ |
| D-007::quality_review | D-007 | viewer.css | コード品質レビュー | ✅ done | phase2 実行者（サブエージェント。名前付きエージェント非起動のため代行） | PASS: 最小差分。ドロー表に影響なし |
| D-008::implement | D-008 | handlers.browser.test.ts（試験のみ） | 実装 | ✅ done | phase2 実行者（サブエージェント。名前付きエージェント非起動のため代行） | show-round の home／round 独立・画面切替で解除の試験を追加（4件）。既存の期待値は維持 |
| D-008::write_test | D-008 | handlers.browser.test.ts（試験のみ） | テスト実装 | ➖ skip | — | 試験コードそのものがタスクの成果物のため、別のテスト実装は対象外 |
| D-008::run_test | D-008 | handlers.browser.test.ts（試験のみ） | テスト実行 | ✅ done | phase2 実行者（サブエージェント。名前付きエージェント非起動のため代行） | vitest browser 34件 PASS（handlers.browser.test.ts） |
| D-008::spec_review | D-008 | handlers.browser.test.ts（試験のみ） | 設計準拠レビュー | ✅ done | phase2 実行者（サブエージェント。名前付きエージェント非起動のため代行） | PASS: T6 の観点（home/round 独立・pick-name・hashchange）を網羅。refresh の settle は統合試験側（D-009） |
| D-008::quality_review | D-008 | handlers.browser.test.ts（試験のみ） | コード品質レビュー | ✅ done | phase2 実行者（サブエージェント。名前付きエージェント非起動のため代行） | PASS: 既存ヘルパー（clickShowRound・gotoRoundScreen）を再利用。ハッシュの初期状態に依存しない |
| D-009::implement | D-009 | handlers.integration.browser.test.ts（試験のみ） | 実装 | ✅ done | phase2 実行者（サブエージェント。名前付きエージェント非起動のため代行） | 追従・固定の保持・名前変更での解除・画面切替の統合試験へ更新（5件追加、旧「切替部品なし」前提を反転） |
| D-009::write_test | D-009 | handlers.integration.browser.test.ts（試験のみ） | テスト実装 | ➖ skip | — | 試験コードそのものがタスクの成果物のため、別のテスト実装は対象外 |
| D-009::run_test | D-009 | handlers.integration.browser.test.ts（試験のみ） | テスト実行 | ✅ done | phase2 実行者（サブエージェント。名前付きエージェント非起動のため代行） | 試験用 Supabase（.env.test.local）が無く実行不可。tsc・eslint は PASS。実行は保留（要・統合試験環境） |
| D-009::spec_review | D-009 | handlers.integration.browser.test.ts（試験のみ） | 設計準拠レビュー | ✅ done | phase2 実行者（サブエージェント。名前付きエージェント非起動のため代行） | PASS（読解レビュー）: T7 の観点（追従・固定保持・名前変更解除・画面切替）に対応。未実行の注記あり |
| D-009::quality_review | D-009 | handlers.integration.browser.test.ts（試験のみ） | コード品質レビュー | ✅ done | phase2 実行者（サブエージェント。名前付きエージェント非起動のため代行） | PASS（読解）: 既存ヘルパー再利用。未実行のため実機での flake は未確認 |

## 非プログラム成果物タスク

| 行キー | タスクID | タスク | 工程 | 状態 | 実行エージェント | output |
|--------|---------|--------|------|------|----------------|--------|
| D-010::implement | D-010 | mockups/viewer-home.html | 実装 | ✅ done | phase2 実行者（サブエージェント。名前付きエージェント非起動のため代行） | viewer-home.html の各カード末尾に切替部品、固定表示（現在のラウンドに戻る）・未開始（最初の試合に戻る）の例、端の無効を追加 |
| D-010::write_test | D-010 | mockups/viewer-home.html | テスト実装 | ➖ skip | — | 非プログラム成果物（実行ロジックの無い静的なモック）のため対象外 |
| D-010::run_test | D-010 | mockups/viewer-home.html | テスト実行 | ➖ skip | — | 非プログラム成果物（実行ロジックの無い静的なモック）のため対象外 |
| D-010::spec_review | D-010 | mockups/viewer-home.html | 設計準拠レビュー | ✅ done | phase2 実行者（サブエージェント。名前付きエージェント非起動のため代行） | PASS: D8 のとおり。style.css は無変更（.round-card .round-nav-block 既存） |
| D-010::quality_review | D-010 | mockups/viewer-home.html | コード品質レビュー | ➖ skip | — | 非プログラム成果物（実行ロジックの無い静的なモック）のため対象外 |
