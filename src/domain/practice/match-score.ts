import { DomainValidationError } from '@/domain/errors/domain-errors';

const MIN_SCORE = 0;
const MAX_SCORE = 99;

/** 勝者の判定結果。未記録は null。 */
export type MatchWinner = 'A' | 'B' | 'DRAW' | null;

/** 1ペアの点数（0〜99の整数）。 */
export class ScoreValue {
  private constructor(readonly value: number) {}

  /**
   * 検証して生成する。
   * @param n 点数
   * @throws {DomainValidationError} 0〜99の整数でないとき
   */
  static of(n: number): ScoreValue {
    if (!Number.isInteger(n) || n < MIN_SCORE || n > MAX_SCORE) {
      throw new DomainValidationError([
        { field: 'score', code: 'OUT_OF_RANGE', params: { min: MIN_SCORE, max: MAX_SCORE } },
      ]);
    }
    return new ScoreValue(n);
  }

  /**
   * 範囲外の整数を端へ丸めて生成する（AC-095）。
   * @param n 点数（整数。範囲外は 0 か 99 へ丸める）
   * @throws {DomainValidationError} 整数でないとき
   */
  static clamp(n: number): ScoreValue {
    if (!Number.isInteger(n)) {
      throw new DomainValidationError([{ field: 'score', code: 'OUT_OF_RANGE', params: { min: MIN_SCORE, max: MAX_SCORE } }]);
    }
    return new ScoreValue(Math.min(MAX_SCORE, Math.max(MIN_SCORE, n)));
  }
}

/** 1試合の点数。ペアAとペアBそれぞれ未入力（null）または点数を持つ。 */
export class MatchScore {
  private constructor(
    readonly a: ScoreValue | null,
    readonly b: ScoreValue | null,
  ) {}

  /** 両ペアとも未入力の点数。 */
  static empty(): MatchScore {
    return new MatchScore(null, null);
  }

  /**
   * 点数から生成する。
   * @param a ペアAの点数（未入力は null）
   * @param b ペアBの点数（未入力は null）
   * @throws {DomainValidationError} 点数が0〜99の整数でないとき
   */
  static of(a: number | null, b: number | null): MatchScore {
    return new MatchScore(a === null ? null : ScoreValue.of(a), b === null ? null : ScoreValue.of(b));
  }

  /**
   * 片側の点数を増減する。未入力の側は0を基準にし、0〜99に丸める。もう片方は変えない（AC-093〜095）。
   * @param side 変える側
   * @param delta 増減する量（整数）
   * @returns 新しい点数（元は変わらない）
   */
  step(side: 'A' | 'B', delta: number): MatchScore {
    const current = side === 'A' ? this.a : this.b;
    const next = ScoreValue.clamp((current?.value ?? 0) + delta);
    return side === 'A' ? new MatchScore(next, this.b) : new MatchScore(this.a, next);
  }

  /** 両方の点数が入っているか（AC-045）。 */
  isRecorded(): boolean {
    return this.a !== null && this.b !== null;
  }

  /** どちらかの点数が入っているか（点数を消す判定に使う。AC-091・092）。 */
  hasAny(): boolean {
    return this.a !== null || this.b !== null;
  }

  /** 勝者。未記録は null、同点は `DRAW`（AC-042・096）。 */
  winner(): MatchWinner {
    if (this.a === null || this.b === null) {
      return null;
    }
    if (this.a.value === this.b.value) {
      return 'DRAW';
    }
    return this.a.value > this.b.value ? 'A' : 'B';
  }
}