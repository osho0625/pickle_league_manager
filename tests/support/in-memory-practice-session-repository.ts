import type { DataAccessError } from '@/domain/errors/data-access-error';
import type { PracticeSessionRepository } from '@/domain/ports/practice-session-repository';
import type { PracticeSession } from '@/domain/practice/practice-session';
import type { PracticeSessionId } from '@/domain/practice/practice-session-id';
import type { PracticeSessionSummary } from '@/domain/practice/practice-session-summary';
import type { ScoredMatchRecord } from '@/domain/practice/scored-match-record';

/** 呼び出しを数える・止める・失敗させる対象のメソッド名。 */
export type RepositoryMethod = 'listSessions' | 'loadSession' | 'loadScoredRecords';

/**
 * `PracticeSessionRepository` の試験用の実クラス。メモリ上の練習会を返し、通算の元データは練習会の点数入りの試合から作る
 * （ダミーではない）。呼び出し回数の記録、失敗の注入、応答の保留（応答の順序を試験で決める）ができる。
 */
export class InMemoryPracticeSessionRepository implements PracticeSessionRepository {
  /** メソッドごとの呼び出し回数。 */
  readonly callCounts: Record<RepositoryMethod, number> = { listSessions: 0, loadSession: 0, loadScoredRecords: 0 };
  private readonly sessions = new Map<string, { session: PracticeSession; updatedAt: Date }>();
  private readonly failures = new Map<RepositoryMethod, DataAccessError>();
  private readonly holds = new Map<RepositoryMethod, Promise<void>[]>();

  /** 練習会を置く（同じ ID は上書き）。 */
  put(session: PracticeSession, updatedAt: Date | null = null): void {
    this.sessions.set(session.id.value, { session, updatedAt: updatedAt ?? new Date(0) });
  }

  /** 練習会を取り除く。 */
  delete(id: PracticeSessionId): void {
    this.sessions.delete(id.value);
  }

  /** アップロード済みの一覧（日付の新しい順。同じ日は更新の新しい順）。 */
  async listSessions(): Promise<PracticeSessionSummary[]> {
    await this.enter('listSessions');
    return [...this.sessions.values()]
      .map(({ session, updatedAt }) => session.summarize(updatedAt))
      .sort((a, b) => a.date.compareDesc(b.date) || (b.updatedAt?.getTime() ?? 0) - (a.updatedAt?.getTime() ?? 0));
  }

  /** 1件の本体。無ければ null。 */
  async loadSession(id: PracticeSessionId): Promise<PracticeSession | null> {
    await this.enter('loadSession');
    return this.sessions.get(id.value)?.session ?? null;
  }

  /** 全練習会の、点数が両方入った試合。 */
  async loadScoredRecords(): Promise<ScoredMatchRecord[]> {
    await this.enter('loadScoredRecords');
    return [...this.sessions.values()].flatMap(({ session }) => session.scoredRecords());
  }

  /** 次の1回の呼び出しを、指定の例外で reject させる。 */
  failNext(method: RepositoryMethod, error: DataAccessError): void {
    this.failures.set(method, error);
  }

  /**
   * 次の1回の呼び出しの応答を、返された関数を呼ぶまで保留する（応答の順序を試験で決めるため）。
   * @returns 保留を解く関数
   */
  holdNext(method: RepositoryMethod): () => void {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    this.holds.set(method, [...(this.holds.get(method) ?? []), gate]);
    return release;
  }

  private async enter(method: RepositoryMethod): Promise<void> {
    this.callCounts[method] += 1;
    const gate = this.holds.get(method)?.shift();
    if (gate !== undefined) {
      await gate;
    }
    const failure = this.failures.get(method);
    if (failure !== undefined) {
      this.failures.delete(method);
      throw failure;
    }
  }
}
