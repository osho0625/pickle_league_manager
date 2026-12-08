import type { PracticeViewerModel } from '@/application/viewer/practice/practice-viewer-model';
import type { PracticeViewMatch, PracticeViewRound } from '@/domain/ports/practice-view-reader';
import { h } from '@/presentation/viewer/dom';
import { formatCourtLabel, formatRoundTitle, formatScore, PRACTICE_VIEWER_MESSAGES as MESSAGES } from '@/presentation/viewer/practice-view-text';

const NAME_SEPARATOR = '・';
const REST_SEPARATOR = '、';

/** 名前を並べる。選択中の名前は強調する。 */
function names(list: readonly string[], selected: string | null): HTMLElement {
  const nodes: Node[] = [];
  list.forEach((name, index) => {
    if (index > 0) {
      nodes.push(document.createTextNode(NAME_SEPARATOR));
    }
    nodes.push(name === selected ? h('span', { class: 'me', text: name, attrs: { 'data-self': 'true' } }) : h('span', { text: name }));
  });
  return h('span', { class: 'practice-names' }, nodes);
}

function matchRow(match: PracticeViewMatch, selected: string | null): HTMLElement {
  const [a1, a2, b1, b2] = match.names;
  const score = formatScore(match.result.a, match.result.b);
  return h('tr', { attrs: { 'data-court': String(match.court) } }, [
    h('th', { class: 'practice-court', text: formatCourtLabel(match.court), attrs: { scope: 'row' } }),
    h('td', {}, [names([a1, a2], selected)]),
    h('td', { class: 'practice-number practice-score', text: score }),
    h('td', {}, [names([b1, b2], selected)]),
  ]);
}

function roundTable(round: PracticeViewRound, selected: string | null): HTMLElement {
  const head = h('tr', {}, ['コート', 'ペア1', '結果', 'ペア2'].map((label) => h('th', { text: label, attrs: { scope: 'col' } })));
  return h('table', { class: 'practice-round-table' }, [
    h('caption', { class: 'visually-hidden', text: MESSAGES.courtTable }),
    h('thead', {}, [head]),
    h('tbody', {}, round.matches.map((match) => matchRow(match, selected))),
  ]);
}

/** 選択した人の今日の状態（自分の試合・休み・不参加）。名前未選択なら null。 */
function selfCard(model: PracticeViewerModel, round: PracticeViewRound | null): HTMLElement | null {
  const me = model.selected?.value ?? null;
  if (me === null) {
    return null;
  }
  const card = (children: Node[]): HTMLElement => h('section', { class: 'card practice-self', attrs: { role: 'status' } }, children);
  if (model.selectedStatus === 'NotParticipating') {
    return card([h('p', { text: MESSAGES.notParticipating })]);
  }
  const rest = round?.restNames.includes(me) === true;
  const match = round?.matches.find((m) => m.names.includes(me));
  if (match !== undefined) {
    const index = match.names.indexOf(me);
    const mine = index < 2;
    const partner = match.names[mine ? 1 - index : 5 - index] as string;
    const opponents = mine ? [match.names[2], match.names[3]] : [match.names[0], match.names[1]];
    const own = mine ? match.result.a : match.result.b;
    const other = mine ? match.result.b : match.result.a;
    return card([
      h('p', { text: `${formatCourtLabel(match.court)}　${MESSAGES.partner}: ${partner}` }),
      h('p', { text: `${MESSAGES.opponents}: ${opponents.join(NAME_SEPARATOR)}` }),
      h('p', { text: `${MESSAGES.result}: ${formatScore(own, other)}` }),
    ]);
  }
  return card([h('p', { text: rest ? MESSAGES.rest : MESSAGES.notInRound })]);
}

/**
 * 練習モードの「今日の試合」を描く（ラウンド番号・コート表・休みの人・選択した人の状態）。
 * 結果は「11 − 9」、結果なしは「—」。名前は `textContent` で入れる。
 * @param model 練習の表示データ
 * @returns 本文の要素（DOMへは挿入しない）
 */
export function renderPracticeToday(model: PracticeViewerModel): HTMLElement {
  const round = model.currentRound;
  const parts: HTMLElement[] = [];
  const self = selfCard(model, round);
  if (self !== null) {
    parts.push(self);
  }
  if (round === null) {
    parts.push(h('p', { class: 'practice-empty', text: MESSAGES.notStarted, attrs: { role: 'status' } }));
  } else {
    parts.push(h('h2', { class: 'practice-round-title', text: formatRoundTitle(round.roundNumber) }));
    parts.push(roundTable(round, model.selected?.value ?? null));
    if (round.restNames.length > 0) {
      parts.push(h('p', { class: 'practice-rest', text: `${MESSAGES.rest}: ${round.restNames.join(REST_SEPARATOR)}` }));
    }
  }
  return h('div', { class: 'practice-today' }, parts);
}
