import { describe, expect, it } from 'vitest';
import { MATCHUP_KINDS } from '@/domain/practice/matchup-kind';
import type { MemberId } from '@/domain/practice/member-id';
import type { PracticeSession } from '@/domain/practice/practice-session';
import { createPracticeUiState, type PracticeUiState } from '@/presentation/admin/practice-ui-state';
import { renderSettings } from '@/presentation/admin/render-practice-settings';
import { buildSession } from '../../support/practice-builders';
import { memberIdOf, memberKey } from '../../support/member-ids';
function expectOk<T>(result: { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: { readonly code: string } }): T {
  if (!result.ok) {
    throw new Error(result.error.code);
  }
  return result.value;
}
function render(session: PracticeSession, patch: Partial<PracticeUiState> = {}): HTMLElement {
  return renderSettings({ rules: session.matchupRules, roster: session.roster, settings: session.settings, ui: { ...createPracticeUiState(), ...patch } });
}
const id = (n: number): MemberId => memberIdOf(n);
describe('renderSettings', () => {
  it('renderSettings_matchups_hasSixSwitchesAllAllowedByDefault_AC024', () => {
    const element = render(buildSession({ members: 4 }));
    const switches = [...element.querySelectorAll<HTMLElement>('[data-action="practice-matchup"]')];
    expect(switches.map((s) => s.dataset['kind'])).toEqual([...MATCHUP_KINDS]);
    expect(switches.every((s) => s.getAttribute('aria-pressed') === 'true')).toBe(true);
    expect(switches[0]!.textContent).toBe('男子ペア同士: ○ 許可');
  });
  it('renderSettings_forbiddenMatchup_showsForbiddenTextAndSymbolNotPressed', () => {
    const session = buildSession({ members: 4 }).withMatchupAllowed('MM_FF', false);
    const button = render(session).querySelector<HTMLElement>('#practice-switch-MM_FF')!;
    expect(button.textContent).toBe('男子ペアと女子ペア: × 禁止');
    expect(button.getAttribute('aria-pressed')).toBe('false');
    expect(render(session).querySelector('#practice-switch-MM_MM')?.getAttribute('aria-pressed')).toBe('true');
  });
  it('renderSettings_explainsPriorityOfMatchupOverMemberSettings_AC034', () => {
    expect(render(buildSession({ members: 4 })).textContent).toContain('人ごとの設定より先に、ここを破ります');
  });
  it('renderSettings_memberPicker_listsActiveMembersAndMarksSelected', () => {
    const element = render(buildSession({ members: 3 }), { settingsMemberId: memberKey(2) });
    const buttons = [...element.querySelectorAll<HTMLElement>('[data-action="practice-settings-open"]')];
    expect(buttons.map((b) => b.textContent)).toEqual(['P1', 'P2', 'P3']);
    expect(buttons.map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'true', 'false']);
    expect(buttons.map((b) => b.dataset['other'])).toEqual(['1', '2', '3']);
  });
  it('renderSettings_withoutRoster_showsHintAndNoMemberSettings', () => {
    const element = render(buildSession({ members: 0 }));
    expect(element.querySelector('.practice-empty')?.textContent).toBe('名簿タブで人を追加してください');
    expect(element.querySelector('.practice-member-setting')).toBeNull();
  });
  it('renderSettings_noSelection_showsNoMemberSetting', () => {
    expect(render(buildSession({ members: 3 })).querySelector('.practice-member-setting')).toBeNull();
  });
  it('renderSettings_selectedMember_showsPairKindSwitches_AC028', () => {
    const session = buildSession({ members: 4 }).withPairKindAllowed(id(1), 'MX', false);
    const element = render(session, { settingsMemberId: memberKey(1) });
    const switches = [...element.querySelectorAll<HTMLElement>('[data-action="practice-pair-kind"]')];
    expect(switches.map((s) => s.dataset['kind'])).toEqual(['MM', 'FF', 'MX']);
    expect(switches.map((s) => s.getAttribute('aria-pressed'))).toEqual(['true', 'true', 'false']);
    expect(switches.every((s) => s.dataset['member'] === '1')).toBe(true);
    expect(switches[2]!.textContent).toBe('ミックスペア: × 禁止');
  });
  it('renderSettings_selectedMember_otherButtonsExcludeSelfAndMarkChosen_AC030_AC031', () => {
    let session = buildSession({ members: 4 });
    session = expectOk(session.withAvoidPair(id(1), id(2), true));
    session = expectOk(session.withAvoidOpponent(id(1), id(3), true));
    const element = render(session, { settingsMemberId: memberKey(1) });
    const pair = [...element.querySelectorAll<HTMLElement>('[data-action="practice-avoid-pair"]')];
    expect(pair.map((b) => b.dataset['other'])).toEqual(['2', '3', '4']);
    expect(pair.map((b) => b.getAttribute('aria-pressed'))).toEqual(['true', 'false', 'false']);
    const opponent = [...element.querySelectorAll<HTMLElement>('[data-action="practice-avoid-opponent"]')];
    expect(opponent.map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'true', 'false']);
    expect(pair.every((b) => b.dataset['member'] === '1')).toBe(true);
  });
  it('renderSettings_fixedPartner_marksPartnerAndShowsClearButton_AC032', () => {
    const session = expectOk(buildSession({ members: 4 }).withFixedPartner(id(1), id(4)));
    const element = render(session, { settingsMemberId: memberKey(1) });
    const fixed = [...element.querySelectorAll<HTMLElement>('[data-action="practice-fixed-partner"]')];
    expect(fixed.map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'false', 'true']);
    expect(element.querySelector('[data-action="practice-fixed-clear"]')?.textContent).toBe('固定ペアを解除');
  });
  it('renderSettings_withoutFixedPartner_hasNoClearButton', () => {
    expect(render(buildSession({ members: 4 }), { settingsMemberId: memberKey(1) }).querySelector('[data-action="practice-fixed-clear"]')).toBeNull();
  });
  it('renderSettings_notesThatSettingsApplyToBothSides_AC084', () => {
    expect(render(buildSession({ members: 4 }), { settingsMemberId: memberKey(1) }).textContent).toContain('相手側にも同じ扱いで効きます');
  });
  it('renderSettings_settingsError_showsReasonAsAlert_AC086', () => {
    const element = render(buildSession({ members: 4 }), { settingsMemberId: memberKey(1), settingsError: { code: 'FIXED_AND_AVOID_PAIR' } });
    expect(element.querySelector('[role="alert"]')?.textContent).toBe('この2人には『必ずペア』と『ペアにしない』を同時に設定できません');
  });
  it('renderSettings_withoutError_hasNoAlert', () => {
    expect(render(buildSession({ members: 4 }), { settingsMemberId: memberKey(1) }).querySelector('[role="alert"]')).toBeNull();
  });
  it('renderSettings_ids_areUniqueAndNamesAreText', () => {
    const session = expectOk(buildSession({ members: 4 }).renameMember(id(2), '&lt;b&gt;太郎'));
    const element = render(session, { settingsMemberId: memberKey(1) });
    const ids = [...element.querySelectorAll('[id]')].map((n) => n.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(element.querySelector('b')).toBeNull();
    expect(element.textContent).toContain('&lt;b&gt;太郎');
  });
});
