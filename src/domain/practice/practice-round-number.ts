import type { Result } from '@/domain/common/result';
import type { ValidationIssue } from '@/domain/common/validation-issue';
import { DomainValidationError } from '@/domain/errors/domain-errors';

const MIN_ROUND = 1;
const MAX_ROUND = 200;
const FIELD = 'practiceRoundNumber';

/** 練習のラウンド番号（1〜200の整数）。交流戦の `RoundNumber`（1〜30）とは別。 */
export class PracticeRoundNumber {
  /** 1日あたりの最大ラウンド番号（DB の CHECK と同じ）。 */
  static readonly MAX = MAX_ROUND;

  private constructor(readonly value: number) {}

  /**
   * 検証して生成する。
   * @param n ラウンド番号
   * @returns 成功なら PracticeRoundNumber、失敗なら `OUT_OF_RANGE`
   */
  static parse(n: number): Result<PracticeRoundNumber, ValidationIssue> {
    if (!Number.isInteger(n) || n < MIN_ROUND || n > MAX_ROUND) {
      return { ok: false, error: { field: FIELD, code: 'OUT_OF_RANGE', params: { min: MIN_ROUND, max: MAX_ROUND } } };
    }
    return { ok: true, value: new PracticeRoundNumber(n) };
  }

  /**
   * 検証して生成する。
   * @throws {DomainValidationError} 1〜200の整数でないとき
   */
  static of(n: number): PracticeRoundNumber {
    const result = PracticeRoundNumber.parse(n);
    if (!result.ok) {
      throw new DomainValidationError([result.error]);
    }
    return result.value;
  }

  /** その日の最初のラウンド番号（1）。 */
  static first(): PracticeRoundNumber {
    return new PracticeRoundNumber(MIN_ROUND);
  }

  /**
   * 今日のラウンド番号の最大＋1を返す。0件なら 1。
   * @param existing 今日のラウンド番号
   * @returns 成功なら次の番号、最大（200）を超えるなら `OUT_OF_RANGE`
   */
  static next(existing: readonly PracticeRoundNumber[]): Result<PracticeRoundNumber, ValidationIssue> {
    const highest = existing.reduce((max, round) => Math.max(max, round.value), 0);
    return PracticeRoundNumber.parse(highest + 1);
  }

  /** 値が等しいか。 */
  equals(other: PracticeRoundNumber): boolean {
    return this.value === other.value;
  }

  /** 順序比較。負なら自分が前、0なら同じ、正なら後。 */
  compareTo(other: PracticeRoundNumber): number {
    return this.value - other.value;
  }
}
