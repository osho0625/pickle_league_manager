import { describe, expect, it } from 'vitest';
import { isSettingsDirty, settingsValuesOf, splitRosterText, type SettingsFormValues } from '@/presentation/admin/settings-form';
import { buildEvent, sampleRoster } from '../../support/domain-builders';

const saved = buildEvent({ roster: sampleRoster() });

function draft(change: Partial<SettingsFormValues> = {}): SettingsFormValues {
  return { ...settingsValuesOf(saved), ...change };
}

describe('settingsValuesOf', () => {
  it('settingsValuesOf_event_returnsFieldTexts', () => {
    const values = settingsValuesOf(saved);
    expect(values).toMatchObject({ eventName: '交流戦', team1Name: '赤', team2Name: '白', startTime: '19:25', matchMinutes: '8', courtCount: '6' });
    expect(values.team1Roster.split('\n').length).toBeGreaterThan(0);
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

  it('isSettingsDirty_rosterNameAdded_returnsTrue', () => {
    expect(isSettingsDirty(draft({ team1Roster: `${settingsValuesOf(saved).team1Roster}\n新人` }), saved)).toBe(true);
  });

  it('isSettingsDirty_rosterBlankLinesAndSpacesOnly_returnsFalse', () => {
    const base = settingsValuesOf(saved);
    expect(isSettingsDirty(draft({ team1Roster: `\n${base.team1Roster.replaceAll('\n', '\n\n')}\n\n`, team2Roster: `${base.team2Roster}\r\n  ` }), saved)).toBe(false);
  });

  it('isSettingsDirty_rosterOrderChanged_returnsTrue', () => {
    const lines = settingsValuesOf(saved).team1Roster.split('\n');
    expect(isSettingsDirty(draft({ team1Roster: [...lines].reverse().join('\n') }), saved)).toBe(true);
  });
});

describe('splitRosterText', () => {
  it('splitRosterText_lf_splitsLines', () => {
    expect(splitRosterText('山田\n田中')).toEqual(['山田', '田中']);
  });

  it('splitRosterText_crlfAndCr_splitsLines', () => {
    expect(splitRosterText('山田\r\n田中\r佐藤')).toEqual(['山田', '田中', '佐藤']);
  });

  it('splitRosterText_blankLines_areRemoved', () => {
    expect(splitRosterText('\n山田\n\n  \n田中\n')).toEqual(['山田', '田中']);
  });

  it('splitRosterText_empty_returnsEmptyArray', () => {
    expect(splitRosterText('')).toEqual([]);
  });

  it('splitRosterText_lineWithInnerSpaces_isKeptUntouched', () => {
    expect(splitRosterText(' 山田 太郎 ')).toEqual([' 山田 太郎 ']);
  });
});
