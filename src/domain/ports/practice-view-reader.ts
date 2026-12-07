import type { Gender } from '@/domain/practice/gender';
import type { MatchResult } from '@/domain/practice/match-result';
import type { PlayDate } from '@/domain/practice/play-date';
import type { PlayerStanding } from '@/domain/practice/practice-standings';
import type { TeamId } from '@/domain/team/team-id';
/** 公開用の練習の名簿の1人（名前・性別・今日の参加状態だけ。ID・設定は含めない）。 */
export interface PracticeViewMember {
  readonly name: string;
  readonly gender: Gender;
  readonly participating: boolean;
}
/** 公開用の試合（4名は名前のスナップショット。ペアA=先頭2名、ペアB=後ろ2名）。 */
export interface PracticeViewMatch {
  readonly court: number;
  readonly names: readonly [string, string, string, string];
  readonly result: MatchResult;
}
/** 公開用のラウンド。 */
export interface PracticeViewRound {
  readonly roundNumber: number;
  readonly courtCount: number;
  readonly restNames: readonly string[];
  readonly matches: readonly PracticeViewMatch[];
}
/** 公開ページが練習モードで表示する内容（今日の試合・通算成績）。 */
export interface PracticeView {
  readonly today: PlayDate;
  readonly members: readonly PracticeViewMember[];
  /** 今日の試合があるラウンドのうち最大の番号のもの。まだなければ null。 */
  readonly currentRound: PracticeViewRound | null;
  readonly todayRounds: readonly PracticeViewRound[];
  /** サーバーが全期間で集計した成績。 */
  readonly standings: readonly PlayerStanding[];
}
/** 公開用の練習データの読み取りの契約。実装はインフラ層が持つ。 */
export interface PracticeViewReader {
  /**
   * チームの公開用の練習データを読む。
   * @param team 形式検証済みのチームID
   * @throws {DataAccessError} 通信などに失敗したとき（reject）
   */
  read(team: TeamId): Promise<PracticeView>;
}
