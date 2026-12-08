import { describe, expect, it } from 'vitest';
import {
  closeDialog,
  createDevUiState,
  isDeleteConfirmed,
  openDialog,
  resetToLoggedOut,
} from '@/presentation/dev/dev-ui-state';

describe('DevUiState', () => {
  it('createDevUiState_initially_isLoggedOutWithoutDialog', () => {
    const state = createDevUiState();
    expect(state.screen).toBe('LoggedOut');
    expect(state.dialog).toBeNull();
    expect(state.teams).toEqual([]);
  });

  it('openDialog_afterError_clearsErrorAndBusy', () => {
    const state = createDevUiState();
    state.dialogError = { field: 'form', text: 'x' };
    state.busy = true;
    openDialog(state, { kind: 'Create' });
    expect(state.dialog).toEqual({ kind: 'Create' });
    expect(state.dialogError).toBeNull();
    expect(state.busy).toBe(false);
  });

  it('closeDialog_whenOpen_clearsDialog', () => {
    const state = createDevUiState();
    openDialog(state, { kind: 'Delete', teamId: 'abc' });
    closeDialog(state);
    expect(state.dialog).toBeNull();
  });

  it('resetToLoggedOut_whenLoggedIn_discardsTeamsDialogAndNotice', () => {
    const state = createDevUiState();
    state.screen = 'LoggedIn';
    state.notice = 'done';
    openDialog(state, { kind: 'ResetPin', teamId: 'abc' });
    resetToLoggedOut(state, { severity: 'error', text: 'm' });
    expect(state.screen).toBe('LoggedOut');
    expect(state.notice).toBeNull();
    expect(state.dialog).toBeNull();
    expect(state.loginMessage?.text).toBe('m');
  });

  it('isDeleteConfirmed_matchOnlyWhenExactlyEqual', () => {
    expect(isDeleteConfirmed('abc', 'abc')).toBe(true);
    expect(isDeleteConfirmed('abc', 'ab')).toBe(false);
    expect(isDeleteConfirmed('abc', 'ABC')).toBe(false);
    expect(isDeleteConfirmed('abc', '')).toBe(false);
  });
});
