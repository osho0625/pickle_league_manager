import type { Result } from '@/domain/common/result';
import type { ValidationIssue } from '@/domain/common/validation-issue';
import { DomainValidationError } from '@/domain/errors/domain-errors';

const MIN_ROUND = 1;
const MAX_ROUND = 30;

/** ラウンド番号（1〜30の整数）。 */
export class RoundNumber {
  /** 設定可能な最大ラウンド数（共通の制約値）。 */
  static readonly MAX = MAX_ROUND;

  private constructor(readonly value: number) {}

  /**
   * 検証して生成する。
   * @param n ラウンド番号
   * @returns 成功なら RoundNumber、失敗なら指摘
   */
  static parse(n: number): Result<RoundNumber, ValidationIssue> {
    if (!Number.isInteger(n) || n < MIN_ROUND || n > MAX_ROUND) {
      return { ok: false, error: { field: 'round', code: 'OUT_OF_RANGE', params: { min: MIN_ROUND, max: MAX_ROUND } } };
    }
    return { ok: true, value: new RoundNumber(n) };
  }

  /**
   * 検証して生成する。
   * @throws {DomainValidationError} 1〜30の整数でないとき
   */
  static of(n: number): RoundNumber {
    const result = RoundNumber.parse(n);
    if (!result.ok) {
      throw new DomainValidationError([result.error]);
    }
    return result.value;
  }

  /** 値が等しいか。 */
  equals(other: RoundNumber): boolean {
    return this.value === other.value;
  }

  /** 順序比較。負なら自分が前、0なら同じ、正なら後。 */
  compareTo(other: RoundNumber): number {
    return this.value - other.value;
  }
}
