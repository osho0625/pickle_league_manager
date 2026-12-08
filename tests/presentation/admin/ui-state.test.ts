import { describe, expect, it } from 'vitest';
import { createPracticeUiState } from '@/presentation/admin/practice-ui-state';
import { createAdminUiState } from '@/presentation/admin/ui-state';
import { ref } from '../../support/domain-builders';

describe('createAdminUiState', () => {
  it('createAdminUiState_returnsLoggedOutInitialValues', () => {
    expect(createAdminUiState()).toEqual({
      teamIdInput: '',
      pinInput: '',
      showPin: false,
      loginCommunicationError: false,
      loginRejected: false,
      editRound: null,
      busy: false,
      busyRef: null,
      editStatusText: '',
      notice: null,
      importPreview: null,
      importState: 'idle',
      importResult: null,
      undoSkipped: false,
      settings: null,
      reviewing: null,
      dialog: null,
      dialogContext: null,
      returnFocusKey: null,
      practice: createPracticeUiState(),
    });
  });
  it('createAdminUiState_practice_startsOnPlayViewWithNoClearConfirmFields', () => {
    const { practice } = createAdminUiState();
    expect(practice.view).toBe('play');
    expect(practice).not.toHaveProperty('clearConfirmOpen');
    expect(practice).not.toHaveProperty('clearBusy');
    expect(practice).not.toHaveProperty('clearFailed');
  });
  it('createAdminUiState_always_hasNoModeSavingNorModeError', () => {
    const state = createAdminUiState();
    expect(state).not.toHaveProperty('modeSaving');
    expect(state).not.toHaveProperty('modeError');
  });
  it('createAdminUiState_dialogContext_unsavedCanCarryMode', () => {
    const state = createAdminUiState();
    state.dialogContext = { kind: 'unsaved', destination: '#/practice', mode: 'match' };
    expect(state.dialogContext.mode).toBe('match');
    state.dialogContext = { kind: 'unsaved', destination: '#/progress' };
    expect(state.dialogContext.kind).toBe('unsaved');
  });
  it('createAdminUiState_calledTwice_hasIndependentPracticeStates', () => {
    const first = createAdminUiState();
    first.practice.view = 'roster';
    first.practice.memberNameInput = '山口';
    const second = createAdminUiState();
    expect(second.practice.view).toBe('play');
    expect(second.practice.memberNameInput).toBe('');
  });
  it('createAdminUiState_practiceInput_doesNotTouchExistingFields', () => {
    const state = createAdminUiState();
    state.practice.memberNameInput = '1234';
    expect(state.pinInput).toBe('');
    expect(state.dialog).toBeNull();
  });

  it('createAdminUiState_dialogContext_acceptsRenameScopeKindWithoutChangingInitialValue', () => {
    const state = createAdminUiState();
    state.dialogContext = { kind: 'rename-scope', ref: ref(1, 'A', 0), newName: '佐々木' };
    expect(state.dialogContext.kind).toBe('rename-scope');
    expect(createAdminUiState().dialogContext).toBeNull();
  });

  it('createAdminUiState_always_hasNoRetiredFields', () => {
    const state = createAdminUiState() as unknown as Record<string, unknown>;
    expect(state).not.toHaveProperty('importResultRounds');
    expect(state.importResult).toBeNull();
    expect(state.undoSkipped).toBe(false);
  });

  it('createAdminUiState_calledTwice_returnsIndependentObjects', () => {
    const first = createAdminUiState();
    const second = createAdminUiState();
    first.pinInput = 'changed';
    first.busy = true;
    expect(second.pinInput).toBe('');
    expect(second.busy).toBe(false);
  });
});
