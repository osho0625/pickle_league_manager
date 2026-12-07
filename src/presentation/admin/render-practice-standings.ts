import type { PlayerStanding } from '@/domain/practice/practice-standings';
import { h } from '@/presentation/admin/dom';

/** 成績の表の見出し（左から順位・名前・勝・敗・得点・失点・得失点差）。 */
const COLUMNS = ['順位', '名前', '勝', '敗', '得点', '失点', '得失点差'] as const;
const CAPTION = '人ごとの成績';
const EMPTY_TEXT = 'まだ点数が入っていません';

/** 得失点差を符号つきにする（プラスは「+」、マイナスは「−」。0は「0」）。 */
function formatDiff(diff: number): string {
  if (diff === 0) {
    return '0';
  }
  return diff > 0 ? `+${diff}` : `−${Math.abs(diff)}`;
}

/** 1人分の行。順位は並びの単純な連番（同点でも同じ順位にしない。AC-097）。 */
function renderRow(row: PlayerStanding, rank: number): HTMLElement {
  const numbers = [row.wins, row.losses, row.pointsFor, row.pointsAgainst].map((value) => h('td', { class: 'practice-number', text: String(value) }));
  return h('tr', {}, [
    h('td', { class: 'practice-number', text: String(rank) }),
    h('th', { class: 'practice-name', text: row.name, attrs: { scope: 'row' } }),
    ...numbers,
    h('td', { class: 'practice-number', text: formatDiff(row.pointDiff) }),
  ]);
}

/** 成績の画面に渡す値。 */
export interface StandingsRenderInput {
  /** `PracticeStandings.of(session.scoredRecords()).rows`（勝数・得失点差・名前の順）。 */
  readonly rows: readonly PlayerStanding[];
}

/**
 * 人ごとの成績の表を作る（AC-043〜045・097）。行は渡された順に出し、名前は `textContent` で入れる。
 * @param input 成績の行
 * @returns 表。点数入りの試合がないときは「まだ点数が入っていません」の段落
 */
export function renderStandings(input: StandingsRenderInput): HTMLElement {
  if (input.rows.length === 0) {
    return h('p', { class: 'practice-empty', text: EMPTY_TEXT, attrs: { role: 'status' } });
  }
  const head = h('tr', {}, COLUMNS.map((label) => h('th', { text: label, attrs: { scope: 'col' } })));
  return h('table', { class: 'practice-standings' }, [
    h('caption', { text: CAPTION }),
    h('thead', {}, [head]),
    h('tbody', {}, input.rows.map((row, index) => renderRow(row, index + 1))),
  ]);
}
