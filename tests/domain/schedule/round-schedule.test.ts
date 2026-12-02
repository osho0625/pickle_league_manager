import { describe, expect, it } from 'vitest';
import { DomainValidationError } from '@/domain/errors/domain-errors';
import { EventSettings } from '@/domain/schedule/event-settings';
import { RoundNumber } from '@/domain/schedule/round-number';
import { RoundSchedule } from '@/domain/schedule/round-schedule';
import { TimeOfDay } from '@/domain/schedule/time-of-day';

const DEFAULT_SCHEDULE = RoundSchedule.of(EventSettings.DEFAULT);

describe('RoundSchedule.startTimeOf', () => {
  it.each([
    [1, '19:25'],
    [2, '19:33'],
    [3, '19:41'],
    [14, '21:09'],
  ])('startTimeOf_withRound%i_returns%s', (round, expected) => {
    expect(DEFAULT_SCHEDULE.startTimeOf(RoundNumber.of(round)).format()).toBe(expected);
  });

  it('startTimeOf_withSettingsOtherThanDefault_usesStartAndLength', () => {
    const schedule = RoundSchedule.of(EventSettings.of(TimeOfDay.of(9, 0), 15, 3));
    expect(schedule.startTimeOf(RoundNumber.of(1)).format()).toBe('09:00');
    expect(schedule.startTimeOf(RoundNumber.of(5)).format()).toBe('10:00');
  });

  it('startTimeOf_acrossMidnight_wrapsTo24Hours', () => {
    const schedule = RoundSchedule.of(EventSettings.of(TimeOfDay.of(23, 50), 10, 1));
    expect(schedule.startTimeOf(RoundNumber.of(2)).format()).toBe('00:00');
    expect(schedule.startTimeOf(RoundNumber.of(3)).format()).toBe('00:10');
  });
});

describe('RoundSchedule.timesFor', () => {
  it('timesFor_withThreeRounds_returnsDesignExample', () => {
    expect(DEFAULT_SCHEDULE.timesFor(3).map((time) => time.format())).toEqual(['19:25', '19:33', '19:41']);
  });

  it('timesFor_withZero_returnsEmpty', () => {
    expect(DEFAULT_SCHEDULE.timesFor(0)).toEqual([]);
  });

  it('timesFor_withMaxRounds_returnsThirtyTimes', () => {
    expect(DEFAULT_SCHEDULE.timesFor(30)).toHaveLength(30);
  });

  it.each([31, -1, 2.5, Number.NaN])('timesFor_withInvalid%s_throwsDomainValidationError', (count) => {
    expect(() => DEFAULT_SCHEDULE.timesFor(count)).toThrow(DomainValidationError);
  });
});
