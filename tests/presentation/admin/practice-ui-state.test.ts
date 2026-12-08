import { describe, expect, it } from 'vitest';
import { createPracticeUiState, PRACTICE_VIEWS, type PracticeView } from '@/presentation/admin/practice-ui-state';

describe('PRACTICE_VIEWS', () => {
  it('PRACTICE_VIEWS_listsPlayRosterSettingsStandingsInOrder_AC020', () => {
    expect([...PRACTICE_VIEWS]).toEqual(['play', 'roster', 'settings', 'standings']);
  });
  it('PRACTICE_VIEWS_hasNoDuplicates', () => {
    expect(new Set(PRACTICE_VIEWS).size).toBe(PRACTICE_VIEWS.length);
  });
  it('PracticeView_acceptsEveryListedView', () => {
    const views: readonly PracticeView[] = PRACTICE_VIEWS;
    expect(views).toHaveLength(4);
  });
});

describe('createPracticeUiState', () => {
  it('createPracticeUiState_initialView_isPlay_AC075', () => {
    expect(createPracticeUiState().view).toBe('play');
  });
  it('createPracticeUiState_hasNoClearConfirmItems', () => {
    const state: Record<string, unknown> = { ...createPracticeUiState() };
    expect('clearConfirmOpen' in state).toBe(false);
    expect('clearBusy' in state).toBe(false);
    expect('clearFailed' in state).toBe(false);
  });
  it('createPracticeUiState_otherInitialValues_areUnchanged', () => {
    expect(createPracticeUiState()).toEqual({
      view: 'play',
      memberNameInput: '',
      memberGenderInput: 'UNSET',
      rosterError: null,
      editingMemberId: null,
      editNameInput: '',
      editGenderInput: 'UNSET',
      editError: null,
      importSummary: null,
      courtCountInput: '',
      swapMode: false,
      swapFirst: null,
      roundError: null,
      settingsMemberId: null,
      settingsError: null,
    });
  });
  it('createPracticeUiState_eachCall_returnsNewObject', () => {
    expect(createPracticeUiState()).not.toBe(createPracticeUiState());
  });
});
