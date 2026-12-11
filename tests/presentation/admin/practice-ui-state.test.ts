import { describe, expect, it } from 'vitest';
import {
  activePracticeModal,
  createPracticeUiState,
  PRACTICE_VIEWS,
  SUSPENDED_PRACTICE_VIEWS,
  type PracticeView,
} from '@/presentation/admin/practice-ui-state';

describe('PRACTICE_VIEWS', () => {
  it('PRACTICE_VIEWS_listsPlayRosterSettingsShareInOrder_AC017_AC025', () => {
    expect([...PRACTICE_VIEWS]).toEqual(['play', 'roster', 'settings', 'share']);
  });
  it('PRACTICE_VIEWS_hasNoDuplicates', () => {
    expect(new Set(PRACTICE_VIEWS).size).toBe(PRACTICE_VIEWS.length);
  });
  it('PRACTICE_VIEWS_doesNotContainStandings_AC018', () => {
    expect((PRACTICE_VIEWS as readonly string[]).includes('standings')).toBe(false);
  });
  it('SUSPENDED_PRACTICE_VIEWS_listsStandingsOnly', () => {
    expect([...SUSPENDED_PRACTICE_VIEWS]).toEqual(['standings']);
  });
  it('PracticeView_acceptsEveryListedViewAndStandings', () => {
    const views: readonly PracticeView[] = [...PRACTICE_VIEWS, ...SUSPENDED_PRACTICE_VIEWS];
    expect(views).toEqual(['play', 'roster', 'settings', 'share', 'standings']);
    const standings: PracticeView = 'standings';
    expect(standings).toBe('standings');
    const share: PracticeView = 'share';
    expect(share).toBe('share');
  });
});

describe('activePracticeModal', () => {
  it('activePracticeModal_settingsOnly_returnsSettings', () => {
    expect(activePracticeModal({ settingsMemberId: 'm1', editingMemberId: null })).toEqual({ kind: 'settings', memberId: 'm1' });
  });
  it('activePracticeModal_editOnly_returnsEdit', () => {
    expect(activePracticeModal({ settingsMemberId: null, editingMemberId: 'm2' })).toEqual({ kind: 'edit', memberId: 'm2' });
  });
  it('activePracticeModal_bothNull_returnsNull', () => {
    expect(activePracticeModal({ settingsMemberId: null, editingMemberId: null })).toBeNull();
  });
  it('activePracticeModal_both_prefersSettings_AC011', () => {
    expect(activePracticeModal({ settingsMemberId: 'm1', editingMemberId: 'm2' })).toEqual({ kind: 'settings', memberId: 'm1' });
  });
  it('activePracticeModal_emptyStringId_isTreatedAsOpen', () => {
    expect(activePracticeModal({ settingsMemberId: '', editingMemberId: null })).toEqual({ kind: 'settings', memberId: '' });
  });
  it('activePracticeModal_initialState_returnsNull', () => {
    expect(activePracticeModal(createPracticeUiState())).toBeNull();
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
