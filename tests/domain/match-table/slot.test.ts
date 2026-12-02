import { describe, expect, it } from 'vitest';
import { Slot } from '@/domain/match-table/slot';
import { PlayerName } from '@/domain/names/player-name';

describe('Slot.named', () => {
  it('named_withPlayerName_isNotOpenAndKeepsName', () => {
    const player = PlayerName.of('山田');
    const slot = Slot.named(player);
    expect(slot.isOpen()).toBe(false);
    expect(slot.name()).toBe(player);
  });
});

describe('Slot.open', () => {
  it('open_always_isOpenWithoutName', () => {
    const slot = Slot.open();
    expect(slot.isOpen()).toBe(true);
    expect(slot.name()).toBeNull();
  });
});

describe('Slot.equals', () => {
  it('equals_withTwoOpenSlots_returnsTrue', () => {
    expect(Slot.open().equals(Slot.open())).toBe(true);
  });

  it('equals_withSameName_returnsTrue', () => {
    expect(Slot.named(PlayerName.of('山田')).equals(Slot.named(PlayerName.of('山田')))).toBe(true);
  });

  it('equals_withDifferentNames_returnsFalse', () => {
    expect(Slot.named(PlayerName.of('山田')).equals(Slot.named(PlayerName.of('佐藤')))).toBe(false);
  });

  it('equals_withNamedAndOpen_returnsFalseInBothDirections', () => {
    const named = Slot.named(PlayerName.of('山田'));
    expect(named.equals(Slot.open())).toBe(false);
    expect(Slot.open().equals(named)).toBe(false);
  });
});
