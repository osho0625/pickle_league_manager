import type { RoundView } from '@/application/viewer/viewer-home-query';
import type { Slot } from '@/domain/match-table/slot';
import type { PlayerName } from '@/domain/names/player-name';
import type { MatchOverview, RoundOverview } from '@/domain/query/round-overview';
import { CourtId } from '@/domain/schedule/court-id';
import { h } from '@/presentation/viewer/dom';
import { renderRoundNav } from '@/presentation/viewer/render-round-nav';
import { slotText, VIEWER_MESSAGES as M } from '@/presentation/viewer/view-text';

const REST_SEPARATOR = '、';
/** 現在ラウンドの見出しの記号。 */
const NOW_MARK = '▶';

type Entry = { readonly text: string; readonly isOpen: boolean; readonly isSelf: boolean };

/** 1つの名前（または OPEN）の表示。選択中の名前は強調し、OPEN は警告色の枠で示す。 */
function nameNode(entry: Entry): HTMLElement {
  if (entry.isOpen) {
    return h('span', { class: 'open', text: entry.text });
  }
  return entry.isSelf ? h('span', { class: 'me', text: entry.text, attrs: { 'data-self': 'true' } }) : h('span', { text: entry.text });
}

/** 名前・OPEN を区切り文字でつないで並べる。 */
function nameList(entries: readonly Entry[], separator: string, className: string): HTMLElement {
  const nodes: Node[] = [];
  entries.forEach((entry, index) => {
    if (index > 0) {
      nodes.push(document.createTextNode(separator));
    }
    nodes.push(nameNode(entry));
  });
  return h('span', { class: className }, nodes);
}

/** 1枠（名前または OPEN）を表示用の値にする。 */
function entryOf(slot: Slot, selected: PlayerName | null): Entry {
  return {
    text: slotText(slot),
    isOpen: slot.isOpen(),
    isSelf: selected !== null && slot.name()?.equals(selected) === true,
  };
}

/** 名前のマス。OPEN 以外は、省略された名前の全文を `title` で確認できるようにする（OPEN は省略されない）。 */
function nameCell(entry: Entry): HTMLElement {
  if (entry.isOpen) {
    return h('td', { class: 'name-cell' }, [nameNode(entry)]);
  }
  return h('td', { class: 'name-cell', attrs: { title: entry.text } }, [h('span', { class: 'name' }, [nameNode(entry)])]);
}

/** 「vs」のマス。 */
function vsCell(): HTMLElement {
  return h('td', { class: 'vs-cell', text: M.vsText });
}

/** 行見出し（コート記号のバッジ。視覚的に隠した「コート 」を前置する）。 */
function courtHead(court: CourtId): HTMLElement {
  const badge = h('span', { class: 'court-badge' }, [
    h('span', { class: 'visually-hidden', text: `${M.court} ` }),
    document.createTextNode(court.letter),
  ]);
  return h('th', { class: 'court-cell', attrs: { scope: 'row' } }, [badge]);
}

/** 1コート分の行。試合があれば6マス（コート・名前×2・vs・名前×2）、無ければコートと「—」。 */
function courtRow(court: CourtId, match: MatchOverview | undefined, selected: PlayerName | null): HTMLElement {
  const attrs = { 'data-court': court.letter };
  if (match === undefined) {
    const unused = h('td', { class: 'unused-cell', attrs: { colspan: '5' } }, [h('span', { class: 'sub', text: M.courtUnused })]);
    return h('tr', { class: 'round-court', attrs }, [courtHead(court), unused]);
  }
  const [first1, second1] = match.pair1.map((slot) => nameCell(entryOf(slot, selected)));
  const [first2, second2] = match.pair2.map((slot) => nameCell(entryOf(slot, selected)));
  return h('tr', { class: 'round-court', attrs }, [courtHead(court), first1!, second1!, vsCell(), first2!, second2!]);
}

