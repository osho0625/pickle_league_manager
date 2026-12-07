import { describe, expect, it } from 'vitest';
import { MATCHUP_KINDS, matchupKindOf } from '@/domain/practice/matchup-kind';
import type { MatchupKind } from '@/domain/practice/matchup-kind';
import type { PairKind } from '@/domain/practice/pair-kind';

describe('matchupKindOf', () => {
  const cases: ReadonlyArray<[PairKind, PairKind, MatchupKind]> = [
    ['MM', 'MM', 'MM_MM'],
    ['FF', 'FF', 'FF_FF'],
    ['MX', 'MX', 'MX_MX'],
    ['MM', 'FF', 'MM_FF'],
    ['FF', 'MM', 'MM_FF'],
    ['MM', 'MX', 'MM_MX'],
    ['MX', 'MM', 'MM_MX'],
    ['FF', 'MX', 'FF_MX'],
    ['MX', 'FF', 'FF_MX'],
  ];

  it.each(cases)('matchupKindOf_with%s_and_%s_returns%s', (a, b, expected) => {
    expect(matchupKindOf(a, b)).toBe(expected);
  });

  it('matchupKindOf_coversExactlySixKinds', () => {
    const kinds: PairKind[] = ['MM', 'FF', 'MX'];
    const produced = new Set(kinds.flatMap((a) => kinds.map((b) => matchupKindOf(a, b))));
    expect([...produced].sort()).toEqual([...MATCHUP_KINDS].sort());
  });
});

describe('MATCHUP_KINDS', () => {
  it('MATCHUP_KINDS_isInDefinedOrder', () => {
    expect(MATCHUP_KINDS).toEqual(['MM_MM', 'FF_FF', 'MX_MX', 'MM_FF', 'MM_MX', 'FF_MX']);
  });
});