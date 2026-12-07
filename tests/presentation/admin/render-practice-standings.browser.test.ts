import { describe, expect, it } from 'vitest';
import type { PlayerStanding } from '@/domain/practice/practice-standings';
import { PracticeStandings } from '@/domain/practice/practice-standings';
import { renderStandings } from '@/presentation/admin/render-practice-standings';
import { buildSession } from '../../support/practice-builders';

const row = (name: string, wins: number, losses: number, pointsFor: number, pointsAgainst: number): PlayerStanding => ({
  name,
  wins,
  losses,
  draws: 0,
  pointsFor,
  pointsAgainst,
  pointDiff: pointsFor - pointsAgainst,
});

describe('renderStandings', () => {
  it('renderStandings_withRows_hasCaptionAndColumnHeadersWithScope', () => {
    const table = renderStandings({ rows: [row('山口', 3, 2, 48, 42)] });
    expect(table.tagName).toBe('TABLE');
    expect(table.querySelector('caption')?.textContent).toBe('人ごとの成績');
    const heads = [...table.querySelectorAll('thead th')];
    expect(heads.map((th) => th.textContent)).toEqual(['順位', '名前', '勝', '敗', '得点', '失点', '得失点差']);
    expect(heads.every((th) => th.getAttribute('scope') === 'col')).toBe(true);
  });

  it('renderStandings_withRows_keepsGivenOrderAndSignsDifference_AC097', () => {
    const rows = [row('山口', 3, 2, 48, 42), row('田中', 3, 2, 40, 40), row('佐藤', 1, 4, 20, 31)];
    const body = [...renderStandings({ rows }).querySelectorAll('tbody tr')];
    expect(body.map((tr) => [...tr.children].map((cell) => cell.textContent))).toEqual([
      ['1', '山口', '3', '2', '48', '42', '+6'],
      ['2', '田中', '3', '2', '40', '40', '0'],
      ['3', '佐藤', '1', '4', '20', '31', '−11'],
    ]);
  });

  it('renderStandings_withNoRows_showsNoScoresMessage', () => {
    const element = renderStandings({ rows: [] });
    expect(element.textContent).toBe('まだ点数が入っていません');
    expect(element.querySelector('table')).toBeNull();
  });

  it('renderStandings_withRealSessionRows_showsOneRowPerPlayerWhoPlayedScoredMatches', () => {
    const session = buildSession({ members: 8, rounds: 2, scored: true });
    const rows = PracticeStandings.of(session.scoredRecords()).rows;
    const table = renderStandings({ rows });
    expect(table.querySelectorAll('tbody tr')).toHaveLength(rows.length);
    expect(rows.length).toBeGreaterThanOrEqual(8);
  });

  it('renderStandings_withHtmlLikeName_showsItAsTextOnly', () => {
    const table = renderStandings({ rows: [row('<b>x</b>', 1, 0, 11, 7)] });
    expect(table.querySelector('b')).toBeNull();
    expect(table.querySelector('tbody th')?.textContent).toBe('<b>x</b>');
  });
});