/** コートごとの組み合わせの表。題と列見出しは視覚的に隠し、支援技術に表として伝える。 */
function courtTable(rows: readonly HTMLElement[]): HTMLElement {
  const hidden = (text: string): HTMLElement => h('span', { class: 'visually-hidden', text });
  const heading = (text: string): HTMLElement => h('th', { attrs: { scope: 'col' } }, [hidden(text)]);
  const columns = [
    h('col', { class: 'col-court' }),
    h('col'),
    h('col'),
    h('col', { class: 'col-vs' }),
    h('col'),
    h('col'),
  ];
  const headings = [M.colCourt, M.colPair1First, M.colPair1Second, M.vsText, M.colPair2First, M.colPair2Second].map(heading);
  return h('table', { class: 'round-table' }, [
    h('caption', {}, [hidden(M.roundTableCaption)]),
    h('colgroup', {}, columns),
    h('thead', {}, [h('tr', {}, headings)]),
    h('tbody', {}, rows),
  ]);
}

/** 休憩者の行。休憩者は読点で区切る（試合のペアの「・」と区別する）。いなければ「休憩者なし」。 */
function restRow(players: RoundOverview['restPlayers'], selected: PlayerName | null): HTMLElement {
  if (players.length === 0) {
    return h('p', { class: 'round-rest' }, [h('span', { class: 'sub', text: M.restNone })]);
  }
  const entries = players.map((player) => ({ text: player.value, isOpen: false, isSelf: selected !== null && player.equals(selected) }));
  return h('p', { class: 'round-rest' }, [
    h('span', { class: 'sub', text: `${M.restPlayersLabel}:` }),
    document.createTextNode(' '),
    nameList(entries, REST_SEPARATOR, 'rest-names'),
  ]);
}

/** 見出し（現在ラウンドの記号・R{n}・開始時刻・未開始のバッジ）。 */
function headingOf(overview: RoundOverview, showNotStarted: boolean): HTMLElement {
  const nodes: HTMLElement[] = [];
  if (overview.isCurrent) {
    nodes.push(h('span', { class: 'now-mark', text: NOW_MARK, attrs: { 'aria-hidden': 'true' } }));
  }
  nodes.push(h('span', { class: 'round-no', text: `R${overview.round.value}` }), h('span', { class: 'round-time', text: overview.startTime.format() }));
  if (showNotStarted) {
    nodes.push(h('span', { class: 'badge rest', text: M.notStartedNextRound }));
  }
  return h('h2', { class: 'round-heading' }, nodes);
}

/**
 * V-ROUND（現在ラウンド）を描く。表示ラウンド1つ分の各コートの組み合わせ・休憩者・切替部品を縦に並べて返す。
 * 表示ラウンドと移動先は `view.navigation` の値をそのまま使い、ここでは再計算しない。
 * @param view 表示用データ
 * @param selected V-HOME で選んだ名前（強調に使う）。未選択なら null
 * @returns 本文の要素（DOMへは挿入しない）
 */
export function renderRound(view: RoundView, selected: PlayerName | null): HTMLElement {
  const { overview, navigation } = view;
  if (overview === null || navigation === null) {
    return h('div', {}, [h('p', { class: 'sub', text: M.noMatchTable, attrs: { role: 'status' } })]);
  }
  const attrs: Record<string, string> = { 'data-round': String(overview.round.value), 'data-current': String(overview.isCurrent) };
  if (overview.isCurrent) {
    attrs['aria-current'] = 'true';
  }
  const courts = CourtId.upTo(view.courtCount).map((court) =>
    courtRow(court, overview.matches.find((match) => match.court.letter === court.letter), selected),
  );
  return h('section', { class: 'round-view', attrs }, [
    headingOf(overview, view.isNotStarted && navigation.displayRound === 1),
    renderRoundNav(navigation, M.backToCurrentRound),
    courtTable(courts),
    restRow(overview.restPlayers, selected),
  ]);
}
