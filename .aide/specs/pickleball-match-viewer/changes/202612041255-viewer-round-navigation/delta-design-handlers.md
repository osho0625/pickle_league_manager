# 差分設計: 操作ハンドラ・画面状態・起動処理（handlers.ts・main.ts）

> メインファイル: [delta-design.md](./delta-design.md) の「修正対象の差分設計」より分割。対象: `src/presentation/viewer/handlers.ts`（`bindHandlers`・`ViewerUiState`）・`src/presentation/viewer/main.ts`。描画は delta-design-round-screen.md、基準・固定表示の判断は delta-design-navigation-logic.md を参照。

## 変更対象1: `ViewerUiState`（handlers.ts）

### before
```ts
export interface ViewerUiState {
  pickerOpen: boolean;
  saveFailed: boolean;
  loadingSlow: boolean;
  userScrolled: boolean;                      // 手動スクロールしたか
  firstRender: boolean;                       // V-ALL を開いた直後か
  lastCurrentRound: number | null;            // 前回描画時の現在ラウンド
  allScroll: { top: number; left: number };   // 領域のスクロール位置
}
```
### after
```ts
export interface ViewerUiState {
  pickerOpen: boolean;
  saveFailed: boolean;
  loadingSlow: boolean;
  /** 画面ごとの固定表示のラウンド。null は固定なし（基準のラウンドに追従）。端末の画面内だけの状態で、保存しない。 */
  pinned: PinnedRounds;          // import type { PinnedRounds } from '@/application/viewer/round-navigation'
}
```
### 変更理由
自動スクロール・手動スクロール判定・領域スクロールの廃止で、4フィールドが不要になる。代わりに「どのラウンドを固定して見ているか」だけを持つ。`PinnedRounds` は画面（`home`・`round`）ごとの値で、他のタブへ移ったときに両方を解除するので、同時に2つが固定されることは無いが、approach.md の方針（画面ごとに持つ）に従い、画面IDで引ける形にする（`ViewerRoute` と同じキー）。
### 影響（同時に直すもの。型エラーになる）
- `main.ts`（`ui` の初期値）、`handlers.ts`（本ファイル）。
- `tests/presentation/viewer/handlers.browser.test.ts`（`newUi`）と `handlers.integration.browser.test.ts`（`ui` のリテラル）。
- `ViewerUiState` を参照する試験の記述: `ui.userScrolled`・`ui.firstRender`・`ui.lastCurrentRound`・`ui.allScroll` を読む・書く試験は削除または書き換える（delta-design-tests.md）。

## 変更対象2: `bindHandlers`（handlers.ts）

### before（処理の構成）
クリックの委譲（`open-picker`・`close-picker`・`pick-name`・`reload`・`scroll-current`）、`cancel`（Escape）、`wheel`・`touchmove`・`keydown`（`userScrolled` を立てる）、`scroll`（領域のスクロール位置の記録と「現在ラウンドへ移動」ボタンの更新）、`hashchange`（`firstRender`・`userScrolled`・`allScroll` の初期化）、`refresh`（`rerender`→領域スクロール位置の復元→`applyAutoScroll`→ボタンの更新）。公開: `scrollToCurrentRound`。
### after

| 処理 | 内容 |
|---|---|
| クリックの委譲 | `data-action` が `open-picker`・`close-picker`・`pick-name`・`reload`（変更なし）、`show-round`（新設）。`scroll-current` は削除 |
| `show-round`（新設） | 押された要素の `data-round`・`data-pin` を検査する。`data-round` が1以上の整数でない、`data-pin` が空でも1以上の整数でもない、`data-pin` が整数なのに `data-round` と違う場合は何もしない（画面の属性が書き換えられても状態が壊れない）。有効なら、今の画面（`parseHash(location.hash)`）の固定表示を `data-pin`（空なら null）にする: `ui.pinned = { ...ui.pinned, [route]: pin }`。そのあと `refresh()` |
| `pick-name`（追記） | 従来の処理（名簿に無い名前は無視・選択・保存・シートを閉じる）に加え、成功時に自分の試合の固定表示を解除する: `ui.pinned = { ...ui.pinned, home: null }`（AC-021） |
| `hashchange`（変更） | `ui.pinned = NO_PINNED_ROUNDS`（画面をまたいで固定表示を持ち越さない。AC-016）→ `refresh()` |
| `refresh`（変更） | `syncLoadingTimer()` → **`settlePins()`** → `ctx.rerender()`。領域スクロールの復元・自動スクロール・ボタン更新は削除 |
| `settlePins`（新設・内部） | 取得済みのスナップショットがあるとき `ui.pinned = ctx.query.settlePins(snapshot, ctx.selection.current(), ui.pinned)`。固定表示が基準と同じになった（運営が現在ラウンドを進めて追いついた）・範囲外になった・名前が試合表に無くなったときに解除する。無ければ何もしない |
| `cancel`（Escape）・読み込み中タイマー・購読 | 変更なし |
| 削除するもの | `wheel`・`touchmove`・`keydown`・`scroll` のリスナーと、`onUserScroll`・`onKeyDown`・`onRegionScroll`、`applyAutoScroll`・`updateMoveButton`・`restoreRegionScroll`・`headerHeight`、定数 `CURRENT_ROUND_SELECTOR`・`SCROLL_REGION_SELECTOR`・`SCROLL_KEYS`、公開関数 `scrollToCurrentRound`。`decideAutoScroll` の import |
| 解除関数（`Unbind`） | 登録した `click`・`cancel`・`hashchange` と購読・タイマーだけを解除する |

