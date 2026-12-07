import { describe, expect, it } from 'vitest';
import { DomainValidationError } from '@/domain/errors/domain-errors';
import { MemberId } from '@/domain/practice/member-id';

describe('MemberId.of', () => {
  it('of_withOne_succeeds', () => {
    expect(MemberId.of(1).value).toBe(1);
  });

  it('of_withLargeInteger_succeeds', () => {
    expect(MemberId.of(300).value).toBe(300);
  });

  it.each([0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])('of_with%s_throwsOutOfRange', (n) => {
    expect(() => MemberId.of(n)).toThrow(DomainValidationError);
  });

  it('of_withZero_reportsFieldAndCode', () => {
    try {
      MemberId.of(0);
      expect.unreachable();
    } catch (error) {
      expect((error as DomainValidationError).issues[0]).toMatchObject({ field: 'memberId', code: 'OUT_OF_RANGE' });
    }
  });
});

describe('MemberId.equals / compare', () => {
  it('equals_withSameValue_returnsTrue', () => {
    expect(MemberId.of(3).equals(MemberId.of(3))).toBe(true);
  });

  it('equals_withDifferentValue_returnsFalse', () => {
    expect(MemberId.of(3).equals(MemberId.of(4))).toBe(false);
  });

  it('compare_ordersAscending', () => {
    const sorted = [MemberId.of(5), MemberId.of(2), MemberId.of(9)].sort(MemberId.compare).map((id) => id.value);
    expect(sorted).toEqual([2, 5, 9]);
  });

  it('compare_withSame_returnsZero', () => {
    expect(MemberId.compare(MemberId.of(2), MemberId.of(2))).toBe(0);
  });
});