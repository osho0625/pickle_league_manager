import { describe, expect, it } from 'vitest';
import { DomainValidationError } from '@/domain/errors/domain-errors';
import { EventSettings } from '@/domain/schedule/event-settings';
import { TimeOfDay } from '@/domain/schedule/time-of-day';

describe('EventSettings.DEFAULT', () => {
  it('default_always_is1925Start8MinutesSixCourts', () => {
    expect(EventSettings.DEFAULT.startTime.format()).toBe('19:25');
    expect(EventSettings.DEFAULT.matchMinutes).toBe(8);
    expect(EventSettings.DEFAULT.courtCount).toBe(6);
  });
});

describe('EventSettings.parse', () => {
  it('parse_withValidStrings_returnsSettings', () => {
    const result = EventSettings.parse({ startTime: '18:00', matchMinutes: '10', courtCount: '4' });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.startTime.format()).toBe('18:00');
      expect(result.value.matchMinutes).toBe(10);
      expect(result.value.courtCount).toBe(4);
    }
  });

  it('parse_withValidNumbers_returnsSettings', () => {
    const result = EventSettings.parse({ startTime: '09:30', matchMinutes: 8, courtCount: 6 });
    expect(result.ok && result.value.courtCount).toBe(6);
  });

  it('parse_withFullWidthDigits_normalizes', () => {
    const result = EventSettings.parse({ startTime: '１９：２５', matchMinutes: '１２', courtCount: '３' });
    expect(result.ok && result.value.matchMinutes).toBe(12);
  });

  it.each([
    ['試合の長さ下限', 1, true],
    ['試合の長さ上限', 60, true],
    ['試合の長さ下限未満', 0, false],
    ['試合の長さ上限超過', 61, false],
  ])('parse_with%s_matchesBoundary', (_label, minutes, ok) => {
    expect(EventSettings.parse({ startTime: '19:25', matchMinutes: minutes, courtCount: 6 }).ok).toBe(ok);
  });

  it.each([
    ['コート数下限', 1, true],
    ['コート数上限', 6, true],
    ['コート数下限未満', 0, false],
    ['コート数上限超過', 7, false],
  ])('parse_with%s_matchesBoundary', (_label, courts, ok) => {
    expect(EventSettings.parse({ startTime: '19:25', matchMinutes: 8, courtCount: courts }).ok).toBe(ok);
  });

  it('parse_withAllFieldsInvalid_returnsIssuesForEveryField', () => {
    const result = EventSettings.parse({ startTime: '25:00', matchMinutes: '0', courtCount: 'abc' });
    expect(result).toEqual({
      ok: false,
      error: [
        { field: 'startTime', code: 'OUT_OF_RANGE' },
        { field: 'matchMinutes', code: 'OUT_OF_RANGE', params: { min: 1, max: 60 } },
        { field: 'courtCount', code: 'INVALID_FORMAT' },
      ],
    });
  });

  it('parse_withEmptyFields_returnsRequiredForEach', () => {
    const result = EventSettings.parse({ startTime: '', matchMinutes: '', courtCount: ' ' });
    expect(result).toEqual({
      ok: false,
      error: [
        { field: 'startTime', code: 'REQUIRED' },
        { field: 'matchMinutes', code: 'REQUIRED' },
        { field: 'courtCount', code: 'REQUIRED' },
      ],
    });
  });

  it.each([8.5, Number.NaN, '8.5', '-3'])('parse_withNonIntegerOrNegativeMinutes%s_isRejected', (minutes) => {
    const result = EventSettings.parse({ startTime: '19:25', matchMinutes: minutes, courtCount: 6 });
    expect(result.ok).toBe(false);
  });
});

describe('EventSettings.of', () => {
  it('of_withValidValues_keepsValues', () => {
    const settings = EventSettings.of(TimeOfDay.of(20, 0), 15, 2);
    expect(settings.startTime.format()).toBe('20:00');
    expect(settings.matchMinutes).toBe(15);
    expect(settings.courtCount).toBe(2);
  });

  it('of_withInvalidMinutesAndCourts_throwsWithBothIssues', () => {
    expect(() => EventSettings.of(TimeOfDay.of(20, 0), 61, 7)).toThrow(DomainValidationError);
    expect(() => EventSettings.of(TimeOfDay.of(20, 0), 61, 7)).toThrow(
      expect.objectContaining({
        issues: [expect.objectContaining({ field: 'matchMinutes' }), expect.objectContaining({ field: 'courtCount' })],
      }),
    );
  });
});

describe('EventSettings.courtIds', () => {
  it('courtIds_withFourCourts_returnsAToD', () => {
    expect(EventSettings.of(TimeOfDay.of(9, 0), 8, 4).courtIds().map((court) => court.letter)).toEqual(['A', 'B', 'C', 'D']);
  });

  it('courtIds_withDefault_returnsAllSixCourts', () => {
    expect(EventSettings.DEFAULT.courtIds()).toHaveLength(6);
  });
});
