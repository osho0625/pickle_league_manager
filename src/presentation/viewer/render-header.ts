import { h } from '@/presentation/viewer/dom';
import { renderPaddleIcon } from '@/presentation/viewer/paddle-icon';

/**
 * 共通ヘッダー（左上にパドルのアイコン、チーム表示名、必要なら更新状態）。エラー画面を含むすべての画面の先頭に置く。
 * @param teamName チームの表示名。チームが決まっていない画面は null
 * @param indicator 更新状態の文字（例: 「●リアルタイム」）。なければ空
 */
export function renderCommonHeader(teamName: string | null, indicator = ''): HTMLElement {
  const title = h('span', { class: 'team-title', text: teamName ?? '' });
  const children: HTMLElement[] = [renderPaddleIcon(), title];
  if (indicator !== '') {
    children.push(h('span', { class: 'sync-indicator', text: indicator }));
  }
  return h('header', { class: 'common-header' }, children);
}
