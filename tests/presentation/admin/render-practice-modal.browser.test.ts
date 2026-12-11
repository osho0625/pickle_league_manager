import { afterEach, describe, expect, it } from 'vitest';
import { MemberId } from '@/domain/practice/member-id';
import { MemberSettingsBook } from '@/domain/practice/member-settings';
import { PAIR_KINDS } from '@/domain/practice/pair-kind';
import { PracticeMember } from '@/domain/practice/practice-member';
import { PracticeMemberName } from '@/domain/practice/practice-member-name';
import { PracticeRoster } from '@/domain/practice/practice-roster';
import { createPracticeUiState, type PracticeUiState } from '@/presentation/admin/practice-ui-state';
import { PRACTICE_MODAL_ID, renderPracticeModal } from '@/presentation/admin/render-practice-modal';
import { cleanupAdminDom, mountAdminRoot, pick, sizeOf } from '../../support/admin-browser-dom';

const ID_A = '11111111-1111-4111-8111-111111111111';
const ID_B = '22222222-2222-4222-8222-222222222222';
const ID_C = '33333333-3333-4333-8333-333333333333';

function member(id: string, name: string): PracticeMember {
  return PracticeMember.of(MemberId.of(id), PracticeMemberName.of(name), 'FEMALE');
}

const A = member(ID_A, 'あさひ');
const B = member(ID_B, 'ひろし');
const C = member(ID_C, 'みゆき');

function build(overrides: Partial<PracticeUiState> = {}, members: readonly PracticeMember[] = [A, B, C]): HTMLDialogElement | null {
  return renderPracticeModal({ roster: PracticeRoster.restore(members), settings: MemberSettingsBook.empty(), ui: { ...createPracticeUiState(), ...overrides } });
}

function buildOpen(overrides: Partial<PracticeUiState>, members: readonly PracticeMember[] = [A, B, C]): HTMLDialogElement {
  const dialog = build(overrides, members);
  if (dialog === null) {
    throw new Error('modal is null');
  }
  return dialog;
}

afterEach(() => {
  cleanupAdminDom();
});

describe('renderPracticeModal 共通（AC-011・013）', () => {
  it.each([
    ['settings', { settingsMemberId: ID_A }, 'あさひさんの設定'],
    ['edit', { editingMemberId: ID_A, editNameInput: 'あさひ' }, 'あさひを修正'],
  ] as const)('renderPracticeModal_%s_hasDialogAttributesAndTitleWithName', (kind, overrides, title) => {
    const dialog = buildOpen(overrides);
    expect(dialog.tagName).toBe('DIALOG');
    expect(dialog.id).toBe(PRACTICE_MODAL_ID);
    expect(dialog.getAttribute('role')).toBe('dialog');
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.getAttribute('aria-labelledby')).toBe('practice-modal-title');
    expect(dialog.getAttribute('data-modal-kind')).toBe(kind);
    expect(dialog.classList.contains('sheet')).toBe(true);
    expect(dialog.classList.contains('practice-modal')).toBe(true);
    const heading = pick(dialog, 'h2#practice-modal-title');
    expect(heading.textContent).toBe(title);
    expect(dialog.querySelectorAll('h2').length).toBe(1);
    expect(dialog.isConnected).toBe(false);
  });

  it.each([{ settingsMemberId: ID_A }, { editingMemberId: ID_A, editNameInput: 'あさひ' }])('renderPracticeModal_%o_hasCloseButtonInFooter', (overrides) => {
    const dialog = buildOpen(overrides);
    const close = pick(dialog, '.practice-modal-footer #practice-modal-close');
    expect(close.getAttribute('data-action')).toBe('practice-modal-close');
    expect(close.getAttribute('type')).toBe('button');
    expect(close.textContent).toBe('閉じる');
    expect(dialog.querySelectorAll('[data-action="practice-modal-close"]').length).toBe(1);
  });

  it.each([{ settingsMemberId: ID_A }, { editingMemberId: ID_A, editNameInput: 'あさひ' }])('renderPracticeModal_%o_closeButtonIsAtLeast48pxHigh_AC013', (overrides) => {
    const root = mountAdminRoot(320);
    const dialog = buildOpen(overrides);
    root.append(dialog);
    dialog.showModal();
    expect(sizeOf(pick(dialog, '#practice-modal-close')).height).toBeGreaterThanOrEqual(48);
    dialog.close();
  });

  it('renderPracticeModal_nameWithHtml_isInsertedAsTextNotMarkup', () => {
    const dialog = buildOpen({ editingMemberId: ID_A, editNameInput: '<i>x</i>"' });
    expect(dialog.querySelector('i')).toBeNull();
    expect(pick<HTMLInputElement>(dialog, '#practice-edit-name').value).toBe('<i>x</i>"');
    expect(pick(dialog, 'h2').children.length).toBe(0);
  });
});

