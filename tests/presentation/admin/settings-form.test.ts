import { describe, expect, it } from 'vitest';
import { isSettingsDirty, settingsValuesOf, type SettingsFormValues } from '@/presentation/admin/settings-form';
import { buildEvent, buildRoster, sampleRoster } from '../../support/domain-builders';

const saved = buildEvent({ roster: sampleRoster() });

function draft(change: Partial<SettingsFormValues> = {}): SettingsFormValues {
  return { ...settingsValuesOf(saved), ...change };
}

describe('settingsValuesOf', () => {
  it('settingsValuesOf_event_returnsFieldTexts', () => {
    expect(settingsValuesOf(saved)).toEqual({
      eventName: '交流戦',
      team1Name: '赤',
      team2Name: '白',
      startTime: '19:25',
      matchMinutes: '8',
      courtCount: '6',
    });
  });

  it('settingsValuesOf_eventWithRoster_doesNotIncludeRosterFields', () => {
    expect(Object.keys(settingsValuesOf(saved)).sort()).toEqual(['courtCount', 'eventName', 'matchMinutes', 'startTime', 'team1Name', 'team2Name']);
  });
});

describe('isSettingsDirty', () => {
  it('isSettingsDirty_sameValues_returnsFalse', () => {
    expect(isSettingsDirty(draft(), saved)).toBe(false);
  });

  it.each([
    ['eventName', '別の名前'],
    ['team1Name', '青'],
    ['team2Name', '黒'],
    ['startTime', '19:30'],
    ['matchMinutes', '9'],
    ['courtCount', '5'],
  ] as const)('isSettingsDirty_%sChanged_returnsTrue', (field, value) => {
    expect(isSettingsDirty(draft({ [field]: value }), saved)).toBe(true);
  });

  it('isSettingsDirty_onlySurroundingSpacesDiffer_returnsFalse', () => {
    expect(isSettingsDirty(draft({ eventName: '  交流戦  ', matchMinutes: ' 8 ' }), saved)).toBe(false);
  });

  it('isSettingsDirty_fullWidthDigitsOnly_returnsFalse', () => {
    expect(isSettingsDirty(draft({ matchMinutes: '８', courtCount: '６' }), saved)).toBe(false);
  });

  it('isSettingsDirty_savedEventHasDifferentRoster_doesNotDependOnRoster', () => {
    const withOtherRoster = buildEvent({ roster: buildRoster(['別1', '別2'], [['別2', 2]]) });
    expect(isSettingsDirty(settingsValuesOf(withOtherRoster), saved)).toBe(false);
  });
});
