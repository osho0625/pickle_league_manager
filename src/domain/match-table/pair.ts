import type { PlayerName } from '@/domain/names/player-name';
import type { Slot } from '@/domain/match-table/slot';

/** 2枠からなるペア。片方だけOPENも許容する。 */
export class Pair {
  private constructor(
    private readonly first: Slot,
    private readonly second: Slot,
  ) {}

  /** 2枠から生成する。 */
  static of(first: Slot, second: Slot): Pair {
    return new Pair(first, second);
  }

  /** 2枠を順に返す。 */
  slots(): [Slot, Slot] {
    return [this.first, this.second];
  }

  /** 名前あり枠の名前を順に返す（OPEN枠は含めない）。 */
  names(): PlayerName[] {
    return this.slots().flatMap((slot) => {
      const name = slot.name();
      return name === null ? [] : [name];
    });
  }

  /** 2枠ともOPENか。 */
  isFullyOpen(): boolean {
    return this.first.isOpen() && this.second.isOpen();
  }

  /** 指定の枠を差し替えた新しいペアを返す。 */
  withSlot(index: 0 | 1, slot: Slot): Pair {
    return index === 0 ? new Pair(slot, this.second) : new Pair(this.first, slot);
  }
}
