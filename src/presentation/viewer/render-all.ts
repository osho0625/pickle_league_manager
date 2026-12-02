import type { AllView } from '@/application/viewer/viewer-home-query';
import type { Slot } from '@/domain/match-table/slot';
import type { PlayerName } from '@/domain/names/player-name';
import type { RoundOverview } from '@/domain/query/round-overview';
import { h } from '@/presentation/viewer/dom';
import { slotText, VIEWER_MESSAGES as M } from '@/presentation/viewer/view-text';

const NAME_SEPARATOR = '・';
const REST_SEPARATOR = '、';

/** 1つの名前（または OPEN）の表示。選択中の名前は強調し、OPEN は警告色の枠で示す。 */
function nameNode(text: string, isOpen: boolean, isSelf: boolean): HTMLElement {
  if (isOpen) {
    return h('span', { class: 'open', text });
  }
  return isSelf ? h('span', { class: 'me', text, attrs: { 'data-self': 'true' } }) : h('span', { text });
}

/** 名前・OPEN を「・」でつないで並べる。 */
function nameList(names: readonly { text: string; isOpen: boolean; isSelf: boolean }[], separator: string, className: string): HTMLElement {
  const nodes: Node[] = [];
  names.forEach((entry, index) => {
    if (index > 0) {
      nodes.push(document.createTextNode(separator));
    }
    nodes.push(nameNode(entry.text, entry.isOpen, entry.isSelf));
  });
  return h('span', { class: className }, nodes);
}

function slotsList(slots: readonly Slot[], selected: PlayerName | null): HTMLElement {
  return nameList(
    slots.map((slot) => ({
      text: slotText(slot),
      isOpen: slot.isOpen(),
      isSelf: selected !== null && slot.name()?.equals(selected) === true,
    })),
    NAME_SEPARATOR,
    'pair',
  );
}

/** 1コート分の行（コート記号・ペア1 VS ペア2）。 */
function courtRow(match: RoundOverview['matches'][number], selected: PlayerName | null): HTMLElement {
  return h('div', { class: 'court-row' }, [
    h('span', { class: 'court-badge', text: match.court.letter }),
    h('div', { class: 'pairs' }, [slotsList(match.pair1, selected), h('span', { class: 'vs', text: 'VS' }), slotsList(match.pair2, selected)]),
  ]);
}

function restLine(players: RoundOverview['restPlayers'], selected: PlayerName | null): HTMLElement[] {
  if (players.length === 0) {
    return [];
  }
  // 休憩者は読点で区切る（試合のペアの「・」と区別する）。
  const names = nameList(
    players.map((player) => ({ text: player.value, isOpen: false, isSelf: selected !== null && player.equals(selected) })),
    REST_SEPARATOR,
    'rest-names',
  );
  return [h('p', { class: 'rest-line' }, [h('span', { class: 'badge rest', text: M.restBadge }), document.createTextNode(' '), names])];
}

/** 1ラウンド分のカード。現在ラウンドは `data-current="true"` と「今ここ」バッジで示す。 */
function roundCard(round: RoundOverview, selected: PlayerName | null): HTMLElement {
  const title = h('h3', { class: 'card-title' }, [
    h('span', { text: `R${round.round.value}　${round.startTime.format()}` }),
    ...(round.isCurrent ? [h('span', { class: 'badge now', text: M.nowLabel })] : []),
  ]);
  return h(
    'section',
    { class: round.isCurrent ? 'card accent' : 'card', attrs: { 'data-round': String(round.round.value), 'data-current': String(round.isCurrent) } },
    [title, ...round.matches.map((match) => courtRow(match, selected)), ...restLine(round.restPlayers, selected)],
  );
}

/**
 * V-ALL（全コート一覧）を描く。全ラウンド・全コートの組み合わせ、休憩者、「今ここ」、選んだ名前の強調。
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
  return h('div', {}, [...view.rounds.map((round) => roundCard(round, selected)), ...mover]);
}
