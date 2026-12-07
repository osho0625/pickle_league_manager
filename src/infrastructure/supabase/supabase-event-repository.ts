import type { SupabaseClient } from '@supabase/supabase-js';
import type { EventSnapshot } from '@/domain/event/event-snapshot';
import type { EventSummary } from '@/domain/event/event-summary';
import type { EventId } from '@/domain/names/event-id';
import type { EventRepository } from '@/domain/ports/event-repository';
import type { TeamId } from '@/domain/team/team-id';
import { executeReadQuery } from './read-query';
import type { SnapshotMapper } from './snapshot-mapper';
import type { SupabaseErrorTranslator } from './supabase-error-translator';

/** イベント一覧の上限件数（イベントは年に数件のため、ページネーションはしない。infra-interface-design.md 4.3）。 */
const SUMMARY_LIMIT = 100;
const SNAPSHOT_RPC = 'get_snapshot';
const SUMMARY_COLUMNS = 'id,name,updated_at,matches_updated_at,round_count';

/** `EventRepository` の Supabase 実装。公開キー（RLSで SELECT のみ）で読み取る。 */
export class SupabaseEventRepository implements EventRepository {
  constructor(
    private readonly client: SupabaseClient,
    private readonly mapper: SnapshotMapper,
    private readonly translator: SupabaseErrorTranslator,
    private readonly options: { readonly requestTimeoutMs: number },
  ) {}

  /**
   * 現在イベントを `get_snapshot` 1回で整合して読む。
   * @returns 現在イベントが未選択なら null
   * @throws {DataAccessError} 通信・タイムアウト・停止・形式不正
   */
  async loadCurrent(team: TeamId): Promise<EventSnapshot | null> {
    return this.mapper.toSnapshot(await this.fetchSnapshot(team, null));
  }

  /**
   * 指定イベントを `get_snapshot` 1回で整合して読む。
   * @param team 読み取るチーム
   * @param id 読み取るイベントの ID
   * @returns 該当イベントが無ければ null
   * @throws {DataAccessError} 通信・タイムアウト・停止・形式不正
   */
  async loadById(team: TeamId, id: EventId): Promise<EventSnapshot | null> {
    return this.mapper.toSnapshot(await this.fetchSnapshot(team, id.value));
  }

  /**
   * イベント一覧（作成の新しい順）と現在イベントを並行して取得し、結合する。
   * @throws {DataAccessError} 通信・タイムアウト・停止・形式不正
   */
  async listSummaries(team: TeamId): Promise<EventSummary[]> {
    const [rows, currentEventId] = await Promise.all([this.fetchEventRows(team), this.fetchCurrentEventId(team)]);
    return this.mapper.toSummaries(rows, currentEventId);
  }

  /** `get_snapshot` を呼ぶ。`eventId` が null なら現在イベント。 */
  private fetchSnapshot(team: TeamId, eventId: string | null): Promise<unknown> {
    return executeReadQuery(this.translator, SNAPSHOT_RPC, this.options.requestTimeoutMs, (signal) =>
      this.client.rpc(SNAPSHOT_RPC, { p_team_id: team.value, p_event_id: eventId }).abortSignal(signal),
    );
  }

  /** `events` の一覧行を作成の新しい順に取る。 */
  private fetchEventRows(team: TeamId): Promise<unknown> {
    return executeReadQuery(this.translator, 'events', this.options.requestTimeoutMs, (signal) =>
      this.client
        .from('events')
        .select(SUMMARY_COLUMNS)
        .eq('team_id', team.value)
        .order('created_at', { ascending: false })
        .limit(SUMMARY_LIMIT)
        .abortSignal(signal),
    );
  }

  /** `app_state`（1行のみ）から現在イベントの ID を取る。未選択は null。 */
  private async fetchCurrentEventId(team: TeamId): Promise<string | null> {
    const row = await executeReadQuery(this.translator, 'app_state', this.options.requestTimeoutMs, (signal) =>
      this.client.from('app_state').select('current_event_id').eq('team_id', team.value).abortSignal(signal).single(),
    );
    const value = typeof row === 'object' && row !== null ? (row as Record<string, unknown>)['current_event_id'] : undefined;
    if (value === null || typeof value === 'string') {
      return value;
    }
    throw this.translator.translate(new Error('app_state の応答の形式が正しくありません'), 'app_state');
  }
}
