import { describe, expect, it } from 'vitest';
import {
  NO_PINNED_ROUNDS,
  resolveRoundNavigation,
  settlePinnedRound,
  type RoundNavigation,
} from '@/application/viewer/round-navigation';

/** 不変条件（設計書: isBase ⇔ back が null、前後は ±1、端は null、pin は基準以外のラウンドか null）を確かめる。 */
function expectInvariants(navigation: RoundNavigation): void {
  expect(navigation.isBase).toBe(navigation.back === null);
  expect(navigation.isBase).toBe(navigation.displayRound === navigation.baseRound);
  if (navigation.previous !== null) {
    expect(navigation.previous.round).toBe(navigation.displayRound - 1);
  }
  if (navigation.next !== null) {
    expect(navigation.next.round).toBe(navigation.displayRound + 1);
  }
  expect(navigation.previous === null).toBe(navigation.displayRound === 1);
  expect(navigation.next === null).toBe(navigation.displayRound === navigation.roundCount);
  for (const move of [navigation.previous, navigation.next, navigation.back]) {
    if (move !== null) {
      expect(move.pin === null || move.pin === move.round).toBe(true);
      expect(move.pin === null).toBe(move.round === navigation.baseRound);
    }
  }
}

describe('resolveRoundNavigation: 固定なし・固定あり', () => {
  it('resolveRoundNavigation_withoutPin_displaysBaseRound', () => {
    const navigation = resolveRoundNavigation({ baseRound: 3, pinnedRound: null, roundCount: 14 });
    expect(navigation).toEqual({
      displayRound: 3,
      baseRound: 3,
      roundCount: 14,
      isBase: true,
      previous: { round: 2, pin: 2 },
      next: { round: 4, pin: 4 },
      back: null,
    });
    expectInvariants(navigation);
  });

  it('resolveRoundNavigation_withPinOtherThanBase_displaysPinnedRoundAndBack', () => {
    const navigation = resolveRoundNavigation({ baseRound: 3, pinnedRound: 6, roundCount: 14 });
    expect(navigation.displayRound).toBe(6);
    expect(navigation.baseRound).toBe(3);
    expect(navigation.isBase).toBe(false);
    expect(navigation.previous).toEqual({ round: 5, pin: 5 });
    expect(navigation.next).toEqual({ round: 7, pin: 7 });
    expect(navigation.back).toEqual({ round: 3, pin: null });
    expectInvariants(navigation);
  });

  it('resolveRoundNavigation_withPinEqualToBase_treatsAsBase', () => {
    const navigation = resolveRoundNavigation({ baseRound: 5, pinnedRound: 5, roundCount: 14 });
    expect(navigation.isBase).toBe(true);
    expect(navigation.back).toBeNull();
    expectInvariants(navigation);
  });

  it('resolveRoundNavigation_movingOntoBase_returnsNullPin', () => {
    const fromBelow = resolveRoundNavigation({ baseRound: 5, pinnedRound: 4, roundCount: 14 });
    expect(fromBelow.next).toEqual({ round: 5, pin: null });
    const fromAbove = resolveRoundNavigation({ baseRound: 5, pinnedRound: 6, roundCount: 14 });
    expect(fromAbove.previous).toEqual({ round: 5, pin: null });
    expectInvariants(fromBelow);
    expectInvariants(fromAbove);
  });
});

describe('resolveRoundNavigation: 端と範囲外', () => {
  it('resolveRoundNavigation_atFirstRound_hasNoPrevious', () => {
    const navigation = resolveRoundNavigation({ baseRound: 1, pinnedRound: null, roundCount: 14 });
    expect(navigation.previous).toBeNull();
    expect(navigation.next).toEqual({ round: 2, pin: 2 });
    expectInvariants(navigation);
  });

  it('resolveRoundNavigation_atLastRound_hasNoNext', () => {
    const navigation = resolveRoundNavigation({ baseRound: 14, pinnedRound: null, roundCount: 14 });
    expect(navigation.next).toBeNull();
    expect(navigation.previous).toEqual({ round: 13, pin: 13 });
    expectInvariants(navigation);
  });

  it('resolveRoundNavigation_withSingleRound_hasNeitherPreviousNorNext', () => {
    const navigation = resolveRoundNavigation({ baseRound: 1, pinnedRound: null, roundCount: 1 });
    expect(navigation.previous).toBeNull();
    expect(navigation.next).toBeNull();
    expect(navigation.back).toBeNull();
    expectInvariants(navigation);
  });

  it('resolveRoundNavigation_withPinBeyondLastRound_clampsToLastRound', () => {
    const navigation = resolveRoundNavigation({ baseRound: 3, pinnedRound: 99, roundCount: 14 });
    expect(navigation.displayRound).toBe(14);
    expect(navigation.next).toBeNull();
    expectInvariants(navigation);
  });

  it('resolveRoundNavigation_withPinBelowOne_clampsToFirstRound', () => {
    const navigation = resolveRoundNavigation({ baseRound: 3, pinnedRound: 0, roundCount: 14 });
    expect(navigation.displayRound).toBe(1);
    expect(navigation.previous).toBeNull();
    expectInvariants(navigation);
  });

  it('resolveRoundNavigation_withBaseOutOfRange_clampsBaseToEnds', () => {
    const high = resolveRoundNavigation({ baseRound: 20, pinnedRound: null, roundCount: 14 });
    expect(high.baseRound).toBe(14);
    expect(high.displayRound).toBe(14);
    const low = resolveRoundNavigation({ baseRound: 0, pinnedRound: null, roundCount: 14 });
    expect(low.baseRound).toBe(1);
    expect(low.displayRound).toBe(1);
    expectInvariants(high);
    expectInvariants(low);
  });

  it('resolveRoundNavigation_withPinClampedOntoBase_treatsAsBase', () => {
    const navigation = resolveRoundNavigation({ baseRound: 14, pinnedRound: 99, roundCount: 14 });
    expect(navigation.isBase).toBe(true);
    expect(navigation.back).toBeNull();
    expectInvariants(navigation);
  });

  it('resolveRoundNavigation_forEveryBaseAndPinInSmallTable_keepsInvariants', () => {
    for (let base = 0; base <= 6; base += 1) {
      for (const pinned of [null, -1, 0, 1, 2, 3, 4, 5, 6, 7]) {
        expectInvariants(resolveRoundNavigation({ baseRound: base, pinnedRound: pinned, roundCount: 5 }));
      }
    }
  });
});

