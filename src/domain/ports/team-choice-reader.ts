import type { Team } from '@/domain/team/team';

/** 運営ページのログイン画面が選ぶ「チームの選択肢」の読み取りの契約。実装はインフラ層が持つ。 */
export interface TeamChoiceReader {
  /**
   * チームの一覧を読む。並びは作成日時の古い順（同じなら ID の昇順）を保つ。
   * @returns チームの配列。チームがなければ空の配列
   * @throws {DataAccessError} 通信・タイムアウト・応答の形式不正のとき（reject）
   */
  list(): Promise<readonly Team[]>;
}
