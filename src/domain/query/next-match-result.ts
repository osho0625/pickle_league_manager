import type { ParticipantRound } from '@/domain/query/participant-round';

/** 次の試合・休憩の判定状態。 */
export type NextMatchStatus = 'NotInTable' | 'Waiting' | 'Playing' | 'Resting' | 'Finished';

/** 次の試合・休憩の判定結果（gui-design.md 2.2 の判定表）。 */
export interface NextMatchResult {
  readonly status: NextMatchStatus;
  /** Playing / Resting / Finished のとき現在ラウンドの予定。それ以外は null。 */
  readonly current: ParticipantRound | null;
  /** 次に出場するラウンドの予定。以降出場が無ければ null。 */
  readonly next: ParticipantRound | null;
  /**
   * 基準ラウンドの予定（唯一の定義）。Waiting は最初に出場するラウンド（出場が無ければラウンド 1）、
   * Playing / Resting / Finished は現在ラウンド。NotInTable は null。
   */
  readonly base: ParticipantRound | null;
  /** 「この後の予定」。基準ラウンドより後のラウンドを時刻順（基準ラウンドは含めない）。 */
  readonly upcoming: readonly ParticipantRound[];
}
