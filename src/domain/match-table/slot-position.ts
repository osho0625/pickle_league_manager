import { DomainValidationError } from '@/domain/errors/domain-errors';

/** 1試合内の枠の位置番号（0〜3）。0・1 がペア1、2・3 がペア2。 */
export type SlotIndex = 0 | 1 | 2 | 3;

/** 1試合内の枠の位置。 */
export class SlotPosition {
  static readonly PAIR1_FIRST = new SlotPosition(0);
  static readonly PAIR1_SECOND = new SlotPosition(1);
  static readonly PAIR2_FIRST = new SlotPosition(2);
  static readonly PAIR2_SECOND = new SlotPosition(3);

  private static readonly ALL: readonly SlotPosition[] = [
    SlotPosition.PAIR1_FIRST,
    SlotPosition.PAIR1_SECOND,
    SlotPosition.PAIR2_FIRST,
    SlotPosition.PAIR2_SECOND,
  ];

  private constructor(readonly index: SlotIndex) {}

  /**
   * 0〜3 の整数から位置を得る。
   * @throws {DomainValidationError} 0〜3 の整数でないとき
   */
  static of(n: number): SlotPosition {
    const found = SlotPosition.ALL.find((position) => position.index === n);
    if (found === undefined) {
      throw new DomainValidationError([{ field: 'position', code: 'OUT_OF_RANGE', params: { min: 0, max: 3 } }]);
    }
    return found;
  }

  /** 属するペアの番号（1 または 2）。 */
  pairIndex(): 1 | 2 {
    return this.index < 2 ? 1 : 2;
  }

  /** 同じペアのもう一方の位置。 */
  partner(): SlotPosition {
    return SlotPosition.of(this.index ^ 1);
  }
}
