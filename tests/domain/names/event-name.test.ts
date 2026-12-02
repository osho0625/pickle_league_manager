import { describe, expect, it } from 'vitest';
import { DomainValidationError } from '@/domain/errors/domain-errors';
import { EventName } from '@/domain/names/event-name';

describe('EventName.parse', () => {
  it('parse_withPlainName_returnsValue', () => {
    const result = EventName.parse('第3回 交流戦');
    expect(result.ok && result.value.value).toBe('第3回 交流戦');
  });

  it('parse_withFullWidthAndSpaces_normalizes', () => {
    const result = EventName.parse('　２０２６　春　');
    expect(result.ok && result.value.value).toBe('2026 春');
  });

  it('parse_withEmpty_returnsRequired', () => {
    expect(EventName.parse('')).toEqual({ ok: false, error: { field: 'eventName', code: 'REQUIRED' } });
  });

  it('parse_withFortyCodePoints_succeeds', () => {
    expect(EventName.parse('あ'.repeat(40)).ok).toBe(true);
  });

  it('parse_withFortyOneCodePoints_returnsTooLong', () => {
    expect(EventName.parse('あ'.repeat(41))).toEqual({
      ok: false,
      error: { field: 'eventName', code: 'TOO_LONG', params: { max: 40, actual: 41 } },
    });
  });

  it('parse_withTwentyOneCodePoints_succeedsBecauseLimitIsForty', () => {
    expect(EventName.parse('あ'.repeat(21)).ok).toBe(true);
  });

  it('parse_withForbiddenChar_returnsInvalidChar', () => {
    expect(EventName.parse('交流戦>').ok).toBe(false);
    expect(EventName.parse('交流\u0000戦')).toEqual({ ok: false, error: { field: 'eventName', code: 'INVALID_CHAR' } });
  });
});

describe('EventName.of', () => {
  it('of_withValidName_returnsEventName', () => {
    expect(EventName.of('交流戦').value).toBe('交流戦');
  });

  it('of_withInvalidName_throwsDomainValidationError', () => {
    expect(() => EventName.of(' ')).toThrow(DomainValidationError);
  });
});
