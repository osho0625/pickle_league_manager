import { describe, expect, it } from 'vitest';
import { DomainValidationError } from '@/domain/errors/domain-errors';
import { PracticeMember } from '@/domain/practice/practice-member';
import { PracticeMemberName } from '@/domain/practice/practice-member-name';
import { PracticeRoster } from '@/domain/practice/practice-roster';
import { memberIdOf, memberNumberOf } from '../../support/member-ids';

/** 名前の一覧から名簿を作る（ID は 1 から順。失敗したらテストを止める）。 */
function rosterOf(...names: string[]): PracticeRoster {
  let roster = PracticeRoster.empty();
  names.forEach((name, index) => {
    const result = roster.addWithId(memberIdOf(index + 1), name, 'MALE');
    if (!result.ok) {
      throw new Error(`追加に失敗: ${name} ${result.error.code}`);
    }
    roster = result.value.roster;
  });
  return roster;
}

describe('PracticeRoster.empty / restore / 参照', () => {
  it('empty_hasNoMembers', () => {
    const roster = PracticeRoster.empty();
    expect(roster.members).toHaveLength(0);
    expect(roster.count()).toBe(0);
  });

  it('restore_withDuplicateIds_throws', () => {
    const a = PracticeMember.of(memberIdOf(1), PracticeMemberName.of('A'), 'MALE');
    const b = PracticeMember.of(memberIdOf(1), PracticeMemberName.of('B'), 'MALE');
    expect(() => PracticeRoster.restore([a, b])).toThrow(DomainValidationError);
  });

  it('restore_keepsMembers', () => {
    const a = PracticeMember.of(memberIdOf(3), PracticeMemberName.of('A'), 'FEMALE');
    const roster = PracticeRoster.restore([a]);
    expect(roster.find(memberIdOf(3))?.gender).toBe('FEMALE');
    expect(roster.count()).toBe(1);
  });

  it('find_withUnknownId_returnsUndefined', () => {
    expect(rosterOf('A').find(memberIdOf(9))).toBeUndefined();
  });

  it('nameOf_withKnownId_returnsName', () => {
    expect(rosterOf('山口').nameOf(memberIdOf(1))).toBe('山口');
  });

  it('nameOf_withUnknownId_throws', () => {
    expect(() => rosterOf('A').nameOf(memberIdOf(5))).toThrow(DomainValidationError);
  });
});

describe('PracticeRoster.addWithId', () => {
  it('addWithId_addsNonParticipatingMemberWithGivenId', () => {
    const result = PracticeRoster.empty().addWithId(memberIdOf(4), 'A', 'FEMALE');
    expect(result.ok && memberNumberOf(result.value.member.id)).toBe(4);
    expect(result.ok && result.value.member.isParticipating()).toBe(false);
  });

  it('addWithId_doesNotChangeOriginalRoster', () => {
    const original = PracticeRoster.empty();
    original.addWithId(memberIdOf(1), 'A', 'MALE');
    expect(original.members).toHaveLength(0);
  });

  it('addWithId_withEmptyName_returnsNameRequired', () => {
    expect(PracticeRoster.empty().addWithId(memberIdOf(1), '  ', 'MALE')).toEqual({ ok: false, error: { code: 'NAME_REQUIRED' } });
  });

  it('addWithId_withTooLongName_returnsNameTooLong', () => {
    const result = PracticeRoster.empty().addWithId(memberIdOf(1), 'あ'.repeat(21), 'MALE');
    expect(result).toEqual({ ok: false, error: { code: 'NAME_TOO_LONG', params: { max: 20, actual: 21 } } });
  });

  it('addWithId_withForbiddenChar_returnsNameInvalidChar', () => {
    expect(PracticeRoster.empty().addWithId(memberIdOf(1), '<A>', 'MALE')).toEqual({ ok: false, error: { code: 'NAME_INVALID_CHAR' } });
  });

  it('addWithId_withSameName_returnsNameDuplicate', () => {
    expect(rosterOf('山口').addWithId(memberIdOf(2), '山口', 'FEMALE')).toEqual({ ok: false, error: { code: 'NAME_DUPLICATE' } });
  });

  it('addWithId_withSameId_returnsNameDuplicate', () => {
    expect(rosterOf('山口').addWithId(memberIdOf(1), '田中', 'FEMALE')).toEqual({ ok: false, error: { code: 'NAME_DUPLICATE' } });
  });

  it('addWithId_withNameDifferingByWidth_isAllowed', () => {
    expect(rosterOf('AB').addWithId(memberIdOf(2), 'ＡＢ', 'MALE').ok).toBe(true);
  });

  it('addWithId_atHundred_succeedsThenHundredFirstReturnsRosterFull', () => {
    let roster = PracticeRoster.empty();
    for (let i = 1; i <= 100; i += 1) {
      const result = roster.addWithId(memberIdOf(i), `選手${i}`, 'MALE');
      expect(result.ok).toBe(true);
      roster = result.ok ? result.value.roster : roster;
    }
    expect(roster.count()).toBe(100);
    expect(roster.addWithId(memberIdOf(101), '選手101', 'MALE')).toEqual({ ok: false, error: { code: 'ROSTER_FULL' } });
  });
});

