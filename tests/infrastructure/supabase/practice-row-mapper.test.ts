import { describe, expect, it } from 'vitest';
import { FormatError } from '@/infrastructure/supabase/json-reader';
import { genderOfCode, matchNamesOfRow, matchResultOfRow, standingOfRow } from '@/infrastructure/supabase/practice-row-mapper';

describe('genderOfCode', () => {
  it.each([
    ['M', 'MALE'],
    ['F', 'FEMALE'],
    ['U', 'UNSET'],
    ['X', 'UNSET'],
    [null, 'UNSET'],
    [undefined, 'UNSET'],
  ])('genderOfCode_with%s_returns%s', (raw, expected) => {
    expect(genderOfCode(raw)).toBe(expected);
  });
});

describe('matchResultOfRow', () => {
  it('matchResultOfRow_withScores_returnsScored', () => {
    const result = matchResultOfRow({ score1: 11, score2: 9 }, 'm');
    expect([result.isScored(), result.a, result.b]).toEqual([true, 11, 9]);
  });
  it.each([
    [{ score1: null, score2: null }],
    [{}],
    [{ score1: 11, score2: null }],
    [{ score1: undefined, score2: 3 }],
  ])('matchResultOfRow_withMissingScore_returnsNone(%j)', (row) => {
    expect(matchResultOfRow(row, 'm').isScored()).toBe(false);
  });
  it('matchResultOfRow_withNonInteger_throwsFormatError', () => {
    expect(() => matchResultOfRow({ score1: 1.5, score2: 2 }, 'm')).toThrow(FormatError);
    expect(() => matchResultOfRow({ score1: '11', score2: 2 }, 'm')).toThrow(FormatError);
  });
  it('matchResultOfRow_withNegativeScore_throwsFormatError', () => {
    expect(() => matchResultOfRow({ score1: -1, score2: 2 }, 'm')).toThrow(FormatError);
  });
});

describe('matchNamesOfRow', () => {
  it('matchNamesOfRow_withRow_keepsNamesAsIs', () => {
    expect(matchNamesOfRow({ p1a: '太郎', p1b: '次郎', p2a: '三郎', p2b: '四郎' }, 'm')).toEqual(['太郎', '次郎', '三郎', '四郎']);
  });
  it('matchNamesOfRow_withNonStringName_throwsFormatError', () => {
    expect(() => matchNamesOfRow({ p1a: '太郎', p1b: 1, p2a: 'a', p2b: 'b' }, 'm')).toThrow(FormatError);
  });
});

describe('standingOfRow', () => {
  const ROW = { name: '太郎', wins: 2, losses: 1, draws: 1, points_for: 40, points_against: 45 };
  it('standingOfRow_withRow_includesDrawsAndPointDiff', () => {
    expect(standingOfRow(ROW, 's')).toEqual({ name: '太郎', wins: 2, losses: 1, draws: 1, pointsFor: 40, pointsAgainst: 45, pointDiff: -5 });
  });
  it('standingOfRow_withoutDraws_throwsFormatError', () => {
    const rest: Record<string, unknown> = { ...ROW };
    delete rest['draws'];
    expect(() => standingOfRow(rest, 's')).toThrow(FormatError);
  });
});