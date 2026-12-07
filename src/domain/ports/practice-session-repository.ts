import type { PracticeSession } from '@/domain/practice/practice-session';
import type { PracticeSessionId } from '@/domain/practice/practice-session-id';
import type { PracticeSessionSummary } from '@/domain/practice/practice-session-summary';
import type { ScoredMatchRecord } from '@/domain/practice/scored-match-record';

/**
 * アップロード済みの練習会の読み取りの契約（運営・閲覧の両ページが使う）。
 * 全メソッドは失敗時に `DataAccessError` で reject する（`EventRepository` と同じ流儀）。
 */
export interface PracticeSessionRepository {
  /** アップロード済みの練習会の一覧（最新200件。日付の新しい順）。 */
  listSessions(): Promise<PracticeSessionSummary[]>;

  /**
   * 1件の本体を読む。
   * @param id 練習会ID
   * @returns 練習会。サーバーに無ければ null
   */
  loadSession(id: PracticeSessionId): Promise<PracticeSession | null>;

  /** 通算成績の元データ（点数が両方入った試合。全練習会分）。 */
  loadScoredRecords(): Promise<ScoredMatchRecord[]>;
}
