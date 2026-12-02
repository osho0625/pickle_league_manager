import type { PlayerName } from '@/domain/names/player-name';

/** 試合の1枠。名前あり（Named）か OPEN（Open）のどちらか一方。編集の単位。 */
export class Slot {
  private constructor(private readonly occupant: PlayerName | null) {}

  /** 名前あり枠を作る。 */
  static named(name: PlayerName): Slot {
    return new Slot(name);
  }

  /** OPEN枠を作る。 */
  static open(): Slot {
    return new Slot(null);
  }

  /** OPEN枠か。 */
  isOpen(): boolean {
    return this.occupant === null;
  }

  /** 名前。OPEN枠なら null。 */
  name(): PlayerName | null {
    return this.occupant;
  }

  /** 同じ内容（ともにOPEN、または同じ名前）か。 */
  equals(other: Slot): boolean {
    if (this.occupant === null || other.occupant === null) {
      return this.occupant === other.occupant;
    }
    return this.occupant.equals(other.occupant);
  }
}
