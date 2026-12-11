import { describe, expect, it } from 'vitest';
import { MemberId } from '@/domain/practice/member-id';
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

function build(overrides: Partial<PracticeUiState> = {}, members: readonly PracticeMember[] = [A, B, C]): HTMLElement {
  return renderRoster({ roster: PracticeRoster.restore(members), ui: { ...createPracticeUiState(), ...overrides } });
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

  it('renderRoster_gearAndPencil_haveHaspopupDialogAndNoExpanded_AC007', () => {
    const root = build();
    for (const id of [ID_A, ID_B, ID_C]) {
      for (const prefix of ['practice-member-gear', 'practice-member-edit']) {
        const button = root.querySelector(`#${prefix}-${id}`);
        expect(button?.getAttribute('aria-haspopup')).toBe('dialog');
        expect(button?.hasAttribute('aria-expanded')).toBe(false);
      }
      expect(root.querySelector(`#practice-member-remove-${id}`)?.hasAttribute('aria-haspopup')).toBe(false);
    }
    expect(root.querySelector(`#practice-member-gear-${ID_A}`)?.getAttribute('data-action')).toBe('practice-settings-open');
    expect(root.querySelector(`#practice-member-edit-${ID_A}`)?.getAttribute('data-action')).toBe('practice-member-edit-start');
    expect(root.querySelector(`#practice-member-gear-${ID_A}`)?.getAttribute('aria-label')).toBe('あさひの対戦設定');
    expect(root.querySelector(`#practice-member-edit-${ID_A}`)?.getAttribute('aria-label')).toBe('あさひを修正');
  });

  it.each([
    ['gearOpen', { settingsMemberId: ID_A }],
    ['pencilOpen', { editingMemberId: ID_A, editNameInput: 'あさひ' }],
    ['bothOpen', { settingsMemberId: ID_A, editingMemberId: ID_B }],
  ] as const)('renderRoster_%s_rowsAreSameAsClosedAndNothingExpands_AC007_AC008', (_name, overrides) => {
    const closed = build();
    const opened = build({ ...overrides });
    expect(opened.outerHTML).toBe(closed.outerHTML);
    expect(opened.querySelector('.practice-member-setting')).toBeNull();
    expect(opened.querySelector('li.practice-member.editing')).toBeNull();
    expect(opened.querySelector('[data-form="practice-member-edit"]')).toBeNull();
    expect(opened.querySelector('#practice-edit-save')).toBeNull();
    expect(opened.querySelector('#practice-edit-cancel')).toBeNull();
    const items = opened.querySelectorAll('ul.practice-member-list > li.practice-member-item');
    expect(items.length).toBe(3);
    for (const item of items) {
      expect(item.children.length).toBe(1);
      expect(item.children[0]?.className).toBe('practice-member');
    }
  });

  it('renderRoster_input_hasNoSettingsDependency_andRendersWithRosterAndUiOnly', () => {
    const root = renderRoster({ roster: PracticeRoster.restore([A]), ui: createPracticeUiState() });
    expect(root.querySelectorAll('li.practice-member-item').length).toBe(1);
  });

  it('renderRoster_addForm_keepsDomOrderLabelInputGenderAddError_AC006', () => {
    const root = build({ rosterError: { code: 'SELF_REFERENCE' } });
    const form = root.querySelector('form.practice-add-form') as HTMLElement;
    const order = [...form.children].map((child) => child.tagName.toLowerCase() + (child.id === '' ? '' : `#${child.id}`));
    expect(order).toEqual(['label', 'input#practice-member-name', 'div', 'button#practice-member-add', 'p#practice-member-error']);
    expect(form.children[2]?.getAttribute('data-gender-field')).toBe('add');
    expect(form.querySelector('#practice-member-name')?.getAttribute('aria-describedby')).toBe('practice-member-error');
  });

  it('renderRoster_always_keepsAddFormImportAndCount', () => {
    const root = build();
    expect(root.querySelector('form[data-form="practice-member-add"]')).not.toBeNull();
    expect(root.querySelector('#practice-csv-file')).not.toBeNull();
    expect(root.querySelector('.practice-roster-count')?.textContent).toBe('3 / 100名（参加 0 名）');
    expect(root.querySelector('ul.practice-member-list')?.children.length).toBe(3);
  });
});
