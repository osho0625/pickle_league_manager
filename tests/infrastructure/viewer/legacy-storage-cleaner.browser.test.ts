import { afterEach, describe, expect, it } from 'vitest';
import { LegacyStorageCleaner } from '@/infrastructure/viewer/legacy-storage-cleaner';
import { createLogger } from '@/shared/logger';
const logger = createLogger('test/viewer-legacy-cleaner', { level: 'ERROR' });
afterEach(() => {
  window.localStorage.clear();
});
describe('LegacyStorageCleaner（閲覧）', () => {
  it('clean_removesLegacyNameKeyAndPracticePrefixedKeys', () => {
    window.localStorage.setItem('pickle.viewer.selectedName.v1', '山田');
    window.localStorage.setItem('pickle.practice.sessions', '[]');
    window.localStorage.setItem('pickle.practice.index', '[]');
    new LegacyStorageCleaner(window.localStorage, logger).clean();
    expect(window.localStorage.getItem('pickle.viewer.selectedName.v1')).toBeNull();
    expect(window.localStorage.getItem('pickle.practice.sessions')).toBeNull();
    expect(window.localStorage.getItem('pickle.practice.index')).toBeNull();
  });
  it('clean_keepsCurrentKeysAndUnrelatedKeys', () => {
    window.localStorage.setItem('pickle.viewer.selectedName.v2', '{}');
    window.localStorage.setItem('pickle.viewer.team.v1', 'team-a');
    window.localStorage.setItem('other', 'x');
    new LegacyStorageCleaner(window.localStorage, logger).clean();
    expect(window.localStorage.getItem('pickle.viewer.selectedName.v2')).toBe('{}');
    expect(window.localStorage.getItem('pickle.viewer.team.v1')).toBe('team-a');
    expect(window.localStorage.getItem('other')).toBe('x');
  });
  it('clean_withNullStorage_doesNotThrow', () => {
    expect(() => new LegacyStorageCleaner(null, logger).clean()).not.toThrow();
  });
});
