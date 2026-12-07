import { afterEach, describe, expect, it } from 'vitest';
import { DomainValidationError } from '@/domain/errors/domain-errors';
import { PlayDate } from '@/domain/practice/play-date';
import { formatLocalDate } from '@/shared/format-date';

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

describe('PlayDate.fromInstant（端末タイムゾーンに依存しない・T-147）', () => {
  const originalTz = process.env['TZ'];
  afterEach(() => {
    if (originalTz === undefined) {
      delete process.env['TZ'];
    } else {
      process.env['TZ'] = originalTz;
    }
  });
  it.each(['UTC', 'America/Los_Angeles', 'Asia/Tokyo', 'Pacific/Auckland'])('fromInstant_inJstEarlyMorning_returnsJstDateWhenDeviceTzIs_%s', (tz) => {
    process.env['TZ'] = tz;
    // JST 2026-12-08 01:10（UTC では 12-07 16:10、米国西海岸では 12-07 08:10）
    expect(PlayDate.fromInstant(new Date('2026-12-07T16:10:00Z')).value).toBe('2026-12-08');
    // JST 2026-12-08 08:59（UTC では 12-07 23:59）
    expect(PlayDate.fromInstant(new Date('2026-12-07T23:59:00Z')).value).toBe('2026-12-08');
  });
  it('fromInstant_withDeviceTzUtc_differsFromDeviceLocalDate', () => {
    process.env['TZ'] = 'UTC';
    const instant = new Date('2026-12-07T16:10:00Z');
    expect(formatLocalDate(instant)).toBe('2026-12-07');
    expect(PlayDate.fromInstant(instant).value).toBe('2026-12-08');
  });
});
