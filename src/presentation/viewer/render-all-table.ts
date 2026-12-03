import type { AllView } from '@/application/viewer/viewer-home-query';
import type { Slot } from '@/domain/match-table/slot';
import type { PlayerName } from '@/domain/names/player-name';
import type { RoundOverview } from '@/domain/query/round-overview';
import { CourtId } from '@/domain/schedule/court-id';
import { h } from '@/presentation/viewer/dom';
import { slotText, VIEWER_MESSAGES as M } from '@/presentation/viewer/view-text';

const NAME_SEPARATOR = '・';
const REST_SEPARATOR = '、';
/** 使っていないコートのマスに出す記号。 */
const EMPTY_CELL_TEXT = '—';
/** 現在ラウンドの行頭の記号。 */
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

function pairNode(slots: readonly Slot[], selected: PlayerName | null): HTMLElement {
  const entries = slots.map((slot) => ({
    text: slotText(slot),
    isOpen: slot.isOpen(),
    isSelf: selected !== null && slot.name()?.equals(selected) === true,
  }));
  return nameList(entries, NAME_SEPARATOR, 'pair');
}

/** 試合のあるコートのマス（ペア1 対 ペア2）。試合が無いコートは「—」。 */
function courtCell(match: RoundOverview['matches'][number] | undefined, selected: PlayerName | null): HTMLElement {
  if (match === undefined) {
    return h('td', { class: 'court-cell' }, [h('span', { class: 'sub', text: EMPTY_CELL_TEXT })]);
  }
  return h('td', { class: 'court-cell' }, [pairNode(match.pair1, selected), h('span', { class: 'vs', text: M.vsText }), pairNode(match.pair2, selected)]);
}

/** 休憩のマス。休憩者は読点で区切る（試合のペアの「・」と区別する）。いなければ「休憩者なし」。 */
function restCell(players: RoundOverview['restPlayers'], selected: PlayerName | null): HTMLElement {
  if (players.length === 0) {
    return h('td', { class: 'rest-cell' }, [h('span', { class: 'sub', text: M.restNone })]);
  }
  const entries = players.map((player) => ({ text: player.value, isOpen: false, isSelf: selected !== null && player.equals(selected) }));
  return h('td', { class: 'rest-cell' }, [nameList(entries, REST_SEPARATOR, 'rest-names')]);
}

/** ラウンド見出しのセル。現在ラウンドの行頭にだけ「▶」を付け、「R{n}」と開始時刻を2段で示す。 */
function roundHead(round: RoundOverview): HTMLElement {
  const mark = round.isCurrent ? [h('span', { class: 'now-mark', text: NOW_MARK, attrs: { 'aria-hidden': 'true' } })] : [];
  return h('th', { class: 'round-head', attrs: { scope: 'row' } }, [
    ...mark,
    h('span', { class: 'round-no', text: `R${round.round.value}` }),
    h('span', { class: 'round-time', text: round.startTime.format() }),
  ]);
}

/** 1ラウンド分の行。現在ラウンドは `data-current="true"` と `aria-current` で示す。 */
function roundRow(round: RoundOverview, courts: readonly CourtId[], selected: PlayerName | null): HTMLElement {
  const attrs: Record<string, string> = { 'data-round': String(round.round.value), 'data-current': String(round.isCurrent) };
  if (round.isCurrent) {
    attrs['aria-current'] = 'true';
  }
  const cells = courts.map((court) => courtCell(round.matches.find((match) => match.court.letter === court.letter), selected));
  return h('tr', { attrs }, [roundHead(round), ...cells, restCell(round.restPlayers, selected)]);
}

function headerRow(courts: readonly CourtId[]): HTMLElement {
  return h('tr', {}, [
    h('th', { class: 'corner', text: M.colRound, attrs: { scope: 'col' } }),
    ...courts.map((court) => h('th', { class: 'court-col', text: court.letter, attrs: { scope: 'col' } })),
    h('th', { class: 'rest-col', text: M.colRest, attrs: { scope: 'col' } }),
  ]);
}

/**
 * 全ラウンド・全コートを、行=ラウンド・列=コートの表にして、スクロール領域に入れて返す（DOMへは挿入しない）。
 * 列はイベントのコート数分（A から数える）。見出し行・ラウンド列の固定とスクロールは CSS と領域が担う。
 * @param view 表示用データ（ラウンドが1件以上あること）
 * @param selected V-HOME で選んだ名前（強調に使う）。未選択なら null
 * @returns スクロール領域（`data-scroll-region`）
 */
export function renderAllTable(view: AllView, selected: PlayerName | null): HTMLElement {
  const courts = CourtId.upTo(view.courtCount);
  const table = h('table', { class: 'all-table' }, [
    h('thead', {}, [headerRow(courts)]),
    h('tbody', {}, view.rounds.map((round) => roundRow(round, courts, selected))),
  ]);
  return h('div', { class: 'all-region', attrs: { id: 'all-region', role: 'region', 'aria-label': M.allRegionLabel, tabindex: '0', 'data-scroll-region': 'true' } }, [table]);
}
