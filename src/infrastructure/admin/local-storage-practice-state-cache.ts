import type { PracticeStateCache } from '@/application/admin/ports/practice-state-cache';

const KEY_PREFIX = 'pickle.admin.practiceState.v1.';

/** 練習の状態の写しの localStorage 保存。例外を送出しない（保存領域が使えない・壊れた内容は null／何もしない）。 */
export class LocalStoragePracticeStateCache implements PracticeStateCache {
  constructor(private readonly storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>) {}

  load(teamId: string): Readonly<Record<string, unknown>> | null {
    try {
      const raw = this.storage.getItem(KEY_PREFIX + teamId);
      if (raw === null) {
        return null;
      }
      const parsed: unknown = JSON.parse(raw);
      return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  }

  save(teamId: string, envelope: Readonly<Record<string, unknown>>): void {
    try {
      this.storage.setItem(KEY_PREFIX + teamId, JSON.stringify(envelope));
    } catch {
      // 保存できなくても運営操作には影響しない（次に通信できないまま開き直したとき、写しがないだけ）。
    }
  }
  clear(teamId: string): void {
    try {
      this.storage.removeItem(KEY_PREFIX + teamId);
    } catch {
      // 消せなくても運営操作には影響しない。
    }
  }
}
