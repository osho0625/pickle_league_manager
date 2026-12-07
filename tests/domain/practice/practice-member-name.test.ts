import { describe, expect, it } from 'vitest';
import { DomainValidationError } from '@/domain/errors/domain-errors';
import { PracticeMemberName } from '@/domain/practice/practice-member-name';

describe('PracticeMemberName.parse', () => {
  it('parse_withTwentyCodePoints_succeeds', () => {
    expect(PracticeMemberName.parse('あ'.repeat(20)).ok).toBe(true);
  });

  it('parse_withTwentyOneCodePoints_returnsTooLong', () => {
    expect(PracticeMemberName.parse('あ'.repeat(21))).toEqual({
      ok: false,
      error: { field: 'practiceMemberName', code: 'TOO_LONG', params: { max: 20, actual: 21 } },
    });
  });

  it('parse_withEmptyOrSpaces_returnsRequired', () => {
    expect(PracticeMemberName.parse('')).toEqual({ ok: false, error: { field: 'practiceMemberName', code: 'REQUIRED' } });
    expect(PracticeMemberName.parse('  ').ok).toBe(false);
  });

  it('parse_withSurroundingSpaces_trimsOnly', () => {
    const result = PracticeMemberName.parse('  山口 太郎  ');
    expect(result.ok && result.value.value).toBe('山口 太郎');
  });

  it('parse_withFullWidthAndHalfWidth_keepsThemDistinct', () => {
    const full = PracticeMemberName.parse('ＡＢ');
    const half = PracticeMemberName.parse('AB');
    expect(full.ok && full.value.value).toBe('ＡＢ');
    expect(half.ok && full.ok && full.value.equals(half.value)).toBe(false);
  });

  it('parse_withInnerSpaceDifference_keepsThemDistinct', () => {
    const a = PracticeMemberName.parse('山口 太郎');
    const b = PracticeMemberName.parse('山口　太郎');
    expect(a.ok && b.ok && a.value.equals(b.value)).toBe(false);
  });

  it('parse_withSeparatorCharsAndOpen_allows', () => {
    for (const raw of ['田中・鈴木', 'A/B', 'a,b', '山、口', 'OPEN', 'open']) {
      expect(PracticeMemberName.parse(raw).ok).toBe(true);
    }
  });

  it('parse_withControlChar_returnsInvalidChar', () => {
    expect(PracticeMemberName.parse('山\u0007口')).toEqual({ ok: false, error: { field: 'practiceMemberName', code: 'INVALID_CHAR' } });
  });

  it('parse_withAngleBracket_returnsInvalidChar', () => {
    expect(PracticeMemberName.parse('<山口>').ok).toBe(false);
  });
});

describe('PracticeMemberName.of / equals', () => {
  it('of_withInvalid_throwsDomainValidationError', () => {
    expect(() => PracticeMemberName.of('')).toThrow(DomainValidationError);
  });

  it('of_withValid_returnsValue', () => {
    expect(PracticeMemberName.of(' 山口 ').value).toBe('山口');
  });

  it('equals_withSameValue_returnsTrue', () => {
    expect(PracticeMemberName.of('山口').equals(PracticeMemberName.of('山口'))).toBe(true);
  });
});