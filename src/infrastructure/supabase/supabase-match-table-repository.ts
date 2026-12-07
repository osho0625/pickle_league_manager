import type { SupabaseClient } from '@supabase/supabase-js';
import type { MatchTable } from '@/domain/match-table/match-table';
import type { EventId } from '@/domain/names/event-id';
import type { MatchTableRepository } from '@/domain/ports/match-table-repository';
import type { TeamId } from '@/domain/team/team-id';
import { executeReadQuery } from './read-query';
import type { SnapshotMapper } from './snapshot-mapper';
import type { SupabaseErrorTranslator } from './supabase-error-translator';

const SNAPSHOT_RPC = 'get_snapshot';

/**
 * `MatchTableRepository` の Supabase 実装。専用のRPCは作らず `get_snapshot` を共用する
 * （取込上書き直前の1回限りの用途のため。RPCを増やすと権限・RLS の確認対象が増える）。
 */
export class SupabaseMatchTableRepository implements MatchTableRepository {
  constructor(
    private readonly client: SupabaseClient,
    private readonly mapper: SnapshotMapper,
    private readonly translator: SupabaseErrorTranslator,
    private readonly options: { readonly requestTimeoutMs: number },
  ) {}

  /**
   * 指定イベントの試合表だけを読む。
   * @param team 読み取るチーム
   * @param eventId 読み取るイベントの ID
   * @returns イベントが無い、または試合表が未取込なら null
   * @throws {DataAccessError} 通信・タイムアウト・停止・形式不正
   */
  async findByEventId(team: TeamId, eventId: EventId): Promise<MatchTable | null> {
    const json = await executeReadQuery(this.translator, SNAPSHOT_RPC, this.options.requestTimeoutMs, (signal) =>
      this.client.rpc(SNAPSHOT_RPC, { p_team_id: team.value, p_event_id: eventId.value }).abortSignal(signal),
    );
    return this.mapper.toMatchTable(json);
  }
}