### 追従と固定表示の動作（確認表）
| 状況 | 動作 | AC |
|---|---|---|
| 固定なし（`pinned.<画面> = null`）で、運営が現在ラウンドを進めた | 基準が変わり、表示も新しい基準に変わる | AC-015・026 |
| 固定あり（基準以外）で、運営が進めた | 固定のラウンドを表示し続ける。戻るを押すと新しい基準へ | AC-014・025 |
| 固定あり（基準以外）で、運営が進めて基準が固定ラウンドと同じになった | `settlePins` が固定を解除し、以後は追従する（戻るは消える） | AC-015 |
| ← → で移った先が基準 | `data-pin` が空なので固定は解除される | AC-013 |
| 他のタブへ移って戻る・再読み込み | `hashchange` で解除／再読み込みは状態が消える | AC-016 |
| 名前を選び直す | 自分の試合の固定を解除 | AC-021 |
| 試合表のラウンド数が減って固定ラウンドが範囲外 | `resolveRoundNavigation` が端に丸め、`settlePins` が基準と同じなら解除 | （範囲外の安全側） |

### 変更理由
UR-037・UR-038。`settlePins` をハンドラの `refresh` に置くのは、固定の更新が「同期の更新」と「操作」の両方で起こるため。`ViewerHomeQuery` が基準を決めるので、ハンドラは結果の保存だけを行い、ルールを持たない。
### 後方互換
`bindHandlers(ctx)` のシグネチャ（`HandlerContext`）は変更しない（`ui` の型が変わるだけ）。`scrollToCurrentRound` の export は削除（呼び出し元は `handlers.ts` と `handlers.browser.test.ts` だけ。Grep で確認）。
### キーボード・フォーカス
ボタンは `<button>` で、Tab・Enter・Space で押せる。再描画後のフォーカスは `render-app.ts` の `restoreFocus`（`id` で復元）に任せる。端のボタンは `aria-disabled="true"`（`disabled` 属性は使わない）で `data-action` を持たないため、押下・Enter では何も起きず、押した結果端に着いてもフォーカスは外れない（D-N11）。

## 変更対象3: `main.ts`

### before
```ts
const ui: ViewerUiState = { pickerOpen: false, saveFailed: false, loadingSlow: false, userScrolled: false, firstRender: true, lastCurrentRound: null, allScroll: { top: 0, left: 0 } };
const rerender = (): void => renderApp(root, syncService.model(), { query, selection, route: parseHash(window.location.hash), pickerOpen: ui.pickerOpen, saveFailed: ui.saveFailed, loadingSlow: ui.loadingSlow });
```
### after
```ts
const ui: ViewerUiState = { pickerOpen: false, saveFailed: false, loadingSlow: false, pinned: NO_PINNED_ROUNDS };
const rerender = (): void => renderApp(root, syncService.model(), { query, selection, route: parseHash(window.location.hash), pickerOpen: ui.pickerOpen, saveFailed: ui.saveFailed, loadingSlow: ui.loadingSlow, pinned: ui.pinned });
```
### 変更理由
`ViewerUiState`・`RenderDeps` の形の変更への追従だけ。具象クラスの組み立て（同期・選択・`ViewerHomeQuery`）は変更しない。

## 試験の観点（この分割の範囲。詳細は delta-design-tests.md）
- `bindHandlers`（実ブラウザ・実 localStorage・接続不能ホスト。既存方針）: `show-round` のクリックで `ui.pinned` が更新される（固定あり／基準へ戻る＝null）、不正な属性は無視、`pick-name` 成功で home の固定が解除、`hashchange` で両方解除、`refresh` が `settlePins` を呼ぶ（固定＝基準なら null に変わる。取得済みスナップショットが必要なため統合試験）、`scroll-current` と手動スクロールの試験は削除。
- 統合試験（試験用 Supabase の実 Realtime）: 運営が現在ラウンドを進めたとき、固定なしの画面が追従し、固定ありの画面は動かないこと（AC-014・015・025・026）。
