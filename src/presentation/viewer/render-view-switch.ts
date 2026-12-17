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
 * 画面は URL のハッシュで決まるため、ここでは状態を持たない。ラベルは `textContent` で入れる。
 * @param items 切替の項目（左から並べる順。1 件以上）
 * @param current 現在の画面
 * @returns `<nav class="view-switch" aria-label="表示の切り替え">`（DOMへは挿入しない）
 */
export function renderViewSwitch(items: readonly ViewSwitchItem[], current: ViewerRoute): HTMLElement {
  const links = items.map((item) =>
    h('a', {
      class: 'view-switch-item',
      text: item.label,
      attrs: { href: item.hash, ...(item.route === current ? { 'aria-current': 'page' } : {}) },
    }),
  );
  return h('nav', { class: 'view-switch', attrs: { 'aria-label': M.viewSwitchLabel } }, links);
}
