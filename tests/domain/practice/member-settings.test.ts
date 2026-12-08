import { describe, expect, it } from 'vitest';
import { MemberSettingsBook } from '@/domain/practice/member-settings';
import type { PracticeResult } from '@/domain/practice/practice-error';
import { memberIdOf, memberNumberOf, memberKey } from '../../support/member-ids';

const id = (n: number) => memberIdOf(n);

/** 成功した結果の値を取り出す（失敗ならテストを止める）。 */
function unwrap<T>(result: PracticeResult<T>): T {
  if (!result.ok) {
    throw new Error(`失敗: ${result.error.code}`);
  }
  return result.value;
}

describe('MemberSettingsBook.empty / restore / get / entries', () => {
  it('get_withUnregisteredMember_returnsDefaultAllAllowed', () => {
    const setting = MemberSettingsBook.empty().get(id(1));
    expect(setting.allowedPairKinds).toEqual(['MM', 'FF', 'MX']);
    expect(setting.avoidPair).toEqual([]);
    expect(setting.avoidOpponent).toEqual([]);
    expect(setting.fixedPartner).toBeNull();
  });

  it('entries_ofEmpty_isEmpty', () => {
    expect(MemberSettingsBook.empty().entries()).toEqual([]);
  });

  it('entries_listsOnlyNonDefaultMembersInIdOrder', () => {
    const book = unwrap(MemberSettingsBook.empty().withAvoidPair(id(5), id(2), true));
    expect(book.entries().map((e) => memberNumberOf(e.id))).toEqual([2, 5]);
  });

  it('restore_roundTripsEntries', () => {
    const original = unwrap(MemberSettingsBook.empty().withFixedPartner(id(1), id(2)));
    const restored = MemberSettingsBook.restore(original.entries());
    expect(restored.get(id(1)).fixedPartner?.value).toBe(memberKey(2));
    expect(restored.get(id(2)).fixedPartner?.value).toBe(memberKey(1));
  });

  it('restore_dropsDefaultEntries', () => {
    const restored = MemberSettingsBook.restore([{ id: id(1), setting: MemberSettingsBook.empty().get(id(1)) }]);
    expect(restored.entries()).toEqual([]);
  });
});

describe('MemberSettingsBook.withPairKindAllowed', () => {
  it('withPairKindAllowed_false_removesKindAndKeepsOrder', () => {
    const book = MemberSettingsBook.empty().withPairKindAllowed(id(1), 'FF', false);
    expect(book.get(id(1)).allowedPairKinds).toEqual(['MM', 'MX']);
  });

  it('withPairKindAllowed_trueAfterFalse_restoresDefaultAndDropsEntry', () => {
    const book = MemberSettingsBook.empty().withPairKindAllowed(id(1), 'MM', false).withPairKindAllowed(id(1), 'MM', true);
    expect(book.get(id(1)).allowedPairKinds).toEqual(['MM', 'FF', 'MX']);
    expect(book.entries()).toEqual([]);
  });

  it('withPairKindAllowed_doesNotChangeOriginal', () => {
    const original = MemberSettingsBook.empty();
    original.withPairKindAllowed(id(1), 'MM', false);
    expect(original.get(id(1)).allowedPairKinds).toHaveLength(3);
  });
});

describe('MemberSettingsBook.withAvoidPair', () => {
  it('withAvoidPair_on_isMutual', () => {
    const book = unwrap(MemberSettingsBook.empty().withAvoidPair(id(1), id(2), true));
    expect(book.get(id(1)).avoidPair.map(memberNumberOf)).toEqual([2]);
    expect(book.get(id(2)).avoidPair.map(memberNumberOf)).toEqual([1]);
  });

  it('withAvoidPair_off_removesBothSides', () => {
    const on = unwrap(MemberSettingsBook.empty().withAvoidPair(id(1), id(2), true));
    const off = unwrap(on.withAvoidPair(id(2), id(1), false));
    expect(off.get(id(1)).avoidPair).toEqual([]);
    expect(off.get(id(2)).avoidPair).toEqual([]);
    expect(off.entries()).toEqual([]);
  });

  it('withAvoidPair_withSelf_returnsSelfReference', () => {
    expect(MemberSettingsBook.empty().withAvoidPair(id(1), id(1), true)).toEqual({ ok: false, error: { code: 'SELF_REFERENCE' } });
  });

  it('withAvoidPair_onFixedPartners_returnsFixedAndAvoidPair', () => {
    const fixed = unwrap(MemberSettingsBook.empty().withFixedPartner(id(1), id(2)));
    expect(fixed.withAvoidPair(id(2), id(1), true)).toEqual({ ok: false, error: { code: 'FIXED_AND_AVOID_PAIR' } });
  });

  it('withAvoidPair_keepsIdsSortedWithoutDuplicates', () => {
    let book = MemberSettingsBook.empty();
    for (const other of [5, 3, 5, 4]) {
      book = unwrap(book.withAvoidPair(id(1), id(other), true));
    }
    expect(book.get(id(1)).avoidPair.map(memberNumberOf)).toEqual([3, 4, 5]);
  });
});

