import { describe, expect, it } from 'vitest';
import { DomainValidationError } from '@/domain/errors/domain-errors';
import { CourtId } from '@/domain/schedule/court-id';

describe('CourtId.parse / of', () => {
  it.each(['A', 'B', 'C', 'D', 'E', 'F'])('of_with%s_keepsLetter', (letter) => {
    expect(CourtId.of(letter).letter).toBe(letter);
  });

  it.each([
    ['a', 'A'],
    ['ｂ', 'B'],
    ['Ｃ', 'C'],
    [' d ', 'D'],
    ['\u3000Ｅ', 'E'],
  ])('parse_with%j_normalizesTo%s', (raw, letter) => {
    const result = CourtId.parse(raw);
    expect(result.ok && result.value.letter).toBe(letter);
  });

  it.each(['', 'G', 'AA', '1', 'あ', 'A B'])('parse_withInvalid%j_returnsInvalidFormat', (raw) => {
    expect(CourtId.parse(raw)).toEqual({ ok: false, error: { field: 'court', code: 'INVALID_FORMAT' } });
  });

  it('of_withInvalid_throwsDomainValidationError', () => {
    expect(() => CourtId.of('G')).toThrow(DomainValidationError);
  });

  it('index_withLetters_startsAtZeroForA', () => {
    expect(CourtId.of('A').index).toBe(0);
    expect(CourtId.of('F').index).toBe(5);
  });
});

describe('CourtId.all / upTo', () => {
  it('all_always_returnsSixCourtsInOrder', () => {
    expect(CourtId.all().map((court) => court.letter)).toEqual(['A', 'B', 'C', 'D', 'E', 'F']);
  });

  it('all_whenResultModified_doesNotAffectNextCall', () => {
    CourtId.all().pop();
    expect(CourtId.all()).toHaveLength(6);
  });

  it.each([1, 3, 6])('upTo_with%i_returnsLeadingCourts', (count) => {
    expect(CourtId.upTo(count).map((court) => court.letter)).toEqual(['A', 'B', 'C', 'D', 'E', 'F'].slice(0, count));
  });

  it.each([0, 7, -1, 2.5, Number.NaN])('upTo_withInvalid%s_throwsOutOfRange', (count) => {
    expect(() => CourtId.upTo(count)).toThrow(
      expect.objectContaining({ issues: [{ field: 'courtCount', code: 'OUT_OF_RANGE', params: { min: 1, max: 6 } }] }),
    );
  });
});

describe('CourtId.isWithin / compareTo', () => {
  it('isWithin_withCourtCount_comparesIndexToCount', () => {
    expect(CourtId.of('A').isWithin(1)).toBe(true);
    expect(CourtId.of('B').isWithin(1)).toBe(false);
    expect(CourtId.of('C').isWithin(3)).toBe(true);
    expect(CourtId.of('D').isWithin(3)).toBe(false);
    expect(CourtId.of('F').isWithin(6)).toBe(true);
  });

  it('compareTo_withEarlierLaterAndSame_returnsSignedDifference', () => {
    expect(CourtId.of('A').compareTo(CourtId.of('C'))).toBeLessThan(0);
    expect(CourtId.of('C').compareTo(CourtId.of('A'))).toBeGreaterThan(0);
    expect(CourtId.of('B').compareTo(CourtId.of('b'))).toBe(0);
  });
});
