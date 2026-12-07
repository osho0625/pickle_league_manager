import { describe, expect, it } from 'vitest';
import { MatchResult } from '@/domain/practice/match-result';
import type { PracticeResult } from '@/domain/practice/practice-error';

function unwrap(result: PracticeResult<MatchResult>): MatchResult {
  if (!result.ok) {
    throw new Error(`unexpected failure: ${result.error.code}`);
  }
  return result.value;
}

describe('MatchResult.none', () => {
  it('none_hasNoScoresAndNoWinner', () => {
    const result = MatchResult.none();
    expect(result.isScored()).toBe(false);
    expect(result.a).toBeNull();
    expect(result.b).toBeNull();
    expect(result.winner()).toBeNull();
  });
});

describe('MatchResult.scored', () => {
  it.each([
    [0, 0],
    [30, 30],
    [0, 30],
    [30, 0],
    [11, 9],
  ])('scored_with(%i,%i)_succeeds', (a, b) => {
    const result = unwrap(MatchResult.scored(a, b));
    expect(result.isScored()).toBe(true);
    expect(result.a).toBe(a);
    expect(result.b).toBe(b);
  });

  it.each([
    [-1, 0],
    [0, -1],
    [31, 0],
    [0, 31],
    [1.5, 0],
    [0, Number.NaN],
    [Number.POSITIVE_INFINITY, 0],
  ])('scored_withOutOfRange(%f,%f)_returnsResultOutOfRange', (a, b) => {
    const result = MatchResult.scored(a, b);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('RESULT_OUT_OF_RANGE');
      expect(result.error.params).toEqual({ min: 0, max: 30 });
    }
  });
});

describe('MatchResult.fromDrum', () => {
  it('fromDrum_withBothNull_returnsNone', () => {
    expect(unwrap(MatchResult.fromDrum(null, null)).isScored()).toBe(false);
  });

  it('fromDrum_withOnlyFirstMoved_treatsSecondAsZero', () => {
    const result = unwrap(MatchResult.fromDrum(7, null));
    expect([result.a, result.b]).toEqual([7, 0]);
  });

  it('fromDrum_withOnlySecondMoved_treatsFirstAsZero', () => {
    const result = unwrap(MatchResult.fromDrum(null, 5));
    expect([result.a, result.b]).toEqual([0, 5]);
  });

  it('fromDrum_withBothMoved_keepsValues', () => {
    const result = unwrap(MatchResult.fromDrum(11, 3));
    expect([result.a, result.b]).toEqual([11, 3]);
  });

  it('fromDrum_withBothZero_isScoredDraw', () => {
    const result = unwrap(MatchResult.fromDrum(0, 0));
    expect(result.isScored()).toBe(true);
    expect(result.winner()).toBe('DRAW');
  });

  it('fromDrum_withOutOfRange_returnsResultOutOfRange', () => {
    const result = MatchResult.fromDrum(31, null);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('RESULT_OUT_OF_RANGE');
    }
  });
});

describe('MatchResult.winner', () => {
  it('winner_whenAHigher_returnsA', () => {
    expect(unwrap(MatchResult.scored(11, 9)).winner()).toBe('A');
  });

  it('winner_whenBHigher_returnsB', () => {
    expect(unwrap(MatchResult.scored(9, 11)).winner()).toBe('B');
  });

  it('winner_whenSame_returnsDraw', () => {
    expect(unwrap(MatchResult.scored(5, 5)).winner()).toBe('DRAW');
  });

  it('winner_zeroVsZero_returnsDraw', () => {
    expect(unwrap(MatchResult.scored(0, 0)).winner()).toBe('DRAW');
  });
});

describe('MatchResult.clear・equals', () => {
  it('clear_returnsNoneAndKeepsOriginal', () => {
    const original = unwrap(MatchResult.scored(3, 4));
    const cleared = original.clear();
    expect(cleared.isScored()).toBe(false);
    expect(original.isScored()).toBe(true);
  });

  it('equals_comparesScores', () => {
    expect(unwrap(MatchResult.scored(3, 4)).equals(unwrap(MatchResult.scored(3, 4)))).toBe(true);
    expect(unwrap(MatchResult.scored(3, 4)).equals(unwrap(MatchResult.scored(4, 3)))).toBe(false);
    expect(MatchResult.none().equals(MatchResult.none())).toBe(true);
    expect(MatchResult.none().equals(unwrap(MatchResult.scored(0, 0)))).toBe(false);
  });
});