describe('renderPracticeModal null（古い状態を描かない）', () => {
  it('renderPracticeModal_nothingOpen_returnsNull', () => {
    expect(build()).toBeNull();
  });

  it('renderPracticeModal_settingsIdNotInRoster_returnsNull', () => {
    expect(build({ settingsMemberId: '99999999-9999-4999-8999-999999999999' })).toBeNull();
  });

  it('renderPracticeModal_editIdNotInRoster_returnsNull', () => {
    expect(build({ editingMemberId: '99999999-9999-4999-8999-999999999999' })).toBeNull();
  });

  it('renderPracticeModal_emptyRoster_returnsNull', () => {
    expect(build({ settingsMemberId: ID_A }, [])).toBeNull();
  });
});

describe('renderPracticeModal ⚙（AC-009）', () => {
  it('renderPracticeModal_settings_hasSamePanelItemsAsMemberSetting', () => {
    const dialog = buildOpen({ settingsMemberId: ID_A });
    const body = pick(dialog, '.practice-modal-body');
    const panel = pick(body, '.practice-member-setting');
    expect(panel.querySelector('h3')).toBeNull();
    for (const kind of PAIR_KINDS) {
      const sw = panel.querySelector(`#practice-pairkind-${ID_A}-${kind}`);
      expect(sw?.getAttribute('data-action')).toBe('practice-pair-kind');
      expect(sw?.getAttribute('aria-pressed')).toBe('true');
    }
    expect(panel.querySelectorAll('h4').length).toBe(4);
    expect(dialog.querySelector('[data-form="practice-member-edit"]')).toBeNull();
  });

  it('renderPracticeModal_settings_listsEveryoneInRosterExceptSelfAsCandidates', () => {
    const dialog = buildOpen({ settingsMemberId: ID_A });
    for (const prefix of ['practice-avoid-pair', 'practice-avoid-opponent', 'practice-fixed']) {
      expect(dialog.querySelector(`#${prefix}-${ID_A}-${ID_B}`)?.textContent).toBe('ひろし');
      expect(dialog.querySelector(`#${prefix}-${ID_A}-${ID_C}`)?.textContent).toBe('みゆき');
      expect(dialog.querySelector(`#${prefix}-${ID_A}-${ID_A}`)).toBeNull();
    }
  });

  it('renderPracticeModal_settingsOfNonParticipantOrWithNonParticipants_stillListsEveryone', () => {
    const dialog = buildOpen({ settingsMemberId: ID_B }, [A.withParticipation('Participating'), B, C]);
    expect(dialog.querySelector(`#practice-avoid-pair-${ID_B}-${ID_A}`)?.textContent).toBe('あさひ');
    expect(dialog.querySelector(`#practice-avoid-pair-${ID_B}-${ID_C}`)?.textContent).toBe('みゆき');
  });

  it('renderPracticeModal_settingsError_showsAlertInsidePanel', () => {
    const dialog = buildOpen({ settingsMemberId: ID_A, settingsError: { code: 'SELF_REFERENCE' } });
    expect(dialog.querySelector('.practice-member-setting #practice-settings-error')?.getAttribute('role')).toBe('alert');
  });

  it('renderPracticeModal_bothSettingsAndEditSet_showsSettings', () => {
    const dialog = buildOpen({ settingsMemberId: ID_A, editingMemberId: ID_B });
    expect(dialog.getAttribute('data-modal-kind')).toBe('settings');
    expect(dialog.querySelector('h2')?.textContent).toBe('あさひさんの設定');
    expect(dialog.querySelector('[data-form="practice-member-edit"]')).toBeNull();
  });
});