describe('resolveRoundNavigation: 入力の検査', () => {
  it('resolveRoundNavigation_withZeroRoundCount_throwsRangeError', () => {
    expect(() => resolveRoundNavigation({ baseRound: 1, pinnedRound: null, roundCount: 0 })).toThrow(RangeError);
  });

  it('resolveRoundNavigation_withFractionalRoundCount_throwsRangeError', () => {
    expect(() => resolveRoundNavigation({ baseRound: 1, pinnedRound: null, roundCount: 2.5 })).toThrow(RangeError);
  });

  it('resolveRoundNavigation_withFractionalBaseRound_throwsRangeError', () => {
    expect(() => resolveRoundNavigation({ baseRound: 1.5, pinnedRound: null, roundCount: 5 })).toThrow(RangeError);
  });

  it('resolveRoundNavigation_withFractionalPinnedRound_throwsRangeError', () => {
    expect(() => resolveRoundNavigation({ baseRound: 1, pinnedRound: 2.5, roundCount: 5 })).toThrow(RangeError);
  });
});

describe('settlePinnedRound', () => {
  it('settlePinnedRound_withoutPin_returnsNull', () => {
    expect(settlePinnedRound({ baseRound: 3, pinnedRound: null, roundCount: 14 })).toBeNull();
  });

  it('settlePinnedRound_withPinEqualToBase_returnsNull', () => {
    expect(settlePinnedRound({ baseRound: 3, pinnedRound: 3, roundCount: 14 })).toBeNull();
  });

  it('settlePinnedRound_withPinOtherThanBase_returnsPin', () => {
    expect(settlePinnedRound({ baseRound: 3, pinnedRound: 6, roundCount: 14 })).toBe(6);
  });

  it('settlePinnedRound_withPinBeyondLastRoundAndBaseIsLast_returnsNull', () => {
    expect(settlePinnedRound({ baseRound: 14, pinnedRound: 99, roundCount: 14 })).toBeNull();
  });

  it('settlePinnedRound_withPinBeyondLastRoundAndBaseIsNotLast_returnsClampedValue', () => {
    expect(settlePinnedRound({ baseRound: 3, pinnedRound: 99, roundCount: 14 })).toBe(14);
  });

  it('settlePinnedRound_withPinBelowOneAndBaseIsNotFirst_returnsOne', () => {
    expect(settlePinnedRound({ baseRound: 3, pinnedRound: -4, roundCount: 14 })).toBe(1);
  });

  it('settlePinnedRound_withoutBase_returnsNull', () => {
    expect(settlePinnedRound({ baseRound: null, pinnedRound: 6, roundCount: 14 })).toBeNull();
  });

  it('settlePinnedRound_withZeroRoundCount_returnsNull', () => {
    expect(settlePinnedRound({ baseRound: 1, pinnedRound: 6, roundCount: 0 })).toBeNull();
  });

  it('settlePinnedRound_withFractionalPin_returnsNull', () => {
    expect(settlePinnedRound({ baseRound: 3, pinnedRound: 2.5, roundCount: 14 })).toBeNull();
  });

  it('settlePinnedRound_agreesWithResolveRoundNavigationBase', () => {
    for (const base of [1, 3, 5]) {
      for (const pinned of [1, 2, 3, 4, 5, 9]) {
        const settled = settlePinnedRound({ baseRound: base, pinnedRound: pinned, roundCount: 5 });
        const navigation = resolveRoundNavigation({ baseRound: base, pinnedRound: pinned, roundCount: 5 });
        expect(settled === null).toBe(navigation.isBase);
        if (settled !== null) {
          expect(settled).toBe(navigation.displayRound);
        }
      }
    }
  });
});

describe('NO_PINNED_ROUNDS', () => {
  it('NO_PINNED_ROUNDS_hasNullForBothScreens', () => {
    expect(NO_PINNED_ROUNDS).toEqual({ home: null, round: null });
  });

  it('NO_PINNED_ROUNDS_isReadOnly', () => {
    expect(Object.isFrozen(NO_PINNED_ROUNDS)).toBe(true);
  });
});
