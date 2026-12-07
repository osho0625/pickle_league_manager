import { describe, expect, it } from 'vitest';
import { MathPairingRandom } from '@/infrastructure/admin/math-pairing-random';
const SAMPLE_COUNT = 2000;
describe('MathPairingRandom', () => {
  it('nextInt_withMaxOne_alwaysReturnsZero', () => {
    const random = new MathPairingRandom();
    for (let n = 0; n < 100; n += 1) {
      expect(random.nextInt(1)).toBe(0);
    }
  });
  it('nextInt_withRange_returnsIntegersInZeroToMaxExclusive', () => {
    const random = new MathPairingRandom();
    for (let n = 0; n < SAMPLE_COUNT; n += 1) {
      const value = random.nextInt(7);
      expect(Number.isInteger(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(7);
    }
  });
  it('nextInt_manyCalls_reachesBothEndsOfRange', () => {
    const random = new MathPairingRandom();
    const seen = new Set<number>();
    for (let n = 0; n < SAMPLE_COUNT; n += 1) {
      seen.add(random.nextInt(5));
    }
    expect([...seen].sort()).toEqual([0, 1, 2, 3, 4]);
  });
  it.each([[0], [-1], [1.5], [Number.NaN], [Number.POSITIVE_INFINITY]])('nextInt_withInvalidMax%s_throwsRangeError', (max) => {
    expect(() => new MathPairingRandom().nextInt(max)).toThrow(RangeError);
  });
  it('nextInt_errorMessage_showsGivenValue', () => {
    expect(() => new MathPairingRandom().nextInt(0)).toThrow(/指定: 0/);
  });
});
