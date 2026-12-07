import { describe, expect, it } from 'vitest';
import { DrumRollModel } from '@/presentation/admin/drum-roll-model';

describe('DrumRollModel', () => {
  it.each([
    [-1, 0],
    [0, 0],
    [15.4, 15],
    [30, 30],
    [31, 30],
    [Number.NaN, 0],
  ])('clamp(%s) は %s', (input, expected) => {
    expect(DrumRollModel.clamp(input)).toBe(expected);
  });

  it('fromOffset・snapOffset は往復できる', () => {
    expect(DrumRollModel.fromOffset(100, 48)).toBe(2);
    expect(DrumRollModel.fromOffset(-500, 48)).toBe(0);
    expect(DrumRollModel.fromOffset(9999, 48)).toBe(30);
    expect(DrumRollModel.snapOffset(3, 48)).toBe(144);
    expect(DrumRollModel.snapOffset(99, 48)).toBe(30 * 48);
  });

  it('stepBy は端で止まる', () => {
    expect(DrumRollModel.stepBy(29, 5)).toBe(30);
    expect(DrumRollModel.stepBy(2, -5)).toBe(0);
    expect(DrumRollModel.stepBy(10, 1)).toBe(11);
  });

  it('settle は速度×180ms 先の値（範囲内）', () => {
    expect(DrumRollModel.settle(0, 1, 48)).toBe(4);
    expect(DrumRollModel.settle(0, -1, 48)).toBe(0);
    expect(DrumRollModel.settle(1400, 5, 48)).toBe(30);
  });

  it('keyToValue は矢印・PageUp/Down・Home/End に応え、数字キーは null', () => {
    expect(DrumRollModel.keyToValue('ArrowUp', 5)).toBe(6);
    expect(DrumRollModel.keyToValue('ArrowDown', 0)).toBe(0);
    expect(DrumRollModel.keyToValue('PageUp', 28)).toBe(30);
    expect(DrumRollModel.keyToValue('PageDown', 7)).toBe(2);
    expect(DrumRollModel.keyToValue('Home', 9)).toBe(0);
    expect(DrumRollModel.keyToValue('End', 9)).toBe(30);
    expect(DrumRollModel.keyToValue('5', 9)).toBeNull();
  });
});
