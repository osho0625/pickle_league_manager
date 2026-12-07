import type { PairingRandom } from '@/domain/practice/pairing-random';

/**
 * 種つきの `PairingRandom`（試験用の実クラス）。同じ種なら同じ列を返す（mulberry32）。
 * ペア決めの試験を再現できるようにするため、`Math.random` の代わりに使う。
 */
export class SeededPairingRandom implements PairingRandom {
  private state: number;

  /** @param seed 乱数列の種（整数。違う種は違う列になる） */
  constructor(seed: number) {
    this.state = seed >>> 0;
  }

  /**
   * 0以上 `maxExclusive` 未満の整数を返す。
   * @param maxExclusive 上限（含まない。1以上の整数）
   * @throws {RangeError} 1以上の整数でないとき
   */
  nextInt(maxExclusive: number): number {
    if (!Number.isInteger(maxExclusive) || maxExclusive < 1) {
      throw new RangeError(`maxExclusive は1以上の整数にしてください: ${maxExclusive}`);
    }
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    const unit = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    return Math.floor(unit * maxExclusive);
  }
}