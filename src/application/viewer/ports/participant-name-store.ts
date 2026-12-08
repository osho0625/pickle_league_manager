import type { PlayerName } from '@/domain/names/player-name';
import type { TeamId } from '@/domain/team/team-id';
/**
 * 参加者が選んだ名前を、この端末内のみに読み書きする契約（UR-004: サーバーへは書かない）。
 * 保存はチームごとに1件（保存した teamId と違うチームでは読めない）。
 * 実装はインフラ層が持つ。どのメソッドも例外を送出せず、失敗は戻り値（null・false）で表す。
 */
export interface ParticipantNameStore {
  /**
   * 保存済みの選択名を読む。
   * @param teamId 現在のチーム
   * @returns 未保存・保存領域が使えない・保存値が不正・保存時のチームが違うときは null
   */
  load(teamId: TeamId): PlayerName | null;
  /**
   * 選択名を保存する（チームごとに1件。別チームの保存は置き換わる）。
   * @param teamId 現在のチーム
   * @param name 保存する名前
   * @returns 保存できたら true。容量超過・保存無効（プライベートモード等）なら false
   */
  save(teamId: TeamId, name: PlayerName): boolean;
  /** 保存済みの選択名を削除する。 */
  clear(): void;
}
