import type { SupabaseClient } from '@supabase/supabase-js';
import { DataAccessError } from '@/domain/errors/data-access-error';
import type { TeamReader, TeamSummary } from '@/domain/ports/team-reader';
import { DisplayMode } from '@/domain/team/display-mode';
import { TeamId } from '@/domain/team/team-id';
import { asInteger, asNullableString, asRecord, asString, FormatError } from './json-reader';
import { executeReadQuery } from './read-query';
import type { SupabaseErrorTranslator } from './supabase-error-translator';

const TEAM_RPC = 'get_team';

/** `get_team` の応答の `team` を公開情報に写す。`null` は null。形式不正は `FormatError`。 */
export function toTeamSummary(data: unknown): TeamSummary | null {
  const root = asRecord(data, 'get_team');
  const team = root['team'];
  if (team === null || team === undefined) {
    return null;
  }
  const row = asRecord(team, 'get_team.team');
  const id = TeamId.tryCreate(asString(row['id'], 'team.id'));
  if (id === null) {
    throw new FormatError('team.id の形式が正しくありません');
  }
  const mode = row['mode'];
  return {
    id,
    displayName: asString(row['display_name'], 'team.display_name'),
    mode: DisplayMode.fromServer(typeof mode === 'string' ? mode : null),
    currentEventId: asNullableString(row['current_event_id'] ?? null, 'team.current_event_id'),
    revision: asInteger(row['revision'], 'team.revision'),
    practiceRevision: asInteger(row['practice_revision'], 'team.practice_revision'),
  };
}

/** `TeamReader` の Supabase 実装。`get_team`（SECURITY DEFINER）を1回呼ぶ。 */
export class SupabaseTeamReader implements TeamReader {
  constructor(
    private readonly client: SupabaseClient,
    private readonly translator: SupabaseErrorTranslator,
    private readonly options: { readonly requestTimeoutMs: number },
  ) {}

  /**
   * チームを探す。
   * @param id 形式検証済みのチームID
   * @returns 存在すれば公開情報、存在しなければ null
   * @throws {DataAccessError} 通信・タイムアウト・停止・形式不正
   */
  async find(id: TeamId): Promise<TeamSummary | null> {
    const data = await executeReadQuery(this.translator, TEAM_RPC, this.options.requestTimeoutMs, (signal) =>
      this.client.rpc(TEAM_RPC, { p_team_id: id.value }).abortSignal(signal),
    );
    try {
      return toTeamSummary(data);
    } catch (cause) {
      if (cause instanceof FormatError) {
        throw new DataAccessError('Unexpected', 'get_team の応答の形式が正しくありません', cause);
      }
      throw cause;
    }
  }
}