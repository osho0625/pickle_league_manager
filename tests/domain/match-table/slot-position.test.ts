import { describe, expect, it } from 'vitest';
import { DomainValidationError } from '@/domain/errors/domain-errors';
import { SlotPosition } from '@/domain/match-table/slot-position';

describe('SlotPosition.of', () => {
  it.each([
    [0, SlotPosition.PAIR1_FIRST],
    [1, SlotPosition.PAIR1_SECOND],
    [2, SlotPosition.PAIR2_FIRST],
    [3, SlotPosition.PAIR2_SECOND],
  ])('of_with%i_returnsCorrespondingConstant', (n, expected) => {
    expect(SlotPosition.of(n)).toBe(expected);
    expect(expected.index).toBe(n);
  });

  it.each([-1, 4, 1.5, Number.NaN])('of_withInvalid%s_throwsOutOfRange', (n) => {
    expect(() => SlotPosition.of(n)).toThrow(DomainValidationError);
  });
});

describe('SlotPosition.pairIndex', () => {
  it('pairIndex_withEachPosition_returnsOneForFirstTwoAndTwoForLastTwo', () => {
    expect([0, 1, 2, 3].map((n) => SlotPosition.of(n).pairIndex())).toEqual([1, 1, 2, 2]);
  });
});

describe('SlotPosition.partner', () => {
  it('partner_withEachPosition_returnsOtherSlotOfSamePair', () => {
    expect([0, 1, 2, 3].map((n) => SlotPosition.of(n).partner().index)).toEqual([1, 0, 3, 2]);
  });

  it('partner_calledTwice_returnsOriginalPosition', () => {
    expect(SlotPosition.PAIR2_SECOND.partner().partner()).toBe(SlotPosition.PAIR2_SECOND);
  });
});
