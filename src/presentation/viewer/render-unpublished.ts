import { h } from '@/presentation/viewer/dom';
import { renderCommonHeader } from '@/presentation/viewer/render-header';
import { VIEWER_MESSAGES as M } from '@/presentation/viewer/view-text';

/**
 * 未公開（表示モードが未選択）の画面を作る。15秒ごとの自動再取得は同期サービスが行う。
 * @param teamName チームの表示名
 * @returns 画面の要素の並び（DOMへは挿入しない）
 */
export function renderUnpublished(teamName: string): HTMLElement[] {
  return [
    renderCommonHeader(teamName),
    h('main', { class: 'state-screen' }, [
      h('section', { class: 'card', attrs: { role: 'status' } }, [h('h2', { text: M.unpublished.title }), h('p', { text: M.unpublished.detail })]),
    ]),
  ];
}
