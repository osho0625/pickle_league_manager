import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LegacyStorageCleaner } from '@/infrastructure/admin/legacy-storage-cleaner';
import { ADMIN_SESSION_STORAGE_KEY } from '@/infrastructure/admin/local-storage-admin-token-store';
import { createLogger } from '@/shared/logger';
import { RecordingSink } from '../../support/recording-sink';

/** 旧方式の保存データの削除（AC-134）を、実ブラウザの localStorage・sessionStorage で確かめる。 */
const LEGACY_PIN_KEY = 'pickle.admin.pin.v1';
const PRACTICE_KEYS = ['pickle.practice.session.v1', 'pickle.practice.settings.v1'];
const KEEP_KEYS = [ADMIN_SESSION_STORAGE_KEY, 'pickle.admin.lastTeamId.v1', 'pickle.viewer.team.v1', 'unrelated.key'];

function newCleaner(local: Storage | null, session: Storage | null): { cleaner: LegacyStorageCleaner; sink: RecordingSink } {
  const sink = new RecordingSink();
  return { cleaner: new LegacyStorageCleaner(local, session, createLogger('test/legacy-cleaner', { level: 'DEBUG', sink })), sink };
}

function resetStorages(): void {
  [LEGACY_PIN_KEY].forEach((key) => window.sessionStorage.removeItem(key));
  [...PRACTICE_KEYS, ...KEEP_KEYS].forEach((key) => window.localStorage.removeItem(key));
}

beforeEach(resetStorages);
afterEach(resetStorages);

describe('LegacyStorageCleaner.clean', () => {
  it('clean_removesLegacyPinAndPracticeKeys', () => {
    window.sessionStorage.setItem(LEGACY_PIN_KEY, 'legacy-pin-value');
    PRACTICE_KEYS.forEach((key) => window.localStorage.setItem(key, '{}'));
    newCleaner(window.localStorage, window.sessionStorage).cleaner.clean();
    expect(window.sessionStorage.getItem(LEGACY_PIN_KEY)).toBeNull();
    PRACTICE_KEYS.forEach((key) => expect(window.localStorage.getItem(key)).toBeNull());
  });

  it('clean_keepsCurrentSessionLastTeamIdAndUnrelatedKeys', () => {
    KEEP_KEYS.forEach((key) => window.localStorage.setItem(key, 'keep'));
    newCleaner(window.localStorage, window.sessionStorage).cleaner.clean();
    KEEP_KEYS.forEach((key) => expect(window.localStorage.getItem(key)).toBe('keep'));
  });

  it('clean_calledTwice_isHarmless', () => {
    PRACTICE_KEYS.forEach((key) => window.localStorage.setItem(key, '{}'));
    const { cleaner } = newCleaner(window.localStorage, window.sessionStorage);
    cleaner.clean();
    expect(() => cleaner.clean()).not.toThrow();
  });

  it('clean_withoutStorages_doesNothingAndDoesNotThrow', () => {
    expect(() => newCleaner(null, null).cleaner.clean()).not.toThrow();
  });

  it('clean_whenStorageThrows_logsWarningWithReasonKindOnly', () => {
    const failing = {
      get length(): number {
        throw new DOMException('denied', 'SecurityError');
      },
    } as unknown as Storage;
    const { cleaner, sink } = newCleaner(failing, null);
    expect(() => cleaner.clean()).not.toThrow();
    expect(sink.includes('[WARNING]')).toBe(true);
    expect(sink.includes('SecurityError')).toBe(true);
  });
});