describe('renderPracticeModal ✐（AC-010・012）', () => {
  it('renderPracticeModal_edit_hasAutofocusNameInputWithCurrentValueAndLabel', () => {
    const dialog = buildOpen({ editingMemberId: ID_A, editNameInput: 'あさひ改' });
    const form = pick(dialog, 'form[data-form="practice-member-edit"]');
    expect(form.hasAttribute('novalidate')).toBe(true);
    const input = pick<HTMLInputElement>(form, '#practice-edit-name');
    expect(input.hasAttribute('autofocus')).toBe(true);
    expect(input.value).toBe('あさひ改');
    expect(input.getAttribute('maxlength')).toBe('20');
    expect(input.getAttribute('data-input')).toBe('practice-edit-name');
    expect(input.getAttribute('aria-label')).toBe('あさひの新しい名前');
    expect(input.hasAttribute('aria-describedby')).toBe(false);
    expect(dialog.querySelector('.practice-member-setting')).toBeNull();
  });

  it.each(['MALE', 'FEMALE', 'UNSET'] as const)('renderPracticeModal_editGender%s_marksOnlyThatGenderPressed', (gender) => {
    const dialog = buildOpen({ editingMemberId: ID_A, editNameInput: 'あさひ', editGenderInput: gender });
    const group = pick(dialog, '.gender-buttons');
    expect(group.getAttribute('data-gender-field')).toBe('edit');
    const buttons = [...group.querySelectorAll<HTMLElement>('button')];
    expect(buttons).toHaveLength(3);
    const pressed = buttons.filter((button) => button.getAttribute('aria-pressed') === 'true');
    expect(pressed).toHaveLength(1);
    expect(pressed[0]?.getAttribute('data-gender')).toBe(gender);
    expect(pressed[0]?.classList.contains('selected')).toBe(true);
  });

  it('renderPracticeModal_edit_hasSaveSubmitButtonAndNoCancelButton', () => {
    const dialog = buildOpen({ editingMemberId: ID_A, editNameInput: 'あさひ' });
    const save = pick(dialog, '#practice-edit-save');
    expect(save.getAttribute('type')).toBe('submit');
    expect(save.textContent).toBe('保存');
    expect(dialog.querySelector('#practice-edit-cancel')).toBeNull();
    expect(dialog.querySelector('[data-action="practice-member-edit-cancel"]')).toBeNull();
  });

  it('renderPracticeModal_editError_showsAlertAndLinksInputToIt', () => {
    const dialog = buildOpen({ editingMemberId: ID_A, editNameInput: '', editError: { code: 'SELF_REFERENCE' } });
    const alert = pick(dialog, 'form #practice-edit-error');
    expect(alert.getAttribute('role')).toBe('alert');
    expect(alert.textContent).not.toBe('');
    expect(pick(dialog, '#practice-edit-name').getAttribute('aria-describedby')).toBe('practice-edit-error');
  });

  it('renderPracticeModal_editNoError_hasNoAlert', () => {
    const dialog = buildOpen({ editingMemberId: ID_A, editNameInput: 'あさひ' });
    expect(dialog.querySelector('[role="alert"]')).toBeNull();
  });

  it('renderPracticeModal_edit_focusMovesToNameInputWhenShownModally_AC012', () => {
    const root = mountAdminRoot(320);
    const dialog = buildOpen({ editingMemberId: ID_A, editNameInput: 'あさひ' });
    root.append(dialog);
    dialog.showModal();
    expect(document.activeElement?.id).toBe('practice-edit-name');
    dialog.close();
  });
});

describe('renderPracticeModal 同じ入力から同じ構造', () => {
  it.each([{ settingsMemberId: ID_A }, { editingMemberId: ID_A, editNameInput: 'あさひ' }])('renderPracticeModal_%o_isDeterministic', (overrides) => {
    expect(buildOpen(overrides).outerHTML).toBe(buildOpen(overrides).outerHTML);
  });
});
