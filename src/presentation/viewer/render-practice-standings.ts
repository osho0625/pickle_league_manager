import type { PlayerStanding } from '@/domain/practice/practice-standings';
import { h } from '@/presentation/viewer/dom';
import { PRACTICE_VIEWER_MESSAGES, STANDINGS_COLUMNS, formatPointDiff } from '@/presentation/viewer/practice-view-text';

/** 1人分の行。順位は並びの単純な連番（同点でも同じ順位にしない。AC-097）。 */
function renderRow(row: PlayerStanding, rank: number): HTMLElement {
  const cells = [row.wins, row.losses, row.draws, row.pointsFor, row.pointsAgainst].map((value) => h('td', { class: 'practice-number', text: String(value) }));
  return h('tr', {}, [
    h('td', { class: 'practice-number', text: String(rank) }),
    h('th', { class: 'practice-name', text: row.name, attrs: { scope: 'row' } }),
    ...cells,
    h('td', { class: 'practice-number', text: formatPointDiff(row.pointDiff) }),
  ]);
}

/**
 * 人ごとの成績の表（順位・名前・勝・敗・分・得点・失点・得失点差）。通算成績と日別の成績で共通。
 * 行は渡された順（`PracticeStandings` の並び）に出す。名前は `textContent` で入れる。
 * @param rows 人ごとの成績
 * @param caption 表の見出し（読み上げ用。例「通算成績」）
 * @returns 表。0件のときは「まだ点数が入っていません」の段落
 */
export function renderStandingsTable(rows: readonly PlayerStanding[], caption: string): HTMLElement {
  if (rows.length === 0) {
    return h('p', { class: 'practice-empty', text: PRACTICE_VIEWER_MESSAGES.noScores, attrs: { role: 'status' } });
  }
  const head = h('tr', {}, STANDINGS_COLUMNS.map((label) => h('th', { text: label, attrs: { scope: 'col' } })));
  return h('table', { class: 'practice-standings' }, [
    h('caption', { text: caption }),
    h('thead', {}, [head]),
    h('tbody', {}, rows.map((row, index) => renderRow(row, index + 1))),
  ]);
}
