# 設計同期の記録（Step10 実装中。差分設計側）

> design-sync (aide-powers skill) の Phase 4「ワークフロー実装中は作業中の設計書（差分設計書）側に記録する」に従う。既存設計書（gui-design.md・object-design-*.md ほか）は変更していない（Step12 の doc-sync が反映する）。
> 記録は実装中に増える。W1〜W4 の時点（2026-12-04）の分。

## SYNC-1: `describeRoundEntry` の戻り値の型を名前付きにした

- 起因: D-005 実装（view-text.ts）。
- 分類: 軽微（1ファイル内）。
- before（delta-design-round-screen.md 変更対象2）: `describeRoundEntry(entry, messages = VIEWER_MESSAGES): { lines: MatchLines; badgeText: string | null }`（無名の型）。
- after（実装）: 同じ形の名前付き型 `RoundEntryDescription`（`export interface`）を `view-text.ts` に追加し、関数の戻り値に使う。フィールド・振る舞いは同じ。
- 理由: `render-home.ts` が戻り値を分割代入で受けるだけで、型名は要らないが、公開関数の戻り値の型を無名にすると docstring と型の対応が読みにくいため。既存の `FailureDescription`・`NextMatchDescription` と同じ流儀。
- 影響タスク: なし（呼び出し元の D-008 は構造的に同じ型を受ける）。ユーザー承認: 軽微な型の命名のため事後報告（最終報告に記載）。

## SYNC-2: `contentScreen` から画面ごとの本文を作る補助 `bodyOf` を切り出した

- 起因: D-009 実装（render-app.ts）。
- 分類: 軽微。
- before（delta-design-round-screen.md 変更対象3）: `contentScreen` 内で `route` により `buildHome`／`buildRound` と `renderHome`／`renderRound` を分岐する。
- after（実装）: 同じ分岐を非公開の `bodyOf(snapshot, selected, deps)`（`{ info: HeaderInfo; body: HTMLElement }` を返す）に切り出し、`contentScreen` から呼ぶ。公開インターフェース（`renderApp`・`RenderDeps`）は設計どおり。
- 理由: `home` の `HomeView` と `round` の `RoundView` を1つの変数に入れると `'selection' in view` の型判別が要り、分岐を関数に分けたほうが型が素直になる（旧実装の判別をやめるため）。
- 影響タスク: なし。

## SYNC-3: `card()` のオプション名

- 起因: D-008 実装（render-home.ts）。
- 分類: 軽微。
- 設計は「追加のクラス名と属性（`data-round`）を受けられるよう、オプションを足す」。実装は `CardOptions`（`accent`・`badge`・`className`・`round`）。`round` は `data-round` に `String(round)` を入れる。設計と矛盾しない（名前の具体化のみ）。

## SYNC-4: 無効ボタンの表現（approach.md との整合）

- 起因: D-006 実装。
- approach.md 5章「無効状態は `disabled` で示す」と差分設計「`aria-disabled`（`disabled` 属性を使わない）」が食い違っていた。差分設計を正とする（理由: フォーカスが外れない。delta-design.md 懸念事項 #8）。approach.md の末尾に注記を追記した。実装・試験は `aria-disabled` で一貫している。

## 備考（設計との差分ではないが記録するもの）

- `view-text.ts` は 214 行（変更前 209 行）。200行を超えるのは既存の状態（文言の一覧表）で、今回の追加分は +5行。分割は設計に無く、分割すると文言の所在が分かれて可読性が下がるため、そのままにした。
- W4 時点で `npm run typecheck`・`npm run test:browser` に失敗が残る。担当タスクで解消する（impl-process-checklist.md と fs-change-phase2-report.txt に記載）。

## W5〜W7 の追記（2026-12-04）

### SYNC-5: handlers.ts の補助関数と戻り値

- 起因: D-010 実装（handlers.ts）。分類: 軽微。
- before（delta-design-handlers.md 変更対象②）: `show-round` と `pick-name` の処理を表で示す。補助関数の分割は規定していない。
- after（実装）: 非公開関数 `showRound(ctx, element): boolean`（`data-round` は1以上の整数、`data-pin` は空か `data-round` と同じ値を検査し、今の画面のキーだけを更新）を追加し、`pickName` の戻り値を `void` から `boolean`（名前を選べたか）に変える。「名前を選べたときだけ `ui.pinned.home` を解除する」「不正な属性は再描画もしない」を表現するため。公開インターフェース（`bindHandlers`・`ViewerUiState`・`HandlerContext`・`Unbind`）は設計どおり。
- 影響タスク: なし。

### 備考

- `handlers.integration.browser.test.ts`（D-019）の統合試験は、設計の試験観点と同じだが、ラウンドカードの試験で「中村」を選び直す例を使う。試験用データ（標準の試合表）の依存であり、設計との差ではない。
- W5〜W7 での設計との乖離は SYNC-5 のみ。既存設計書は変更していない。
