import { describe, expect, it } from 'vitest';
import type { PlayerStanding } from '@/domain/practice/practice-standings';
import { renderStandingsTable } from '@/presentation/viewer/render-practice-standings';

const row = (name: string, wins: number, losses: number, pointsFor: number, pointsAgainst: number, draws = 0): PlayerStanding => ({
  name,
  wins,
  losses,
  draws,
  pointsFor,
  pointsAgainst,
  pointDiff: pointsFor - pointsAgainst,
});

const ROWS = [row('山口', 3, 2, 48, 42, 1), row('田中', 2, 3, 40, 40), row('佐藤', 1, 4, 20, 31)];

describe('renderStandingsTable', () => {
  it('renderStandingsTable_withRows_hasCaptionAndEightColumnHeadersWithScope', () => {
    const table = renderStandingsTable(ROWS, '通算成績');
    expect(table.tagName).toBe('TABLE');
    expect(table.querySelector('caption')?.textContent).toBe('通算成績');
    const heads = [...table.querySelectorAll('thead th')];
    expect(heads.map((th) => th.textContent)).toEqual(['順位', '名前', '勝', '敗', '分', '得点', '失点', '得失点差']);
    expect(heads.every((th) => th.getAttribute('scope') === 'col')).toBe(true);
  });

  it('renderStandingsTable_withRows_keepsGivenOrderWithSequentialRanks', () => {
    const body = [...renderStandingsTable(ROWS, '通算成績').querySelectorAll('tbody tr')];
    expect(body.map((tr) => [...tr.children].map((cell) => cell.textContent))).toEqual([
      ['1', '山口', '3', '2', '1', '48', '42', '+6'],
      ['2', '田中', '2', '3', '0', '40', '40', '0'],
      ['3', '佐藤', '1', '4', '0', '20', '31', '−11'],
    ]);
  });

  it('renderStandingsTable_withSameWinsAndDiff_stillNumbersRanksSequentially', () => {
    const body = [...renderStandingsTable([row('A', 1, 0, 11, 7), row('B', 1, 0, 11, 7)], '日別').querySelectorAll('tbody tr')];
    expect(body.map((tr) => tr.children[0]?.textContent)).toEqual(['1', '2']);
  });

  it('renderStandingsTable_nameCell_isRowHeaderWithScopeRow', () => {
    const name = renderStandingsTable(ROWS, '通算成績').querySelector('tbody th');
    expect(name?.getAttribute('scope')).toBe('row');
    expect(name?.textContent).toBe('山口');
  });

  it('renderStandingsTable_withNoRows_returnsEmptyMessageWithoutTable', () => {
    const element = renderStandingsTable([], '通算成績');
    expect(element.tagName).toBe('P');
    expect(element.textContent).toBe('まだ点数が入っていません');
    expect(element.getAttribute('role')).toBe('status');
    expect(element.querySelector('table')).toBeNull();
  });

  it('renderStandingsTable_withHtmlLikeName_showsItAsTextOnly', () => {
    const table = renderStandingsTable([row('<img src=x onerror=alert(1)>', 1, 0, 11, 7)], '通算成績');
    expect(table.querySelector('img')).toBeNull();
    expect(table.querySelector('tbody th')?.textContent).toBe('<img src=x onerror=alert(1)>');
  });
});
