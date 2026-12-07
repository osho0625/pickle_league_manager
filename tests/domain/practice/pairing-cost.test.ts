import { describe, expect, it } from 'vitest';
import { PairingCost } from '@/domain/practice/pairing-cost';

describe('PairingCost.compare', () => {
  it('compare_comparesLeftmostFirst', () => {
    expect(PairingCost.compare([1, 0, 0, 0, 0], [0, 9, 9, 9, 9])).toBeGreaterThan(0);
    expect(PairingCost.compare([0, 9, 9, 9, 9], [1, 0, 0, 0, 0])).toBeLessThan(0);
  });

  it('compare_usesLaterElementsWhenEarlierAreEqual', () => {
    expect(PairingCost.compare([0, 0, 0, 1, 99], [0, 0, 0, 2, 0])).toBeLessThan(0);
    expect(PairingCost.compare([0, 0, 0, 0, 5], [0, 0, 0, 0, 3])).toBeGreaterThan(0);
  });

  it('compare_withEqualCosts_returnsZero', () => {
    expect(PairingCost.compare([1, 2, 3, 4, 5], [1, 2, 3, 4, 5])).toBe(0);
  });

  it('compare_followsPriorityOrderOfFiveElements', () => {
    const order: PairingCost[] = [
      [0, 0, 0, 0, 100],
      [0, 0, 0, 1, 0],
      [0, 0, 1, 0, 0],
      [0, 1, 0, 0, 0],
      [1, 0, 0, 0, 0],
    ];
    for (let i = 0; i < order.length - 1; i += 1) {
      expect(PairingCost.compare(order[i] as PairingCost, order[i + 1] as PairingCost)).toBeLessThan(0);
    }
  });
});

describe('PairingCost.compareConditions', () => {
  it('compareConditions_ignoresRepeatAndTotalGames', () => {
    expect(PairingCost.compareConditions([0, 0, 0, 50, 50], [0, 0, 0, 0, 0])).toBe(0);
  });

  it('compareConditions_comparesFirstThreeInOrder', () => {
    expect(PairingCost.compareConditions([0, 0, 1, 0, 0], [0, 0, 0, 9, 9])).toBeGreaterThan(0);
    expect(PairingCost.compareConditions([0, 1, 0, 0, 0], [0, 0, 5, 0, 0])).toBeGreaterThan(0);
    expect(PairingCost.compareConditions([0, 0, 0, 0, 0], [1, 0, 0, 0, 0])).toBeLessThan(0);
  });
});

describe('PairingCost.isPerfect / ZERO', () => {
  it('isPerfect_withFirstFourZero_returnsTrueEvenIfTotalGamesPositive', () => {
    expect(PairingCost.isPerfect([0, 0, 0, 0, 12])).toBe(true);
  });

  it.each([
    [[1, 0, 0, 0, 0]],
    [[0, 1, 0, 0, 0]],
    [[0, 0, 1, 0, 0]],
    [[0, 0, 0, 1, 0]],
  ] as ReadonlyArray<[PairingCost]>)('isPerfect_withNonZeroCondition_%j_returnsFalse', (cost) => {
    expect(PairingCost.isPerfect(cost)).toBe(false);
  });

  it('ZERO_isAllZeroAndPerfect', () => {
    expect(PairingCost.ZERO).toEqual([0, 0, 0, 0, 0]);
    expect(PairingCost.isPerfect(PairingCost.ZERO)).toBe(true);
    expect(PairingCost.compare(PairingCost.ZERO, [0, 0, 0, 0, 1])).toBeLessThan(0);
  });
});