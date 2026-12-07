import type { PairingRandom } from '@/domain/practice/pairing-random';
/**
 * `PairingRandom` の実装。`Math.random` を使う（ドメイン層は `Math.random` を読めないため、インフラ層に置く）。
 * 試験では種つきの `SeededPairingRandom` を使う。
 */
export class MathPairingRandom implements PairingRandom {
  /**
   * 0以上 `maxExclusive` 未満の整数を返す。
   * @param maxExclusive 上限（含まない。1以上の整数）
   * @throws {RangeError} 1以上の整数でないとき
   */
  nextInt(maxExclusive: number): number {
    if (!Number.isInteger(maxExclusive) || maxExclusive < 1) {
      throw new RangeError(`上限は1以上の整数で指定してください（指定: ${String(maxExclusive)}）`);
    }
    return Math.floor(Math.random() * maxExclusive);
  }
}
