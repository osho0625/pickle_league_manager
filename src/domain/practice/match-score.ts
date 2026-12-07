import { DomainValidationError } from '@/domain/errors/domain-errors';

const MIN_SCORE = 0;
const MAX_SCORE = 30;

/** 1ペアの点数（0〜30の整数。半入力・丸めは持たない。結果の組は `MatchResult`）。 */
export class ScoreValue {
  /** 点数の下限。 */
  static readonly MIN = MIN_SCORE;
  /** 点数の上限。 */
  static readonly MAX = MAX_SCORE;

  private constructor(readonly value: number) {}

  /**
   * 検証して生成する。
   * @param n 点数
   * @throws {DomainValidationError} 0〜30の整数でないとき
   */
  static of(n: number): ScoreValue {
    if (!Number.isInteger(n) || n < MIN_SCORE || n > MAX_SCORE) {
      throw new DomainValidationError([
        { field: 'score', code: 'OUT_OF_RANGE', params: { min: MIN_SCORE, max: MAX_SCORE } },
      ]);
    }
    return new ScoreValue(n);
  }
}