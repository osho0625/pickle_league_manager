import { describe, expect, it } from 'vitest';
import type { Gender } from '@/domain/practice/gender';
import { PAIR_KINDS, pairKindOf } from '@/domain/practice/pair-kind';
import type { PairKind } from '@/domain/practice/pair-kind';

describe('pairKindOf', () => {
  const cases: ReadonlyArray<[Gender, Gender, PairKind]> = [
    ['MALE', 'MALE', 'MM'],
    ['MALE', 'FEMALE', 'MX'],
    ['MALE', 'UNSET', 'MM'],
    ['FEMALE', 'MALE', 'MX'],
    ['FEMALE', 'FEMALE', 'FF'],
    ['FEMALE', 'UNSET', 'MX'],
    ['UNSET', 'MALE', 'MM'],
    ['UNSET', 'FEMALE', 'MX'],
    ['UNSET', 'UNSET', 'MM'],
  ];

  it.each(cases)('pairKindOf_with%s_and_%s_returns%s', (a, b, expected) => {
    expect(pairKindOf(a, b)).toBe(expected);
  });

  it('pairKindOf_isSymmetricForAllCombinations', () => {
    const genders: Gender[] = ['MALE', 'FEMALE', 'UNSET'];
    for (const a of genders) {
      for (const b of genders) {
        expect(pairKindOf(a, b)).toBe(pairKindOf(b, a));
      }
    }
  });
});

describe('PAIR_KINDS', () => {
  it('PAIR_KINDS_hasThreeKindsInOrder', () => {
    expect(PAIR_KINDS).toEqual(['MM', 'FF', 'MX']);
  });
});