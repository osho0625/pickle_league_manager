import type { PlayerName } from '@/domain/names/player-name';
import type { RoundNumber } from '@/domain/schedule/round-number';

/** 欠席者（名前と、欠席が始まるラウンド）。そのラウンド以降は欠席として扱う。不変。 */
export class AbsentEntry {
  private constructor(
    readonly name: PlayerName,
    readonly fromRound: RoundNumber,
  ) {}

  /**
   * 名前と欠席の開始ラウンドから生成する。
   * @param name 欠席者の名前
   * @param fromRound 欠席が始まるラウンド（このラウンド以降は欠席）
   */
  static of(name: PlayerName, fromRound: RoundNumber): AbsentEntry {
    return new AbsentEntry(name, fromRound);
  }

  /** 指定のラウンドで欠席か（開始ラウンドと、それより後なら真）。 */
  isAbsentAt(round: RoundNumber): boolean {
    return round.value >= this.fromRound.value;
  }

  /** 名前と開始ラウンドがともに等しいか。 */
  equals(other: AbsentEntry): boolean {
    return this.name.equals(other.name) && this.fromRound.equals(other.fromRound);
  }
}
