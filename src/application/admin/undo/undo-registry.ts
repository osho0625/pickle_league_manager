import type { UndoableOperation } from '@/application/admin/undo/undoable-operation';

/** 取り消しトースト用の、期限内の操作の情報。 */
export interface PendingUndo {
  readonly label: string;
  /** 期限までの残りミリ秒（1以上）。 */
  readonly remainingMs: number;
}

/** `undoLast` の結果。Undone=取り消した、Expired=期限切れ、Nothing=取り消せる操作がない。 */
export type UndoOutcome = 'Undone' | 'Expired' | 'Nothing';

/** 登録中の操作と、その期限。 */
interface Entry {
  readonly operation: UndoableOperation;
  readonly expiresAtMs: number;
}

/**
 * 直前の取り消し可能な操作を1件だけ保持し、期限内なら実行する（UC-016・019・020）。
 * 新しい操作を登録すると前の操作は取り消せなくなる。サーバーには履歴を持たない。
 * 現在時刻は呼び出し側が引数で渡す（時計に依存せず判定できる）。
 */
export class UndoRegistry {
  private entry: Entry | null = null;
  private undoing = false;

  /**
   * 操作と期限（`now + ttlMs`）を保持する。既にある操作は置き換える。
   * @param operation 取り消し可能な操作
   * @param now 登録時刻
   */
  register(operation: UndoableOperation, now: Date): void {
    this.entry = { operation, expiresAtMs: now.getTime() + operation.ttlMs };
  }

  /**
   * 期限内の操作の情報を返す。期限切れの操作は破棄する。
   * @param now 判定時刻
   * @returns 期限内の操作。なければ（または期限切れなら）null
   */
  pending(now: Date): PendingUndo | null {
    const current = this.liveEntry(now);
    if (current === null) {
      return null;
    }
    return { label: current.operation.label, remainingMs: current.expiresAtMs - now.getTime() };
  }

  /**
   * 期限内なら操作を取り消して破棄する。取り消し中の二重呼び出しは何もしない（`Nothing`）。
   * @param now 判定時刻
   * @throws {AdminOperationError} 取り消し（`undo()`）が失敗したとき。操作は保持したままなので、期限内なら再試行できる
   */
  async undoLast(now: Date): Promise<UndoOutcome> {
    if (this.undoing) {
      return 'Nothing';
    }
    const target = this.entry;
    if (target === null) {
      return 'Nothing';
    }
    if (this.liveEntry(now) === null) {
      return 'Expired';
    }
    this.undoing = true;
    try {
      await target.operation.undo();
    } finally {
      this.undoing = false;
    }
    if (this.entry === target) {
      this.entry = null;
    }
    return 'Undone';
  }

  /** 保持している操作を破棄する（ログアウト時）。 */
  clear(): void {
    this.entry = null;
  }

  /** 期限内の登録を返す。期限切れなら破棄して null。 */
  private liveEntry(now: Date): Entry | null {
    if (this.entry === null) {
      return null;
    }
    if (now.getTime() >= this.entry.expiresAtMs) {
      this.entry = null;
      return null;
    }
    return this.entry;
  }
}
