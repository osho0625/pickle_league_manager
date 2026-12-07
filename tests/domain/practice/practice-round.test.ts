import { describe, expect, it } from 'vitest';
import { DomainValidationError } from '@/domain/errors/domain-errors';
import { PracticeMatch } from '@/domain/practice/practice-match';
import { PracticeRound } from '@/domain/practice/practice-round';
import { memberIdOf, memberNumberOf } from '../../support/member-ids';

const id = (n: number) => memberIdOf(n);
const ids = (...n: number[]) => n.map(id);
const matchOf = (court: number, a: [number, number], b: [number, number]) =>
  PracticeMatch.of(court, [id(a[0]), id(a[1])], [id(b[0]), id(b[1])]);

describe('PracticeRound.of', () => {
  it('of_withRestingPlayer_succeeds', () => {
    const round = PracticeRound.of(1, ids(1, 2, 3, 4, 5), [matchOf(1, [1, 2], [3, 4])], ids(5));
    expect(round.number).toBe(1);
    expect(round.resting.map(memberNumberOf)).toEqual([5]);
  });

  it('of_withNoRestingAndNoMatches_succeedsForEmptyParticipants', () => {
    expect(PracticeRound.of(1, [], [], []).matches).toHaveLength(0);
  });

  it.each([0, -1, 1.5])('of_withRoundNumber%s_throws', (n) => {
    expect(() => PracticeRound.of(n, ids(1, 2, 3, 4), [matchOf(1, [1, 2], [3, 4])], [])).toThrow(DomainValidationError);
  });

  it('of_withMatchPlayerOutsideParticipants_throws', () => {
    expect(() => PracticeRound.of(1, ids(1, 2, 3), [matchOf(1, [1, 2], [3, 4])], [])).toThrow(DomainValidationError);
  });

  it('of_withSamePlayerInTwoMatches_throws', () => {
    expect(() =>
      PracticeRound.of(1, ids(1, 2, 3, 4, 5, 6), [matchOf(1, [1, 2], [3, 4]), matchOf(2, [1, 5], [6, 3])], []),
    ).toThrow(DomainValidationError);
  });

  it('of_withRestingMissingSomeone_throws', () => {
    expect(() => PracticeRound.of(1, ids(1, 2, 3, 4, 5), [matchOf(1, [1, 2], [3, 4])], [])).toThrow(DomainValidationError);
  });

  it('of_withRestingPlayerWhoPlays_throws', () => {
    expect(() => PracticeRound.of(1, ids(1, 2, 3, 4), [matchOf(1, [1, 2], [3, 4])], ids(1))).toThrow(DomainValidationError);
  });

  it('of_withRestingNotInParticipants_throws', () => {
    expect(() => PracticeRound.of(1, ids(1, 2, 3, 4), [matchOf(1, [1, 2], [3, 4])], ids(9))).toThrow(DomainValidationError);
  });

  it('of_withDuplicateRestingOrParticipants_throws', () => {
    expect(() => PracticeRound.of(1, ids(1, 2, 3, 4, 5), [matchOf(1, [1, 2], [3, 4])], ids(5, 5))).toThrow(DomainValidationError);
    expect(() => PracticeRound.of(1, ids(1, 2, 3, 4, 4), [matchOf(1, [1, 2], [3, 4])], [])).toThrow(DomainValidationError);
  });
});

describe('PracticeRound.playing', () => {
  it('playing_returnsMatchPlayersInOrder', () => {
    const round = PracticeRound.of(1, ids(1, 2, 3, 4, 5, 6, 7, 8, 9), [matchOf(1, [1, 2], [3, 4]), matchOf(2, [5, 6], [7, 8])], ids(9));
    expect(round.playing().map(memberNumberOf)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });
});

describe('PracticeRound.withMatches', () => {
  it('withMatches_replacesMatchesAndRestingKeepingNumberAndParticipants', () => {
    const original = PracticeRound.of(3, ids(1, 2, 3, 4, 5), [matchOf(1, [1, 2], [3, 4])], ids(5));
    const next = original.withMatches([matchOf(1, [1, 5], [3, 4])], ids(2));
    expect(next.number).toBe(3);
    expect(next.participants.map(memberNumberOf)).toEqual([1, 2, 3, 4, 5]);
    expect(next.resting.map(memberNumberOf)).toEqual([2]);
    expect(original.resting.map(memberNumberOf)).toEqual([5]);
  });

  it('withMatches_withInconsistentResting_throws', () => {
    const original = PracticeRound.of(1, ids(1, 2, 3, 4, 5), [matchOf(1, [1, 2], [3, 4])], ids(5));
    expect(() => original.withMatches([matchOf(1, [1, 2], [3, 4])], [])).toThrow(DomainValidationError);
  });
});

describe('PracticeRound.matchAt', () => {
  it('matchAt_withExistingCourt_returnsMatch', () => {
    const round = PracticeRound.of(1, ids(1, 2, 3, 4, 5, 6, 7, 8), [matchOf(1, [1, 2], [3, 4]), matchOf(2, [5, 6], [7, 8])], []);
    expect(round.matchAt(2)?.members().map(memberNumberOf)).toEqual([5, 6, 7, 8]);
  });

  it('matchAt_withMissingCourt_returnsUndefined', () => {
    const round = PracticeRound.of(1, ids(1, 2, 3, 4), [matchOf(1, [1, 2], [3, 4])], []);
    expect(round.matchAt(2)).toBeUndefined();
  });
});