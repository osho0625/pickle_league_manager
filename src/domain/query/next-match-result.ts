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
  /** 「この後の予定」。現在ラウンド以降を時刻順（未開始は全ラウンド）。 */
  readonly upcoming: readonly ParticipantRound[];
}
