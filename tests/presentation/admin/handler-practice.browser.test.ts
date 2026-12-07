import { describe, expect, it } from 'vitest';
import { dispatchPracticeAction, handlePracticeInput, submitPracticeForm } from '@/presentation/admin/handler-practice';
import { createPracticeHandlerKit, type PracticeHandlerKit } from '../../support/practice-handler-kit';
import { waitUntil } from '../../support/wait-until';
import { memberKey } from '../../support/member-ids';
const session = (kit: PracticeHandlerKit) => kit.practice.workspace.model().session!;
/** 属性つきのボタンを作って、振り分けに渡す。 */
function click(kit: PracticeHandlerKit, action: string, data: Record<string, string> = {}): boolean {
  const button = document.createElement('button');
  button.dataset['action'] = action;
  Object.assign(button.dataset, data);
  return dispatchPracticeAction(kit.practiceCtx, button);
}
function kitWithMembers(count: number): PracticeHandlerKit {
  const kit = createPracticeHandlerKit('practice-dispatch');
  const entries = Array.from({ length: count }, (_, i) => ({ name: `P${i + 1}`, gender: 'UNSET' as const }));
  kit.practice.workspace.update((s) => ({ ok: true, value: s.addMembers(entries).session }));
  click(kit, 'practice-participants-all');
  return kit;
}
describe('dispatchPracticeAction', () => {
  it.each([['logout'], ['undo'], ['goto-round'], ['dialog-confirm'], ['']])('dispatchPracticeAction_withNonPracticeAction%s_returnsFalseAndChangesNothing', (action) => {
    const kit = kitWithMembers(4);
    const renders = kit.renders.count;
    expect(click(kit, action)).toBe(false);
    expect(kit.renders.count).toBe(renders);
  });
  it('dispatchPracticeAction_withElementWithoutAction_returnsFalse', () => {
    const kit = kitWithMembers(4);
    expect(dispatchPracticeAction(kit.practiceCtx, document.createElement('button'))).toBe(false);
  });
  it.each([['practice-unknown'], ['practice-'], ['practice-view-x'], ['practice-score-x']])('dispatchPracticeAction_withUnknownPracticeAction%s_isConsumedAndIgnored', (action) => {
    const kit = kitWithMembers(4);
    const before = session(kit);
    const renders = kit.renders.count;
    expect(click(kit, action)).toBe(true);
    expect(session(kit)).toBe(before);
    expect(kit.renders.count).toBe(renders);
  });
  it.each([['play'], ['roster'], ['settings'], ['standings'], ['sessions']] as const)('practiceView_withView%s_switchesAndRerenders', (view) => {
    const kit = kitWithMembers(4);
    expect(click(kit, 'practice-view', { view })).toBe(true);
    expect(kit.ui.practice.view).toBe(view);
  });
  it.each([['other'], [''], ['PLAY'], ['__proto__']])('practiceView_withTamperedView%s_keepsCurrentView', (view) => {
    const kit = kitWithMembers(4);
    const renders = kit.renders.count;
    click(kit, 'practice-view', { view });
    expect(kit.ui.practice.view).toBe('play');
    expect(kit.renders.count).toBe(renders);
  });
  it('practiceScore_withButton_recordsScoreThroughPlayHandler', () => {
    const kit = kitWithMembers(8);
    click(kit, 'practice-round-start');
    click(kit, 'practice-score', { round: '1', court: '1', side: 'A', delta: '5' });
    expect(session(kit).rounds[0]!.matches[0]!.score.a?.value).toBe(5);
  });
  it('practiceScore_withTamperedDelta_changesNothing', () => {
    const kit = kitWithMembers(8);
    click(kit, 'practice-round-start');
    const before = session(kit);
    click(kit, 'practice-score', { round: '1', court: '1', side: 'A', delta: '100' });
    expect(session(kit)).toBe(before);
  });
  it('practiceParticipant_withMemberAttribute_togglesParticipant', () => {
    const kit = kitWithMembers(5);
    click(kit, 'practice-participant', { member: memberKey(2) });
    expect(session(kit).isParticipant(session(kit).roster.members[1]!.id)).toBe(false);
  });
  it.each([[''], ['abc'], ['-1'], ['1.5'], ['0'], ['99999999999999999999']])('memberActions_withTamperedMember%s_changeNothing', (member) => {
    const kit = kitWithMembers(5);
    const before = session(kit);
    const renders = kit.renders.count;
    for (const action of ['practice-participant', 'practice-swap-pick', 'practice-member-edit-start', 'practice-member-remove', 'practice-pair-kind', 'practice-fixed-clear']) {
      click(kit, action, { member, kind: 'MM' });
    }
    expect(session(kit)).toBe(before);
    expect(kit.renders.count).toBe(renders);
  });
  it('rosterActions_removeAndEdit_workThroughAttributes', () => {
    const kit = kitWithMembers(3);
    click(kit, 'practice-member-edit-start', { member: memberKey(2) });
    expect(kit.ui.practice.editingMemberId).toBe(2);
    click(kit, 'practice-member-edit-cancel');
    expect(kit.ui.practice.editingMemberId).toBeNull();
    click(kit, 'practice-member-remove', { member: memberKey(3) });
    expect(session(kit).roster.active().length).toBe(2);
  });
  it('roundActions_startRedoAndSwapFlow_workThroughAttributes', () => {
    const kit = kitWithMembers(8);
    click(kit, 'practice-round-start');
    expect(session(kit).rounds.length).toBe(1);
    click(kit, 'practice-swap-start');
    expect(kit.ui.practice.swapMode).toBe(true);
    const match = session(kit).rounds[0]!.matches[0]!;
    click(kit, 'practice-swap-pick', { member: String(match.pairA[0].value) });
    click(kit, 'practice-swap-pick', { member: String(match.pairB[0].value) });
    expect(kit.ui.practice.swapMode).toBe(false);
    click(kit, 'practice-swap-start');
    click(kit, 'practice-swap-cancel');
    expect(kit.ui.practice.swapMode).toBe(false);
    click(kit, 'practice-redo');
    expect(session(kit).rounds.length).toBe(1);
  });
  it('participantBulkActions_workThroughAttributes', () => {
    const kit = kitWithMembers(6);
    click(kit, 'practice-participants-none');
    expect(session(kit).participants.length).toBe(0);
    click(kit, 'practice-participants-all');
    expect(session(kit).participants.length).toBe(6);
  });
  it('settingsActions_workThroughAttributes', () => {
    const kit = kitWithMembers(4);
    click(kit, 'practice-matchup', { kind: 'MM_FF' });
    expect(session(kit).matchupRules.isAllowed('MM_FF')).toBe(false);
    click(kit, 'practice-settings-open', { other: memberKey(2) });
    expect(kit.ui.practice.settingsMemberId).toBe(2);
    click(kit, 'practice-pair-kind', { member: '2', kind: 'FF' });
    expect(session(kit).settings.get(session(kit).roster.members[1]!.id).allowedPairKinds).not.toContain('FF');
    click(kit, 'practice-avoid-pair', { member: '1', other: '2' });
    click(kit, 'practice-avoid-opponent', { member: '3', other: '4' });
    expect(session(kit).settings.get(session(kit).roster.members[0]!.id).avoidPair.length).toBe(1);
    expect(session(kit).settings.get(session(kit).roster.members[2]!.id).avoidOpponent.length).toBe(1);
    click(kit, 'practice-fixed-partner', { member: '1', other: '3' });
    expect(session(kit).settings.get(session(kit).roster.members[0]!.id).fixedPartner?.value).toBe(3);
    click(kit, 'practice-fixed-clear', { member: memberKey(1) });
    expect(session(kit).settings.get(session(kit).roster.members[0]!.id).fixedPartner).toBeNull();
  });
  it('settingsActions_withTamperedKindOrOther_changeNothing', () => {
    const kit = kitWithMembers(4);
    const before = session(kit);
    click(kit, 'practice-matchup', { kind: 'XX' });
    click(kit, 'practice-matchup', {});
    click(kit, 'practice-pair-kind', { member: '1', kind: 'XX' });
    click(kit, 'practice-avoid-pair', { member: '1', other: 'x' });
    click(kit, 'practice-fixed-partner', { member: memberKey(1) });
    click(kit, 'practice-settings-open', { other: 'x' });
    expect(session(kit)).toBe(before);
    expect(kit.ui.practice.settingsMemberId).toBeNull();
  });
  it('sessionNew_withCarryRoster_startsNewSessionKeepingRosterAndResetsUiState_AC111', () => {
    const kit = kitWithMembers(4);
    const oldId = session(kit).id.value;
    kit.ui.practice.swapMode = true;
    kit.ui.practice.settingsMemberId = memberKey(2);
    kit.ui.practice.carryRoster = true;
    click(kit, 'practice-session-new');
    expect(session(kit).id.value).not.toBe(oldId);
    expect(session(kit).roster.active().length).toBe(4);
    expect([kit.ui.practice.swapMode, kit.ui.practice.settingsMemberId]).toEqual([false, null]);
  });
  it('sessionNew_withoutCarryRoster_startsWithEmptyRoster_AC111', () => {
    const kit = kitWithMembers(4);
    kit.ui.practice.carryRoster = false;
    click(kit, 'practice-session-new');
    expect(session(kit).roster.active().length).toBe(0);
  });
  it('sessionOpen_withLocalSessionId_opensItAndKeepsOldOneOnDevice_AC110', () => {
    const kit = kitWithMembers(4);
    const firstId = session(kit).id.value;
    click(kit, 'practice-session-new');
    click(kit, 'practice-session-open', { id: firstId });
    expect(session(kit).id.value).toBe(firstId);
    expect(session(kit).roster.active().length).toBe(4);
  });
  it.each([[''], ['not-a-uuid'], ['11111111-1111-1111-1111-111111111111']])('sessionOpen_withTamperedId%s_changesNothing', (id) => {
    const kit = kitWithMembers(4);
    const before = session(kit);
    click(kit, 'practice-session-open', { id });
    expect(session(kit)).toBe(before);
  });
  it('sessionOpen_withUnknownValidId_notifiesError', () => {
    const kit = kitWithMembers(4);
    const before = session(kit);
    click(kit, 'practice-session-open', { id: '99999999-9999-4999-8999-999999999999' });
    expect(session(kit)).toBe(before);
    expect(kit.notices.at(-1)).toEqual({ text: '練習会が見つかりません', kind: 'error' });
  });
  it('uploadAndDialogActions_openAndCloseUploadDialog', () => {
    const kit = kitWithMembers(4);
    click(kit, 'practice-upload-ask');
    expect(kit.ui.practice.dialog).toEqual({ kind: 'PRACTICE-PIN-UPLOAD' });
    click(kit, 'practice-dialog-cancel');
    expect(kit.ui.practice.dialog).toBeNull();
  });
  it('remoteRefreshLoadDelete_workThroughAttributes', async () => {
    const kit = kitWithMembers(4);
    const other = '22222222-2222-4222-8222-222222222222';
    const { buildSession } = await import('../../support/practice-builders');
    kit.repository.put(buildSession({ id: other, members: 4, rounds: 1, name: '前回' }), new Date(2026, 11, 1));
    click(kit, 'practice-remote-refresh');
    await waitUntil(() => kit.ui.practice.remote.status === 'Loaded', '一覧の読み込み');
    expect(kit.ui.practice.remote.sessions.length).toBe(1);
    click(kit, 'practice-remote-delete', { id: other });
    expect(kit.ui.practice.dialog).toEqual({ kind: 'PRACTICE-PIN-DELETE', sessionName: '前回', sessionDate: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) });
    click(kit, 'practice-dialog-cancel');
    click(kit, 'practice-remote-load', { id: other });
    await waitUntil(() => session(kit).id.value === other, '練習会の読み込み');
    expect(session(kit).name.value).toBe('前回');
  });
  it('remoteLoad_withTamperedId_changesNothing', () => {
    const kit = kitWithMembers(4);
    const before = session(kit);
    click(kit, 'practice-remote-load', { id: 'x' });
    click(kit, 'practice-remote-delete', { id: 'x' });
    expect(session(kit)).toBe(before);
    expect(kit.ui.practice.dialog).toBeNull();
  });
});
describe('handlePracticeInput', () => {
  it('handlePracticeInput_withNonPracticeField_returnsFalse', () => {
    const kit = kitWithMembers(2);
    expect(handlePracticeInput(kit.practiceCtx, 'pin', '1234')).toBe(false);
    expect(handlePracticeInput(kit.practiceCtx, 'dialog-text', 'x')).toBe(false);
  });
  it('handlePracticeInput_withTextFields_updatesStateWithoutRerendering', () => {
    const kit = kitWithMembers(2);
    const renders = kit.renders.count;
    const pairs: ReadonlyArray<readonly [string, string]> = [
      ['practice-member-name', '山口'],
      ['practice-edit-name', '田中'],
      ['practice-court-count', '3'],
      ['practice-session-name', '日曜'],
      ['practice-session-date', '2026-12-06'],
      ['practice-dialog-pin', '1234'],
    ];
    for (const [field, value] of pairs) {
      expect(handlePracticeInput(kit.practiceCtx, field, value)).toBe(true);
    }
    const practice = kit.ui.practice;
    expect([practice.memberNameInput, practice.editNameInput, practice.courtCountInput, practice.sessionNameInput, practice.sessionDateInput, practice.dialogPin]).toEqual([
      '山口',
      '田中',
      '3',
      '日曜',
      '2026-12-06',
      '1234',
    ]);
    expect(kit.renders.count).toBe(renders);
  });
  it('handlePracticeInput_withGenderSelects_acceptsOnlyKnownValues', () => {
    const kit = kitWithMembers(2);
    handlePracticeInput(kit.practiceCtx, 'practice-member-gender', 'FEMALE');
    handlePracticeInput(kit.practiceCtx, 'practice-edit-gender', 'MALE');
    expect([kit.ui.practice.memberGenderInput, kit.ui.practice.editGenderInput]).toEqual(['FEMALE', 'MALE']);
    handlePracticeInput(kit.practiceCtx, 'practice-member-gender', 'OTHER');
    handlePracticeInput(kit.practiceCtx, 'practice-edit-gender', '');
    expect([kit.ui.practice.memberGenderInput, kit.ui.practice.editGenderInput]).toEqual(['FEMALE', 'MALE']);
  });
  it('handlePracticeInput_withCarryRosterCheckbox_followsTrueFalse', () => {
    const kit = kitWithMembers(2);
    handlePracticeInput(kit.practiceCtx, 'practice-carry-roster', 'false');
    expect(kit.ui.practice.carryRoster).toBe(false);
    handlePracticeInput(kit.practiceCtx, 'practice-carry-roster', 'true');
    expect(kit.ui.practice.carryRoster).toBe(true);
  });
  it('handlePracticeInput_withUnknownPracticeField_isConsumedWithoutChange', () => {
    const kit = kitWithMembers(2);
    const before = JSON.stringify(kit.ui.practice);
    expect(handlePracticeInput(kit.practiceCtx, 'practice-unknown', 'x')).toBe(true);
    expect(JSON.stringify(kit.ui.practice)).toBe(before);
  });
});
describe('submitPracticeForm', () => {
  it('submitPracticeForm_memberAdd_addsMember', () => {
    const kit = kitWithMembers(2);
    kit.ui.practice.memberNameInput = '新人';
    submitPracticeForm(kit.practiceCtx, 'practice-member-add');
    expect(session(kit).roster.active().map((m) => m.name.value)).toContain('新人');
  });
  it('submitPracticeForm_memberEdit_savesEditedMember', () => {
    const kit = kitWithMembers(2);
    click(kit, 'practice-member-edit-start', { member: memberKey(1) });
    kit.ui.practice.editNameInput = '改名';
    submitPracticeForm(kit.practiceCtx, 'practice-member-edit');
    expect(session(kit).roster.find(session(kit).roster.members[0]!.id)?.name.value).toBe('改名');
  });
  it('submitPracticeForm_sessionInfoWithValidValues_changesNameAndDateAndClearsInputs_AC107_AC108', () => {
    const kit = kitWithMembers(2);
    kit.ui.practice.sessionNameInput = '日曜練習';
    kit.ui.practice.sessionDateInput = '2026-12-06';
    submitPracticeForm(kit.practiceCtx, 'practice-session-info');
    expect([session(kit).name.value, session(kit).date.value]).toEqual(['日曜練習', '2026-12-06']);
    expect([kit.ui.practice.sessionNameInput, kit.ui.practice.sessionDateInput, kit.ui.practice.sessionInfoError]).toEqual(['', '', null]);
  });
  it('submitPracticeForm_sessionInfoWithOnlyName_keepsDate', () => {
    const kit = kitWithMembers(2);
    const date = session(kit).date.value;
    kit.ui.practice.sessionNameInput = '名前だけ';
    submitPracticeForm(kit.practiceCtx, 'practice-session-info');
    expect([session(kit).name.value, session(kit).date.value]).toEqual(['名前だけ', date]);
  });
  it.each([
    ['長すぎる名前', 'あ'.repeat(41), '2026-12-06', 'practiceSessionName', 'TOO_LONG'],
    ['実在しない日付', '日曜', '2026-02-30', 'practiceDate', 'INVALID_FORMAT'],
    ['日付の形式違い', '日曜', '12/06', 'practiceDate', 'INVALID_FORMAT'],
  ])('submitPracticeForm_sessionInfoWith%s_setsIssueAndChangesNothing_AC108', (_label, name, date, field, code) => {
    const kit = kitWithMembers(2);
    const before = session(kit);
    kit.ui.practice.sessionNameInput = name;
    kit.ui.practice.sessionDateInput = date;
    submitPracticeForm(kit.practiceCtx, 'practice-session-info');
    expect(kit.ui.practice.sessionInfoError).toMatchObject({ field, code });
    expect(session(kit)).toBe(before);
    expect(kit.ui.practice.sessionNameInput).toBe(name);
  });
  it('submitPracticeForm_sessionInfoWithClearedFields_setsRequiredAndFormatIssues_AC108', () => {
    const kit = kitWithMembers(2);
    const before = session(kit);
    handlePracticeInput(kit.practiceCtx, 'practice-session-name', '');
    submitPracticeForm(kit.practiceCtx, 'practice-session-info');
    expect(kit.ui.practice.sessionInfoError).toMatchObject({ field: 'practiceSessionName', code: 'REQUIRED' });
    handlePracticeInput(kit.practiceCtx, 'practice-session-name', '日曜');
    handlePracticeInput(kit.practiceCtx, 'practice-session-date', '');
    submitPracticeForm(kit.practiceCtx, 'practice-session-info');
    expect(kit.ui.practice.sessionInfoError).toMatchObject({ field: 'practiceDate', code: 'INVALID_FORMAT' });
    expect(session(kit)).toBe(before);
  });
  it('submitPracticeForm_dialog_confirmsDialogWithPinAndEmptiesField', async () => {
    const kit = kitWithMembers(2);
    click(kit, 'practice-upload-ask');
    kit.ui.practice.dialogPin = '246810';
    submitPracticeForm(kit.practiceCtx, 'practice-dialog');
    expect(kit.ui.practice.dialogPin).toBe('');
    await waitUntil(() => kit.gateway.calls.length === 1, 'アップロードの呼び出し');
    expect(kit.gateway.calls[0]).toMatchObject({ kind: 'upload', pin: '246810' });
  });
  it('submitPracticeForm_withUnknownForm_isIgnored', () => {
    const kit = kitWithMembers(2);
    const renders = kit.renders.count;
    submitPracticeForm(kit.practiceCtx, 'practice-other');
    submitPracticeForm(kit.practiceCtx, 'login');
    expect(kit.renders.count).toBe(renders);
  });
});
