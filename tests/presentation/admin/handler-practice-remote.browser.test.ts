import { describe, expect, it } from 'vitest';
import type { PracticeSession } from '@/domain/practice/practice-session';
import { PracticeSessionId } from '@/domain/practice/practice-session-id';
import { askDelete, askUpload, cancelDialog, confirmDialog, loadRemote, refreshRemote } from '@/presentation/admin/handler-practice-remote';
import { createPracticeHandlerKit, type PracticeHandlerKit } from '../../support/practice-handler-kit';
import { buildSession } from '../../support/practice-builders';
const REMOTE_ID = '22222222-2222-4222-8222-222222222222';
const remoteSession = (name = '前回の練習'): PracticeSession => buildSession({ members: 8, rounds: 2, scored: true, id: REMOTE_ID, name, date: '2026-12-01' });
const remoteId = PracticeSessionId.of(REMOTE_ID);
/** サーバーに練習会を1件置き、一覧を読み込んだ状態にする。 */
async function kitWithRemote(options: { sameIdOnDevice?: boolean } = {}): Promise<PracticeHandlerKit> {
  const kit = createPracticeHandlerKit('practice-remote');
  kit.repository.put(remoteSession(), new Date(2026, 11, 1));
  if (options.sameIdOnDevice === true) {
    kit.practice.workspace.importRemote(buildSession({ members: 2, id: REMOTE_ID, name: '端末の写し', date: '2026-12-01' }));
  }
  await refreshRemote(kit.practiceCtx);
  return kit;
}
const current = (kit: PracticeHandlerKit) => kit.practice.workspace.model().session!;
describe('handler-practice-remote', () => {
  it('refreshRemote_withSessions_showsLoadingThenLoadedList_AC053', async () => {
    const kit = createPracticeHandlerKit('remote-refresh');
    kit.repository.put(remoteSession(), new Date(2026, 11, 1));
    const done = refreshRemote(kit.practiceCtx);
    expect(kit.ui.practice.remote.status).toBe('Loading');
    await done;
    expect(kit.ui.practice.remote.status).toBe('Loaded');
    expect(kit.ui.practice.remote.sessions.map((s) => s.name.value)).toEqual(['前回の練習']);
    expect(kit.ui.practice.remote.failure).toBeNull();
    expect(kit.renders.count).toBe(2);
  });
  it('refreshRemote_withCommunicationFailure_showsFailedWithReason_AC053', async () => {
    const kit = createPracticeHandlerKit('remote-refresh-fail');
    const { DataAccessError } = await import('@/domain/errors/data-access-error');
    kit.repository.failNext('listSessions', new DataAccessError('Communication', '通信に失敗しました'));
    await refreshRemote(kit.practiceCtx);
    expect(kit.ui.practice.remote.status).toBe('Failed');
    expect(kit.ui.practice.remote.failure).toEqual({ kind: 'Communication' });
  });
  it('askUpload_opensUploadDialogWithEmptyPinEvenWhenLoggedIn_AC050', () => {
    const kit = createPracticeHandlerKit('remote-ask-upload', { loggedIn: true });
    kit.ui.practice.dialogPin = '1234';
    askUpload(kit.practiceCtx);
    expect(kit.ui.practice.dialog).toEqual({ kind: 'PRACTICE-PIN-UPLOAD' });
    expect(kit.ui.practice.dialogContext).toEqual({ kind: 'upload' });
    expect(kit.ui.practice.dialogPin).toBe('');
    expect(kit.ui.practice.dialogError).toBeNull();
  });
  it('askDelete_withListedSession_opensDeleteDialogWithNameAndDate_AC055', async () => {
    const kit = await kitWithRemote();
    askDelete(kit.practiceCtx, remoteId);
    expect(kit.ui.practice.dialog).toEqual({ kind: 'PRACTICE-PIN-DELETE', sessionName: '前回の練習', sessionDate: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) });
    expect(kit.ui.practice.dialogContext?.kind).toBe('delete');
  });
  it('askDelete_withUnlistedSession_isIgnored', () => {
    const kit = createPracticeHandlerKit('remote-ask-delete-unlisted');
    askDelete(kit.practiceCtx, remoteId);
    expect(kit.ui.practice.dialog).toBeNull();
    expect(kit.renders.count).toBe(0);
  });
  it('confirmDialog_upload_sendsPinOnceEmptiesFieldClosesAndNotifies_AC049_AC050', async () => {
    const kit = createPracticeHandlerKit('remote-upload');
    askUpload(kit.practiceCtx);
    kit.ui.practice.dialogPin = '246810';
    const pending = confirmDialog(kit.practiceCtx);
    expect(kit.ui.practice.dialogPin).toBe('');
    expect(kit.ui.practice.dialogBusy).toBe(true);
    await pending;
    expect(kit.gateway.calls.map((call) => call.kind)).toEqual(['upload']);
    expect(kit.gateway.calls[0]).toMatchObject({ pin: '246810' });
    expect(kit.ui.practice.dialog).toBeNull();
    expect(kit.ui.practice.dialogPin).toBe('');
    expect(kit.ui.practice.dialogBusy).toBe(false);
    expect(kit.notices.at(-1)).toEqual({ text: 'アップロードしました', kind: 'ok' });
  });
  it('confirmDialog_uploadWithWrongPin_keepsDialogOpenShowsRemainingAttemptsAndEmptiesPin_AC052', async () => {
    const kit = createPracticeHandlerKit('remote-upload-wrong');
    kit.gateway.failNext({ code: 'PIN_INVALID', remainingAttempts: 2 });
    askUpload(kit.practiceCtx);
    kit.ui.practice.dialogPin = '000000';
    await confirmDialog(kit.practiceCtx);
    expect(kit.ui.practice.dialog).toEqual({ kind: 'PRACTICE-PIN-UPLOAD' });
    expect(kit.ui.practice.dialogError).toBe('PINが正しくありません（あと2回で60秒間ロックされます）');
    expect(kit.ui.practice.dialogPin).toBe('');
    expect(kit.ui.practice.dialogBusy).toBe(false);
    expect(kit.notices).toEqual([]);
  });
  it('confirmDialog_uploadWhileLocked_keepsDialogOpenShowsWaitSeconds_AC100', async () => {
    const kit = createPracticeHandlerKit('remote-upload-locked');
    kit.gateway.failNext({ code: 'LOCKED', retryAfterSeconds: 45 });
    askUpload(kit.practiceCtx);
    kit.ui.practice.dialogPin = '123456';
    await confirmDialog(kit.practiceCtx);
    expect(kit.ui.practice.dialog).not.toBeNull();
    expect(kit.ui.practice.dialogError).toBe('PINの入力に複数回失敗したため、45秒後に再試行してください（ロック中は正しいPINでも受け付けません）');
  });
  it('confirmDialog_uploadWithCommunicationFailure_keepsDialogOpenAndDeviceUnchanged_AC052', async () => {
    const kit = createPracticeHandlerKit('remote-upload-comm');
    const before = current(kit);
    kit.gateway.failNext({ code: 'COMMUNICATION' });
    askUpload(kit.practiceCtx);
    kit.ui.practice.dialogPin = '123456';
    await confirmDialog(kit.practiceCtx);
    expect(kit.ui.practice.dialogError).toBe('接続できませんでした。端末の内容は変わっていません。もう一度お試しください');
    expect(kit.ui.practice.dialog).not.toBeNull();
    expect(current(kit)).toBe(before);
  });
  it('confirmDialog_uploadWithEmptyPin_showsRequiredMessageWithoutCalling', async () => {
    const kit = createPracticeHandlerKit('remote-upload-empty');
    askUpload(kit.practiceCtx);
    await confirmDialog(kit.practiceCtx);
    expect(kit.gateway.calls).toEqual([]);
    expect(kit.ui.practice.dialogError).toBe('運営PINを入力してください');
    expect(kit.ui.practice.dialog).not.toBeNull();
  });
  it('confirmDialog_afterFailure_retryWithCorrectPinSucceedsAndClearsError', async () => {
    const kit = createPracticeHandlerKit('remote-upload-retry');
    kit.gateway.failNext({ code: 'PIN_INVALID', remainingAttempts: 1 });
    askUpload(kit.practiceCtx);
    kit.ui.practice.dialogPin = '1';
    await confirmDialog(kit.practiceCtx);
    kit.ui.practice.dialogPin = '246810';
    await confirmDialog(kit.practiceCtx);
    expect(kit.ui.practice.dialog).toBeNull();
    expect(kit.ui.practice.dialogError).toBeNull();
  });
  it('confirmDialog_delete_removesRemoteSessionClosesAndRefreshesList_AC055', async () => {
    const kit = await kitWithRemote();
    askDelete(kit.practiceCtx, remoteId);
    kit.ui.practice.dialogPin = '246810';
    await confirmDialog(kit.practiceCtx);
    expect(kit.gateway.calls.map((call) => call.kind)).toEqual(['remove']);
    expect(kit.ui.practice.dialog).toBeNull();
    expect(kit.notices.at(-1)).toEqual({ text: '削除しました', kind: 'ok' });
    expect(kit.ui.practice.remote.status).toBe('Loaded');
  });
  it('confirmDialog_deleteWithWrongPin_keepsDialogAndListUnchanged', async () => {
    const kit = await kitWithRemote();
    kit.gateway.failNext({ code: 'PIN_INVALID', remainingAttempts: 3 });
    askDelete(kit.practiceCtx, remoteId);
    kit.ui.practice.dialogPin = '000000';
    await confirmDialog(kit.practiceCtx);
    expect(kit.ui.practice.dialog?.kind).toBe('PRACTICE-PIN-DELETE');
    expect(kit.ui.practice.remote.sessions.length).toBe(1);
    expect(kit.ui.practice.dialogPin).toBe('');
  });
  it('confirmDialog_withoutDialog_isIgnored', async () => {
    const kit = createPracticeHandlerKit('remote-confirm-none');
    await confirmDialog(kit.practiceCtx);
    expect(kit.renders.count).toBe(0);
    expect(kit.gateway.calls).toEqual([]);
  });
  it('confirmDialog_whileBusy_doesNotSendTwice', async () => {
    const kit = createPracticeHandlerKit('remote-confirm-twice');
    askUpload(kit.practiceCtx);
    kit.ui.practice.dialogPin = '246810';
    const first = confirmDialog(kit.practiceCtx);
    kit.ui.practice.dialogPin = '246810';
    await confirmDialog(kit.practiceCtx);
    await first;
    expect(kit.gateway.calls.length).toBe(1);
  });
  it('cancelDialog_closesDialogAndEmptiesPinWithoutCalling', () => {
    const kit = createPracticeHandlerKit('remote-cancel');
    askUpload(kit.practiceCtx);
    kit.ui.practice.dialogPin = '1234';
    cancelDialog(kit.practiceCtx);
    expect(kit.ui.practice.dialog).toBeNull();
    expect(kit.ui.practice.dialogPin).toBe('');
    expect(kit.gateway.calls).toEqual([]);
  });
  it('cancelDialog_whileBusy_keepsDialogOpen', async () => {
    const kit = createPracticeHandlerKit('remote-cancel-busy');
    askUpload(kit.practiceCtx);
    kit.ui.practice.dialogPin = '246810';
    const pending = confirmDialog(kit.practiceCtx);
    cancelDialog(kit.practiceCtx);
    expect(kit.ui.practice.dialog).not.toBeNull();
    await pending;
  });
  it('loadRemote_withoutSameIdOnDevice_loadsAndContinuesRecording_AC054_AC101', async () => {
    const kit = await kitWithRemote();
    kit.ui.practice.swapMode = true;
    await loadRemote(kit.practiceCtx, remoteId);
    expect(current(kit).id.value).toBe(REMOTE_ID);
    expect(current(kit).rounds.length).toBe(2);
    expect(kit.ui.practice.swapMode).toBe(false);
    expect(kit.ui.practice.dialog).toBeNull();
    expect(kit.notices.at(-1)).toEqual({ text: '読み込みました。続きから記録できます', kind: 'ok' });
    expect(kit.practice.rounds.createNextRound().ok).toBe(true);
    expect(current(kit).rounds.length).toBe(3);
  });
  it('loadRemote_withSameIdOnDevice_opensOverwriteDialogAndChangesNothing_AC102', async () => {
    const kit = await kitWithRemote({ sameIdOnDevice: true });
    const before = current(kit);
    await loadRemote(kit.practiceCtx, remoteId);
    expect(kit.ui.practice.dialog).toEqual({ kind: 'PRACTICE-OVERWRITE', sessionName: '前回の練習' });
    expect(kit.ui.practice.dialogContext?.kind).toBe('overwrite');
    expect(current(kit)).toBe(before);
  });
  it('confirmDialog_overwrite_replacesDeviceCopyAndCloses_AC102', async () => {
    const kit = await kitWithRemote({ sameIdOnDevice: true });
    await loadRemote(kit.practiceCtx, remoteId);
    await confirmDialog(kit.practiceCtx);
    expect(current(kit).name.value).toBe('前回の練習');
    expect(current(kit).rounds.length).toBe(2);
    expect(kit.ui.practice.dialog).toBeNull();
  });
  it('cancelDialog_afterOverwriteAsk_leavesDeviceCopyUntouched_AC102', async () => {
    const kit = await kitWithRemote({ sameIdOnDevice: true });
    const before = current(kit);
    await loadRemote(kit.practiceCtx, remoteId);
    cancelDialog(kit.practiceCtx);
    expect(kit.ui.practice.dialog).toBeNull();
    expect(current(kit)).toBe(before);
  });
  it('loadRemote_whenSessionWasDeleted_notifiesNotFoundAndChangesNothing', async () => {
    const kit = await kitWithRemote();
    kit.repository.delete(remoteId);
    const before = current(kit);
    await loadRemote(kit.practiceCtx, remoteId);
    expect(kit.notices.at(-1)?.kind).toBe('error');
    expect(kit.notices.at(-1)?.text).toContain('見つかりませんでした');
    expect(current(kit)).toBe(before);
  });
  it('loadRemote_withCommunicationFailure_notifiesReasonAndKeepsDeviceContent_AC052', async () => {
    const kit = await kitWithRemote();
    const { DataAccessError } = await import('@/domain/errors/data-access-error');
    kit.repository.failNext('loadSession', new DataAccessError('Communication', '通信に失敗しました'));
    const before = current(kit);
    await loadRemote(kit.practiceCtx, remoteId);
    expect(kit.notices.at(-1)).toEqual({ text: '接続できませんでした。端末の内容は変わっていません。もう一度お試しください', kind: 'error' });
    expect(current(kit)).toBe(before);
  });
  it('dialogs_neverLeavePinInUiStateAfterAnyOutcome', async () => {
    const kit = createPracticeHandlerKit('remote-pin-state');
    kit.gateway.failNext({ code: 'PIN_INVALID', remainingAttempts: 1 });
    askUpload(kit.practiceCtx);
    kit.ui.practice.dialogPin = 'secret-pin-1';
    await confirmDialog(kit.practiceCtx);
    expect(JSON.stringify(kit.ui.practice)).not.toContain('secret-pin-1');
    kit.ui.practice.dialogPin = 'secret-pin-2';
    await confirmDialog(kit.practiceCtx);
    expect(JSON.stringify(kit.ui.practice)).not.toContain('secret-pin-2');
    expect(JSON.stringify(kit.notices)).not.toContain('secret-pin');
  });
});
