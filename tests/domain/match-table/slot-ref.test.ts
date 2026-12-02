import { describe, expect, it } from 'vitest';
import { SlotPosition } from '@/domain/match-table/slot-position';
import { SlotRef } from '@/domain/match-table/slot-ref';
import { CourtId } from '@/domain/schedule/court-id';
import { RoundNumber } from '@/domain/schedule/round-number';

function makeRef(round: number, court: string, position: SlotPosition): SlotRef {
  return SlotRef.of(RoundNumber.of(round), CourtId.of(court), position);
}

describe('SlotRef.of', () => {
  it('of_withThreeElements_keepsEachElement', () => {
    const ref = makeRef(2, 'C', SlotPosition.PAIR2_FIRST);
    expect(ref.round.value).toBe(2);
    expect(ref.court.letter).toBe('C');
    expect(ref.position).toBe(SlotPosition.PAIR2_FIRST);
  });
});

describe('SlotRef.equals', () => {
  it('equals_withSameThreeElements_returnsTrue', () => {
    expect(makeRef(2, 'C', SlotPosition.PAIR1_SECOND).equals(makeRef(2, 'C', SlotPosition.PAIR1_SECOND))).toBe(true);
  });

  it('equals_withDifferentRound_returnsFalse', () => {
    expect(makeRef(2, 'C', SlotPosition.PAIR1_FIRST).equals(makeRef(3, 'C', SlotPosition.PAIR1_FIRST))).toBe(false);
  });

  it('equals_withDifferentCourt_returnsFalse', () => {
    expect(makeRef(2, 'C', SlotPosition.PAIR1_FIRST).equals(makeRef(2, 'D', SlotPosition.PAIR1_FIRST))).toBe(false);
  });

  it('equals_withDifferentPosition_returnsFalse', () => {
    expect(makeRef(2, 'C', SlotPosition.PAIR1_FIRST).equals(makeRef(2, 'C', SlotPosition.PAIR1_SECOND))).toBe(false);
  });
});
