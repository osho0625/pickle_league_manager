import type { DisplayMode } from '@/domain/team/display-mode';
import { h } from '@/presentation/admin/dom';
import { PRACTICE_VIEWS, type PracticeView } from '@/presentation/admin/practice-ui-state';
import { ADMIN_TAB_ROUTES, type MatchScreenRoute } from '@/presentation/admin/routing';
/** 下部タブバーの1項目。`link` は交流戦（ハッシュ移動）、`action` は練習（`data-action` で状態を切り替える）。 */
export type BottomTabItem =
  | { readonly id: string; readonly icon: string; readonly text: string; readonly kind: 'link'; readonly href: string }
  | {
      readonly id: string;
      readonly icon: string;
      readonly text: string;
      readonly kind: 'action';
      readonly action: string;
      readonly data: Readonly<Record<string, string>>;
      readonly domId?: string;
      readonly controls?: string;
    };
const TOP_TAB_MODES = [
  { mode: 'practice', text: '練習' },
  { mode: 'match', text: '交流戦' },
] as const;
const MATCH_TAB_LABELS: Readonly<Record<MatchScreenRoute, { icon: string; text: string }>> = {
  progress: { icon: '▶', text: '進行' },
  edit: { icon: '✎', text: '編集' },
  import: { icon: '⇪', text: '取込' },
  settings: { icon: '⚙', text: '設定' },
  share: { icon: '▣', text: '共有' },
};
const PRACTICE_TAB_LABELS: Readonly<Record<PracticeView, { icon: string; text: string }>> = {
  play: { icon: '▶', text: '試合' },
  roster: { icon: '☰', text: '名簿' },
  settings: { icon: '⇄', text: '対戦設定' },
  standings: { icon: '★', text: '成績' },
};
/** 交流戦の5項目（進行・編集・取込・設定・共有）。 */
export const MATCH_TAB_ITEMS: readonly BottomTabItem[] = ADMIN_TAB_ROUTES.map((route) => ({
  id: route,
  ...MATCH_TAB_LABELS[route],
  kind: 'link' as const,
  href: `#/${route}`,
}));
/** 練習の4項目（試合・名簿・対戦設定・成績）。並びは `PRACTICE_VIEWS` に従う。 */
export const PRACTICE_TAB_ITEMS: readonly BottomTabItem[] = PRACTICE_VIEWS.map((view) => ({
  id: view,
  ...PRACTICE_TAB_LABELS[view],
  kind: 'action' as const,
  action: 'practice-view',
  data: { 'data-view': view },
  domId: `practice-tab-${view}`,
  controls: 'practice-panel',
}));
/**
 * 上部タブ（練習・交流戦）を作る。`mode` が `unselected` のときはどちらも未選択。
 * 選択中は `aria-selected="true"` と `.on`（チェック記号は CSS で付ける）。押下は `data-action="switch-tab"`。
 * @param mode 現在の表示モード
 */
export function renderTopTabs(mode: DisplayMode): HTMLElement {
  const tabs = TOP_TAB_MODES.map((tab) =>
    h('button', {
      class: tab.mode === mode ? 'top-tab on' : 'top-tab',
      text: tab.text,
      attrs: { type: 'button', role: 'tab', 'aria-selected': String(tab.mode === mode), 'data-action': 'switch-tab', 'data-mode': tab.mode },
    }),
  );
  return h('nav', { class: 'top-tabs', attrs: { role: 'tablist', 'aria-label': '表示の切替' } }, tabs);
}
function renderBottomTab(item: BottomTabItem, selected: boolean): HTMLElement {
  const inner = [h('b', { text: item.icon, attrs: { 'aria-hidden': 'true' } }), document.createTextNode(item.text)];
  const className = selected ? 'on' : '';
  const common = { role: 'tab', 'aria-selected': String(selected) };
  if (item.kind === 'link') {
    return h('a', { class: className, attrs: { ...common, href: item.href } }, inner);
  }
  const ids = { ...(item.domId === undefined ? {} : { id: item.domId }), ...(item.controls === undefined ? {} : { 'aria-controls': item.controls }) };
  return h('button', { class: className, attrs: { type: 'button', ...common, ...ids, 'data-action': item.action, ...item.data } }, inner);
}
/**
 * 下部タブバー。交流戦と練習で同じ関数・同じ `.tabbar`（項目の一覧と `ariaLabel` だけが違う。AC-021）。
 * @param items 項目の一覧
 * @param currentId 選択中の項目の `id`
 * @param ariaLabel `nav` の `aria-label`
 */
export function renderBottomTabBar(items: readonly BottomTabItem[], currentId: string, ariaLabel: string): HTMLElement {
  return h('nav', { class: 'tabbar', attrs: { role: 'tablist', 'aria-label': ariaLabel } }, items.map((item) => renderBottomTab(item, item.id === currentId)));
}
