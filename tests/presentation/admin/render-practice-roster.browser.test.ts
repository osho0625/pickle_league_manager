import { describe, expect, it } from 'vitest';
import { MemberId } from '@/domain/practice/member-id';
import { MemberSettingsBook } from '@/domain/practice/member-settings';
import { PracticeMember } from '@/domain/practice/practice-member';
import { PracticeMemberName } from '@/domain/practice/practice-member-name';
import { PracticeRoster } from '@/domain/practice/practice-roster';
import { createPracticeUiState, type PracticeUiState } from '@/presentation/admin/practice-ui-state';
import { renderRoster } from '@/presentation/admin/render-practice-roster';

const ID_A = '11111111-1111-4111-8111-111111111111';
const ID_B = '22222222-2222-4222-8222-222222222222';
const ID_C = '33333333-3333-4333-8333-333333333333';

function member(id: string, name: string): PracticeMember {
  return PracticeMember.of(MemberId.of(id), PracticeMemberName.of(name), 'FEMALE');
}

const A = member(ID_A, 'あさひ');
const B = member(ID_B, 'ひろし');
const C = member(ID_C, 'みゆき');

function build(overrides: Partial<PracticeUiState> = {}, members: readonly PracticeMember[] = [A, B, C], settings: MemberSettingsBook = MemberSettingsBook.empty()): HTMLElement {
  return renderRoster({ roster: PracticeRoster.restore(members), settings, ui: { ...createPracticeUiState(), ...overrides } });
}

