import type { PracticeSession } from '@/domain/practice/practice-session';
import type { PracticeSessionId } from '@/domain/practice/practice-session-id';
import type { PracticeSessionSummary } from '@/domain/practice/practice-session-summary';

/** 保存に失敗した理由。保存領域なし／容量超過／その他。 */
export type StoreFailureReason = 'UNAVAILABLE' | 'QUOTA' | 'FAILED';

/** 保存の結果。 */
export type StoreSaveOutcome = { readonly ok: true } | { readonly ok: false; readonly reason: StoreFailureReason };

/** 読み込みの結果。 */
export type StoreLoadOutcome =
  | { readonly ok: true; readonly session: PracticeSession }
  | { readonly ok: false; readonly reason: 'NOT_FOUND' | 'CORRUPT' | 'UNAVAILABLE' };

/** 一覧の結果。 */
export type StoreListOutcome =
  | { readonly ok: true; readonly entries: readonly PracticeSessionSummary[] }
  | { readonly ok: false; readonly reason: 'UNAVAILABLE' };

/**
 * 端末内の練習会の保存の契約。同期的で、例外を送出しない（失敗は値で返す）。
 * アプリケーション層が `localStorage` に触れないようにするためのポート。
 */
export interface PracticeSessionStore {
  /** 端末内の練習会の一覧（日付の新しい順。更新時刻の新しい順で補う）。 */
  list(): StoreListOutcome;

  /**
   * 本体を読んで復元する。
   * @param id 練習会ID
   */
  load(id: PracticeSessionId): StoreLoadOutcome;

  /**
   * 本体と一覧を書き、最後に開いた練習会にする。1つの練習会の本体全体を毎回書く（最後に保存した内容が残る）。
   * @param session 保存する練習会
   * @param savedAt 保存時刻
   */
  save(session: PracticeSession, savedAt: Date): StoreSaveOutcome;

  /**
   * 最後に開いた練習会だけを更新する。
   * @param id 練習会ID
   */
  markOpened(id: PracticeSessionId): StoreSaveOutcome;

  /** 最後に開いた練習会。なければ null。 */
  lastOpenedId(): PracticeSessionId | null;
}
