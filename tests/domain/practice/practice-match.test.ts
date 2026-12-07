import { describe, expect, it } from 'vitest';
import { DomainValidationError } from '@/domain/errors/domain-errors';
import { MatchScore } from '@/domain/practice/match-score';
import { PracticeMatch } from '@/domain/practice/practice-match';
import { memberIdOf, memberNumberOf } from '../../support/member-ids';

const id = (n: number) => memberIdOf(n);
const match = (court = 1) => PracticeMatch.of(court, [id(1), id(2)], [id(3), id(4)]);

describe('PracticeMatch.of / members / has', () => {
  it('of_withValidInput_hasEmptyScoreByDefault', () => {
    const m = match(2);
    expect(m.courtNumber).toBe(2);
    expect(m.score.hasAny()).toBe(false);
  });

  it('of_withScore_keepsScore', () => {
    const m = PracticeMatch.of(1, [id(1), id(2)], [id(3), id(4)], MatchScore.of(11, 9));
    expect(m.score.winner()).toBe('A');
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

describe('PracticeMatch.withScore', () => {
  it('withScore_returnsNewInstanceAndKeepsOriginal', () => {
    const original = match();
    const scored = original.withScore(MatchScore.of(11, 5));
    expect(scored).not.toBe(original);
    expect(scored.score.isRecorded()).toBe(true);
    expect(original.score.isRecorded()).toBe(false);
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
    const other = match(3).withScore(MatchScore.of(1, 2));
    expect(match().sameLineupAs(other)).toBe(true);
  });
});