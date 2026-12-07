import { DomainValidationError } from '@/domain/errors/domain-errors';

/** 練習会の名簿の人の識別子（練習会の中で1から連番）。 */
export class MemberId {
  private constructor(readonly value: number) {}

  /**
   * 1以上の整数から生成する。
   * @param n 識別子の数値
   * @throws {DomainValidationError} 1以上の整数でないとき
   */
  static of(n: number): MemberId {
    if (!Number.isInteger(n) || n < 1) {
      throw new DomainValidationError([{ field: 'memberId', code: 'OUT_OF_RANGE', params: { min: 1 } }]);
    }
    return new MemberId(n);
  }

  /** 値が等しいか。 */
  equals(other: MemberId): boolean {
    return this.value === other.value;
  }

  /** 並べ替え用の比較。負なら a が前、0なら同じ、正なら a が後。 */
  static compare(a: MemberId, b: MemberId): number {
    return a.value - b.value;
  }
}