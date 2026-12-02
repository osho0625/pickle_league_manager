import type { PlayerName } from '@/domain/names/player-name';

/**
 * 参加者が選んだ名前を、この端末内のみに読み書きする契約（UR-004: サーバーへは書かない）。
 * 実装はインフラ層が持つ。どのメソッドも例外を送出せず、失敗は戻り値（null・false）で表す。
 */
export interface ParticipantNameStore {
  /**
   * 保存済みの選択名を読む。
   * @returns 未保存・保存領域が使えない・保存値が名前として不正なときは null
   */
  load(): PlayerName | null;

  /**
   * 選択名を保存する。
   * @param name 保存する名前
   * @returns 保存できたら true。容量超過・保存無効（プライベートモード等）なら false
   */
  save(name: PlayerName): boolean;
}
