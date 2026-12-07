import { describe, expect, it } from 'vitest';
import { PracticeStandings } from '@/domain/practice/practice-standings';
import type { ScoredMatchRecord } from '@/domain/practice/scored-match-record';

const rec = (a: [string, string], b: [string, string], scoreA: number, scoreB: number): ScoredMatchRecord => ({
  names: [a[0], a[1], b[0], b[1]],
  scoreA,
  scoreB,
});

const rowOf = (standings: PracticeStandings, name: string) => standings.rows.find((r) => r.name === name);

describe('PracticeStandings.of', () => {
  it('of_withNoRecords_hasNoRows', () => {
    expect(PracticeStandings.of([]).rows).toEqual([]);
  });

  it('of_withOneMatch_givesWinnersAndLosersToBothMembersOfPair', () => {
    const standings = PracticeStandings.of([rec(['A', 'B'], ['C', 'D'], 11, 7)]);
    expect(rowOf(standings, 'A')).toEqual({ name: 'A', wins: 1, losses: 0, draws: 0, pointsFor: 11, pointsAgainst: 7, pointDiff: 4 });
    expect(rowOf(standings, 'B')).toMatchObject({ wins: 1 });
    expect(rowOf(standings, 'C')).toEqual({ name: 'C', wins: 0, losses: 1, draws: 0, pointsFor: 7, pointsAgainst: 11, pointDiff: -4 });
    expect(rowOf(standings, 'D')).toMatchObject({ losses: 1 });
  });

  it('of_withPairBWinning_countsPairBAsWinners', () => {
    const standings = PracticeStandings.of([rec(['A', 'B'], ['C', 'D'], 5, 11)]);
    expect(rowOf(standings, 'C')).toMatchObject({ wins: 1, pointsFor: 11, pointsAgainst: 5 });
    expect(rowOf(standings, 'A')).toMatchObject({ losses: 1, pointsFor: 5, pointsAgainst: 11 });
  });

  it('of_acrossTwoSessions_sumsToThreeWinsTwoLossesAC064', () => {
    const sessionX = [
      rec(['山口', 'p1'], ['q1', 'q2'], 11, 8),
      rec(['q3', 'q4'], ['山口', 'p2'], 9, 12),
      rec(['山口', 'p3'], ['q5', 'q6'], 7, 8),
    ];
    const sessionY = [rec(['山口', 'p4'], ['q7', 'q8'], 10, 7), rec(['q9', 'q10'], ['山口', 'p5'], 10, 8)];
    expect(rowOf(PracticeStandings.of(sessionX), '山口')).toMatchObject({ wins: 2, losses: 1, pointsFor: 30, pointsAgainst: 25 });
    expect(rowOf(PracticeStandings.of(sessionY), '山口')).toMatchObject({ wins: 1, losses: 1, pointsFor: 18, pointsAgainst: 17 });
    expect(rowOf(PracticeStandings.of([...sessionX, ...sessionY]), '山口')).toEqual({
      name: '山口',
      wins: 3,
      losses: 2,
      draws: 0,
      pointsFor: 48,
      pointsAgainst: 42,
      pointDiff: 6,
    });
  });

  it('of_withDraw_countsDrawForBothPairsAndAddsPoints', () => {
    const standings = PracticeStandings.of([rec(['A', 'B'], ['C', 'D'], 8, 8)]);
    expect(rowOf(standings, 'A')).toEqual({ name: 'A', wins: 0, losses: 0, draws: 1, pointsFor: 8, pointsAgainst: 8, pointDiff: 0 });
    expect(rowOf(standings, 'D')).toMatchObject({ draws: 1, wins: 0, losses: 0, pointsFor: 8 });
  });

  it('of_withNamesDifferingByWidthOrSpace_keepsThemSeparate', () => {
    const standings = PracticeStandings.of([rec(['AB', 'ＡＢ'], ['A B', 'C'], 11, 5)]);
    expect(standings.rows.map((r) => r.name).sort()).toEqual(['A B', 'AB', 'C', 'ＡＢ'].sort());
  });
});

describe('PracticeStandings.of: 並び', () => {
  it('of_sortsByWinsDescendingFirst', () => {
    const standings = PracticeStandings.of([
      rec(['A', 'x'], ['B', 'y'], 11, 0),
      rec(['A', 'z'], ['C', 'w'], 11, 10),
      rec(['B', 'p'], ['D', 'q'], 11, 10),
    ]);
    const order = standings.rows.map((r) => r.name);
    expect(order.indexOf('A')).toBeLessThan(order.indexOf('B'));
    expect(rowOf(standings, 'A')?.wins).toBe(2);
  });

  it('of_withSameWins_sortsByPointDiffDescending', () => {
    const standings = PracticeStandings.of([rec(['A', 'a'], ['X', 'x'], 11, 10), rec(['B', 'b'], ['Y', 'y'], 11, 2)]);
    const order = standings.rows.map((r) => r.name);
    expect(order.indexOf('B')).toBeLessThan(order.indexOf('A'));
  });

  it('of_withSameWinsAndDiff_sortsByCodePointNotReading', () => {
    // 同成績の4人。コードポイントは 佐藤(4F50) < 山口(5C71) < 田中(7530) < 鈴木(9234)
    const standings = PracticeStandings.of([rec(['山口', '田中'], ['佐藤', '鈴木'], 8, 8)]);
    expect(standings.rows.map((r) => r.name)).toEqual(['佐藤', '山口', '田中', '鈴木']);
  });

  it('of_withSurrogatePairName_ordersByCodePointNotUtf16Unit', () => {
    // 'ｱ'(U+FF71) は 😀(U+1F600) より前。UTF-16 の単位比較だと 😀(0xD83D) が前になってしまう
    const standings = PracticeStandings.of([rec(['😀', 'ｱ'], ['x', 'y'], 8, 8)]);
    const order = standings.rows.map((r) => r.name);
    expect(order.indexOf('ｱ')).toBeLessThan(order.indexOf('😀'));
  });

  it('of_withPrefixName_sortsShorterFirst', () => {
    const standings = PracticeStandings.of([rec(['山口', '山口A'], ['x', 'y'], 8, 8)]);
    const order = standings.rows.map((r) => r.name);
    expect(order.indexOf('山口')).toBeLessThan(order.indexOf('山口A'));
  });
});