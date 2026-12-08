import type { PracticeResult } from '@/domain/practice/practice-error';

const MIN_SCORE = 0;
const MAX_SCORE = 30;

/** 勝者の判定結果。結果なしは null。 */
export type MatchResultWinner = 'A' | 'B' | 'DRAW' | null;

/** 点数が 0〜30 の整数か。 */
function isValidScore(n: number): boolean {
  return Number.isInteger(n) && n >= MIN_SCORE && n <= MAX_SCORE;
}

/** 1試合の結果。結果なし（`None`）か、両ペアが 0〜30 の整数を持つ（`Scored`）かのどちらか。片側だけの結果は持たない。 */
export class MatchResult {
  /** 点数の下限。 */
  static readonly MIN = MIN_SCORE;
  /** 点数の上限。 */
  static readonly MAX = MAX_SCORE;

  private constructor(
    private readonly scores: { readonly a: number; readonly b: number } | null,
  ) {}

  /** 結果なし。 */
  static none(): MatchResult {
    return new MatchResult(null);
  }

  /**
   * 両ペアの点数から結果を作る。
   * @param a ペアAの点数
   * @param b ペアBの点数
   * @returns 成功なら結果あり、どちらかが 0〜30 の整数でなければ `RESULT_OUT_OF_RANGE`
   */
  static scored(a: number, b: number): PracticeResult<MatchResult> {
    if (!isValidScore(a) || !isValidScore(b)) {
      return { ok: false, error: { code: 'RESULT_OUT_OF_RANGE', params: { min: MIN_SCORE, max: MAX_SCORE } } };
    }
    return { ok: true, value: new MatchResult({ a, b }) };
  }

  /**
   * ドラムロールの2つの値から結果を作る。どちらも null なら結果なし。
   * 片方でも動かしていれば、動かしていない側を 0 として結果ありにする。
   * @param first ペアAの値（未操作は null）
   * @param second ペアBの値（未操作は null）
   * @returns 成功なら結果、範囲外の値があれば `RESULT_OUT_OF_RANGE`
   */
  static fromDrum(first: number | null, second: number | null): PracticeResult<MatchResult> {
    if (first === null && second === null) {
      return { ok: true, value: MatchResult.none() };
    }
    return MatchResult.scored(first ?? 0, second ?? 0);
  }

  /** 結果ありか。 */
  isScored(): boolean {
    return this.scores !== null;
  }

  /** ペアAの点数。結果なしは null。 */
  get a(): number | null {
    return this.scores === null ? null : this.scores.a;
  }

  /** ペアBの点数。結果なしは null。 */
  get b(): number | null {
    return this.scores === null ? null : this.scores.b;
  }

  /** 勝者。結果なしは null、同点（0対0を含む）は `DRAW`。 */
  winner(): MatchResultWinner {
    if (this.scores === null) {
      return null;
    }
    if (this.scores.a === this.scores.b) {
      return 'DRAW';
    }
    return this.scores.a > this.scores.b ? 'A' : 'B';
  }

  /** 結果を消した（結果なしの）ものを返す。 */
  clear(): MatchResult {
    return MatchResult.none();
  }

  /** 結果が等しいか。 */
  equals(other: MatchResult): boolean {
    return this.a === other.a && this.b === other.b;
  }
}