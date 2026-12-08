import { DomainValidationError } from '@/domain/errors/domain-errors';
import { MatchResult } from '@/domain/practice/match-result';
import type { MemberId } from '@/domain/practice/member-id';

/** ペア（2人）。 */
export type MemberPair = readonly [MemberId, MemberId];

/**
 * 練習の1試合（1つのコートでの2ペアの対戦）。更新は新しいインスタンスを返す。
 * `id` は試合の識別子（uuid 文字列。サーバーの行 ID）。旧練習会（T-138 で削除）の試合は null。
 */
export class PracticeMatch {
  private constructor(
    readonly courtNumber: number,
    readonly pairA: MemberPair,
    readonly pairB: MemberPair,
    readonly result: MatchResult,
    readonly id: string | null,
  ) {}

  /**
   * 検証して生成する。
   * @param courtNumber コート番号（1以上の整数）
   * @param pairA ペアAの2人
   * @param pairB ペアBの2人
   * @param result 結果（省略時は結果なし）
   * @param id 試合の識別子（省略時は null）
   * @throws {DomainValidationError} コート番号が範囲外、または4人に重複があるとき
   */
  static of(
    courtNumber: number,
    pairA: MemberPair,
    pairB: MemberPair,
    result: MatchResult = MatchResult.none(),
    id: string | null = null,
  ): PracticeMatch {
    if (!Number.isInteger(courtNumber) || courtNumber < 1) {
      throw new DomainValidationError([{ field: 'courtNumber', code: 'OUT_OF_RANGE', params: { min: 1 } }]);
    }
    const values = [pairA[0], pairA[1], pairB[0], pairB[1]].map((member) => member.value);
    if (new Set(values).size !== values.length) {
      throw new DomainValidationError([{ field: 'matchMembers', code: 'DUPLICATE' }]);
    }
    return new PracticeMatch(courtNumber, pairA, pairB, result, id);
  }

  /** 試合に出る4人（A1・A2・B1・B2 の順）。 */
  members(): readonly MemberId[] {
    return [this.pairA[0], this.pairA[1], this.pairB[0], this.pairB[1]];
  }

  /** その人がこの試合に出ているか。 */
  has(id: MemberId): boolean {
    return this.members().some((member) => member.equals(id));
  }

  /** 結果を差し替えた新しい試合を返す。 */
  withResult(result: MatchResult): PracticeMatch {
    return new PracticeMatch(this.courtNumber, this.pairA, this.pairB, result, this.id);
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