describe('PracticeRoster.rename', () => {
  it('rename_withNewName_updatesName', () => {
    const result = rosterOf('A', 'B').rename(memberIdOf(1), '田中');
    expect(result.ok && result.value.nameOf(memberIdOf(1))).toBe('田中');
  });

  it('rename_toOwnName_succeedsWithoutChange', () => {
    const result = rosterOf('A').rename(memberIdOf(1), ' A ');
    expect(result.ok && result.value.nameOf(memberIdOf(1))).toBe('A');
  });

  it('rename_toOtherName_returnsNameDuplicate', () => {
    expect(rosterOf('A', 'B').rename(memberIdOf(1), 'B')).toEqual({ ok: false, error: { code: 'NAME_DUPLICATE' } });
  });

  it('rename_withInvalidName_returnsNameError', () => {
    expect(rosterOf('A').rename(memberIdOf(1), '')).toEqual({ ok: false, error: { code: 'NAME_REQUIRED' } });
  });

  it('rename_withUnknownMember_returnsMemberNotFound', () => {
    expect(rosterOf('A').rename(memberIdOf(5), 'X')).toEqual({ ok: false, error: { code: 'MEMBER_NOT_FOUND' } });
  });
});

describe('PracticeRoster.changeGender', () => {
  it('changeGender_updatesGenderOnly', () => {
    const result = rosterOf('A').changeGender(memberIdOf(1), 'FEMALE');
    expect(result.ok && result.value.find(memberIdOf(1))?.gender).toBe('FEMALE');
    expect(result.ok && result.value.nameOf(memberIdOf(1))).toBe('A');
  });

  it('changeGender_withUnknownMember_returnsMemberNotFound', () => {
    expect(rosterOf('A').changeGender(memberIdOf(3), 'FEMALE')).toEqual({ ok: false, error: { code: 'MEMBER_NOT_FOUND' } });
  });
});

describe('PracticeRoster.removeRow', () => {
  it('removeRow_dropsTheRowAndAllowsReusingTheName', () => {
    const removed = rosterOf('A', 'B').removeRow(memberIdOf(1));
    expect(removed.ok && removed.value.members.map((m) => m.name.value)).toEqual(['B']);
    const again = removed.ok ? removed.value.addWithId(memberIdOf(3), 'A', 'MALE') : removed;
    expect(again.ok).toBe(true);
  });

  it('removeRow_withUnknownMember_returnsMemberNotFound', () => {
    expect(rosterOf('A').removeRow(memberIdOf(7))).toEqual({ ok: false, error: { code: 'MEMBER_NOT_FOUND' } });
  });
});

describe('PracticeRoster.participants / setParticipation / setAllParticipation', () => {
  it('participants_listsOnlyParticipatingMembersInOrder', () => {
    let roster = rosterOf('A', 'B', 'C');
    const on = roster.setParticipation(memberIdOf(3), true);
    roster = on.ok ? on.value : roster;
    const on2 = roster.setParticipation(memberIdOf(1), true);
    roster = on2.ok ? on2.value : roster;
    expect(roster.participants().map((m) => m.name.value)).toEqual(['A', 'C']);
  });

  it('setParticipation_isIdempotent', () => {
    const once = rosterOf('A').setParticipation(memberIdOf(1), true);
    const twice = once.ok ? once.value.setParticipation(memberIdOf(1), true) : once;
    expect(twice.ok && twice.value.participants()).toHaveLength(1);
  });

  it('setParticipation_withUnknownMember_returnsMemberNotFound', () => {
    expect(rosterOf('A').setParticipation(memberIdOf(9), true)).toEqual({ ok: false, error: { code: 'MEMBER_NOT_FOUND' } });
  });

  it('setAllParticipation_changesEveryMember', () => {
    const all = rosterOf('A', 'B').setAllParticipation(true);
    expect(all.participants()).toHaveLength(2);
    expect(all.setAllParticipation(false).participants()).toHaveLength(0);
  });
});
