import type { SupabaseClient } from '@supabase/supabase-js';
import type { PracticeSessionRepository } from '@/domain/ports/practice-session-repository';
import type { PracticeSession } from '@/domain/practice/practice-session';
import type { PracticeSessionId } from '@/domain/practice/practice-session-id';
import type { PracticeSessionSummary } from '@/domain/practice/practice-session-summary';
import type { ScoredMatchRecord } from '@/domain/practice/scored-match-record';
import type { PracticeSessionMapper } from './practice-session-mapper';
import { executeReadQuery } from './read-query';
import type { SupabaseErrorTranslator } from './supabase-error-translator';
/** 読み取りの RPC 名。`admin_` で始めない（閲覧ページのバンドルの検査に掛からない。権限は公開キーの実行）。 */
const LIST_RPC = 'list_practice_sessions';
const GET_RPC = 'get_practice_session';
const RECORDS_RPC = 'get_practice_records';
/** `PracticeSessionRepository` の Supabase 実装。公開キーで読み取る（運営・閲覧の両ページが使う）。 */
export class SupabasePracticeSessionRepository implements PracticeSessionRepository {
  constructor(
    private readonly client: SupabaseClient,
    private readonly mapper: PracticeSessionMapper,
    private readonly translator: SupabaseErrorTranslator,
    private readonly options: { readonly requestTimeoutMs: number },
  ) {}
  /**
   * アップロード済みの練習会の一覧（最新200件。日付の新しい順）を読む。
   * @throws {DataAccessError} 通信・タイムアウト・停止・形式不正
   */
  async listSessions(): Promise<PracticeSessionSummary[]> {
    return this.mapper.toSummaries(await this.call(LIST_RPC, undefined));
  }
  /**
   * 1件の本体を読む。
   * @param id 練習会ID
   * @returns 練習会。サーバーに無ければ null
   * @throws {DataAccessError} 通信・タイムアウト・停止・形式不正
   */
  async loadSession(id: PracticeSessionId): Promise<PracticeSession | null> {
    return this.mapper.toSession(await this.call(GET_RPC, { p_session_id: id.value }));
  }
  /**
   * 通算成績の元データ（点数が両方入った試合。全練習会分）を読む。
   * @throws {DataAccessError} 通信・タイムアウト・停止・形式不正
   */
  async loadScoredRecords(): Promise<ScoredMatchRecord[]> {
    return this.mapper.toRecords(await this.call(RECORDS_RPC, undefined));
  }
  /** RPC を1回、タイムアウトつきで呼ぶ。 */
  private call(name: string, args: Record<string, string> | undefined): Promise<unknown> {
    return executeReadQuery(this.translator, name, this.options.requestTimeoutMs, (signal) => this.client.rpc(name, args).abortSignal(signal));
  }
}
