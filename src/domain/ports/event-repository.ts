import type { EventSnapshot } from '@/domain/event/event-snapshot';
import type { EventSummary } from '@/domain/event/event-summary';
import type { EventId } from '@/domain/names/event-id';
import type { TeamId } from '@/domain/team/team-id';

/**
 * イベントの整合した読み取りの契約。実装はインフラ層が持つ。
 * 全メソッドは失敗時に `DataAccessError` で reject する。
 */
export interface EventRepository {
  /**
   * 参加者向けに選択された現在イベントの、イベント・名簿・試合表を同一時点で整合して読み取る。
   * 現在イベントが未選択なら null。試合表が無ければ `matchTable` が null のスナップショットを返す。
   */
  loadCurrent(team: TeamId): Promise<EventSnapshot | null>;

  /** 指定イベントの整合した読み取り（運営の編集対象・過去イベント閲覧）。存在しなければ null。 */
  loadById(team: TeamId, id: EventId): Promise<EventSnapshot | null>;

  /** 全イベントの一覧（更新の新しい順）。現在イベントは `isCurrent` が true。 */
  listSummaries(team: TeamId): Promise<EventSummary[]>;
}
