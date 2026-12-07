import { h } from '@/presentation/viewer/dom';
import { renderCommonHeader } from '@/presentation/viewer/render-header';
import { VIEWER_MESSAGES as M } from '@/presentation/viewer/view-text';

/** チームのエラーの種類。`NotSpecified`＝指定なし、`NotFound`＝存在しない・削除済み、`Communication`＝確認に失敗。 */
export type TeamErrorKind = 'NotSpecified' | 'NotFound' | 'Communication';

/**
 * チームのエラー画面（ヘッダー＋本文）を作る。チームの一覧・選択操作は出さない。チームID・RPC名も出さない。
 * @param kind エラーの種類
 * @returns 画面の要素の並び（DOMへは挿入しない）
 */
export function renderTeamError(kind: TeamErrorKind): HTMLElement[] {
  const text = M.teamError[kind];
  const reload =
    kind === 'Communication'
      ? [h('button', { class: 'btn', text: M.reload, attrs: { type: 'button', id: 'reload', 'data-action': 'reload-page' } })]
      : [];
  return [
    renderCommonHeader(null),
    h('main', { class: 'state-screen' }, [
      h('section', { class: 'card', attrs: { role: 'alert' } }, [h('h2', { text: text.title }), h('p', { text: text.detail }), ...reload]),
    ]),
  ];
}
