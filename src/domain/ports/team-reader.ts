import type { TeamId } from '@/domain/team/team-id';
import type { DisplayMode } from '@/domain/team/display-mode';
/** 公開ページがチームの存在確認とモード判定に使う、チームの公開情報。 */
export interface TeamSummary {
  readonly id: TeamId;
  readonly displayName: string;
  readonly mode: DisplayMode;
  /** 現在イベントのID（文字列。交流戦モードの取得に使う）。なければ null。 */
  readonly currentEventId: string | null;
  /** 交流戦側の版数（変更検知。ポーリングの比較に使う）。 */
  readonly revision: number;
  /** 練習側の版数。 */
  readonly practiceRevision: number;
}
/** チームの公開情報の読み取りの契約。実装はインフラ層が持つ。 */
export interface TeamReader {
  /**
   * チームを探す。
   * @param id 形式検証済みのチームID
   * @returns 存在すれば公開情報、存在しなければ null
   * @throws {DataAccessError} 通信などに失敗したとき（reject）
   */
  find(id: TeamId): Promise<TeamSummary | null>;
}
