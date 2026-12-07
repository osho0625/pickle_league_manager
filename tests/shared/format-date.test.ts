import { describe, expect, it } from 'vitest';
import { formatLocalDate } from '@/shared/format-date';
/** タイムゾーン依存を避けるため、現地時刻のコンストラクタで日時を作る（月は 0 始まり）。 */
function local(year: number, monthIndex: number, day: number, hour = 12): Date {
  return new Date(year, monthIndex, day, hour, 0, 0);
}
describe('formatLocalDate', () => {
  it('formatLocalDate_withSingleDigitMonthAndDay_zeroPads', () => {
    expect(formatLocalDate(local(2026, 0, 5))).toBe('2026-01-05');
  });
  it('formatLocalDate_withTwoDigitMonthAndDay_keepsAsIs', () => {
    expect(formatLocalDate(local(2026, 11, 25))).toBe('2026-12-25');
  });
  it('formatLocalDate_atMonthBoundary_returnsEachDay', () => {
    expect(formatLocalDate(local(2026, 0, 31))).toBe('2026-01-31');
    expect(formatLocalDate(local(2026, 1, 1))).toBe('2026-02-01');
  });
  it('formatLocalDate_atYearBoundary_returnsEachDay', () => {
    expect(formatLocalDate(local(2026, 11, 31, 23))).toBe('2026-12-31');
    expect(formatLocalDate(local(2027, 0, 1, 0))).toBe('2027-01-01');
  });
  it('formatLocalDate_onLeapDay_returnsFeb29', () => {
    expect(formatLocalDate(local(2028, 1, 29))).toBe('2028-02-29');
  });
  it('formatLocalDate_justAfterLocalMidnight_usesLocalDateNotUtc_AC106', () => {
    expect(formatLocalDate(new Date(2026, 11, 5, 0, 0, 1))).toBe('2026-12-05');
    expect(formatLocalDate(new Date(2026, 11, 5, 23, 59, 59))).toBe('2026-12-05');
  });
  it('formatLocalDate_withShortYear_padsToFourDigits', () => {
    const date = new Date(2026, 0, 1);
    date.setFullYear(999);
    expect(formatLocalDate(date)).toBe('0999-01-01');
  });
  it('formatLocalDate_withInvalidDate_throwsRangeError', () => {
    expect(() => formatLocalDate(new Date(Number.NaN))).toThrow(RangeError);
  });
});
