import { describe, expect, it } from 'vitest';
import { DomainValidationError } from '@/domain/errors/domain-errors';
import { RoundNumber } from '@/domain/schedule/round-number';

describe('RoundNumber.parse / of', () => {
  it.each([1, 2, 14, 29, 30])('of_withValid%i_keepsValue', (n) => {
    expect(RoundNumber.of(n).value).toBe(n);
  });

  it.each([0, -1, 31, 1.5, Number.NaN, Number.POSITIVE_INFINITY])('of_withInvalid%s_throwsOutOfRange', (n) => {
    expect(() => RoundNumber.of(n)).toThrow(DomainValidationError);
    expect(RoundNumber.parse(n)).toEqual({
      ok: false,
      error: { field: 'round', code: 'OUT_OF_RANGE', params: { min: 1, max: 30 } },
    });
  });

  it('parse_withBoundaryValues_succeeds', () => {
    expect(RoundNumber.parse(1).ok).toBe(true);
    expect(RoundNumber.parse(30).ok).toBe(true);
  });

  it('max_always_is30', () => {
    expect(RoundNumber.MAX).toBe(30);
  });
});

describe('RoundNumber.equals / compareTo', () => {
  it('equals_withSameValue_returnsTrue', () => {
    expect(RoundNumber.of(3).equals(RoundNumber.of(3))).toBe(true);
  });

  it('equals_withDifferentValue_returnsFalse', () => {
    expect(RoundNumber.of(3).equals(RoundNumber.of(4))).toBe(false);
  });

  it('compareTo_withSmallerLargerAndEqual_returnsSignedDifference', () => {
    expect(RoundNumber.of(2).compareTo(RoundNumber.of(5))).toBeLessThan(0);
    expect(RoundNumber.of(5).compareTo(RoundNumber.of(2))).toBeGreaterThan(0);
    expect(RoundNumber.of(5).compareTo(RoundNumber.of(5))).toBe(0);
  });
});
