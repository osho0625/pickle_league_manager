import type { Pair } from '@/domain/match-table/pair';
import type { Slot } from '@/domain/match-table/slot';
import type { SlotPosition } from '@/domain/match-table/slot-position';
import type { PlayerName } from '@/domain/names/player-name';
import type { CourtId } from '@/domain/schedule/court-id';
import type { RoundNumber } from '@/domain/schedule/round-number';

/** 1ラウンド・1コートの1試合（ペア1とペア2）。識別は `(round, court)`。MatchTable の内部で使う。 */
export class Match {
  private constructor(
    readonly round: RoundNumber,
    readonly court: CourtId,
    readonly pair1: Pair,
    readonly pair2: Pair,
  ) {}

  /** ラウンド・コート・2ペアから生成する。 */
  static of(round: RoundNumber, court: CourtId, pair1: Pair, pair2: Pair): Match {
    return new Match(round, court, pair1, pair2);
  }

  /** 指定した位置の枠を返す。 */
  slotAt(position: SlotPosition): Slot {
    const pair = position.pairIndex() === 1 ? this.pair1 : this.pair2;
    return pair.slots()[position.index % 2];
  }

  /** 指定した位置の枠を差し替えた新しい試合を返す。 */
  withSlot(position: SlotPosition, slot: Slot): Match {
    const indexInPair = position.index % 2 === 0 ? 0 : 1;
    if (position.pairIndex() === 1) {
      return new Match(this.round, this.court, this.pair1.withSlot(indexInPair, slot), this.pair2);
    }
    return new Match(this.round, this.court, this.pair1, this.pair2.withSlot(indexInPair, slot));
  }

  /** 名前あり枠の名前を重複を除いて返す。 */
  participants(): PlayerName[] {
    const unique = new Map<string, PlayerName>();
    for (const name of [...this.pair1.names(), ...this.pair2.names()]) {
      unique.set(name.key, name);
    }
    return [...unique.values()];
  }

  /** 名前あり枠にその名前があるか。 */
  includes(name: PlayerName): boolean {
    return this.participants().some((participant) => participant.equals(name));
  }
}
