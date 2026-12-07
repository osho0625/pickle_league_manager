import { describe, expect, it } from 'vitest';
import { DomainValidationError } from '@/domain/errors/domain-errors';
import { PracticeSessionId } from '@/domain/practice/practice-session-id';

const VALID = '3f2b8c1e-4d5a-4b6c-8d7e-9f0a1b2c3d4e';

describe('PracticeSessionId.of', () => {
  it('of_withLowercaseUuid_returnsId', () => {
    expect(PracticeSessionId.of(VALID).value).toBe(VALID);
  });

  it('of_withUppercaseUuid_throwsInvalidFormat', () => {
    expect(() => PracticeSessionId.of(VALID.toUpperCase())).toThrow(DomainValidationError);
  });

  it('of_withShortString_throwsInvalidFormatWithField', () => {
    try {
      PracticeSessionId.of(VALID.slice(0, 35));
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(DomainValidationError);
      expect((error as DomainValidationError).issues).toEqual([{ field: 'practiceSessionId', code: 'INVALID_FORMAT' }]);
    }
  });

  it('of_withNonHexChar_throws', () => {
    expect(() => PracticeSessionId.of('g' + VALID.slice(1))).toThrow(DomainValidationError);
  });

  it('of_withoutHyphens_throws', () => {
    expect(() => PracticeSessionId.of(VALID.replaceAll('-', ''))).toThrow(DomainValidationError);
  });

  it('of_withEmpty_throws', () => {
    expect(() => PracticeSessionId.of('')).toThrow(DomainValidationError);
  });
});

describe('PracticeSessionId.equals', () => {
  it('equals_withSameValue_returnsTrue', () => {
    expect(PracticeSessionId.of(VALID).equals(PracticeSessionId.of(VALID))).toBe(true);
  });

  it('equals_withDifferentValue_returnsFalse', () => {
    const other = '00000000-0000-4000-8000-000000000000';
    expect(PracticeSessionId.of(VALID).equals(PracticeSessionId.of(other))).toBe(false);
  });
});