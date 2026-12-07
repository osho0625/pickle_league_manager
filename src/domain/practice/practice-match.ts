import { DomainValidationError } from '@/domain/errors/domain-errors';
import { MatchScore } from '@/domain/practice/match-score';
import type { MemberId } from '@/domain/practice/member-id';

/** ペア（2人）。 */
export type MemberPair = readonly [MemberId, MemberId];

/** 練習会の1試合（1つのコートでの2ペアの対戦）。更新は新しいインスタンスを返す。 */
export class PracticeMatch {
  private constructor(
    readonly courtNumber: number,
    readonly pairA: MemberPair,
    readonly pairB: MemberPair,
    readonly score: MatchScore,
  ) {}

  /**
   * 検証して生成する。
   * @param courtNumber コート番号（1以上の整数）
   * @param pairA ペアAの2人
   * @param pairB ペアBの2人
   * @param score 点数（省略時は未入力）
   * @throws {DomainValidationError} コート番号が範囲外、または4人に重複があるとき
   */
  static of(courtNumber: number, pairA: MemberPair, pairB: MemberPair, score: MatchScore = MatchScore.empty()): PracticeMatch {
    if (!Number.isInteger(courtNumber) || courtNumber < 1) {
      throw new DomainValidationError([{ field: 'courtNumber', code: 'OUT_OF_RANGE', params: { min: 1 } }]);
    }
    const values = [pairA[0], pairA[1], pairB[0], pairB[1]].map((id) => id.value);
    if (new Set(values).size !== values.length) {
      throw new DomainValidationError([{ field: 'matchMembers', code: 'DUPLICATE' }]);
    }
    return new PracticeMatch(courtNumber, pairA, pairB, score);
  }

  /** 試合に出る4人（A1・A2・B1・B2 の順）。 */
  members(): readonly MemberId[] {
    return [this.pairA[0], this.pairA[1], this.pairB[0], this.pairB[1]];
  }

  /** その人がこの試合に出ているか。 */
  has(id: MemberId): boolean {
    return this.members().some((member) => member.equals(id));
  }

  /** 点数を差し替えた新しい試合を返す。 */
  withScore(score: MatchScore): PracticeMatch {
    return new PracticeMatch(this.courtNumber, this.pairA, this.pairB, score);
  }

  /**
   * ペアAの2人の集合・ペアBの2人の集合が同じか（ペア内の順は問わない。A と B の入れ替えは別の顔ぶれ）。
   * @param other 比べる試合
   */
  sameLineupAs(other: PracticeMatch): boolean {
    return samePair(this.pairA, other.pairA) && samePair(this.pairB, other.pairB);
  }
}

/** 2人の組が同じ顔ぶれか（順を問わない）。 */
function samePair(x: MemberPair, y: MemberPair): boolean {
  return (x[0].equals(y[0]) && x[1].equals(y[1])) || (x[0].equals(y[1]) && x[1].equals(y[0]));
}