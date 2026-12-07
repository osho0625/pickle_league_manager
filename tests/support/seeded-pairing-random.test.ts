import { describe, expect, it } from 'vitest';
import { SeededPairingRandom } from './seeded-pairing-random';

/** 乱数を n 個取り出す。 */
function take(random: SeededPairingRandom, n: number, max: number): number[] {
  return Array.from({ length: n }, () => random.nextInt(max));
}

describe('SeededPairingRandom.nextInt', () => {
  it('nextInt_withSameSeed_returnsSameSequence', () => {
    expect(take(new SeededPairingRandom(42), 50, 1000)).toEqual(take(new SeededPairingRandom(42), 50, 1000));
  });

  it('nextInt_withDifferentSeed_returnsDifferentSequence', () => {
    expect(take(new SeededPairingRandom(1), 50, 1000)).not.toEqual(take(new SeededPairingRandom(2), 50, 1000));
  });

  it('nextInt_alwaysStaysWithinZeroToMaxExclusive', () => {
    const random = new SeededPairingRandom(7);
    for (const max of [1, 2, 3, 10, 100]) {
      for (let i = 0; i < 500; i += 1) {
        const value = random.nextInt(max);
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThan(max);
        expect(Number.isInteger(value)).toBe(true);
      }
    }
  });

  it('nextInt_withMaxOne_alwaysReturnsZero', () => {
    const random = new SeededPairingRandom(3);
    expect(take(random, 20, 1).every((value) => value === 0)).toBe(true);
  });

  it('nextInt_coversEveryValueOfSmallRange', () => {
    const seen = new Set(take(new SeededPairingRandom(11), 300, 4));
    expect([...seen].sort()).toEqual([0, 1, 2, 3]);
  });

  it.each([0, -1, 1.5, Number.NaN])('nextInt_withInvalidMax%s_throwsRangeError', (max) => {
    expect(() => new SeededPairingRandom(1).nextInt(max)).toThrow(RangeError);
  });
});