describe('renderRoster', () => {
  it('renderRoster_row_hasToggleNameGearPencilTrashInOrder_AC030', () => {
    const row = build().querySelector('li.practice-member-item > div.practice-member') as HTMLElement;
    const children = Array.from(row.children);
    expect(children.length).toBe(5);
    expect(children[0]?.getAttribute('role')).toBe('switch');
    expect(children[1]?.className).toBe('practice-member__text');
    expect(children[1]?.querySelector('.practice-name')?.textContent).toBe('あさひ');
    expect(children[2]?.getAttribute('data-action')).toBe('practice-settings-open');
    expect(children[3]?.getAttribute('data-action')).toBe('practice-member-edit-start');
    expect(children[4]?.getAttribute('data-action')).toBe('practice-member-remove');
  });

  it('renderRoster_iconButtons_haveNameInAriaLabelAndNoVisibleText_AC031_AC035', () => {
    const root = build();
    const gear = root.querySelector(`#practice-member-gear-${ID_A}`);
    const edit = root.querySelector(`#practice-member-edit-${ID_A}`);
    const remove = root.querySelector(`#practice-member-remove-${ID_A}`);
    expect(gear?.getAttribute('aria-label')).toBe('あさひの対戦設定');
    expect(edit?.getAttribute('aria-label')).toBe('あさひを修正');
    expect(remove?.getAttribute('aria-label')).toBe('あさひを名簿から削除');
    for (const button of [gear, edit, remove]) {
      expect(button?.className).toBe('icon-btn');
      expect(button?.textContent).toBe('');
      expect(button?.getAttribute('data-member')).toBe(ID_A);
      expect(button?.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    }
    expect(root.querySelector(`#practice-participation-${ID_A}`)?.getAttribute('aria-label')).toBe('あさひの参加');
  });

  it('renderRoster_always_hasNoBulkParticipationButtons_AC047', () => {
    const root = build();
    expect(root.querySelector('.practice-bulk')).toBeNull();
    expect(root.querySelector('#practice-participation-all')).toBeNull();
    expect(root.querySelector('#practice-participation-none')).toBeNull();
    expect(root.querySelector('[data-action="practice-participation-all"]')).toBeNull();
    expect(root.querySelector('[data-action="practice-participation-none"]')).toBeNull();
    expect(root.textContent).not.toContain('全員を');
  });

  it('renderRoster_emptyRoster_hasNoBulkAndNoRows', () => {
    const root = build({}, []);
    expect(root.querySelector('.practice-bulk')).toBeNull();
    expect(root.querySelectorAll('li').length).toBe(0);
    expect(root.querySelector('.practice-roster-count')?.textContent).toBe('0 / 100名（参加 0 名）');
  });

  it('renderRoster_gearClosed_hasNoPanelAndExpandedFalse', () => {
    const root = build();
    expect(root.querySelector('.practice-member-setting')).toBeNull();
    expect(root.querySelector(`#practice-member-gear-${ID_A}`)?.getAttribute('aria-expanded')).toBe('false');
  });

  it('renderRoster_gearOpen_showsPanelBelowRowWithAllOthersAsCandidates_AC037_AC078', () => {
    const root = build({ settingsMemberId: ID_A });
    const item = root.querySelector('li.practice-member-item') as HTMLElement;
    expect(item.children.length).toBe(2);
    expect(item.children[0]?.className).toBe('practice-member');
    expect(item.children[1]?.className).toBe('practice-member-setting');
    expect(root.querySelectorAll('.practice-member-setting').length).toBe(1);
    expect(root.querySelector(`#practice-member-gear-${ID_A}`)?.getAttribute('aria-expanded')).toBe('true');
    expect(root.querySelector(`#practice-member-gear-${ID_B}`)?.getAttribute('aria-expanded')).toBe('false');
    for (const prefix of ['practice-avoid-pair', 'practice-avoid-opponent', 'practice-fixed']) {
      expect(root.querySelector(`#${prefix}-${ID_A}-${ID_B}`)?.textContent).toBe('ひろし');
      expect(root.querySelector(`#${prefix}-${ID_A}-${ID_C}`)?.textContent).toBe('みゆき');
      expect(root.querySelector(`#${prefix}-${ID_A}-${ID_A}`)).toBeNull();
    }
  });

  it('renderRoster_gearOpenOnNonParticipant_stillListsEveryoneInRoster_AC078', () => {
    const root = build({ settingsMemberId: ID_B }, [A.withParticipation('Participating'), B.withParticipation('Participating'), C]);
    expect(root.querySelector(`#practice-avoid-pair-${ID_B}-${ID_C}`)?.textContent).toBe('みゆき');
    expect(root.querySelector(`#practice-avoid-pair-${ID_B}-${ID_A}`)?.textContent).toBe('あさひ');
  });

  it('renderRoster_gearOpenWithError_showsAlertInsidePanel_AC040', () => {
    const root = build({ settingsMemberId: ID_A, settingsError: { code: 'SELF_REFERENCE' } });
    const alert = root.querySelector('.practice-member-setting #practice-settings-error');
    expect(alert?.getAttribute('role')).toBe('alert');
  });

  it('renderRoster_settingsMemberNotInRoster_showsNoPanel', () => {
    const root = build({ settingsMemberId: '99999999-9999-4999-8999-999999999999' });
    expect(root.querySelector('.practice-member-setting')).toBeNull();
  });

  it('renderRoster_editingRow_keepsEditRowAndIdsOfOthers', () => {
    const root = build({ editingMemberId: ID_A, editNameInput: 'あさひ' });
    const editing = root.querySelector('li.practice-member.editing');
    expect(editing).not.toBeNull();
    expect(editing?.querySelector('#practice-edit-save')).not.toBeNull();
    expect(root.querySelector(`#practice-member-edit-${ID_A}`)).toBeNull();
    expect(root.querySelector(`#practice-member-edit-${ID_B}`)).not.toBeNull();
    expect(root.querySelector(`#practice-member-remove-${ID_B}`)).not.toBeNull();
  });

  it('renderRoster_always_keepsAddFormImportAndCount', () => {
    const root = build();
    expect(root.querySelector('form[data-form="practice-member-add"]')).not.toBeNull();
    expect(root.querySelector('#practice-csv-file')).not.toBeNull();
    expect(root.querySelector('.practice-roster-count')?.textContent).toBe('3 / 100名（参加 0 名）');
    expect(root.querySelector('ul.practice-member-list')?.children.length).toBe(3);
  });
});
