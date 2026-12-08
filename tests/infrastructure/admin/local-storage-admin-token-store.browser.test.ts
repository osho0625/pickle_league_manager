import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { AdminLogin, AdminToken } from '@/application/admin/ports/admin-login';
import { TeamId } from '@/domain/team/team-id';
import { ADMIN_SESSION_STORAGE_KEY, LocalStorageAdminTokenStore } from '@/infrastructure/admin/local-storage-admin-token-store';
import { createLogger } from '@/shared/logger';
import { RecordingSink } from '../../support/recording-sink';

/** トークン保存（localStorage）を、実ブラウザの localStorage で確かめる（AC-024・AC-025）。 */
const TOKEN = 'token-store-secret-token' as AdminToken;
const LOGIN: AdminLogin = { token: TOKEN, teamId: TeamId.create('bay-team') };

function newStore(storage: Storage | null = window.localStorage): { store: LocalStorageAdminTokenStore; sink: RecordingSink } {
  const sink = new RecordingSink();
  return { store: new LocalStorageAdminTokenStore(storage, createLogger('test/token-store', { level: 'DEBUG', sink })), sink };
}

/** 保存・削除が例外になる保存領域（容量超過・保存無効の再現）。 */
function failingStorage(): Storage {
  return {
    get length(): number {
      return 0;
    },
    clear: () => undefined,
    getItem: () => {
      throw new DOMException('denied', 'SecurityError');
    },
    key: () => null,
    removeItem: () => {
      throw new DOMException('denied', 'SecurityError');
    },
    setItem: () => {
      throw new DOMException('full', 'QuotaExceededError');
    },
  };
}

beforeEach(() => {
  window.localStorage.removeItem(ADMIN_SESSION_STORAGE_KEY);
});

afterEach(() => {
  window.localStorage.removeItem(ADMIN_SESSION_STORAGE_KEY);
});

describe('LocalStorageAdminTokenStore', () => {
  it('load_whenNothingSaved_returnsNull', () => {
    expect(newStore().store.load()).toBeNull();
  });

  it('saveThenLoad_roundTripsTokenAndTeamId', () => {
    const { store } = newStore();
    expect(store.save(LOGIN)).toBe(true);
    const loaded = store.load();
    expect(loaded?.token).toBe(TOKEN);
    expect(loaded?.teamId.value).toBe('bay-team');
  });

  it('save_writesOnlyTokenAndTeamIdUnderVersionedKey', () => {
    newStore().store.save(LOGIN);
    expect(ADMIN_SESSION_STORAGE_KEY).toBe('pickle.admin.session.v1');
    const raw = window.localStorage.getItem(ADMIN_SESSION_STORAGE_KEY);
    expect(JSON.parse(raw ?? 'null')).toEqual({ token: TOKEN, teamId: 'bay-team' });
  });

  it('clear_removesSavedLogin', () => {
    const { store } = newStore();
    store.save(LOGIN);
    store.clear();
    expect(window.localStorage.getItem(ADMIN_SESSION_STORAGE_KEY)).toBeNull();
    expect(store.load()).toBeNull();
  });

  it.each([
    ['JSONでない', 'not json'],
    ['配列', '[]'],
    ['null', 'null'],
    ['トークンが空', JSON.stringify({ token: '', teamId: 'bay-team' })],
    ['トークンが数値', JSON.stringify({ token: 1, teamId: 'bay-team' })],
    ['チームIDがない', JSON.stringify({ token: 'x' })],
    ['チームIDが不正', JSON.stringify({ token: 'x', teamId: 'Bad ID' })],
  ])('load_withBrokenContent_%s_returnsNullAndRemovesIt', (_label, raw) => {
    window.localStorage.setItem(ADMIN_SESSION_STORAGE_KEY, raw);
    expect(newStore().store.load()).toBeNull();
    expect(window.localStorage.getItem(ADMIN_SESSION_STORAGE_KEY)).toBeNull();
  });

  it('withoutStorage_loadReturnsNullSaveReturnsFalseAndClearDoesNotThrow', () => {
    const { store } = newStore(null);
    expect(store.load()).toBeNull();
    expect(store.save(LOGIN)).toBe(false);
    expect(() => store.clear()).not.toThrow();
  });

  it('withFailingStorage_neverThrowsAndLogsReasonKindWithoutToken', () => {
    const { store, sink } = newStore(failingStorage());
    expect(store.load()).toBeNull();
    expect(store.save(LOGIN)).toBe(false);
    expect(() => store.clear()).not.toThrow();
    const logs = sink.lines.join('\n');
    expect(logs).toContain('QuotaExceededError');
    expect(logs).toContain('SecurityError');
    expect(logs).not.toContain(TOKEN);
  });
});
