import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TeamId } from '@/domain/team/team-id';
import { LocalStorageTeamStore, TEAM_STORAGE_KEY } from '@/infrastructure/viewer/local-storage-team-store';
import { createLogger } from '@/shared/logger';
import { clearStorageFiller, fillStorageToQuota } from '../../support/storage-quota';
const logger = createLogger('test/local-storage-team-store', {
  level: 'ERROR',
});
function newStore(storage: Storage | null = window.localStorage): LocalStorageTeamStore {
  return new LocalStorageTeamStore(storage, logger);
}
beforeEach(() => {
  window.localStorage.removeItem(TEAM_STORAGE_KEY);
});
afterEach(() => {
  clearStorageFiller();
  window.localStorage.removeItem(TEAM_STORAGE_KEY);
});
describe('LocalStorageTeamStore', () => {
  it('load_afterSave_restoresSameTeam', () => {
    expect(newStore().save(TeamId.create('team-a'))).toBe(true);
    expect(newStore().load()?.value).toBe('team-a');
    expect(window.localStorage.getItem('pickle.viewer.team.v1')).toBe('team-a');
  });
  it('load_whenNothingSaved_returnsNull', () => {
    expect(newStore().load()).toBeNull();
  });
  it.each([
    ['短すぎる', 'ab'],
    ['大文字', 'Team-A'],
    ['予約語', 'dev'],
    ['区切り文字', 'a/b'],
  ])('load_withInvalidStoredValue_%s_returnsNullAndRemovesIt', (_label, stored) => {
    window.localStorage.setItem(TEAM_STORAGE_KEY, stored);
    expect(newStore().load()).toBeNull();
    expect(window.localStorage.getItem(TEAM_STORAGE_KEY)).toBeNull();
  });
  it('clear_afterSave_removesTeam', () => {
    const store = newStore();
    store.save(TeamId.create('team-a'));
    store.clear();
    expect(store.load()).toBeNull();
  });
  it('nullStorage_neverThrowsAndReportsNotSaved', () => {
    const store = newStore(null);
    expect(store.load()).toBeNull();
    expect(store.save(TeamId.create('team-a'))).toBe(false);
    expect(() => store.clear()).not.toThrow();
  });
  it('save_whenStorageIsFull_returnsFalseWithoutThrowing', () => {
    fillStorageToQuota();
    expect(newStore().save(TeamId.create('team-a'))).toBe(false);
  });
});
