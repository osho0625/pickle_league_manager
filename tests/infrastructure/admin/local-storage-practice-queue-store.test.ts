import { describe, expect, it } from 'vitest';
import type { PracticeChange } from '@/application/admin/ports/practice-change';
import { BrowserConnectivityMonitor } from '@/infrastructure/admin/browser-connectivity-monitor';
import { LocalStoragePracticeQueueStore } from '@/infrastructure/admin/local-storage-practice-queue-store';

function memoryStorage(failWrite = false) {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (failWrite) {
        throw new Error('quota');
      }
      data.set(k, v);
    },
    removeItem: (k: string) => {
      data.delete(k);
    },
  };
}
const change: PracticeChange = { id: 'c1', rpc: 'setMatchups', args: { a: 1 }, targetKey: 'matchups', queuedAt: '2026-12-07T00:00:00Z' };

describe('LocalStoragePracticeQueueStore', () => {
  it('保存して読み戻せる。空を保存するとキーを消す', () => {
    const storage = memoryStorage();
    const store = new LocalStoragePracticeQueueStore(storage);
    expect(store.save('t', [change])).toBe(true);
    expect(store.load('t')).toEqual([change]);
    store.save('t', []);
    expect(storage.data.size).toBe(0);
  });

  it('壊れた内容は空、容量超過は false', () => {
    const storage = memoryStorage();
    storage.data.set('pickle.admin.practiceQueue.v1.t', '{bad');
    expect(new LocalStoragePracticeQueueStore(storage).load('t')).toEqual([]);
    expect(new LocalStoragePracticeQueueStore(memoryStorage(true)).save('t', [change])).toBe(false);
  });

  it('チームごとに分かれる', () => {
    const store = new LocalStoragePracticeQueueStore(memoryStorage());
    store.save('a', [change]);
    expect(store.load('b')).toEqual([]);
  });
});

describe('BrowserConnectivityMonitor', () => {
  it('online で通知し、stop 後は通知しない', () => {
    const target = new EventTarget();
    const monitor = new BrowserConnectivityMonitor(target);
    let count = 0;
    monitor.start(() => {
      count += 1;
    });
    target.dispatchEvent(new Event('online'));
    monitor.stop();
    target.dispatchEvent(new Event('online'));
    expect(count).toBe(1);
  });
});
