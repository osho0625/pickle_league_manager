import { describe, expect, it } from 'vitest';
import { DomainValidationError } from '@/domain/errors/domain-errors';
import { PlayDate } from '@/domain/practice/play-date';

describe('PlayDate.fromInstant', () => {
  it('fromInstant_justBeforeJstMidnight_returnsSameJstDay', () => {
    // 2026-12-07T14:59:59Z = JST 2026-12-07 23:59:59
    expect(PlayDate.fromInstant(new Date('2026-12-07T14:59:59Z')).value).toBe('2026-12-07');
  });

  it('fromInstant_atJstMidnight_returnsNextDay', () => {
    // 2026-12-07T15:00:00Z = JST 2026-12-08 00:00:00
    expect(PlayDate.fromInstant(new Date('2026-12-07T15:00:00Z')).value).toBe('2026-12-08');
  });

  it('fromInstant_acrossYearEnd_returnsNextYear', () => {
    expect(PlayDate.fromInstant(new Date('2026-12-31T15:00:00Z')).value).toBe('2027-01-01');
  });

  it('fromInstant_onLeapDay_returnsLeapDay', () => {
    expect(PlayDate.fromInstant(new Date('2028-02-28T15:00:00Z')).value).toBe('2028-02-29');
  });
});

describe('PlayDate.parse', () => {
  it('parse_withValidDate_returnsOk', () => {
    const result = PlayDate.parse('2028-02-29');
    expect(result.ok && result.value.value).toBe('2028-02-29');
  });

  it.each(['2027-02-29', '2026-13-01', '2026-00-10', '2026-12-32', '2026-1-1', '20261201', '', ' 2026-12-01', '2026-12-01 '])(
    'parse_withInvalid(%s)_returnsInvalidFormat',
    (raw) => {
      expect(PlayDate.parse(raw)).toEqual({ ok: false, error: { field: 'playDate', code: 'INVALID_FORMAT' } });
    },
  );
});

describe('PlayDate.of', () => {
  it('of_withInvalid_throws', () => {
    expect(() => PlayDate.of('2026-02-30')).toThrow(DomainValidationError);
  });

  it('of_withValid_returnsValue', () => {
    expect(PlayDate.of('2026-12-07').value).toBe('2026-12-07');
  });
});

describe('PlayDate.compare / equals', () => {
  it('compare_returnsAscendingOrder', () => {
    const early = PlayDate.of('2026-12-07');
    const late = PlayDate.of('2026-12-08');
    expect(early.compare(late)).toBeLessThan(0);
    expect(late.compare(early)).toBeGreaterThan(0);
    expect(early.compare(PlayDate.of('2026-12-07'))).toBe(0);
  });

  it('equals_withSameValue_returnsTrue', () => {
    expect(PlayDate.of('2026-12-07').equals(PlayDate.of('2026-12-07'))).toBe(true);
    expect(PlayDate.of('2026-12-07').equals(PlayDate.of('2026-12-08'))).toBe(false);
  });
});
