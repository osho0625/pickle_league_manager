import { describe, expect, it } from 'vitest';
import { DomainValidationError } from '@/domain/errors/domain-errors';
import { MemberId } from '@/domain/practice/member-id';

const UUID_A = '11111111-1111-4111-8111-111111111111';
const UUID_B = '22222222-2222-4222-8222-222222222222';

describe('MemberId.of', () => {
  it('of_withUuid_succeeds', () => {
    expect(MemberId.of(UUID_A).value).toBe(UUID_A);
  });

  it('of_withUpperCaseUuid_normalizesToLowerCase', () => {
    expect(MemberId.of('AAAAAAAA-BBBB-4CCC-8DDD-EEEEEEEEEEEE').value).toBe('aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee');
  });

  it.each([
    '',
    '1',
    'not-a-uuid',
    '11111111-1111-4111-8111-11111111111',
    '11111111-1111-4111-8111-1111111111111',
    '11111111111141118111111111111111',
    '11111111-1111-4111-8111-11111111111g',
    ' 11111111-1111-4111-8111-111111111111',
  ])('of_with%j_throwsInvalidFormat', (text) => {
    expect(() => MemberId.of(text)).toThrow(DomainValidationError);
  });

  it('of_withNonString_throwsInvalidFormat', () => {
    expect(() => MemberId.of(1 as unknown as string)).toThrow(DomainValidationError);
  });

  it('of_withEmpty_reportsFieldAndCode', () => {
    try {
      MemberId.of('');
      expect.unreachable();
    } catch (error) {
      expect((error as DomainValidationError).issues[0]).toMatchObject({ field: 'memberId', code: 'INVALID_FORMAT' });
    }
  });
});

describe('MemberId.equals / compare', () => {
  it('equals_withSameValue_returnsTrue', () => {
    expect(MemberId.of(UUID_A).equals(MemberId.of(UUID_A.toUpperCase()))).toBe(true);
  });

  it('equals_withDifferentValue_returnsFalse', () => {
    expect(MemberId.of(UUID_A).equals(MemberId.of(UUID_B))).toBe(false);
  });

  it('compare_ordersByString', () => {
    const sorted = [MemberId.of(UUID_B), MemberId.of(UUID_A)].sort(MemberId.compare).map((id) => id.value);
    expect(sorted).toEqual([UUID_A, UUID_B]);
  });

  it('compare_withSame_returnsZero', () => {
    expect(MemberId.compare(MemberId.of(UUID_A), MemberId.of(UUID_A))).toBe(0);
  });
});