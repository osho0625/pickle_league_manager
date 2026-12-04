import type { RoundMove, RoundNavigation } from '@/application/viewer/round-navigation';
import { h } from '@/presentation/viewer/dom';
import { formatRoundPosition, VIEWER_MESSAGES } from '@/presentation/viewer/view-text';

const SHOW_ROUND_ACTION = 'show-round';

/** 前後ボタン1つを作る。移動先が無い端のボタンは `disabled` を使わず `aria-disabled` で無効を示す（フォーカスが外れないため）。 */
function moveButton(id: string, ariaLabel: string, text: string, move: RoundMove | null): HTMLElement {
  const base = { type: 'button', id, 'aria-label': ariaLabel };
  const attrs =
    move === null
      ? { ...base, 'aria-disabled': 'true' }
      : { ...base, 'data-action': SHOW_ROUND_ACTION, 'data-round': String(move.round), 'data-pin': move.pin === null ? '' : String(move.pin) };
  return h('button', { class: 'btn secondary round-nav-button', text, attrs });
}

/**
 * ラウンド切替部品（← 位置 →、基準から離れているときは戻るボタン）を作る。V-ROUND とラウンドカードで共用する。
 * @param navigation 表示ラウンドと各ボタンの移動先（描画側では再計算しない）
 * @param backLabel 戻るボタンの名前（「現在ラウンドに戻る」「次の試合に戻る」）
 * @returns 部品の要素（DOMへは挿入しない）
 */
export function renderRoundNav(navigation: RoundNavigation, backLabel: string): HTMLElement {
  const position = h('output', { class: 'round-nav-position' }, [
    h('span', { class: 'visually-hidden', text: VIEWER_MESSAGES.roundPositionLabel }),
    document.createTextNode(formatRoundPosition(navigation.displayRound, navigation.roundCount)),
  ]);
  const group = h(
    'div',
    { class: 'round-nav', attrs: { role: 'group', 'aria-label': VIEWER_MESSAGES.roundNavLabel } },
    [
      moveButton('round-nav-prev', VIEWER_MESSAGES.previousRound, VIEWER_MESSAGES.previousRoundButton, navigation.previous),
      position,
      moveButton('round-nav-next', VIEWER_MESSAGES.nextRound, VIEWER_MESSAGES.nextRoundButton, navigation.next),
    ],
  );
  const block = h('div', { class: 'round-nav-block' }, [group]);
  if (navigation.back !== null) {
    block.append(
      h('button', {
        class: 'btn secondary round-nav-back',
        text: backLabel,
        attrs: {
          type: 'button',
          id: 'round-nav-back',
          'data-action': SHOW_ROUND_ACTION,
          'data-round': String(navigation.back.round),
          'data-pin': '',
        },
      }),
    );
  }
  return block;
}
