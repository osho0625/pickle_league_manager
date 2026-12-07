import type { PracticeViewMember, PracticeViewRound } from '@/domain/ports/practice-view-reader';
import type { PlayerName } from '@/domain/names/player-name';
import type { PlayDate } from '@/domain/practice/play-date';
import type { PlayerStanding } from '@/domain/practice/practice-standings';

/** 選択した人の今日の状態。`None` は名前未選択。 */
export type PracticeSelectedStatus = 'None' | 'Participating' | 'NotParticipating';

/** 名前候補の1人（名簿の全員。不参加の人も含め、参加状態を持つ）。 */
export interface PracticeNameCandidate extends PracticeViewMember {
  readonly isSelected: boolean;
}

/** 練習モードの画面が使う表示データ（`PracticeView` と選択名から作る純粋な値）。 */
export interface PracticeViewerModel {
  readonly today: PlayDate;
  /** 今日の最新のラウンド。まだなければ null。 */
  readonly currentRound: PracticeViewRound | null;
  readonly todayRounds: readonly PracticeViewRound[];
  /** 名前候補（名簿の全員）。 */
  readonly members: readonly PracticeNameCandidate[];
  /** 通算成績（サーバー集計。引き分けを含む）。 */
  readonly standings: readonly PlayerStanding[];
  readonly selected: PlayerName | null;
  readonly selectedStatus: PracticeSelectedStatus;
}
