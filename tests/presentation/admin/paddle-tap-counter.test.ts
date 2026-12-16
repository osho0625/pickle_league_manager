import { describe, expect, it } from 'vitest';
import { PaddleTapCounter } from '@/presentation/admin/paddle-tap-counter';
// 公開側 tests/presentation/viewer/paddle-tap-counter.test.ts と同じ表（運営側の複製の振る舞い固定）。
describe('PaddleTapCounter.tap (admin)', () => {
  it('tap_tenTimesWithinFiveSeconds_returnsTrueOnTenth', () => {
    const counter = new PaddleTapCounter();
    for (let i = 0; i < 9; i += 1) {
      expect(counter.tap(1000 + i * 100)).toBe(false);
    }
    expect(counter.tap(1900)).toBe(true);
  });
  it('tap_tenthExactlyAtFiveSeconds_returnsTrue', () => {
    const counter = new PaddleTapCounter();
    for (let i = 0; i < 9; i += 1) {
      counter.tap(0);
    }
    expect(counter.tap(5000)).toBe(true);
  });
  it('tap_tenthAfterFiveSeconds_returnsFalseAndRestarts', () => {
    const counter = new PaddleTapCounter();
    for (let i = 0; i < 9; i += 1) {
      counter.tap(0);
    }
    expect(counter.tap(5001)).toBe(false);
    for (let i = 0; i < 8; i += 1) {
      expect(counter.tap(5002 + i)).toBe(false);
    }
    expect(counter.tap(5100)).toBe(true);
  });
  it('tap_afterSuccess_startsOver', () => {
    const counter = new PaddleTapCounter();
    for (let i = 0; i < 10; i += 1) {
      counter.tap(i);
    }
    for (let i = 0; i < 9; i += 1) {
      expect(counter.tap(100 + i)).toBe(false);
    }
    expect(counter.tap(200)).toBe(true);
  });
  it('tap_nineTimes_neverTrue', () => {
    const counter = new PaddleTapCounter();
    for (let i = 0; i < 9; i += 1) {
      expect(counter.tap(i)).toBe(false);
    }
  });
});
