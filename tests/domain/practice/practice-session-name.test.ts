import { describe, expect, it } from 'vitest';
import { DomainValidationError } from '@/domain/errors/domain-errors';
import { PracticeSessionName } from '@/domain/practice/practice-session-name';

describe('PracticeSessionName.parse', () => {
  it('parse_withOneChar_succeeds', () => {
    expect(PracticeSessionName.parse('あ').ok).toBe(true);
  });

  it('parse_withFortyCodePoints_succeeds', () => {
    expect(PracticeSessionName.parse('あ'.repeat(40)).ok).toBe(true);
  });

  it('parse_withFortyOneCodePoints_returnsTooLong', () => {
    expect(PracticeSessionName.parse('あ'.repeat(41))).toEqual({
      ok: false,
      error: { field: 'practiceSessionName', code: 'TOO_LONG', params: { max: 40, actual: 41 } },
    });
  });

  it('parse_withEmojiFortyTimes_countsCodePoints', () => {
    expect(PracticeSessionName.parse('😀'.repeat(40)).ok).toBe(true);
    expect(PracticeSessionName.parse('😀'.repeat(41)).ok).toBe(false);
  });

  it('parse_withEmpty_returnsRequired', () => {
    expect(PracticeSessionName.parse('')).toEqual({ ok: false, error: { field: 'practiceSessionName', code: 'REQUIRED' } });
  });

  it('parse_withOnlySpaces_returnsRequired', () => {
    expect(PracticeSessionName.parse(' \u3000 ')).toEqual({ ok: false, error: { field: 'practiceSessionName', code: 'REQUIRED' } });
  });

  it('parse_withSurroundingSpaces_trimsOnly', () => {
    const result = PracticeSessionName.parse('  第１回　練習  ');
    expect(result.ok && result.value.value).toBe('第１回　練習');
  });

  it('parse_withControlChar_returnsInvalidChar', () => {
    expect(PracticeSessionName.parse('練\u0000習')).toEqual({ ok: false, error: { field: 'practiceSessionName', code: 'INVALID_CHAR' } });
  });

  it('parse_withAngleBrackets_returnsInvalidChar', () => {
    expect(PracticeSessionName.parse('練習<b>')).toEqual({ ok: false, error: { field: 'practiceSessionName', code: 'INVALID_CHAR' } });
    expect(PracticeSessionName.parse('練習>').ok).toBe(false);
  });
});

describe('PracticeSessionName.of', () => {
  it('of_withValidName_returnsName', () => {
    expect(PracticeSessionName.of('土曜練習').value).toBe('土曜練習');
  });

  it('of_withInvalidName_throwsDomainValidationError', () => {
    expect(() => PracticeSessionName.of('')).toThrow(DomainValidationError);
  });
});

describe('PracticeSessionName.DEFAULT / equals', () => {
  it('default_isPracticeAndValid', () => {
    expect(PracticeSessionName.DEFAULT).toBe('練習');
    expect(PracticeSessionName.of(PracticeSessionName.DEFAULT).value).toBe('練習');
  });

  it('equals_comparesByValue', () => {
    expect(PracticeSessionName.of('A').equals(PracticeSessionName.of('A'))).toBe(true);
    expect(PracticeSessionName.of('A').equals(PracticeSessionName.of('B'))).toBe(false);
  });
});