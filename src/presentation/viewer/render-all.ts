import type { AllView } from '@/application/viewer/viewer-home-query';
import type { PlayerName } from '@/domain/names/player-name';
import { h } from '@/presentation/viewer/dom';
import { renderAllTable } from '@/presentation/viewer/render-all-table';
import { VIEWER_MESSAGES as M } from '@/presentation/viewer/view-text';

/**
 * V-ALL（全コート一覧）を描く。全ラウンド・全コートの組み合わせ・休憩者・現在ラウンド・選んだ名前の強調を、
 * 行=ラウンド・列=コートの表（`renderAllTable`）にして返す。現在ラウンドがあるときは移動ボタンを添える。
 * @param view 表示用データ
 * @param selected V-HOME で選んだ名前（強調に使う）。未選択なら null
 * @returns 本文の要素（DOMへは挿入しない）
 */
export function renderAll(view: AllView, selected: PlayerName | null): HTMLElement {
  if (!view.hasMatchTable || view.rounds.length === 0) {
    return h('div', {}, [h('p', { class: 'sub', text: M.noMatchTable, attrs: { role: 'status' } })]);
  }
  const mover =
    view.currentRound.kind === 'Round'
      ? [h('button', { class: 'btn secondary floating-button', text: M.moveToCurrent, attrs: { type: 'button', 'data-action': 'scroll-current', hidden: '' } })]
      : [];
  return h('div', { class: 'all-view' }, [renderAllTable(view, selected), ...mover]);
}
