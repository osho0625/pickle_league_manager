import { describe, expect, it } from 'vitest';
import { LocalStoragePracticeStateCache } from '@/infrastructure/admin/local-storage-practice-state-cache';

function memory(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> {
  const data = new Map<string, string>();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}

describe('LocalStoragePracticeStateCache', () => {
  it('save_thenLoad_returnsSameEnvelopePerTeam', () => {
    const cache = new LocalStoragePracticeStateCache(memory());
    cache.save('t1', { today: '2026-12-07' });
    expect(cache.load('t1')).toEqual({ today: '2026-12-07' });
    expect(cache.load('t2')).toBeNull();
  });
  it('clear_removesOnlyThatTeamsCopy', () => {
    const cache = new LocalStoragePracticeStateCache(memory());
    cache.save('t1', { a: 1 });
    cache.save('t2', { a: 2 });
    cache.clear('t1');
    expect(cache.load('t1')).toBeNull();
    expect(cache.load('t2')).toEqual({ a: 2 });
  });
  it('load_withBrokenJson_returnsNull', () => {
    const storage = memory();
    storage.setItem('pickle.admin.practiceState.v1.t1', '{broken');
    expect(new LocalStoragePracticeStateCache(storage).load('t1')).toBeNull();
  });
  it('save_whenStorageThrows_doesNotThrow', () => {
    const cache = new LocalStoragePracticeStateCache({
      getItem: () => null,
      setItem: () => {
        throw new Error('quota');
      },
      removeItem: () => {
        throw new Error('denied');
      },
    });
    expect(() => {
      cache.save('t1', {});
      cache.clear('t1');
    }).not.toThrow();
  });
});