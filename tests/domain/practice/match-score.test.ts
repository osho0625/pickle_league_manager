import { describe, expect, it } from 'vitest';
import { DomainValidationError } from '@/domain/errors/domain-errors';
import { ScoreValue } from '@/domain/practice/match-score';

describe('ScoreValue', () => {
  it('of_withZeroAndThirty_succeeds', () => {
    expect(ScoreValue.of(0).value).toBe(0);
    expect(ScoreValue.of(30).value).toBe(30);
  });

  it('of_withBounds_exposesMinAndMax', () => {
    expect(ScoreValue.MIN).toBe(0);
    expect(ScoreValue.MAX).toBe(30);
  });

  it.each([-1, 31, 99, 100, 1.5, Number.NaN, Number.POSITIVE_INFINITY])('of_with%s_throwsOutOfRange', (n) => {
    expect(() => ScoreValue.of(n)).toThrow(DomainValidationError);
  });

  it('of_withOutOfRange_reportsScoreFieldWithBounds', () => {
    try {
      ScoreValue.of(31);
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(DomainValidationError);
      expect((error as DomainValidationError).issues).toEqual([
        { field: 'score', code: 'OUT_OF_RANGE', params: { min: 0, max: 30 } },
      ]);
    }
  });

  it('clamp_isNotProvided_halfInputAndRoundingAreAbolished', () => {
    expect('clamp' in ScoreValue).toBe(false);
  });
});