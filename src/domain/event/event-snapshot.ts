import type { Event } from '@/domain/event/event';
import type { MatchTable } from '@/domain/match-table/match-table';
import type { PlayerName } from '@/domain/names/player-name';
import type { RoundNumber } from '@/domain/schedule/round-number';
import { RoundSchedule } from '@/domain/schedule/round-schedule';

/** 同一時点で整合して読み取ったイベントと試合表（読み取りの単位）。 */
export class EventSnapshot {
  private constructor(
    readonly event: Event,
    /** 試合表が未取込なら null。 */
    readonly matchTable: MatchTable | null,
  ) {}

  /** イベントと試合表（無ければ null）から生成する。 */
  static of(event: Event, matchTable: MatchTable | null): EventSnapshot {
    return new EventSnapshot(event, matchTable);
  }

  /** ラウンド数。試合表が無ければ 0。 */
  roundCount(): number {
    return this.matchTable === null ? 0 : this.matchTable.roundCount();
  }

  /** イベント設定に基づくラウンド時刻の算出。 */
  schedule(): RoundSchedule {
    return RoundSchedule.of(this.event.settings);
  }

  /** そのラウンドの休憩者（欠席者を除く）。試合表が無ければ、そのラウンドで欠席でない名簿の全員。 */
  restPlayersOf(round: RoundNumber): PlayerName[] {
    const roster = this.event.roster;
    return this.matchTable === null ? roster.activeAt(round) : this.matchTable.restPlayersOf(round, roster);
  }
}
