import { describe, expect, it } from 'vitest';
import { PracticeMember } from '@/domain/practice/practice-member';
import { PracticeMemberName } from '@/domain/practice/practice-member-name';
import { memberIdOf, memberNumberOf } from '../../support/member-ids';

const base = () => PracticeMember.of(memberIdOf(1), PracticeMemberName.of('山口'), 'MALE');

describe('PracticeMember.of', () => {
  it('of_createsNonParticipatingMemberWithGivenValues', () => {
    const member = base();
    expect(memberNumberOf(member.id)).toBe(1);
    expect(member.name.value).toBe('山口');
    expect(member.gender).toBe('MALE');
    expect(member.isParticipating()).toBe(false);
  });
});

describe('PracticeMember.withName', () => {
  it('withName_returnsNewInstanceKeepingOthers', () => {
    const original = base();
    const next = original.withName(PracticeMemberName.of('田中'));
    expect(next).not.toBe(original);
    expect(next.name.value).toBe('田中');
    expect(memberNumberOf(next.id)).toBe(1);
    expect(next.gender).toBe('MALE');
    expect(original.name.value).toBe('山口');
  });
});

describe('PracticeMember.withGender', () => {
  it('withGender_returnsNewInstanceKeepingOthers', () => {
    const original = base();
    const next = original.withGender('FEMALE');
    expect(next.gender).toBe('FEMALE');
    expect(next.name.value).toBe('山口');
    expect(original.gender).toBe('MALE');
  });
});
