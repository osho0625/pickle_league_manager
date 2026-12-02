import type { CourtId } from '@/domain/schedule/court-id';
import type { RoundNumber } from '@/domain/schedule/round-number';
import type { SlotPosition } from '@/domain/match-table/slot-position';

/** 枠の特定（ラウンド・コート・位置）。 */
export class SlotRef {
  private constructor(
    readonly round: RoundNumber,
    readonly court: CourtId,
    readonly position: SlotPosition,
  ) {}

  /** 3要素から生成する。 */
  static of(round: RoundNumber, court: CourtId, position: SlotPosition): SlotRef {
    return new SlotRef(round, court, position);
  }

  /** 3要素がすべて等しいか。 */
  equals(other: SlotRef): boolean {
    return (
      this.round.equals(other.round) &&
      this.court.compareTo(other.court) === 0 &&
      this.position.index === other.position.index
    );
  }
}