describe('MemberSettingsBook.withAvoidOpponent', () => {
  it('withAvoidOpponent_on_isMutualAndDoesNotAffectPair', () => {
    const book = unwrap(MemberSettingsBook.empty().withAvoidOpponent(id(1), id(2), true));
    expect(book.get(id(1)).avoidOpponent.map(memberNumberOf)).toEqual([2]);
    expect(book.get(id(2)).avoidOpponent.map(memberNumberOf)).toEqual([1]);
    expect(book.get(id(1)).avoidPair).toEqual([]);
  });

  it('withAvoidOpponent_off_removesBothSides', () => {
    const on = unwrap(MemberSettingsBook.empty().withAvoidOpponent(id(1), id(2), true));
    expect(unwrap(on.withAvoidOpponent(id(1), id(2), false)).entries()).toEqual([]);
  });

  it('withAvoidOpponent_withSelf_returnsSelfReference', () => {
    expect(MemberSettingsBook.empty().withAvoidOpponent(id(2), id(2), true)).toEqual({ ok: false, error: { code: 'SELF_REFERENCE' } });
  });

  it('withAvoidOpponent_onFixedPartners_isAllowed', () => {
    const fixed = unwrap(MemberSettingsBook.empty().withFixedPartner(id(1), id(2)));
    expect(fixed.withAvoidOpponent(id(1), id(2), true).ok).toBe(true);
  });
});

describe('MemberSettingsBook.withFixedPartner', () => {
  it('withFixedPartner_set_isMutual', () => {
    const book = unwrap(MemberSettingsBook.empty().withFixedPartner(id(1), id(2)));
    expect(book.get(id(1)).fixedPartner?.value).toBe(memberKey(2));
    expect(book.get(id(2)).fixedPartner?.value).toBe(memberKey(1));
  });

  it('withFixedPartner_sameAgain_succeedsWithoutChange', () => {
    const book = unwrap(MemberSettingsBook.empty().withFixedPartner(id(1), id(2)));
    const again = unwrap(book.withFixedPartner(id(2), id(1)));
    expect(again.entries()).toHaveLength(2);
  });

  it('withFixedPartner_withSelf_returnsSelfReference', () => {
    expect(MemberSettingsBook.empty().withFixedPartner(id(1), id(1))).toEqual({ ok: false, error: { code: 'SELF_REFERENCE' } });
  });

  it('withFixedPartner_withAvoidPairedMember_returnsFixedAndAvoidPair', () => {
    const avoid = unwrap(MemberSettingsBook.empty().withAvoidPair(id(1), id(2), true));
    expect(avoid.withFixedPartner(id(1), id(2))).toEqual({ ok: false, error: { code: 'FIXED_AND_AVOID_PAIR' } });
    expect(avoid.withFixedPartner(id(2), id(1))).toEqual({ ok: false, error: { code: 'FIXED_AND_AVOID_PAIR' } });
  });

  it('withFixedPartner_whenEitherAlreadyHasOtherPartner_returnsFixedPartnerTaken', () => {
    const book = unwrap(MemberSettingsBook.empty().withFixedPartner(id(1), id(2)));
    expect(book.withFixedPartner(id(1), id(3))).toEqual({ ok: false, error: { code: 'FIXED_PARTNER_TAKEN' } });
    expect(book.withFixedPartner(id(3), id(2))).toEqual({ ok: false, error: { code: 'FIXED_PARTNER_TAKEN' } });
  });

  it('withFixedPartner_null_releasesBothSides', () => {
    const book = unwrap(MemberSettingsBook.empty().withFixedPartner(id(1), id(2)));
    const released = unwrap(book.withFixedPartner(id(2), null));
    expect(released.get(id(1)).fixedPartner).toBeNull();
    expect(released.get(id(2)).fixedPartner).toBeNull();
    expect(released.entries()).toEqual([]);
  });

  it('withFixedPartner_nullWithoutPartner_succeedsWithoutChange', () => {
    expect(unwrap(MemberSettingsBook.empty().withFixedPartner(id(1), null)).entries()).toEqual([]);
  });

  it('withFixedPartner_afterRelease_allowsNewPartner', () => {
    const book = unwrap(MemberSettingsBook.empty().withFixedPartner(id(1), id(2)));
    const next = unwrap(unwrap(book.withFixedPartner(id(1), null)).withFixedPartner(id(1), id(3)));
    expect(next.get(id(3)).fixedPartner?.value).toBe(memberKey(1));
    expect(next.get(id(2)).fixedPartner).toBeNull();
  });
});

describe('MemberSettingsBook.dropMember', () => {
  it('dropMember_removesOwnSettingAndReferencesFromOthers', () => {
    let book = MemberSettingsBook.empty().withPairKindAllowed(id(1), 'MM', false);
    book = unwrap(book.withAvoidPair(id(1), id(2), true));
    book = unwrap(book.withAvoidOpponent(id(3), id(1), true));
    book = unwrap(book.withFixedPartner(id(4), id(1)));
    const dropped = book.dropMember(id(1));
    expect(dropped.get(id(1)).allowedPairKinds).toHaveLength(3);
    expect(dropped.get(id(2)).avoidPair).toEqual([]);
    expect(dropped.get(id(3)).avoidOpponent).toEqual([]);
    expect(dropped.get(id(4)).fixedPartner).toBeNull();
    expect(dropped.entries()).toEqual([]);
  });

  it('dropMember_keepsUnrelatedSettings', () => {
    const book = unwrap(MemberSettingsBook.empty().withAvoidPair(id(2), id(3), true));
    const dropped = book.dropMember(id(1));
    expect(dropped.get(id(2)).avoidPair.map(memberNumberOf)).toEqual([3]);
  });

  it('dropMember_doesNotChangeOriginal', () => {
    const book = unwrap(MemberSettingsBook.empty().withAvoidPair(id(1), id(2), true));
    book.dropMember(id(1));
    expect(book.get(id(2)).avoidPair.map(memberNumberOf)).toEqual([1]);
  });
});