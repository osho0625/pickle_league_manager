import { describe, expect, it } from 'vitest';
import { Match } from '@/domain/match-table/match';
import { Pair } from '@/domain/match-table/pair';
import { Slot } from '@/domain/match-table/slot';
import { SlotPosition } from '@/domain/match-table/slot-position';
import { CourtId } from '@/domain/schedule/court-id';
import { RoundNumber } from '@/domain/schedule/round-number';
import { buildMatch, name, slotOf } from '../../support/domain-builders';

function sampleMatch(): Match {
  return buildMatch([4, 'C', ['山田', '佐藤'], ['鈴木', '高橋']]);
}

describe('Match.of', () => {
  it('of_withRoundCourtAndPairs_keepsEachProperty', () => {
    const pair1 = Pair.of(slotOf('山田'), slotOf('佐藤'));
    const pair2 = Pair.of(slotOf('鈴木'), slotOf('高橋'));
    const match = Match.of(RoundNumber.of(4), CourtId.of('C'), pair1, pair2);
    expect(match.round.value).toBe(4);
    expect(match.court.letter).toBe('C');
    expect(match.pair1).toBe(pair1);
    expect(match.pair2).toBe(pair2);
  });
});

describe('Match.slotAt', () => {
  it('slotAt_withEachPosition_returnsCorrespondingSlot', () => {
    const match = sampleMatch();
    const names = [0, 1, 2, 3].map((n) => match.slotAt(SlotPosition.of(n)).name()?.value);
    expect(names).toEqual(['山田', '佐藤', '鈴木', '高橋']);
  });
});

describe('Match.withSlot', () => {
  it.each([
    [0, ['OPEN', '佐藤', '鈴木', '高橋']],
    [1, ['山田', 'OPEN', '鈴木', '高橋']],
    [2, ['山田', '佐藤', 'OPEN', '高橋']],
    [3, ['山田', '佐藤', '鈴木', 'OPEN']],
  ])('withSlot_atPosition%i_replacesOnlyThatSlot', (position, expected) => {
    const replaced = sampleMatch().withSlot(SlotPosition.of(position), Slot.open());
    const actual = [0, 1, 2, 3].map((n) => replaced.slotAt(SlotPosition.of(n)).name()?.value ?? 'OPEN');
    expect(actual).toEqual(expected);
  });

  it('withSlot_always_keepsRoundCourtAndDoesNotMutateOriginal', () => {
    const original = sampleMatch();
    const replaced = original.withSlot(SlotPosition.PAIR1_FIRST, Slot.open());
    expect(replaced.round.value).toBe(4);
    expect(replaced.court.letter).toBe('C');
    expect(original.slotAt(SlotPosition.PAIR1_FIRST).name()?.value).toBe('山田');
  });
});

describe('Match.participants', () => {
  it('participants_withFourNames_returnsAllInOrder', () => {
    expect(sampleMatch().participants().map((p) => p.value)).toEqual(['山田', '佐藤', '鈴木', '高橋']);
  });

  it('participants_withOpenSlots_excludesOpen', () => {
    const match = buildMatch([1, 'A', ['山田', 'OPEN'], ['OPEN', '高橋']]);
    expect(match.participants().map((p) => p.value)).toEqual(['山田', '高橋']);
  });

  it('participants_withDuplicateName_returnsEachNameOnce', () => {
    const match = buildMatch([1, 'A', ['山田', '山田'], ['鈴木', '高橋']]);
    expect(match.participants().map((p) => p.value)).toEqual(['山田', '鈴木', '高橋']);
  });
});

describe('Match.includes', () => {
  it('includes_withParticipant_returnsTrue', () => {
    expect(sampleMatch().includes(name('高橋'))).toBe(true);
  });

  it('includes_withNonParticipant_returnsFalse', () => {
    expect(sampleMatch().includes(name('伊藤'))).toBe(false);
  });

  it('includes_withNameAssignedToFormerOpenSlot_returnsTrue', () => {
    const match = buildMatch([1, 'A', ['OPEN', '佐藤'], ['鈴木', '高橋']]).withSlot(SlotPosition.PAIR1_FIRST, slotOf('伊藤'));
    expect(match.includes(name('伊藤'))).toBe(true);
  });
});
