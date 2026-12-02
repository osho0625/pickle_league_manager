import type { FailureReason } from '@/application/viewer/viewer-sync-service';
import { h } from '@/presentation/viewer/dom';
import { describeFailure, VIEWER_MESSAGES as M } from '@/presentation/viewer/view-text';

/**
 * V-STATE（取得エラー・空状態）を描く。表示できない理由と次の行動（再読み込み）を示す。
 * 内部エラーコード・スタックトレースは表示しない。操作は `data-action` 属性で示し、処理は `bindHandlers` が行う。
 * @param reason 失敗原因
 * @returns 全画面の状態表示の要素（DOMへは挿入しない）
 */
export function renderStateScreen(reason: FailureReason): HTMLElement {
  const description = describeFailure(reason);
  const reload = description.showReload
    ? [h('button', { class: 'btn', text: M.reload, attrs: { type: 'button', id: 'reload', 'data-action': 'reload' } })]
    : [];
  return h('main', { class: 'state-screen' }, [
    h('section', { class: 'card', attrs: { role: 'status' } }, [h('h2', { text: description.title }), h('p', { text: description.detail }), ...reload]),
  ]);
}
