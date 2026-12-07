import { describe, expect, it } from 'vitest';
import { DomainValidationError } from '@/domain/errors/domain-errors';
import { MatchScore, ScoreValue } from '@/domain/practice/match-score';

describe('ScoreValue', () => {
  it('of_withZeroAndNinetyNine_succeeds', () => {
    expect(ScoreValue.of(0).value).toBe(0);
    expect(ScoreValue.of(99).value).toBe(99);
  });

  it.each([-1, 100, 1.5, Number.NaN])('of_with%s_throwsOutOfRange', (n) => {
    expect(() => ScoreValue.of(n)).toThrow(DomainValidationError);
  });

  it('clamp_withOutOfRange_roundsToEnds', () => {
    expect(ScoreValue.clamp(-5).value).toBe(0);
    expect(ScoreValue.clamp(150).value).toBe(99);
    expect(ScoreValue.clamp(11).value).toBe(11);
  });

  it('clamp_withNonInteger_throws', () => {
    expect(() => ScoreValue.clamp(1.5)).toThrow(DomainValidationError);
  });
});

describe('MatchScore.empty / of', () => {
  it('empty_hasNoScores', () => {
    const score = MatchScore.empty();
    expect(score.a).toBeNull();
    expect(score.b).toBeNull();
  });

  it('of_withValues_holdsThem', () => {
    const score = MatchScore.of(11, null);
    expect(score.a?.value).toBe(11);
    expect(score.b).toBeNull();
  });

  it('of_withOutOfRange_throws', () => {
    expect(() => MatchScore.of(100, 0)).toThrow(DomainValidationError);
    expect(() => MatchScore.of(0, -1)).toThrow(DomainValidationError);
  });
});

describe('MatchScore.step', () => {
  it('step_fromEmptyWithPlusFive_startsFromZero', () => {
    const next = MatchScore.empty().step('A', 5);
    expect(next.a?.value).toBe(5);
    expect(next.b).toBeNull();
  });

  it('step_fromEmptyWithMinus_clampsToZero', () => {
    expect(MatchScore.empty().step('B', -1).b?.value).toBe(0);
  });

  it('step_atNinetyNineWithPlus_staysNinetyNine', () => {
    expect(MatchScore.of(99, 3).step('A', 1).a?.value).toBe(99);
    expect(MatchScore.of(98, 3).step('A', 5).a?.value).toBe(99);
  });

  it('step_atZeroWithMinus_staysZero', () => {
    expect(MatchScore.of(0, 3).step('A', -1).a?.value).toBe(0);
  });

  it('step_doesNotChangeOtherSideNorOriginal', () => {
    const original = MatchScore.of(10, 7);
    const next = original.step('B', 1);
    expect(next.a?.value).toBe(10);
    expect(next.b?.value).toBe(8);
    expect(original.b?.value).toBe(7);
  });
});

describe('MatchScore.isRecorded / hasAny', () => {
  it('isRecorded_withBoth_returnsTrue', () => {
    expect(MatchScore.of(0, 0).isRecorded()).toBe(true);
  });

  it('isRecorded_withOneOrNone_returnsFalse', () => {
    expect(MatchScore.of(3, null).isRecorded()).toBe(false);
    expect(MatchScore.empty().isRecorded()).toBe(false);
  });

  it('hasAny_withOneSide_returnsTrue', () => {
    expect(MatchScore.of(null, 0).hasAny()).toBe(true);
  });

  it('hasAny_withNone_returnsFalse', () => {
    expect(MatchScore.empty().hasAny()).toBe(false);
  });
});

describe('MatchScore.winner', () => {
  it('winner_withAHigher_returnsA', () => {
    expect(MatchScore.of(11, 9).winner()).toBe('A');
  });

  it('winner_withBHigher_returnsB', () => {
    expect(MatchScore.of(9, 11).winner()).toBe('B');
  });

  it('winner_withEqual_returnsDraw', () => {
    expect(MatchScore.of(10, 10).winner()).toBe('DRAW');
    expect(MatchScore.of(0, 0).winner()).toBe('DRAW');
  });

  it('winner_withUnrecorded_returnsNull', () => {
    expect(MatchScore.of(11, null).winner()).toBeNull();
    expect(MatchScore.empty().winner()).toBeNull();
  });
});