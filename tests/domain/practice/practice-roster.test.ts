import { describe, expect, it } from 'vitest';
import { DomainValidationError } from '@/domain/errors/domain-errors';
import { PracticeMember } from '@/domain/practice/practice-member';
import { PracticeMemberName } from '@/domain/practice/practice-member-name';
import { PracticeRoster } from '@/domain/practice/practice-roster';
import { memberIdOf, memberNumberOf } from '../../support/member-ids';

/** 名前の一覧から名簿を作る（失敗したらテストを止める）。 */
function rosterOf(...names: string[]): PracticeRoster {
  let roster = PracticeRoster.empty();
  for (const name of names) {
    const result = roster.add(name, 'MALE');
    if (!result.ok) {
      throw new Error(`追加に失敗: ${name} ${result.error.code}`);
    }
    roster = result.value.roster;
  }
  return roster;
}

describe('PracticeRoster.empty / restore / 参照', () => {
  it('empty_hasNoMembersAndNextIdOne', () => {
    const roster = PracticeRoster.empty();
    expect(roster.members).toHaveLength(0);
    expect(roster.nextId).toBe(1);
    expect(roster.activeCount()).toBe(0);
  });

  it('restore_withDuplicateIds_throws', () => {
    const a = PracticeMember.of(memberIdOf(1), PracticeMemberName.of('A'), 'MALE');
    const b = PracticeMember.of(memberIdOf(1), PracticeMemberName.of('B'), 'MALE');
    expect(() => PracticeRoster.restore([a, b], 2)).toThrow(DomainValidationError);
  });

  it('restore_keepsMembersAndNextId', () => {
    const a = PracticeMember.of(memberIdOf(3), PracticeMemberName.of('A'), 'FEMALE');
    const roster = PracticeRoster.restore([a], 7);
    expect(roster.nextId).toBe(7);
    expect(roster.find(memberIdOf(3))?.gender).toBe('FEMALE');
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

  it('nameOf_withRemovedMember_stillReturnsName', () => {
    const removed = rosterOf('山口').remove(memberIdOf(1));
    expect(removed.ok && removed.value.nameOf(memberIdOf(1))).toBe('山口');
  });
});

describe('PracticeRoster.add', () => {
  it('add_assignsSequentialIdsAndReturnsMember', () => {
    const first = PracticeRoster.empty().add('A', 'MALE');
    expect(first.ok && memberNumberOf(first.value.member.id)).toBe(1);
    const second = first.ok ? first.value.roster.add('B', 'FEMALE') : first;
    expect(second.ok && memberNumberOf(second.value.member.id)).toBe(2);
    expect(second.ok && second.value.roster.nextId).toBe(3);
  });

  it('add_doesNotChangeOriginalRoster', () => {
    const original = PracticeRoster.empty();
    original.add('A', 'MALE');
    expect(original.members).toHaveLength(0);
  });

  it('add_withEmptyName_returnsNameRequired', () => {
    expect(PracticeRoster.empty().add('  ', 'MALE')).toEqual({ ok: false, error: { code: 'NAME_REQUIRED' } });
  });

  it('add_withTooLongName_returnsNameTooLong', () => {
    const result = PracticeRoster.empty().add('あ'.repeat(21), 'MALE');
    expect(result).toEqual({ ok: false, error: { code: 'NAME_TOO_LONG', params: { max: 20, actual: 21 } } });
  });

  it('add_withForbiddenChar_returnsNameInvalidChar', () => {
    expect(PracticeRoster.empty().add('<A>', 'MALE')).toEqual({ ok: false, error: { code: 'NAME_INVALID_CHAR' } });
  });

  it('add_withSameNameAsActive_returnsNameDuplicate', () => {
    expect(rosterOf('山口').add('山口', 'FEMALE')).toEqual({ ok: false, error: { code: 'NAME_DUPLICATE' } });
  });

  it('add_withNameDifferingByWidth_isAllowed', () => {
    expect(rosterOf('AB').add('ＡＢ', 'MALE').ok).toBe(true);
  });

  it('add_withSameNameAsRemovedMember_succeedsWithNewId', () => {
    const removed = rosterOf('山口').remove(memberIdOf(1));
    const again = removed.ok ? removed.value.add('山口', 'MALE') : removed;
    expect(again.ok && memberNumberOf(again.value.member.id)).toBe(2);
    expect(again.ok && again.value.roster.activeCount()).toBe(1);
  });

  it('add_atHundredActive_succeedsThenHundredFirstReturnsRosterFull', () => {
    let roster = PracticeRoster.empty();
    for (let i = 1; i <= 100; i += 1) {
      const result = roster.add(`選手${i}`, 'MALE');
      expect(result.ok).toBe(true);
      roster = result.ok ? result.value.roster : roster;
    }
    expect(roster.activeCount()).toBe(100);
    expect(roster.add('選手101', 'MALE')).toEqual({ ok: false, error: { code: 'ROSTER_FULL' } });
  });

  it('add_whenTotalRecordsReachThreeHundred_returnsRosterFull', () => {
    let roster = PracticeRoster.empty();
    for (let i = 1; i <= 300; i += 1) {
      const added = roster.add(`選手${i}`, 'MALE');
      if (!added.ok) {
        throw new Error('追加に失敗');
      }
      const removed = added.value.roster.remove(added.value.member.id);
      if (!removed.ok) {
        throw new Error('削除に失敗');
      }
      roster = removed.value;
    }
    expect(roster.members).toHaveLength(300);
    expect(roster.activeCount()).toBe(0);
    expect(roster.add('新しい人', 'MALE')).toEqual({ ok: false, error: { code: 'ROSTER_FULL' } });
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

  it('rename_toOtherActiveName_returnsNameDuplicate', () => {
    expect(rosterOf('A', 'B').rename(memberIdOf(1), 'B')).toEqual({ ok: false, error: { code: 'NAME_DUPLICATE' } });
  });

  it('rename_toRemovedMemberName_succeeds', () => {
    const removed = rosterOf('A', 'B').remove(memberIdOf(2));
    const result = removed.ok ? removed.value.rename(memberIdOf(1), 'B') : removed;
    expect(result.ok).toBe(true);
  });

  it('rename_withInvalidName_returnsNameError', () => {
    expect(rosterOf('A').rename(memberIdOf(1), '')).toEqual({ ok: false, error: { code: 'NAME_REQUIRED' } });
  });

  it('rename_withUnknownOrRemovedMember_returnsMemberNotFound', () => {
    expect(rosterOf('A').rename(memberIdOf(5), 'X')).toEqual({ ok: false, error: { code: 'MEMBER_NOT_FOUND' } });
    const removed = rosterOf('A').remove(memberIdOf(1));
    const result = removed.ok ? removed.value.rename(memberIdOf(1), 'X') : removed;
    expect(result).toEqual({ ok: false, error: { code: 'MEMBER_NOT_FOUND' } });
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

describe('PracticeRoster.remove', () => {
  it('remove_marksInactiveButKeepsRecord', () => {
    const result = rosterOf('A', 'B').remove(memberIdOf(1));
    expect(result.ok && result.value.members).toHaveLength(2);
    expect(result.ok && result.value.activeCount()).toBe(1);
    expect(result.ok && result.value.active().map((m) => m.name.value)).toEqual(['B']);
  });

  it('remove_alreadyRemoved_returnsMemberNotFound', () => {
    const removed = rosterOf('A').remove(memberIdOf(1));
    const again = removed.ok ? removed.value.remove(memberIdOf(1)) : removed;
    expect(again).toEqual({ ok: false, error: { code: 'MEMBER_NOT_FOUND' } });
  });

  it('remove_doesNotReuseIds', () => {
    const removed = rosterOf('A').remove(memberIdOf(1));
    expect(removed.ok && removed.value.nextId).toBe(2);
  });
});