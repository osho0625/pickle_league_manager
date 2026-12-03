import type { Slot } from '@/domain/match-table/slot';
import type { CourtId } from '@/domain/schedule/court-id';
import type { RoundNumber } from '@/domain/schedule/round-number';
import type { TimeOfDay } from '@/domain/schedule/time-of-day';

/** 1人の参加者の1ラウンド分の予定。試合なら休憩者以外の情報を持つ。欠席は、欠席の記録がある人の欠席開始以降のラウンド。 */
export type ParticipantRound =
  | {
      readonly kind: 'Match';
      readonly round: RoundNumber;
      readonly startTime: TimeOfDay;
      readonly court: CourtId;
      /** パートナー。OPENなら OPEN 枠。 */
      readonly partner: Slot;
      readonly opponents: readonly [Slot, Slot];
    }
  | {
      readonly kind: 'Rest';
      readonly round: RoundNumber;
      readonly startTime: TimeOfDay;
    }
  | {
      readonly kind: 'Absent';
      readonly round: RoundNumber;
      readonly startTime: TimeOfDay;
    };
