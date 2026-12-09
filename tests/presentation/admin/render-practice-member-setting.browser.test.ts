import { describe, expect, it } from 'vitest';
import { MemberId } from '@/domain/practice/member-id';
import type { MemberSetting } from '@/domain/practice/member-settings';
import { PAIR_KINDS } from '@/domain/practice/pair-kind';
import { PracticeMember } from '@/domain/practice/practice-member';
import { PracticeMemberName } from '@/domain/practice/practice-member-name';
import { renderMemberSetting } from '@/presentation/admin/render-practice-member-setting';
const ID_A = '11111111-1111-4111-8111-111111111111';
const ID_B = '22222222-2222-4222-8222-222222222222';
const ID_C = '33333333-3333-4333-8333-333333333333';
function member(id: string, name: string): PracticeMember {
  return PracticeMember.of(MemberId.of(id), PracticeMemberName.of(name), 'FEMALE');
}
const DEFAULT: MemberSetting = { allowedPairKinds: PAIR_KINDS, avoidPair: [], avoidOpponent: [], fixedPartner: null };
const A = member(ID_A, 'あさひ');
const B = member(ID_B, 'ひろし');
const C = member(ID_C, 'みゆき');
function build(setting: MemberSetting = DEFAULT, error: { code: 'SELF_REFERENCE' } | null = null, others: readonly PracticeMember[] = [B, C]): HTMLElement {
  return renderMemberSetting({ member: A, setting, others, error });
}
describe('renderMemberSetting', () => {
  it('renderMemberSetting_default_hasNoHeadingAndThreePairKindSwitchesAllAllowed_AC009_AC038', () => {
    const panel = build();
    expect(panel.className).toBe('practice-member-setting');
    expect(panel.querySelector('h3')).toBeNull();
    expect(panel.textContent).not.toContain('さんの設定');
    for (const kind of PAIR_KINDS) {
      const sw = panel.querySelector(`#practice-pairkind-${ID_A}-${kind}`);
      expect(sw?.getAttribute('data-action')).toBe('practice-pair-kind');
      expect(sw?.getAttribute('data-member')).toBe(ID_A);
      expect(sw?.getAttribute('data-kind')).toBe(kind);
      expect(sw?.getAttribute('aria-pressed')).toBe('true');
    }
  });
  it('renderMemberSetting_forbiddenPairKind_showsPressedFalse', () => {
    const panel = build({ ...DEFAULT, allowedPairKinds: ['MM', 'MX'] });
    expect(panel.querySelector(`#practice-pairkind-${ID_A}-FF`)?.getAttribute('aria-pressed')).toBe('false');
    expect(panel.querySelector(`#practice-pairkind-${ID_A}-MM`)?.getAttribute('aria-pressed')).toBe('true');
  });
  it('renderMemberSetting_showsAllOthersInThreeButtonLists_AC078', () => {
    const panel = build();
    for (const [prefix, action] of [
      ['practice-avoid-pair', 'practice-avoid-pair'],
      ['practice-avoid-opponent', 'practice-avoid-opponent'],
      ['practice-fixed', 'practice-fixed-partner'],
    ] as const) {
      for (const other of [B, C]) {
        const button = panel.querySelector(`#${prefix}-${A.id.value}-${other.id.value}`);
        expect(button?.textContent).toBe(other.name.value);
        expect(button?.getAttribute('data-action')).toBe(action);
        expect(button?.getAttribute('data-member')).toBe(ID_A);
        expect(button?.getAttribute('data-other')).toBe(other.id.value);
      }
      expect(panel.querySelector(`#${prefix}-${A.id.value}-${A.id.value}`)).toBeNull();
    }
  });
  it('renderMemberSetting_noOthers_hasNoCandidateButtons', () => {
    const panel = build(DEFAULT, null, []);
    expect(panel.querySelectorAll('.name-button').length).toBe(0);
  });
  it('renderMemberSetting_selectedSettings_markPressed', () => {
    const panel = build({ ...DEFAULT, avoidPair: [MemberId.of(ID_B)], avoidOpponent: [MemberId.of(ID_C)], fixedPartner: MemberId.of(ID_B) });
    expect(panel.querySelector(`#practice-avoid-pair-${ID_A}-${ID_B}`)?.getAttribute('aria-pressed')).toBe('true');
    expect(panel.querySelector(`#practice-avoid-pair-${ID_A}-${ID_C}`)?.getAttribute('aria-pressed')).toBe('false');
    expect(panel.querySelector(`#practice-avoid-opponent-${ID_A}-${ID_C}`)?.getAttribute('aria-pressed')).toBe('true');
    expect(panel.querySelector(`#practice-fixed-${ID_A}-${ID_B}`)?.getAttribute('aria-pressed')).toBe('true');
  });
  it('renderMemberSetting_fixedPartner_showsClearButton_AC038', () => {
    const clear = build({ ...DEFAULT, fixedPartner: MemberId.of(ID_B) }).querySelector(`#practice-fixed-clear-${ID_A}`);
    expect(clear?.textContent).toBe('固定ペアを解除');
    expect(clear?.getAttribute('data-action')).toBe('practice-fixed-clear');
    expect(clear?.getAttribute('data-member')).toBe(ID_A);
  });
  it('renderMemberSetting_noFixedPartner_hasNoClearButton', () => {
    expect(build().querySelector(`#practice-fixed-clear-${ID_A}`)).toBeNull();
  });
  it('renderMemberSetting_fixedPartnerNotInOthers_hasNoAbsentNote_AC045', () => {
    const panel = build({ ...DEFAULT, fixedPartner: MemberId.of(ID_C) }, null, [B]);
    expect(panel.textContent).not.toContain('相手は不参加');
    expect(panel.querySelector('[role="status"]')).toBeNull();
  });
  it('renderMemberSetting_error_showsAlertAtTop_AC015_AC040', () => {
    const panel = build(DEFAULT, { code: 'SELF_REFERENCE' });
    const alert = panel.querySelector('#practice-settings-error');
    expect(alert?.getAttribute('role')).toBe('alert');
    expect(alert?.textContent).toBe('同じ人どうしには設定できません');
    expect(panel.children[0]).toBe(alert);
  });
  it('renderMemberSetting_keepsNoteAndSectionHeadings_AC009', () => {
    const panel = build();
    expect(panel.querySelector('p.sub')?.textContent).toBe('指定は相手側にも同じ扱いで効きます。');
    expect([...panel.querySelectorAll('h4')].map((el) => el.textContent)).toEqual(['ペアの種類', 'この人とはペアにしない', 'この人とは対戦させない', 'この人とは必ずペアにする']);
  });

  it('renderMemberSetting_noError_hasNoAlert', () => {
    expect(build().querySelector('[role="alert"]')).toBeNull();
  });
});
