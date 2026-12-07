import { describe, expect, it } from 'vitest';
import type { MemberId } from '@/domain/practice/member-id';
import { addMember, cancelEditMember, importCsv, removeMember, saveMember, startEditMember } from '@/presentation/admin/handler-practice-roster';
import { createPracticeHandlerKit, type PracticeHandlerKit } from '../../support/practice-handler-kit';
import { memberIdOf } from '../../support/member-ids';
const id = (n: number): MemberId => memberIdOf(n);
function roster(kit: PracticeHandlerKit): string[] {
  return kit.practice.workspace.model().session!.roster.active().map((member) => member.name.value);
}
function add(kit: PracticeHandlerKit, name: string, gender: 'MALE' | 'FEMALE' | 'UNSET' = 'UNSET'): void {
  kit.ui.practice.memberNameInput = name;
  kit.ui.practice.memberGenderInput = gender;
  addMember(kit.practiceCtx);
}
function csvFile(text: string): File {
  return new File([new TextEncoder().encode(text)], 'roster.csv', { type: 'text/csv' });
}
describe('handler-practice-roster', () => {
  it('addMember_withValidName_addsMemberClearsInputAndKeepsGender_AC002', () => {
    const kit = createPracticeHandlerKit('roster-add', { loggedIn: false });
    add(kit, '山口', 'FEMALE');
    expect(roster(kit)).toEqual(['山口']);
    expect(kit.practice.workspace.model().session!.roster.active()[0]!.gender).toBe('FEMALE');
    expect(kit.ui.practice.memberNameInput).toBe('');
    expect(kit.ui.practice.memberGenderInput).toBe('FEMALE');
    expect(kit.ui.practice.rosterError).toBeNull();
    expect(kit.renders.count).toBe(1);
  });
  it('addMember_withDuplicateName_setsRosterErrorAndKeepsInput_AC072', () => {
    const kit = createPracticeHandlerKit('roster-dup');
    add(kit, '山口');
    add(kit, '山口');
    expect(roster(kit)).toEqual(['山口']);
    expect(kit.ui.practice.rosterError?.code).toBe('NAME_DUPLICATE');
    expect(kit.ui.practice.memberNameInput).toBe('山口');
  });
  it('addMember_withEmptyOrTooLongName_setsMatchingError_AC072', () => {
    const kit = createPracticeHandlerKit('roster-invalid');
    add(kit, '  ');
    expect(kit.ui.practice.rosterError?.code).toBe('NAME_REQUIRED');
    add(kit, 'あ'.repeat(21));
    expect(kit.ui.practice.rosterError?.code).toBe('NAME_TOO_LONG');
    expect(roster(kit)).toEqual([]);
  });
  it('addMember_atLimitOfHundredActiveMembers_setsRosterFullError_AC074', () => {
    const kit = createPracticeHandlerKit('roster-full');
    for (let n = 1; n <= 100; n += 1) {
      add(kit, `P${n}`);
    }
    expect(roster(kit).length).toBe(100);
    add(kit, '101人目');
    expect(kit.ui.practice.rosterError?.code).toBe('ROSTER_FULL');
    expect(roster(kit).length).toBe(100);
  });
  it('addMember_afterFailure_successClearsPreviousError', () => {
    const kit = createPracticeHandlerKit('roster-recover');
    add(kit, '');
    expect(kit.ui.practice.rosterError).not.toBeNull();
    add(kit, '田中');
    expect(kit.ui.practice.rosterError).toBeNull();
  });
  it('importCsv_withUtf8File_addsMembersAndShowsSummary_AC073', async () => {
    const kit = createPracticeHandlerKit('roster-csv');
    await importCsv(kit.practiceCtx, csvFile('名前,性別\n山口,男\n田中,女\n佐藤\n'));
    expect(roster(kit)).toEqual(['山口', '田中', '佐藤']);
    expect(kit.ui.practice.importSummary).toEqual({ added: 3, skipped: 0 });
    expect(kit.renders.count).toBe(1);
  });
  it('importCsv_withDuplicatesAndBlankLines_countsSkipped_AC073', async () => {
    const kit = createPracticeHandlerKit('roster-csv-skip');
    add(kit, '山口');
    await importCsv(kit.practiceCtx, csvFile('山口\n田中\n'));
    expect(kit.ui.practice.importSummary).toEqual({ added: 1, skipped: 1 });
  });
  it('importCsv_withShiftJisBytes_readsSameNames_AC071', async () => {
    const kit = createPracticeHandlerKit('roster-csv-sjis');
    const shiftJis = new Uint8Array([0x8e, 0x52, 0x8c, 0xfb]);
    await importCsv(kit.practiceCtx, new File([shiftJis], 'roster.csv'));
    expect(roster(kit)).toEqual(['山口']);
    expect(kit.ui.practice.importSummary).toEqual({ added: 1, skipped: 0 });
  });
  it('importCsv_withOversizedFile_showsTooLargeAndKeepsRoster_AC073', async () => {
    const kit = createPracticeHandlerKit('roster-csv-large');
    await importCsv(kit.practiceCtx, new File([new Uint8Array(1_048_577)], 'big.csv'));
    expect(kit.ui.practice.importSummary).toEqual({ error: 'TOO_LARGE' });
    expect(roster(kit)).toEqual([]);
  });
  it('importCsv_withUnreadableBytes_showsUnreadable', async () => {
    const kit = createPracticeHandlerKit('roster-csv-binary');
    await importCsv(kit.practiceCtx, new File([new Uint8Array([0xff, 0xfe, 0xfd, 0x00, 0x81])], 'x.csv'));
    expect(kit.ui.practice.importSummary).toEqual({ error: 'UNREADABLE' });
  });
  it('startEditMember_withMember_fillsEditInputsAndClearsError_AC075', () => {
    const kit = createPracticeHandlerKit('roster-edit-start');
    add(kit, '山口', 'MALE');
    kit.ui.practice.editError = { code: 'NAME_DUPLICATE' };
    startEditMember(kit.practiceCtx, id(1));
    expect(kit.ui.practice.editingMemberId).toBe(1);
    expect(kit.ui.practice.editNameInput).toBe('山口');
    expect(kit.ui.practice.editGenderInput).toBe('MALE');
    expect(kit.ui.practice.editError).toBeNull();
  });
  it('startEditMember_withUnknownMember_isIgnored', () => {
    const kit = createPracticeHandlerKit('roster-edit-unknown');
    startEditMember(kit.practiceCtx, id(9));
    expect(kit.ui.practice.editingMemberId).toBeNull();
    expect(kit.renders.count).toBe(0);
  });
  it('saveMember_withNewNameAndGender_updatesMemberAndEndsEditing_AC075', () => {
    const kit = createPracticeHandlerKit('roster-edit-save');
    add(kit, '山口', 'MALE');
    startEditMember(kit.practiceCtx, id(1));
    kit.ui.practice.editNameInput = '山口太郎';
    kit.ui.practice.editGenderInput = 'FEMALE';
    saveMember(kit.practiceCtx);
    const member = kit.practice.workspace.model().session!.roster.active()[0]!;
    expect([member.name.value, member.gender]).toEqual(['山口太郎', 'FEMALE']);
    expect(kit.ui.practice.editingMemberId).toBeNull();
  });
  it('saveMember_withDuplicateName_keepsEditingShowsErrorAndChangesNothing_AC075', () => {
    const kit = createPracticeHandlerKit('roster-edit-dup');
    add(kit, '山口', 'MALE');
    add(kit, '田中', 'MALE');
    startEditMember(kit.practiceCtx, id(2));
    kit.ui.practice.editNameInput = '山口';
    kit.ui.practice.editGenderInput = 'FEMALE';
    saveMember(kit.practiceCtx);
    expect(kit.ui.practice.editError?.code).toBe('NAME_DUPLICATE');
    expect(kit.ui.practice.editingMemberId).toBe(2);
    const member = kit.practice.workspace.model().session!.roster.find(id(2))!;
    expect([member.name.value, member.gender]).toEqual(['田中', 'MALE']);
  });
  it('cancelEditMember_whileEditing_clearsEditStateWithoutChangingMember_AC075', () => {
    const kit = createPracticeHandlerKit('roster-edit-cancel');
    add(kit, '山口', 'MALE');
    startEditMember(kit.practiceCtx, id(1));
    kit.ui.practice.editNameInput = '変更途中';
    kit.ui.practice.editError = { code: 'NAME_DUPLICATE' };
    cancelEditMember(kit.practiceCtx);
    expect([kit.ui.practice.editingMemberId, kit.ui.practice.editNameInput, kit.ui.practice.editError]).toEqual([null, '', null]);
    expect(roster(kit)).toEqual(['山口']);
  });
  it('saveMember_withoutEditing_isIgnored', () => {
    const kit = createPracticeHandlerKit('roster-edit-none');
    saveMember(kit.practiceCtx);
    expect(kit.renders.count).toBe(0);
  });
  it('removeMember_withMember_removesWithoutConfirmationAndKeepsRoundsDisplay_AC076', () => {
    const kit = createPracticeHandlerKit('roster-remove');
    for (const name of ['A1', 'A2', 'A3', 'A4']) {
      add(kit, name);
    }
    kit.practice.workspace.update((session) => session.withParticipants([id(1), id(2), id(3), id(4)]));
    expect(kit.practice.rounds.createNextRound().ok).toBe(true);
    removeMember(kit.practiceCtx, id(2));
    const session = kit.practice.workspace.model().session!;
    expect(roster(kit)).toEqual(['A1', 'A3', 'A4']);
    expect(session.rounds.length).toBe(1);
    expect(session.roster.nameOf(id(2))).toBe('A2');
  });
  it('removeMember_whileEditingThatMember_endsEditing', () => {
    const kit = createPracticeHandlerKit('roster-remove-editing');
    add(kit, '山口');
    startEditMember(kit.practiceCtx, id(1));
    removeMember(kit.practiceCtx, id(1));
    expect(kit.ui.practice.editingMemberId).toBeNull();
    expect(roster(kit)).toEqual([]);
  });
  it('removeMember_withUnknownMember_setsErrorAndKeepsRoster', () => {
    const kit = createPracticeHandlerKit('roster-remove-unknown');
    add(kit, '山口');
    removeMember(kit.practiceCtx, id(9));
    expect(kit.ui.practice.rosterError?.code).toBe('MEMBER_NOT_FOUND');
    expect(roster(kit)).toEqual(['山口']);
  });
  it('allOperations_workWithoutLogin_AC002', () => {
    const kit = createPracticeHandlerKit('roster-no-login', { loggedIn: false });
    expect(kit.services.session.model().state).toBe('LoggedOut');
    add(kit, '山口');
    expect(roster(kit)).toEqual(['山口']);
  });
});
