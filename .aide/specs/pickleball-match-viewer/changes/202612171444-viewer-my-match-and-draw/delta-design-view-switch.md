# 差分設計: 2 画面の切替（render-view-switch.ts の新設と render-app.ts への差し込み）

> メインファイル: [delta-design.md](./delta-design.md) の「新規追加の設計」「修正対象の差分設計」より分割
> 対象: `src/presentation/viewer/render-view-switch.ts`（新規。D-004）、`src/presentation/viewer/render-app.ts`（D-006）。根拠: delta-gui-design.md の 1（2.1）。

## 新規追加1: `render-view-switch.ts`

### 設計
```ts
import { h } from '@/presentation/viewer/dom';
import type { ViewerRoute } from '@/presentation/viewer/routing';
import { VIEWER_MESSAGES as M } from '@/presentation/viewer/view-text';

/** 切替の1項目。`route` が現在の画面と等しい項目が選択状態になる。 */
export interface ViewSwitchItem {
  readonly route: ViewerRoute;
  /** リンク先のハッシュ（例: `#/round`）。 */
  readonly hash: string;
  readonly label: string;
}

/** 交流戦の2画面。左から「自分の試合」「ドロー表」。別の画面を足すときはここに項目を追加する。 */
export const MATCH_VIEW_ITEMS: readonly ViewSwitchItem[] = [
  { route: 'home', hash: '#/', label: M.viewHome },
  { route: 'round', hash: '#/round', label: M.viewDraw },
];

/**
 * 画面の切替（`<nav>`）を作る。各項目は `<a href>` のリンクで、現在の画面の項目に `aria-current="page"` を付ける（他の項目には付けない）。
 * 画面は URL のハッシュで決まるため、ここでは状態を持たない。
 * @param items 切替の項目（左から並べる順）
 * @param current 現在の画面
 * @returns `<nav class="view-switch" aria-label="表示の切り替え">`（DOMへは挿入しない）
 */
export function renderViewSwitch(items: readonly ViewSwitchItem[], current: ViewerRoute): HTMLElement
```
処理概要: 各項目で `h('a', { class: 'view-switch-item', text: item.label, attrs: { href: item.hash, ...(item.route === current ? { 'aria-current': 'page' } : {}) } })` を作り、`h('nav', { class: 'view-switch', attrs: { 'aria-label': M.viewSwitchLabel } }, links)` で包む。ラベルは `textContent`（`h` の `text`）で入れる。
- 事前条件: `items` は 1 件以上。事後条件: 返す `<nav>` の子はちょうど `items.length` 個の `<a>` で、`aria-current="page"` を持つのは `item.route === current` の項目だけ。
- エラー処理: 例外を投げない（`renderApp` の既存の try/catch が描画中の例外を受ける）。
- 既存の `.tabs`/`.tab` は使わない（admin 側のタブ・別 WF のタブ行と規則が衝突しないよう、専用のクラス名にする）。

### 設計理由
URL のハッシュを画面の唯一の状態とすることで、戻る・再読み込みが自然に整合し、新しい状態を増やさない（approach.md）。項目を配列で受け取る形にして、別 WF の画面追加を `MATCH_VIEW_ITEMS` への項目追加で取り込めるようにする。競合しやすい `render-app.ts`・`handlers.ts`・`routing.ts` への編集を最小にするため、部品を専用ファイルに置く。

### テスト観点（D-016）
項目数と順序、リンク先、ラベル、`aria-current` が現在の画面の項目だけにあること、`home`・`round` それぞれが現在のときの選択、ラベルが `textContent` であること（AC-001・AC-002・AC-003 の DOM 側）。

## 変更対象1: `renderApp` の `contentScreen`（`render-app.ts`）

### before
```ts
return [renderCommonHeader(model.team?.displayName ?? null), headerElement(info, model.status), main, footerElement(model, info.matchTableUpdatedAt)];
```
（コメント「…本文・フッターを組み立てる（タブなし）」）
### after
```ts
return [
  renderCommonHeader(model.team?.displayName ?? null),
  headerElement(info, model.status),
  renderViewSwitch(MATCH_VIEW_ITEMS, deps.route),
  main,
  footerElement(model, info.matchTableUpdatedAt),
];
```
追加する import: `import { MATCH_VIEW_ITEMS, renderViewSwitch } from '@/presentation/viewer/render-view-switch';`（既存の import の並びに従い `render-state` の前）。コメントの「（タブなし）」は「（交流戦は2画面の切替つき）」に改める。
### 変更理由
AC-001: 交流戦で試合表を取得できている間（`viewStateOf` が `Match`。試合表が未登録の場合を含む）、ヘッダー・バナーの下、本文の上に切替を置く。`contentScreen` は `Match` の状態でだけ呼ばれる（`buildScreen` の分岐）ため、練習・チームエラー・未公開・読み込み中・取得失敗には出ない。

## 変更対象2: `renderApp` の `bodyOf`（`render-app.ts`）

### before
```ts
const view = deps.query.buildHome(snapshot, selected, deps.pinned.home);
return { info: view, body: renderHome(view, { saveFailed: deps.saveFailed }) };
```
（関数コメント「…固定表示は画面ごとのものを使う」）
### after
```ts
const view = deps.query.buildHome(snapshot, selected);
return { info: view, body: renderHome(view, { saveFailed: deps.saveFailed }) };
```
`deps.route === 'round'` の分岐（`buildRound(snapshot, deps.pinned.round)`・`renderRound`）は変更しない。コメントは「ドロー表は固定表示を使う。自分の試合は固定表示を持たない」に改める。
### 変更理由
`buildHome` が固定表示を受け取らなくなる（delta-design-home-query.md 変更対象2）ため。

## インターフェース影響（この分割に関わる範囲）

- `ViewerHomeQuery.buildHome` の呼び出し元（検索結果）: `src/presentation/viewer/render-app.ts`（`bodyOf`）のみ。試験: `tests/application/viewer/viewer-home-query.test.ts`、`tests/presentation/viewer/render-home.browser.test.ts`ほか（delta-design-tests.md）。
- `renderApp` のシグネチャ・`RenderDeps` は変更しない。

## 競合回避の方針（別 WF との差し込み位置）

- `render-app.ts` の編集は「import 1 行」「`contentScreen` の戻り配列に 1 項目」「`bodyOf` の 1 行とコメント」に限る。別 WF が同じ戻り配列に別のタブ行を足す場合は、項目の追加を `MATCH_VIEW_ITEMS`（本ファイル）で取り込み、`ViewerRoute`（`routing.ts`）に画面を足す。マージ時の衝突は上記 3 箇所に限られる。
- `handlers.ts`・`routing.ts`・`main.ts`・`round-navigation.ts` は変更しない。
