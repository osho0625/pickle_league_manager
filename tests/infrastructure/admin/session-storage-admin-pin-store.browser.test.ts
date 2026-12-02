import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ADMIN_PIN_STORAGE_KEY, SessionStorageAdminPinStore } from '@/infrastructure/admin/session-storage-admin-pin-store';
import { createLogger } from '@/shared/logger';
import { RecordingSink } from '../../support/recording-sink';
import { clearStorageFiller, fillStorageToQuota } from '../../support/storage-quota';

const PIN = 'correct-horse-battery';
let sink = new RecordingSink();

function newStore(storage: Storage | null = window.sessionStorage): SessionStorageAdminPinStore {
  return new SessionStorageAdminPinStore(storage, createLogger('test/session-storage-admin-pin-store', { level: 'DEBUG', sink }));
}

beforeEach(() => {
  sink = new RecordingSink();
  window.sessionStorage.removeItem(ADMIN_PIN_STORAGE_KEY);
  window.localStorage.removeItem(ADMIN_PIN_STORAGE_KEY);
});

afterEach(() => {
  clearStorageFiller(window.sessionStorage);
  window.sessionStorage.removeItem(ADMIN_PIN_STORAGE_KEY);
  window.localStorage.removeItem(ADMIN_PIN_STORAGE_KEY);
});

describe('SessionStorageAdminPinStore.load', () => {
  it('load_afterSave_returnsSamePin', () => {
    newStore().save(PIN);
    expect(newStore().load()).toBe(PIN);
  });

  it('load_whenNothingSaved_returnsNull', () => {
    expect(newStore().load()).toBeNull();
  });

  it('load_withNullStorage_returnsNull', () => {
    expect(newStore(null).load()).toBeNull();
  });

  it('load_withEmptyStoredValue_returnsNull', () => {
    window.sessionStorage.setItem(ADMIN_PIN_STORAGE_KEY, '');
    expect(newStore().load()).toBeNull();
  });
});

describe('SessionStorageAdminPinStore.save', () => {
  it('save_withAvailableStorage_returnsTrueAndWritesUnderVersionedKey', () => {
    expect(newStore().save(PIN)).toBe(true);
    expect(ADMIN_PIN_STORAGE_KEY).toBe('pickle.admin.pin.v1');
    expect(window.sessionStorage.getItem(ADMIN_PIN_STORAGE_KEY)).toBe(PIN);
  });

  it('save_neverWritesToLocalStorage', () => {
    newStore().save(PIN);
    expect(window.localStorage.getItem(ADMIN_PIN_STORAGE_KEY)).toBeNull();
    expect(Object.values(window.localStorage)).not.toContain(PIN);
  });

  it('save_twice_overwritesWithLatestPin', () => {
    const store = newStore();
    store.save(PIN);
    store.save('another-secret-pin');
    expect(store.load()).toBe('another-secret-pin');
  });

  it('save_withNullStorage_returnsFalse', () => {
    expect(newStore(null).save(PIN)).toBe(false);
  });

  it('save_whenQuotaExceeded_returnsFalseAndWarnsWithoutLeakingPin', () => {
    fillStorageToQuota(window.sessionStorage);
    expect(newStore().save(PIN)).toBe(false);
    expect(sink.includes('[WARNING]')).toBe(true);
    expect(sink.includes(PIN)).toBe(false);
  });
});

describe('SessionStorageAdminPinStore.clear', () => {
  it('clear_afterSave_removesPin', () => {
    const store = newStore();
    store.save(PIN);
    store.clear();
    expect(store.load()).toBeNull();
    expect(window.sessionStorage.getItem(ADMIN_PIN_STORAGE_KEY)).toBeNull();
  });

  it('clear_whenNothingSaved_isHarmless', () => {
    expect(() => newStore().clear()).not.toThrow();
  });

  it('clear_withNullStorage_isHarmless', () => {
    expect(() => newStore(null).clear()).not.toThrow();
  });

  it('clear_doesNotRemoveOtherKeys', () => {
    window.sessionStorage.setItem('other.key', 'keep');
    newStore().save(PIN);
    newStore().clear();
    expect(window.sessionStorage.getItem('other.key')).toBe('keep');
    window.sessionStorage.removeItem('other.key');
  });
});

describe('SessionStorageAdminPinStore（ログ）', () => {
  it('allOperations_neverLogThePin', () => {
    const store = newStore();
    store.save(PIN);
    store.load();
    store.clear();
    fillStorageToQuota(window.sessionStorage);
    store.save(PIN);
    expect(sink.lines.join('\n')).not.toContain(PIN);
  });
});
