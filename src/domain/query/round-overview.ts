import type { Slot } from '@/domain/match-table/slot';
import type { PlayerName } from '@/domain/names/player-name';
import type { CourtId } from '@/domain/schedule/court-id';
import type { RoundNumber } from '@/domain/schedule/round-number';
import type { TimeOfDay } from '@/domain/schedule/time-of-day';

/** 1コート分の試合の表示用データ。 */
export interface MatchOverview {
  readonly court: CourtId;
  readonly pair1: readonly [Slot, Slot];
  readonly pair2: readonly [Slot, Slot];
}

/** 1ラウンド分の全コート表示用データ（現在ラウンド（V-ROUND）・過去イベント閲覧・A-PROGRESS/A-EDIT の表示）。 */
export interface RoundOverview {
  readonly round: RoundNumber;
  readonly startTime: TimeOfDay;
  /** 現在ラウンドか。 */
  readonly isCurrent: boolean;
  readonly matches: readonly MatchOverview[];
  readonly restPlayers: readonly PlayerName[];
}
