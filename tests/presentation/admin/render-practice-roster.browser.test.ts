import { describe, expect, it } from 'vitest';
import { PracticeRoster } from '@/domain/practice/practice-roster';
import { createPracticeUiState, type PracticeUiState } from '@/presentation/admin/practice-ui-state';
import { renderRoster } from '@/presentation/admin/render-practice-roster';
import { buildSession } from '../../support/practice-builders';
import { memberKey } from '../../support/member-ids';
function render(members: number, patch: Partial<PracticeUiState> = {}): HTMLElement {
  const session = buildSession({ members, genders: ['MALE', 'FEMALE'] });
  return renderRoster({ roster: session.roster, ui: { ...createPracticeUiState(), ...patch } });
}
describe('renderRoster', () => {
  it('renderRoster_addForm_hasNameGenderAndSubmitWithFormAttribute', () => {
    const element = render(0);
    const form = element.querySelector('form[data-form="practice-member-add"]');
    expect(form).not.toBeNull();
    expect(form?.querySelector('#practice-member-name')?.getAttribute('data-input')).toBe('practice-member-name');
    const options = [...form!.querySelectorAll('#practice-member-gender option')];
    expect(options.map((o) => o.textContent)).toEqual(['男', '女', '未設定']);
    expect(form?.querySelector('button[type="submit"]')?.textContent).toBe('追加');
  });
  it('renderRoster_keepsTypedInputAndSelectedGender', () => {
    const element = render(0, { memberNameInput: '山口', memberGenderInput: 'FEMALE' });
    expect((element.querySelector('#practice-member-name') as HTMLInputElement).value).toBe('山口');
    expect((element.querySelector('#practice-member-gender') as HTMLSelectElement).value).toBe('FEMALE');
  });
  it('renderRoster_withRosterError_showsReasonAsAlertLinkedToInput_AC072', () => {
    const element = render(0, { rosterError: { code: 'NAME_DUPLICATE' } });
    expect(element.querySelector('[role="alert"]')?.textContent).toBe('同じ名前の人がすでにいます');
    const input = element.querySelector('#practice-member-name')!;
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.getAttribute('aria-describedby')).toBe('practice-member-error');
  });
  it('renderRoster_withFullRoster_showsRosterFullReason_AC074', () => {
    expect(render(0, { rosterError: { code: 'ROSTER_FULL' } }).querySelector('[role="alert"]')?.textContent).toBe('名簿がいっぱい（100名）です');
  });
  it('renderRoster_withoutError_hasNoAlert', () => {
    expect(render(3).querySelector('[role="alert"]')).toBeNull();
  });
  it('renderRoster_csvInput_acceptsCsvAndExplainsFormat', () => {
    const file = render(0).querySelector<HTMLInputElement>('#practice-csv-file')!;
    expect(file.type).toBe('file');
    expect(file.accept).toBe('.csv,text/csv');
    expect(file.dataset['input']).toBe('practice-roster-file');
    expect(render(0).textContent).toContain('UTF-8 と Shift_JIS');
  });
  it('renderRoster_importSummary_showsAddedAndSkippedCounts_AC073', () => {
    const element = render(0, { importSummary: { added: 12, skipped: 3 } });
    expect(element.querySelector('[role="status"].notice')?.textContent).toBe('追加 12 件・飛ばした 3 件');
  });
  it('renderRoster_importError_showsReasonAsAlert', () => {
    expect(render(0, { importSummary: { error: 'TOO_LARGE' } }).querySelector('[role="alert"]')?.textContent).toBe('ファイルが大きすぎます（1MBまでです）');
    expect(render(0, { importSummary: { error: 'UNREADABLE' } }).querySelector('[role="alert"]')?.textContent).toContain('UTF-8');
  });
  it('renderRoster_count_showsActiveOverMax', () => {
    expect(render(5).querySelector('.practice-roster-count')?.textContent).toBe(`5 / ${PracticeRoster.MAX_ACTIVE}名`);
    expect(render(0).querySelector('.practice-roster-count')?.textContent).toBe(`0 / ${PracticeRoster.MAX_ACTIVE}名`);
  });
  it('renderRoster_list_showsNameGenderBadgeEditAndRemovePerMember', () => {
    const rows = [...render(3).querySelectorAll('.practice-member')];
    expect(rows.map((r) => r.querySelector('.practice-name')?.textContent)).toEqual(['P1', 'P2', 'P3']);
    expect(rows.map((r) => r.querySelector('.badge')?.textContent)).toEqual(['男', '女', '未設定']);
    const edit = rows[1]!.querySelector<HTMLElement>('[data-action="practice-member-edit-start"]')!;
    const remove = rows[1]!.querySelector<HTMLElement>('[data-action="practice-member-remove"]')!;
    expect([edit.dataset['member'], remove.dataset['member']]).toEqual(['2', '2']);
    expect([edit.textContent, remove.textContent]).toEqual(['修正', '削除']);
    expect(edit.getAttribute('aria-label')).toBe('P2を修正');
  });
  it('renderRoster_editingMember_showsEditFormWithSaveAndCancelOnlyForThatRow', () => {
    const element = render(3, { editingMemberId: memberKey(2), editNameInput: 'P2改', editGenderInput: 'MALE' });
    const form = element.querySelector('form[data-form="practice-member-edit"]')!;
    expect((form.querySelector('#practice-edit-name') as HTMLInputElement).value).toBe('P2改');
    expect((form.querySelector('#practice-edit-gender') as HTMLSelectElement).value).toBe('MALE');
    expect(form.querySelector('#practice-edit-save')?.textContent).toBe('保存');
    expect(form.querySelector('[data-action="practice-member-edit-cancel"]')?.textContent).toBe('取消');
    expect(element.querySelectorAll('[data-action="practice-member-edit-start"]').length).toBe(2);
  });
  it('renderRoster_editError_showsReasonInsideEditForm_AC075', () => {
    const element = render(3, { editingMemberId: memberKey(2), editError: { code: 'NAME_TOO_LONG', params: { max: 20 } } });
    expect(element.querySelector('form[data-form="practice-member-edit"] [role="alert"]')?.textContent).toBe('名前は20文字以内にしてください');
  });
  it('renderRoster_editingUnknownMember_showsNoEditForm', () => {
    expect(render(3, { editingMemberId: memberKey(99) }).querySelector('form[data-form="practice-member-edit"]')).toBeNull();
  });
  it('renderRoster_nameWithHtml_isShownAsText', () => {
    const session = buildSession({ members: 1 });
    const renamed = session.renameMember(session.roster.members[0]!.id, '&lt;b&gt;太郎');
    if (!renamed.ok) {
      throw new Error(renamed.error.code);
    }
    const element = renderRoster({ roster: renamed.value.roster, ui: createPracticeUiState() });
    expect(element.querySelector('img')).toBeNull();
    expect(element.querySelector('.practice-name')?.textContent).toBe('&lt;b&gt;太郎');
  });
  it('renderRoster_ids_areUniqueAndDerivedFromMemberId', () => {
    const element = render(4, { editingMemberId: memberKey(2) });
    const ids = [...element.querySelectorAll('[id]')].map((n) => n.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain('practice-member-remove-3');
  });
});
