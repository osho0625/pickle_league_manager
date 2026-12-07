import { describe, expect, it } from 'vitest';
import { DomainValidationError } from '@/domain/errors/domain-errors';
import { PracticeRoundNumber } from '@/domain/practice/practice-round-number';

describe('PracticeRoundNumber.parse', () => {
  it.each([1, 2, 199, 200])('parse_withInRange(%i)_returnsOk', (n) => {
    const result = PracticeRoundNumber.parse(n);
    expect(result.ok && result.value.value).toBe(n);
  });

  it.each([0, -1, 201, 1.5, Number.NaN])('parse_withOutOfRange(%s)_returnsOutOfRange', (n) => {
    expect(PracticeRoundNumber.parse(n)).toEqual({
      ok: false,
      error: { field: 'practiceRoundNumber', code: 'OUT_OF_RANGE', params: { min: 1, max: 200 } },
    });
  });

  it('of_withInvalid_throws', () => {
    expect(() => PracticeRoundNumber.of(0)).toThrow(DomainValidationError);
  });
});

describe('PracticeRoundNumber.first / next', () => {
  it('first_returnsOne', () => {
    expect(PracticeRoundNumber.first().value).toBe(1);
  });

  it('next_withNoRounds_returnsOne', () => {
    const result = PracticeRoundNumber.next([]);
    expect(result.ok && result.value.value).toBe(1);
  });

  it('next_withExistingRounds_returnsMaxPlusOneRegardlessOfOrder', () => {
    const result = PracticeRoundNumber.next([PracticeRoundNumber.of(3), PracticeRoundNumber.of(1), PracticeRoundNumber.of(2)]);
    expect(result.ok && result.value.value).toBe(4);
  });

  it('next_withMaxRound_returnsOutOfRange', () => {
    const result = PracticeRoundNumber.next([PracticeRoundNumber.of(200)]);
    expect(result.ok).toBe(false);
  });

  it('next_with199_returns200', () => {
    const result = PracticeRoundNumber.next([PracticeRoundNumber.of(199)]);
    expect(result.ok && result.value.value).toBe(200);
  });
});

describe('PracticeRoundNumber.equals / compareTo', () => {
  it('equals_and_compareTo_workByValue', () => {
    expect(PracticeRoundNumber.of(2).equals(PracticeRoundNumber.of(2))).toBe(true);
    expect(PracticeRoundNumber.of(2).equals(PracticeRoundNumber.of(3))).toBe(false);
    expect(PracticeRoundNumber.of(2).compareTo(PracticeRoundNumber.of(3))).toBeLessThan(0);
  });
});
