/**
 * ペア決めが使う乱数の入口。ドメイン層は `Math.random` を読まないため、実装は外から渡す
 * （運営のインフラ層は `MathPairingRandom`、試験は種つきの実クラス）。
 */
export interface PairingRandom {
  /**
   * 0以上 `maxExclusive` 未満の整数を返す。
   * @param maxExclusive 上限（含まない。1以上の整数）
   */
  nextInt(maxExclusive: number): number;
}