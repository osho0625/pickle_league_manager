import { describe, expect, it } from 'vitest';
import { SlotNotFoundError } from '@/domain/errors/domain-errors';
import { OpenPropagationPlan } from '@/domain/match-table/open-propagation-plan';
import type { SlotRef } from '@/domain/match-table/slot-ref';
import { buildMatchTable, ref, type MatchSpec } from '../../support/domain-builders';

/** 枠を「R{ラウンド}{コート}{位置}」の文字列にして比べやすくする。 */
const labels = (slots: readonly SlotRef[]): string[] => slots.map((slot) => `R${slot.round.value}${slot.court.letter}${slot.position.index}`);

/** 山田が R1〜R4 に出て、R3 は休憩。R4 の B コートでは同じラウンドに2回出る（同名の重複）。 */
const SPECS: readonly MatchSpec[] = [
  [1, 'A', ['山田', '佐藤'], ['鈴木', '高橋']],
  [2, 'A', ['田中', '山田'], ['伊藤', '渡辺']],
  [3, 'A', ['佐藤', '鈴木'], ['高橋', '田中']],
  [4, 'A', ['山田', '佐藤'], ['鈴木', '高橋']],
  [4, 'B', ['田中', '山田'], ['伊藤', '渡辺']],
];

describe('OpenPropagationPlan.of', () => {
  const table = buildMatchTable(SPECS);

  it('of_withOriginInFirstRound_collectsSameNameSlotsFromThatRoundOn', () => {
    const plan = OpenPropagationPlan.of(table, ref(1, 'A', 0));
    expect(labels(plan.slots)).toEqual(['R1A0', 'R2A1', 'R4A0', 'R4B1']);
    expect(plan.originalName?.value).toBe('山田');
  });

  it('of_withOriginInMiddleRound_excludesEarlierRounds', () => {
    const plan = OpenPropagationPlan.of(table, ref(2, 'A', 1));
    expect(labels(plan.slots)).toEqual(['R2A1', 'R4A0', 'R4B1']);
  });

  it('of_withOriginInLastRound_includesAllSameNameSlotsOfThatRound', () => {
    const plan = OpenPropagationPlan.of(table, ref(4, 'A', 0));
    expect(labels(plan.slots)).toEqual(['R4A0', 'R4B1']);
  });

  it('of_withRoundWhereNameIsResting_skipsThatRoundWithoutError', () => {
    const plan = OpenPropagationPlan.of(table, ref(1, 'A', 0));
    expect(plan.slots.some((slot) => slot.round.value === 3)).toBe(false);
  });

  it('of_withOtherNameAfterReplacement_doesNotIncludeThatSlot', () => {
    const replaced = table.renameSlot(ref(2, 'A', 1), table.slotAt(ref(1, 'A', 2)).name()!);
    const plan = OpenPropagationPlan.of(replaced, ref(1, 'A', 0));
    expect(labels(plan.slots)).toEqual(['R1A0', 'R4A0', 'R4B1']);
  });

  it('of_withSlotAlreadyOpenAfterOpening_doesNotIncludeThatSlot', () => {
    const opened = table.openSlot(ref(2, 'A', 1));
    const plan = OpenPropagationPlan.of(opened, ref(1, 'A', 0));
    expect(labels(plan.slots)).toEqual(['R1A0', 'R4A0', 'R4B1']);
  });

  it('of_withSameNameTwiceInOneRound_includesBothSlots', () => {
    const twice = buildMatchTable([
      [1, 'A', ['山田', '佐藤'], ['鈴木', '高橋']],
      [2, 'A', ['山田', '佐藤'], ['鈴木', '山田']],
    ]);
    expect(labels(OpenPropagationPlan.of(twice, ref(1, 'A', 0)).slots)).toEqual(['R1A0', 'R2A0', 'R2A3']);
  });

  it('of_withOriginAlreadyOpen_returnsNoChangePlan', () => {
    const plan = OpenPropagationPlan.of(table.openSlot(ref(2, 'A', 1)), ref(2, 'A', 1));
    expect(plan.originalName).toBeNull();
    expect(plan.slots).toEqual([]);
    expect(plan.absentFromRound).toBeNull();
  });

  it('of_withNameOnlyAtOrigin_returnsOnlyOrigin', () => {
    const single = buildMatchTable([
      [1, 'A', ['山田', '佐藤'], ['鈴木', '高橋']],
      [2, 'A', ['山田', '田中'], ['鈴木', '伊藤']],
    ]);
    expect(labels(OpenPropagationPlan.of(single, ref(1, 'A', 1)).slots)).toEqual(['R1A1']);
  });

  it('of_withOriginRound_setsAbsentFromRoundToOriginRound', () => {
    expect(OpenPropagationPlan.of(table, ref(2, 'A', 1)).absentFromRound?.value).toBe(2);
  });

  it('of_withMissingOrigin_throwsSlotNotFound', () => {
    expect(() => OpenPropagationPlan.of(table, ref(9, 'A', 0))).toThrow(SlotNotFoundError);
    expect(() => OpenPropagationPlan.of(table, ref(1, 'F', 0))).toThrow(SlotNotFoundError);
  });

  it('of_always_doesNotChangeTheTable', () => {
    OpenPropagationPlan.of(table, ref(1, 'A', 0));
    expect(table.slotAt(ref(1, 'A', 0)).name()?.value).toBe('山田');
  });
});

describe('OpenPropagationPlan.isNoChange', () => {
  const table = buildMatchTable(SPECS);

  it('isNoChange_withNamedOrigin_returnsFalse', () => {
    expect(OpenPropagationPlan.of(table, ref(1, 'A', 0)).isNoChange()).toBe(false);
  });

  it('isNoChange_withOpenOrigin_returnsTrue', () => {
    expect(OpenPropagationPlan.of(table.openSlot(ref(1, 'A', 0)), ref(1, 'A', 0)).isNoChange()).toBe(true);
  });
});

describe('OpenPropagationPlan.slotCount', () => {
  const table = buildMatchTable(SPECS);

  it('slotCount_withNamedOrigin_returnsNumberOfSlots', () => {
    expect(OpenPropagationPlan.of(table, ref(1, 'A', 0)).slotCount()).toBe(4);
  });

  it('slotCount_withOpenOrigin_returnsZero', () => {
    expect(OpenPropagationPlan.of(table.openSlot(ref(1, 'A', 0)), ref(1, 'A', 0)).slotCount()).toBe(0);
  });
});

describe('OpenPropagationPlan.roundsAffected', () => {
  const table = buildMatchTable(SPECS);

  it('roundsAffected_withTwoSlotsInOneRound_countsRoundOnce', () => {
    expect(OpenPropagationPlan.of(table, ref(1, 'A', 0)).roundsAffected()).toBe(3);
    expect(OpenPropagationPlan.of(table, ref(4, 'A', 0)).roundsAffected()).toBe(1);
  });

  it('roundsAffected_withOpenOrigin_returnsZero', () => {
    expect(OpenPropagationPlan.of(table.openSlot(ref(1, 'A', 0)), ref(1, 'A', 0)).roundsAffected()).toBe(0);
  });
});
