import { describe, expect, it } from 'vitest';
import { formatClock } from '@/shared/format-clock';

/** タイムゾーン依存を避けるため、ローカル時刻のコンストラクタで日時を作る。 */
function local(hour: number, minute: number, second = 0): Date {
  return new Date(2026, 10, 30, hour, minute, second);
}

describe('formatClock', () => {
  it('formatClock_withHourAndMinute_returnsHhMm', () => {
    expect(formatClock(local(19, 5, 8))).toBe('19:05');
  });

  it('formatClock_withSecondsTrue_returnsHhMmSs', () => {
    expect(formatClock(local(19, 5, 8), true)).toBe('19:05:08');
  });

  it('formatClock_withSecondsFalseExplicit_returnsHhMm', () => {
    expect(formatClock(local(19, 5, 8), false)).toBe('19:05');
  });

  it('formatClock_withMidnight_returnsZeroPaddedZeros', () => {
    expect(formatClock(local(0, 0, 0))).toBe('00:00');
    expect(formatClock(local(0, 0, 0), true)).toBe('00:00:00');
  });

  it('formatClock_withEarlyMorning_padsHourToTwoDigits', () => {
    expect(formatClock(local(0, 7))).toBe('00:07');
    expect(formatClock(local(9, 0))).toBe('09:00');
  });

  it('formatClock_withLastSecondOfDay_returns235959', () => {
    expect(formatClock(local(23, 59, 59), true)).toBe('23:59:59');
  });

  it('formatClock_withInvalidDate_throwsRangeError', () => {
    expect(() => formatClock(new Date(Number.NaN))).toThrow(RangeError);
    expect(() => formatClock(new Date(Number.NaN), true)).toThrow(RangeError);
  });
});
