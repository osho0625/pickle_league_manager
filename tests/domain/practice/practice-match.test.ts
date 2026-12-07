import { describe, expect, it } from 'vitest';
import { DomainValidationError } from '@/domain/errors/domain-errors';
import { MatchResult } from '@/domain/practice/match-result';
import { PracticeMatch } from '@/domain/practice/practice-match';
import { memberIdOf, memberNumberOf } from '../../support/member-ids';

const id = (n: number) => memberIdOf(n);
function scoredOrThrow(a: number, b: number): MatchResult {
  const result = MatchResult.scored(a, b);
  if (!result.ok) {
    throw new Error('invalid result');
  }
  return result.value;
}
const match = (court = 1) => PracticeMatch.of(court, [id(1), id(2)], [id(3), id(4)]);

describe('PracticeMatch.of / members / has', () => {
  it('of_withValidInput_hasEmptyScoreByDefault', () => {
    const m = match(2);
    expect(m.courtNumber).toBe(2);
    expect(m.result.isScored()).toBe(false);
  });

  it('of_withResult_keepsResult', () => {
    const m = PracticeMatch.of(1, [id(1), id(2)], [id(3), id(4)], scoredOrThrow(11, 9));
    expect(m.result.winner()).toBe('A');
  });

  it.each([0, -1, 1.5, Number.NaN])('of_withCourtNumber%s_throws', (court) => {
    expect(() => PracticeMatch.of(court, [id(1), id(2)], [id(3), id(4)])).toThrow(DomainValidationError);
  });

  it('of_withDuplicateInSamePair_throws', () => {
    expect(() => PracticeMatch.of(1, [id(1), id(1)], [id(3), id(4)])).toThrow(DomainValidationError);
  });

  it('of_withDuplicateAcrossPairs_throws', () => {
    expect(() => PracticeMatch.of(1, [id(1), id(2)], [id(2), id(4)])).toThrow(DomainValidationError);
  });

  it('members_returnsInOrderA1A2B1B2', () => {
    expect(match().members().map(memberNumberOf)).toEqual([1, 2, 3, 4]);
  });

  it('has_withPlayerAndOutsider_returnsTrueAndFalse', () => {
    expect(match().has(id(3))).toBe(true);
    expect(match().has(id(5))).toBe(false);
  });
});

describe('PracticeMatch.withResult', () => {
  it('withResult_returnsNewInstanceAndKeepsOriginal', () => {
    const original = match();
    const scored = original.withResult(scoredOrThrow(11, 5));
    expect(scored).not.toBe(original);
    expect(scored.result.isScored()).toBe(true);
    expect(original.result.isScored()).toBe(false);
    expect(scored.courtNumber).toBe(1);
  });
});

describe('PracticeMatch.sameLineupAs', () => {
  it('sameLineupAs_withSwappedOrderInsidePairs_returnsTrue', () => {
    const other = PracticeMatch.of(2, [id(2), id(1)], [id(4), id(3)]);
    expect(match().sameLineupAs(other)).toBe(true);
  });

  it('sameLineupAs_withDifferentPartner_returnsFalse', () => {
    const other = PracticeMatch.of(1, [id(1), id(3)], [id(2), id(4)]);
    expect(match().sameLineupAs(other)).toBe(false);
  });

  it('sameLineupAs_withPairsSwappedBetweenAAndB_returnsFalse', () => {
    const other = PracticeMatch.of(1, [id(3), id(4)], [id(1), id(2)]);
    expect(match().sameLineupAs(other)).toBe(false);
  });

  it('sameLineupAs_withDifferentPlayer_returnsFalse', () => {
    const other = PracticeMatch.of(1, [id(1), id(2)], [id(3), id(5)]);
    expect(match().sameLineupAs(other)).toBe(false);
  });

  it('sameLineupAs_ignoresScoreAndCourt', () => {
    const other = match(3).withResult(scoredOrThrow(1, 2));
    expect(match().sameLineupAs(other)).toBe(true);
  });
});