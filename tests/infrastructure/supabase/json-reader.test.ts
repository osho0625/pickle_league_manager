import { describe, expect, it } from 'vitest';
import {
  asArray,
  asDate,
  asInteger,
  asNullableDate,
  asNullableString,
  asRecord,
  asString,
  FormatError,
} from '@/infrastructure/supabase/json-reader';

describe('asRecord', () => {
  it('asRecord_withPlainObject_returnsIt', () => {
    const value = { a: 1 };
    expect(asRecord(value, 'x')).toBe(value);
  });

  it.each([null, undefined, [], 'text', 1, true])('asRecord_withNonObject_throwsFormatErrorNamingPath(%s)', (value) => {
    expect(() => asRecord(value, 'event')).toThrow(FormatError);
    expect(() => asRecord(value, 'event')).toThrow('event');
  });
});

describe('asArray', () => {
  it('asArray_withArray_returnsIt', () => {
    expect(asArray([1, 2], 'x')).toEqual([1, 2]);
  });

  it.each([null, {}, 'text', undefined])('asArray_withNonArray_throwsFormatError(%s)', (value) => {
    expect(() => asArray(value, 'x')).toThrow(FormatError);
  });
});

describe('asString and asNullableString', () => {
  it('asString_withString_returnsIt', () => {
    expect(asString('山田', 'x')).toBe('山田');
    expect(asString('', 'x')).toBe('');
  });

  it.each([null, 1, undefined, {}])('asString_withNonString_throwsFormatError(%s)', (value) => {
    expect(() => asString(value, 'x')).toThrow(FormatError);
  });

  it('asNullableString_withNull_returnsNull', () => {
    expect(asNullableString(null, 'x')).toBeNull();
  });

  it('asNullableString_withString_returnsIt', () => {
    expect(asNullableString('a', 'x')).toBe('a');
  });

  it.each([undefined, 1, false])('asNullableString_withOtherType_throwsFormatError(%s)', (value) => {
    expect(() => asNullableString(value, 'x')).toThrow(FormatError);
  });
});

describe('asInteger', () => {
  it.each([0, 1, -1, 2 ** 31])('asInteger_withInteger_returnsIt(%s)', (value) => {
    expect(asInteger(value, 'x')).toBe(value);
  });

  it.each([1.5, Number.NaN, Number.POSITIVE_INFINITY, '1', null, undefined])('asInteger_withNonInteger_throwsFormatError(%s)', (value) => {
    expect(() => asInteger(value, 'x')).toThrow(FormatError);
  });
});

describe('asDate and asNullableDate', () => {
  it('asDate_withIsoStringWithMicroseconds_returnsDate', () => {
    expect(asDate('2026-11-30T10:41:08.123456+00:00', 'x').toISOString()).toBe('2026-11-30T10:41:08.123Z');
  });

  it.each(['', 'yesterday', '2026-13-45T00:00:00Z', 5, null])('asDate_withInvalidValue_throwsFormatError(%s)', (value) => {
    expect(() => asDate(value, 'x')).toThrow(FormatError);
  });

  it('asNullableDate_withNull_returnsNull', () => {
    expect(asNullableDate(null, 'x')).toBeNull();
  });

  it('asNullableDate_withIsoString_returnsDate', () => {
    expect(asNullableDate('2026-11-30T10:12:00+00:00', 'x')?.toISOString()).toBe('2026-11-30T10:12:00.000Z');
  });

  it.each([undefined, 'bad'])('asNullableDate_withInvalidValue_throwsFormatError(%s)', (value) => {
    expect(() => asNullableDate(value, 'x')).toThrow(FormatError);
  });
});

describe('FormatError', () => {
  it('constructor_withMessage_keepsMessageAndName', () => {
    const error = new FormatError('x が不正です');
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe('FormatError');
    expect(error.message).toBe('x が不正です');
  });
});
