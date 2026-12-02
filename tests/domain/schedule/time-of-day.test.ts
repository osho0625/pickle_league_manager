import { describe, expect, it } from 'vitest';
import { DomainValidationError } from '@/domain/errors/domain-errors';
import { TimeOfDay } from '@/domain/schedule/time-of-day';

describe('TimeOfDay.of', () => {
  it('of_withHourAndMinute_computesTotalMinutes', () => {
    expect(TimeOfDay.of(19, 25).totalMinutes).toBe(1165);
  });

  it('of_withMidnight_returnsZero', () => {
    expect(TimeOfDay.of(0, 0).totalMinutes).toBe(0);
  });

  it('of_withLastMinuteOfDay_returns1439', () => {
    expect(TimeOfDay.of(23, 59).totalMinutes).toBe(1439);
  });

  it.each([
    [24, 0, 'hour'],
    [-1, 0, 'hour'],
    [0, 60, 'minute'],
    [0, -1, 'minute'],
    [1.5, 0, 'hour'],
    [0, Number.NaN, 'minute'],
  ])('of_withHour%iMinute%i_throwsOutOfRangeOn%s', (hour, minute, field) => {
    expect(() => TimeOfDay.of(hour, minute)).toThrow(
      expect.objectContaining({ issues: [expect.objectContaining({ field, code: 'OUT_OF_RANGE' })] }),
    );
  });

  it('of_withBothInvalid_reportsBothFields', () => {
    expect(() => TimeOfDay.of(24, 60)).toThrow(DomainValidationError);
    try {
      TimeOfDay.of(24, 60);
      expect.unreachable();
    } catch (error) {
      expect((error as DomainValidationError).issues.map((issue) => issue.field)).toEqual(['hour', 'minute']);
    }
  });
});

describe('TimeOfDay.parse', () => {
  it.each([
    ['19:25', 1165],
    ['9:05', 545],
    ['00:00', 0],
    ['23:59', 1439],
    ['19:25:00', 1165],
    ['19:25:59', 1165],
    [' 19:25 ', 1165],
    ['１９：２５', 1165],
  ])('parse_with%j_returnsMinutes', (text, expected) => {
    const result = TimeOfDay.parse(text);
    expect(result.ok && result.value.totalMinutes).toBe(expected);
  });

  it.each(['', '   '])('parse_withBlank%j_returnsRequired', (text) => {
    expect(TimeOfDay.parse(text)).toEqual({ ok: false, error: { field: 'time', code: 'REQUIRED' } });
  });

  it.each(['abc', '1925', '19:5', '19:25:5', '19:25:00:00', '19.25', '-1:30'])('parse_withMalformed%j_returnsInvalidFormat', (text) => {
    expect(TimeOfDay.parse(text)).toEqual({ ok: false, error: { field: 'time', code: 'INVALID_FORMAT' } });
  });

  it.each(['24:00', '23:60', '19:25:60', '99:99'])('parse_withOutOfRange%j_returnsOutOfRange', (text) => {
    expect(TimeOfDay.parse(text)).toEqual({ ok: false, error: { field: 'time', code: 'OUT_OF_RANGE' } });
  });
});

describe('TimeOfDay.plusMinutes', () => {
  it('plusMinutes_withEightMinutes_addsMinutes', () => {
    expect(TimeOfDay.of(19, 25).plusMinutes(8).format()).toBe('19:33');
  });

  it('plusMinutes_acrossMidnight_wrapsAroundTo24Hours', () => {
    expect(TimeOfDay.of(23, 50).plusMinutes(20).format()).toBe('00:10');
    expect(TimeOfDay.of(0, 0).plusMinutes(1440).format()).toBe('00:00');
    expect(TimeOfDay.of(0, 0).plusMinutes(1441 + 1440).format()).toBe('00:01');
  });

  it('plusMinutes_withNegative_wrapsBackwards', () => {
    expect(TimeOfDay.of(0, 10).plusMinutes(-20).format()).toBe('23:50');
  });

  it('plusMinutes_withZero_returnsSameTime', () => {
    expect(TimeOfDay.of(7, 7).plusMinutes(0).totalMinutes).toBe(427);
  });

  it('plusMinutes_withNonInteger_throwsDomainValidationError', () => {
    expect(() => TimeOfDay.of(1, 0).plusMinutes(0.5)).toThrow(DomainValidationError);
    expect(() => TimeOfDay.of(1, 0).plusMinutes(Number.NaN)).toThrow(DomainValidationError);
  });

  it('plusMinutes_doesNotMutateOriginal', () => {
    const base = TimeOfDay.of(10, 0);
    base.plusMinutes(30);
    expect(base.format()).toBe('10:00');
  });
});

describe('TimeOfDay.format', () => {
  it('format_withSingleDigits_zeroPads', () => {
    expect(TimeOfDay.of(0, 5).format()).toBe('00:05');
    expect(TimeOfDay.of(9, 0).format()).toBe('09:00');
  });

  it('format_withTwoDigits_returnsHhMm', () => {
    expect(TimeOfDay.of(19, 25).format()).toBe('19:25');
  });
});

describe('TimeOfDay.compareTo', () => {
  it('compareTo_withEarlierLaterAndEqual_returnsSignedDifference', () => {
    const early = TimeOfDay.of(9, 0);
    const late = TimeOfDay.of(9, 1);
    expect(early.compareTo(late)).toBeLessThan(0);
    expect(late.compareTo(early)).toBeGreaterThan(0);
    expect(early.compareTo(TimeOfDay.of(9, 0))).toBe(0);
  });
});
