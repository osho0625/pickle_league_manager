import type {
  PracticeSessionStore,
  StoreFailureReason,
  StoreListOutcome,
  StoreLoadOutcome,
  StoreSaveOutcome,
} from '@/application/admin/ports/practice-session-store';
import { DomainValidationError } from '@/domain/errors/domain-errors';
import type { PracticeSession } from '@/domain/practice/practice-session';
import { PracticeSessionId } from '@/domain/practice/practice-session-id';
import { PracticeSessionJson } from '@/domain/practice/practice-session-json';
import type { PracticeSessionSummary } from '@/domain/practice/practice-session-summary';
import type { Logger } from '@/shared/logger';
import { EMPTY_INDEX, entryOfSummary, parseIndexText, serializeIndex, summaryOfEntry, type IndexData } from './practice-store-index';
/** 一覧と最後に開いた練習会のキー（版数つき。既存の `pickle.viewer.*`・`pickle.admin.*` と衝突しない接頭辞）。 */
const INDEX_KEY = 'pickle.practice.index.v1';
const SESSION_KEY_PREFIX = 'pickle.practice.session.';
const SESSION_KEY_SUFFIX = '.v1';
/** 保存領域の「容量超過」を表す例外の名前・コード（ブラウザごとに異なる）。 */
const QUOTA_ERROR_NAMES = ['QuotaExceededError', 'NS_ERROR_DOM_QUOTA_REACHED'];
const QUOTA_ERROR_CODES = [22, 1014];
type IndexRead = { readonly ok: true; readonly index: IndexData } | { readonly ok: false };
function sessionKey(id: string): string {
  return `${SESSION_KEY_PREFIX}${id}${SESSION_KEY_SUFFIX}`;
}
/** 保存の失敗を理由に分類する。 */
function failureReasonOf(error: unknown): StoreFailureReason {
  if (error instanceof DOMException) {
    if (QUOTA_ERROR_NAMES.includes(error.name) || QUOTA_ERROR_CODES.includes(error.code)) {
      return 'QUOTA';
    }
    if (error.name === 'SecurityError') {
      return 'UNAVAILABLE';
    }
  }
  return 'FAILED';
}
/**
 * `PracticeSessionStore` の localStorage 実装。1練習会＝1キー（アップロードと同じ形式の本文）と、一覧のキー1つで保存する。
 * 保存のたびにその練習会の本文全体を書き、一覧は書く直前に読み直して該当項目だけを置き換える（他のタブの項目を消さない。AC-099）。
 * 例外を送出しない（失敗は値で返す）。名前・本文をログに出さない。
 */
export class LocalStoragePracticeSessionStore implements PracticeSessionStore {
  /** @param storage 保存領域。取得時に例外が出る環境では呼び出し側が null を渡す */
  constructor(
    private readonly storage: Storage | null,
    private readonly logger: Logger,
  ) {}
  /** 端末内の練習会の一覧（日付の新しい順。同じ日は保存時刻の新しい順）。一覧が壊れているときは空の一覧にする。 */
  list(): StoreListOutcome {
    const read = this.readIndex();
    if (!read.ok) {
      return { ok: false, reason: 'UNAVAILABLE' };
    }
    const summaries = read.index.entries.map(summaryOfEntry).filter((summary): summary is PracticeSessionSummary => summary !== null);
    summaries.sort((a, b) => a.date.compareDesc(b.date) || (b.updatedAt?.getTime() ?? 0) - (a.updatedAt?.getTime() ?? 0));
    return { ok: true, entries: summaries };
  }
  /**
   * 本体を読んで復元する。
   * @param id 練習会ID
   */
  load(id: PracticeSessionId): StoreLoadOutcome {
    if (this.storage === null) {
      return { ok: false, reason: 'UNAVAILABLE' };
    }
    let text: string | null;
    try {
      text = this.storage.getItem(sessionKey(id.value));
    } catch {
      return { ok: false, reason: 'UNAVAILABLE' };
    }
    if (text === null) {
      return { ok: false, reason: 'NOT_FOUND' };
    }
    const parsed = PracticeSessionJson.parseText(text);
    return parsed.ok ? { ok: true, session: parsed.value } : { ok: false, reason: 'CORRUPT' };
  }
  /**
   * 本体と一覧を書き、最後に開いた練習会にする。毎回、その練習会の本体全体を書く（最後に保存した内容が残る）。
   * @param session 保存する練習会
   * @param savedAt 保存時刻
   */
  save(session: PracticeSession, savedAt: Date): StoreSaveOutcome {
    const written = this.write(sessionKey(session.id.value), PracticeSessionJson.toText(session));
    if (!written.ok) {
      return written;
    }
    const entry = entryOfSummary(session.summarize(savedAt));
    const current = this.readIndex();
    const others = (current.ok ? current.index : EMPTY_INDEX).entries.filter((item) => item.id !== entry.id);
    return this.writeIndex({ lastOpenedId: entry.id, entries: [...others, entry] });
  }
  /**
   * 最後に開いた練習会だけを更新する。
   * @param id 練習会ID
   */
  markOpened(id: PracticeSessionId): StoreSaveOutcome {
    const current = this.readIndex();
    return this.writeIndex({ lastOpenedId: id.value, entries: (current.ok ? current.index : EMPTY_INDEX).entries });
  }
  /** 最後に開いた練習会。なければ（または一覧が読めなければ）null。 */
  lastOpenedId(): PracticeSessionId | null {
    const read = this.readIndex();
    if (!read.ok || read.index.lastOpenedId === null) {
      return null;
    }
    try {
      return PracticeSessionId.of(read.index.lastOpenedId);
    } catch (error) {
      if (error instanceof DomainValidationError) {
        return null;
      }
      throw error;
    }
  }
  /** 一覧を読む。保存領域がなければ失敗、壊れていれば空の一覧（本体は消さない）。 */
  private readIndex(): IndexRead {
    if (this.storage === null) {
      return { ok: false };
    }
    let text: string | null;
    try {
      text = this.storage.getItem(INDEX_KEY);
    } catch {
      return { ok: false };
    }
    if (text === null) {
      return { ok: true, index: EMPTY_INDEX };
    }
    const index = parseIndexText(text);
    if (index === null) {
      this.logger.warning('練習会の一覧が壊れているため、空の一覧として扱います');
      return { ok: true, index: EMPTY_INDEX };
    }
    return { ok: true, index };
  }
  private writeIndex(index: IndexData): StoreSaveOutcome {
    return this.write(INDEX_KEY, serializeIndex(index));
  }
  /** 1つのキーに書く。例外は理由に分類して値で返す。 */
  private write(key: string, value: string): StoreSaveOutcome {
    if (this.storage === null) {
      return { ok: false, reason: 'UNAVAILABLE' };
    }
    try {
      this.storage.setItem(key, value);
      return { ok: true };
    } catch (error) {
      const reason = failureReasonOf(error);
      this.logger.warning(`練習会を端末に保存できませんでした（${reason}）`);
      return { ok: false, reason };
    }
  }
}
