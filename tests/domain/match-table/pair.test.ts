import { describe, expect, it } from 'vitest';
import { Pair } from '@/domain/match-table/pair';
import { Slot } from '@/domain/match-table/slot';
import { PlayerName } from '@/domain/names/player-name';

const YAMADA = Slot.named(PlayerName.of('山田'));
const SATO = Slot.named(PlayerName.of('佐藤'));

describe('Pair.slots', () => {
  it('slots_withTwoSlots_returnsThemInOrder', () => {
    const [first, second] = Pair.of(YAMADA, SATO).slots();
    expect(first).toBe(YAMADA);
    expect(second).toBe(SATO);
  });
});

describe('Pair.names', () => {
  it('names_withTwoNamedSlots_returnsBothInOrder', () => {
    expect(Pair.of(YAMADA, SATO).names().map((name) => name.value)).toEqual(['山田', '佐藤']);
  });

  it('names_withOneOpenSlot_skipsOpen', () => {
    expect(Pair.of(Slot.open(), SATO).names().map((name) => name.value)).toEqual(['佐藤']);
    expect(Pair.of(YAMADA, Slot.open()).names().map((name) => name.value)).toEqual(['山田']);
  });

  it('names_withBothOpen_returnsEmpty', () => {
    expect(Pair.of(Slot.open(), Slot.open()).names()).toEqual([]);
  });
});

describe('Pair.isFullyOpen', () => {
  it('isFullyOpen_withBothOpen_returnsTrue', () => {
    expect(Pair.of(Slot.open(), Slot.open()).isFullyOpen()).toBe(true);
  });

  it('isFullyOpen_withOneOpen_returnsFalse', () => {
    expect(Pair.of(Slot.open(), SATO).isFullyOpen()).toBe(false);
    expect(Pair.of(YAMADA, Slot.open()).isFullyOpen()).toBe(false);
  });

  it('isFullyOpen_withNoOpen_returnsFalse', () => {
    expect(Pair.of(YAMADA, SATO).isFullyOpen()).toBe(false);
  });
});

describe('Pair.withSlot', () => {
  it('withSlot_atIndexZero_replacesFirstOnly', () => {
    const replaced = Pair.of(YAMADA, SATO).withSlot(0, Slot.open());
    const [first, second] = replaced.slots();
    expect(first.isOpen()).toBe(true);
    expect(second).toBe(SATO);
  });

  it('withSlot_atIndexOne_replacesSecondOnly', () => {
    const replaced = Pair.of(YAMADA, SATO).withSlot(1, Slot.open());
    const [first, second] = replaced.slots();
    expect(first).toBe(YAMADA);
    expect(second.isOpen()).toBe(true);
  });

  it('withSlot_always_doesNotMutateOriginal', () => {
    const original = Pair.of(YAMADA, SATO);
    original.withSlot(0, Slot.open());
    expect(original.slots()[0]).toBe(YAMADA);
  });
});
