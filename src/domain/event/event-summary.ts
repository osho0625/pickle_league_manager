import type { EventId } from '@/domain/names/event-id';
import type { EventName } from '@/domain/names/event-name';

/** イベント一覧の1行（A-EVENTS）。 */
export interface EventSummary {
  readonly id: EventId;
  readonly name: EventName;
  readonly updatedAt: Date;
  /** 試合表の最終更新時刻。試合表が未取込なら null。 */
  readonly matchTableUpdatedAt: Date | null;
  readonly roundCount: number;
  /** 参加者向けに選択されている現在イベントか。 */
  readonly isCurrent: boolean;
}
