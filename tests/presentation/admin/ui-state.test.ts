import { describe, expect, it } from 'vitest';
import { createAdminUiState } from '@/presentation/admin/ui-state';
import { ref } from '../../support/domain-builders';

describe('createAdminUiState', () => {
  it('createAdminUiState_returnsLoggedOutInitialValues', () => {
    expect(createAdminUiState()).toEqual({
      pinInput: '',
      showPin: false,
      loginCommunicationError: false,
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
    });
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
