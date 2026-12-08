import { describe, expect, it } from 'vitest';
import { MATCHUP_KINDS } from '@/domain/practice/matchup-kind';
import { MatchupRules } from '@/domain/practice/matchup-rules';
import { renderSettings } from '@/presentation/admin/render-practice-settings';

describe('renderSettings', () => {
  it('renderSettings_default_showsSixMatchupSwitchesAllAllowed_AC043', () => {
    const root = renderSettings({ rules: MatchupRules.allAllowed() });
    expect(root.tagName).toBe('SECTION');
    expect(root.className).toBe('practice-settings');
    const switches = root.querySelectorAll('[data-action="practice-matchup"]');
    expect(switches.length).toBe(6);
    expect(MATCHUP_KINDS.length).toBe(6);
    for (const kind of MATCHUP_KINDS) {
      const sw = root.querySelector(`#practice-switch-${kind}`);
      expect(sw?.getAttribute('data-kind')).toBe(kind);
      expect(sw?.getAttribute('aria-pressed')).toBe('true');
      expect(sw?.textContent).toContain('○ 許可');
    }
  });

  it('renderSettings_forbiddenKind_showsForbiddenTextAndPressedFalse', () => {
    const kind = MATCHUP_KINDS[0] as (typeof MATCHUP_KINDS)[number];
    const root = renderSettings({ rules: MatchupRules.allAllowed().with(kind, false) });
    const sw = root.querySelector(`#practice-switch-${kind}`);
    expect(sw?.getAttribute('aria-pressed')).toBe('false');
    expect(sw?.textContent).toContain('× 禁止');
    const others = MATCHUP_KINDS.filter((k) => k !== kind);
    for (const other of others) {
      expect(root.querySelector(`#practice-switch-${other}`)?.getAttribute('aria-pressed')).toBe('true');
    }
  });

  it('renderSettings_always_hasNoPerPersonSettingsNorPickerNorNotes_AC042_AC044_AC045', () => {
    const root = renderSettings({ rules: MatchupRules.allAllowed() });
    expect(root.querySelector('.practice-members-settings')).toBeNull();
    expect(root.querySelector('.practice-member-setting')).toBeNull();
    expect(root.querySelector('[data-action="practice-settings-open"]')).toBeNull();
    expect(root.querySelector('[data-other]')).toBeNull();
    expect(root.querySelector('[role="alert"]')).toBeNull();
    expect(Array.from(root.querySelectorAll('h3, h4')).map((e) => e.textContent)).toEqual(['対戦の種類']);
    expect(root.textContent).not.toContain('不参加の人の設定は残っています');
    expect(root.textContent).not.toContain('相手は不参加');
  });

  it('renderSettings_always_showsHeadingAndPriorityNote', () => {
    const root = renderSettings({ rules: MatchupRules.allAllowed() });
    expect(root.querySelector('h3')?.textContent).toBe('対戦の種類');
    expect(root.textContent).toContain('条件を満たせないときは、人ごとの設定より先に、ここを破ります。');
  });
});
