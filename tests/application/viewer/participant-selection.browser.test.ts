import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ParticipantSelection } from '@/application/viewer/participant-selection';
import { PlayerName } from '@/domain/names/player-name';
import { TeamId } from '@/domain/team/team-id';
import { LocalStorageNameStore, SELECTED_NAME_STORAGE_KEY } from '@/infrastructure/viewer/local-storage-name-store';
import { createLogger } from '@/shared/logger';
import { clearStorageFiller, fillStorageToQuota } from '../../support/storage-quota';

/**
 * 選択名の保持を、実ブラウザの localStorage と実クラス `LocalStorageNameStore` で確かめる
 * （保存の代替実装を作らないため、単体試験ではなく実ブラウザで実行する）。
 */
const TEAM = TeamId.create('team-a');
const OTHER_TEAM = TeamId.create('team-b');
const logger = createLogger('test/participant-selection', { level: 'ERROR' });

function newSelection(storage: Storage | null = window.localStorage): ParticipantSelection {
  return new ParticipantSelection(new LocalStorageNameStore(storage, logger), TEAM);
}

beforeEach(() => {
  window.localStorage.removeItem(SELECTED_NAME_STORAGE_KEY);
});

afterEach(() => {
  clearStorageFiller();
  window.localStorage.removeItem(SELECTED_NAME_STORAGE_KEY);
});

describe('ParticipantSelection.current', () => {
  it('current_withSavedName_returnsSavedNameFromCreation', () => {
    window.localStorage.setItem(SELECTED_NAME_STORAGE_KEY, JSON.stringify({ teamId: TEAM.value, name: '山田' }));
    expect(newSelection().current()?.value).toBe('山田');
  });

  it('current_withNothingSaved_returnsNull', () => {
    expect(newSelection().current()).toBeNull();
  });

  it('current_withInvalidSavedValue_returnsNull', () => {
    window.localStorage.setItem(SELECTED_NAME_STORAGE_KEY, JSON.stringify({ teamId: TEAM.value, name: 'OPEN' }));
    expect(newSelection().current()).toBeNull();
  });

  it('current_withStorageUnavailable_returnsNull', () => {
    expect(newSelection(null).current()).toBeNull();
  });
});

describe('ParticipantSelection.select', () => {
  it('select_withName_updatesCurrentAndPersistsAcrossReload', () => {
    const selection = newSelection();
    expect(selection.select(PlayerName.of('田中'))).toEqual({
      persisted: true,
    });
    expect(selection.current()?.value).toBe('田中');
    expect(newSelection().current()?.value).toBe('田中');
  });

  it('select_calledTwice_keepsLatestName', () => {
    const selection = newSelection();
    selection.select(PlayerName.of('田中'));
    selection.select(PlayerName.of('佐藤'));
    expect(selection.current()?.value).toBe('佐藤');
    expect(newSelection().current()?.value).toBe('佐藤');
  });

  it('select_withStorageUnavailable_keepsSelectionInMemoryButNotAcrossReload', () => {
    const selection = newSelection(null);
    expect(selection.select(PlayerName.of('田中'))).toEqual({
      persisted: false,
    });
    expect(selection.current()?.value).toBe('田中');
    expect(newSelection(null).current()).toBeNull();
  });

  it('select_whenStorageIsFull_reportsNotPersistedButKeepsSelection', () => {
    fillStorageToQuota();
    const selection = newSelection();
    expect(selection.select(PlayerName.of('田中'))).toEqual({
      persisted: false,
    });
    expect(selection.current()?.value).toBe('田中');
  });
});

describe('ParticipantSelection.resetForTeam / clear', () => {
  it('resetForTeam_withOtherTeam_dropsSelection', () => {
    const selection = newSelection();
    selection.select(PlayerName.of('田中'));
    selection.resetForTeam(OTHER_TEAM);
    expect(selection.current()).toBeNull();
  });
  it('resetForTeam_withSameTeam_keepsSelection', () => {
    const selection = newSelection();
    selection.select(PlayerName.of('田中'));
    selection.resetForTeam(TEAM);
    expect(selection.current()?.value).toBe('田中');
  });
  it('clear_afterSelect_removesMemoryAndSaved', () => {
    const selection = newSelection();
    selection.select(PlayerName.of('田中'));
    selection.clear();
    expect(selection.current()).toBeNull();
    expect(newSelection().current()).toBeNull();
  });
});
