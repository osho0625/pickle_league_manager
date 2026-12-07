import type { MatchTable } from '@/domain/match-table/match-table';
import type { EventId } from '@/domain/names/event-id';
import type { TeamId } from '@/domain/team/team-id';

/**
 * 試合表のみの読み取りの契約。実装はインフラ層が持つ。
 * 失敗時は `DataAccessError` で reject する。
 */
export interface MatchTableRepository {
  /** 試合表のみを読み取る（取込上書き直前に上書き前の試合表を最新で取得する用途）。試合表が未取込なら null。 */
  findByEventId(team: TeamId, eventId: EventId): Promise<MatchTable | null>;
}
