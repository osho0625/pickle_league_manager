import { describe, expect, it } from 'vitest';
import { DomainValidationError, RoundOutOfRangeError } from '@/domain/errors/domain-errors';
import { CurrentRound } from '@/domain/schedule/current-round';

describe('CurrentRound.of', () => {
  it('of_withZero_returnsNotStarted', () => {
    const round = CurrentRound.of(0, 14);
    expect(round).toBe(CurrentRound.NOT_STARTED);
    expect(round.isNotStarted()).toBe(true);
    expect(round.toInt()).toBe(0);
  });

  it.each([1, 7, 14])('of_with%iOfFourteenRounds_keepsRound', (n) => {
    const round = CurrentRound.of(n, 14);
    expect(round.isNotStarted()).toBe(false);
    expect(round.toInt()).toBe(n);
  });

  it('of_withRoundCountPlusOne_throwsRoundOutOfRange', () => {
    expect(() => CurrentRound.of(15, 14)).toThrow(RoundOutOfRangeError);
    expect(() => CurrentRound.of(15, 14)).toThrow(expect.objectContaining({ target: 15, roundCount: 14 }));
  });

  it('of_withOneAndEmptyTable_throwsRoundOutOfRange', () => {
    expect(() => CurrentRound.of(1, 0)).toThrow(RoundOutOfRangeError);
    expect(CurrentRound.of(0, 0).isNotStarted()).toBe(true);
  });

  it.each([-1, 1.5, Number.NaN])('of_withInvalid%s_throwsDomainValidationError', (n) => {
    expect(() => CurrentRound.of(n, 14)).toThrow(DomainValidationError);
  });
});

describe('CurrentRound.roundNumber', () => {
  it('roundNumber_withNotStarted_returnsNull', () => {
    expect(CurrentRound.NOT_STARTED.roundNumber()).toBeNull();
  });

  it('roundNumber_withRoundThree_returnsRoundNumberThree', () => {
    expect(CurrentRound.of(3, 14).roundNumber()?.value).toBe(3);
  });
});

describe('CurrentRound.next', () => {
  it('next_withNotStarted_returnsRoundOne', () => {
    expect(CurrentRound.NOT_STARTED.next(14).toInt()).toBe(1);
  });

  it('next_withMiddleRound_incrementsByOne', () => {
    expect(CurrentRound.of(5, 14).next(14).toInt()).toBe(6);
  });

  it('next_withRoundBeforeLast_reachesLastRound', () => {
    expect(CurrentRound.of(13, 14).next(14).toInt()).toBe(14);
  });

  it('next_withLastRound_throwsRoundOutOfRange', () => {
    expect(() => CurrentRound.of(14, 14).next(14)).toThrow(expect.objectContaining({ target: 15, roundCount: 14 }));
  });

  it('next_withEmptyTable_throwsRoundOutOfRange', () => {
    expect(() => CurrentRound.NOT_STARTED.next(0)).toThrow(RoundOutOfRangeError);
  });
});

describe('CurrentRound.previous', () => {
  it('previous_withMiddleRound_decrementsByOne', () => {
    expect(CurrentRound.of(5, 14).previous().toInt()).toBe(4);
  });

  it('previous_withRoundOne_returnsNotStarted', () => {
    expect(CurrentRound.of(1, 14).previous()).toBe(CurrentRound.NOT_STARTED);
  });

  it('previous_withNotStarted_throwsRoundOutOfRangeWithoutUpperBound', () => {
    expect(() => CurrentRound.NOT_STARTED.previous()).toThrow(expect.objectContaining({ target: -1, roundCount: null }));
  });
});

describe('CurrentRound.canGoNext / canGoPrevious', () => {
  it('canGoNext_withNotStartedMiddleAndLast_matchesRoundCount', () => {
    expect(CurrentRound.NOT_STARTED.canGoNext(14)).toBe(true);
    expect(CurrentRound.of(13, 14).canGoNext(14)).toBe(true);
    expect(CurrentRound.of(14, 14).canGoNext(14)).toBe(false);
    expect(CurrentRound.NOT_STARTED.canGoNext(0)).toBe(false);
  });

  it('canGoPrevious_withNotStartedAndStarted_matchesState', () => {
    expect(CurrentRound.NOT_STARTED.canGoPrevious()).toBe(false);
    expect(CurrentRound.of(1, 14).canGoPrevious()).toBe(true);
    expect(CurrentRound.of(14, 14).canGoPrevious()).toBe(true);
  });
});
