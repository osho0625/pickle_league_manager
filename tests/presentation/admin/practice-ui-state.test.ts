import { describe, expect, it } from 'vitest';
import { createPracticeUiState, resetOnSessionChange } from '@/presentation/admin/practice-ui-state';
import { memberKey } from '../../support/member-ids';

describe('createPracticeUiState', () => {
  it('createPracticeUiState_returnsInitialValues', () => {
    const state = createPracticeUiState();
    expect(state.view).toBe('play');
    expect([state.memberNameInput, state.editNameInput, state.courtCountInput, state.sessionNameInput, state.sessionDateInput]).toEqual(['', '', '', '', '']);
    expect([state.memberGenderInput, state.editGenderInput]).toEqual(['UNSET', 'UNSET']);
    expect([state.rosterError, state.editError, state.roundError, state.settingsError, state.sessionInfoError, state.dialogError]).toEqual([null, null, null, null, null, null]);
    expect([state.editingMemberId, state.swapFirst, state.settingsMemberId, state.importSummary]).toEqual([null, null, null, null]);
    expect([state.swapMode, state.dialogBusy]).toEqual([false, false]);
    expect(state.carryRoster).toBe(true);
    expect(state.remote).toEqual({ status: 'Idle', sessions: [], failure: null });
  });

  it('createPracticeUiState_hasNoDialogAndEmptyPin', () => {
    const state = createPracticeUiState();
    expect(state.dialog).toBeNull();
    expect(state.dialogContext).toBeNull();
    expect(state.dialogPin).toBe('');
  });

  it('createPracticeUiState_calledTwice_returnsIndependentObjects', () => {
    const a = createPracticeUiState();
    const b = createPracticeUiState();
    a.view = 'roster';
    a.remote.status = 'Loaded';
    expect(b.view).toBe('play');
    expect(b.remote.status).toBe('Idle');
    expect(a).not.toBe(b);
  });
});

describe('resetOnSessionChange', () => {
  it('resetOnSessionChange_clearsSessionBoundStateAndKeepsViewCarryAndRemote', () => {
    const state = createPracticeUiState();
    state.view = 'standings';
    state.carryRoster = false;
    state.remote = { status: 'Loaded', sessions: [], failure: null };
    state.swapMode = true;
    state.swapFirst = memberKey(5);
    state.editingMemberId = memberKey(3);
    state.settingsMemberId = memberKey(4);
    state.rosterError = { code: 'NAME_DUPLICATE' };
    state.roundError = { code: 'NOT_ENOUGH_PARTICIPANTS' };
    state.importSummary = { added: 3, skipped: 1 };
    state.memberNameInput = '山口';
    state.dialog = { kind: 'PRACTICE-PIN-UPLOAD' };
    state.dialogContext = { kind: 'upload' };
    state.dialogPin = 'secret';
    state.dialogError = 'エラー';
    state.dialogBusy = true;
    const remote = state.remote;
    resetOnSessionChange(state);
    expect(state.view).toBe('standings');
    expect(state.carryRoster).toBe(false);
    expect(state.remote).toBe(remote);
    expect({ ...state, view: 'play', carryRoster: true, remote: { status: 'Idle', sessions: [], failure: null } }).toEqual(createPracticeUiState());
  });

  it('resetOnSessionChange_clearsPinInput', () => {
    const state = createPracticeUiState();
    state.dialogPin = 'secret-pin';
    resetOnSessionChange(state);
    expect(state.dialogPin).toBe('');
  });
});
