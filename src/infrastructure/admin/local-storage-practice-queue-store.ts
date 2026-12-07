import type { PracticeChange } from '@/application/admin/ports/practice-change';
import type { PracticeQueueStore } from '@/application/admin/ports/practice-queue-store';

const KEY_PREFIX = 'pickle.admin.practiceQueue.v1.';

function isChange(value: unknown): value is PracticeChange {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const c = value as Record<string, unknown>;
  return (
    typeof c['id'] === 'string' &&
    typeof c['rpc'] === 'string' &&
    typeof c['targetKey'] === 'string' &&
    typeof c['queuedAt'] === 'string' &&
    typeof c['args'] === 'object' &&
    c['args'] !== null
  );
}

/** 未送信キューの localStorage 保存。例外を送出しない（保存領域が使えない・壊れた内容は空／false）。 */
export class LocalStoragePracticeQueueStore implements PracticeQueueStore {
  constructor(private readonly storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>) {}

  load(teamId: string): readonly PracticeChange[] {
    try {
      const raw = this.storage.getItem(KEY_PREFIX + teamId);
      if (raw === null) {
        return [];
      }
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed) && parsed.every(isChange) ? (parsed as PracticeChange[]) : [];
    } catch {
      return [];
    }
  }

  save(teamId: string, queue: readonly PracticeChange[]): boolean {
    try {
      if (queue.length === 0) {
        this.storage.removeItem(KEY_PREFIX + teamId);
      } else {
        this.storage.setItem(KEY_PREFIX + teamId, JSON.stringify(queue));
      }
      return true;
    } catch {
      return false;
    }
  }

  clear(teamId: string): void {
    try {
      this.storage.removeItem(KEY_PREFIX + teamId);
    } catch {
      // 保存領域が使えないときは何もしない
    }
  }
}
