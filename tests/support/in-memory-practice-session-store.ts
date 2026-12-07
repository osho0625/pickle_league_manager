import type {
  PracticeSessionStore,
  StoreFailureReason,
  StoreListOutcome,
  StoreLoadOutcome,
  StoreSaveOutcome,
} from '@/application/admin/ports/practice-session-store';
import { PracticeSessionJson } from '@/domain/practice/practice-session-json';
import type { PracticeSession } from '@/domain/practice/practice-session';
import { PracticeSessionId } from '@/domain/practice/practice-session-id';
import type { PracticeSessionSummary } from '@/domain/practice/practice-session-summary';

interface StoredEntry {
  text: string;
  summary: PracticeSessionSummary;
}

/**
 * `PracticeSessionStore` の試験用の実クラス。メモリ上の `Map` に、アップロードと同じ保存形式の文字列で実際に保存・復元する
 * （ダミーではない）。保存の失敗を `failNext` で起こせる。
 */
export class InMemoryPracticeSessionStore implements PracticeSessionStore {
  private readonly entries = new Map<string, StoredEntry>();
  private lastOpened: string | null = null;
  private nextFailure: StoreFailureReason | null = null;
  private unavailable = false;

  /** 一覧（日付の新しい順。同じ日は更新時刻の新しい順）。 */
  list(): StoreListOutcome {
    if (this.unavailable) {
      return { ok: false, reason: 'UNAVAILABLE' };
    }
    const entries = [...this.entries.values()]
      .map((entry) => entry.summary)
      .sort((a, b) => a.date.compareDesc(b.date) || (b.updatedAt?.getTime() ?? 0) - (a.updatedAt?.getTime() ?? 0));
    return { ok: true, entries };
  }

  /** 本体を復元する。保存形式として読めなければ `CORRUPT`。 */
  load(id: PracticeSessionId): StoreLoadOutcome {
    if (this.unavailable) {
      return { ok: false, reason: 'UNAVAILABLE' };
    }
    const entry = this.entries.get(id.value);
    if (entry === undefined) {
      return { ok: false, reason: 'NOT_FOUND' };
    }
    const parsed = PracticeSessionJson.parseText(entry.text);
    return parsed.ok ? { ok: true, session: parsed.value } : { ok: false, reason: 'CORRUPT' };
  }

  /** 保存する。失敗するときは内容を変えない。成功したら最後に開いた練習会にする。 */
  save(session: PracticeSession, savedAt: Date): StoreSaveOutcome {
    const failure = this.takeFailure();
    if (failure !== null) {
      return { ok: false, reason: failure };
    }
    this.entries.set(session.id.value, { text: PracticeSessionJson.toText(session), summary: session.summarize(savedAt) });
    this.lastOpened = session.id.value;
    return { ok: true };
  }

  /** 最後に開いた練習会だけを更新する。 */
  markOpened(id: PracticeSessionId): StoreSaveOutcome {
    const failure = this.takeFailure();
    if (failure !== null) {
      return { ok: false, reason: failure };
    }
    this.lastOpened = id.value;
    return { ok: true };
  }

  /** 最後に開いた練習会。 */
  lastOpenedId(): PracticeSessionId | null {
    return this.lastOpened === null || this.unavailable ? null : PracticeSessionId.of(this.lastOpened);
  }

  /** 次の1回の保存系の操作（`save`・`markOpened`）を、指定の理由で失敗させる。 */
  failNext(reason: StoreFailureReason): void {
    this.nextFailure = reason;
  }

  /** 保存領域が使えない状態にする（一覧・読み込み・保存がすべて `UNAVAILABLE`）。 */
  setUnavailable(unavailable: boolean): void {
    this.unavailable = unavailable;
  }

  /** 保存済みの本体を壊す（読み込みが `CORRUPT` になる）。 */
  corrupt(id: PracticeSessionId): void {
    const entry = this.entries.get(id.value);
    if (entry !== undefined) {
      entry.text = '{';
    }
  }

  private takeFailure(): StoreFailureReason | null {
    if (this.unavailable) {
      return 'UNAVAILABLE';
    }
    const failure = this.nextFailure;
    this.nextFailure = null;
    return failure;
  }
}
