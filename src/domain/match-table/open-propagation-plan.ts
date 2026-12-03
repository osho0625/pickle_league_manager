import type { MatchTable } from '@/domain/match-table/match-table';
import { SlotPosition } from '@/domain/match-table/slot-position';
import { SlotRef } from '@/domain/match-table/slot-ref';
import type { PlayerName } from '@/domain/names/player-name';
import type { RoundNumber } from '@/domain/schedule/round-number';

/** 走査する枠の位置の順（ペア1の1人目→2人目→ペア2の1人目→2人目）。 */
const POSITIONS: readonly SlotPosition[] = [
  SlotPosition.PAIR1_FIRST,
  SlotPosition.PAIR1_SECOND,
  SlotPosition.PAIR2_FIRST,
  SlotPosition.PAIR2_SECOND,
];

/**
 * OPEN 化の計画（値オブジェクト）。起点の枠の名前を、起点のラウンド以降のすべての同名の枠で OPEN にするとき、
 * どの枠が OPEN になるかを求める。確認・通知の件数・試験の期待値に使う。保存と結果の正は DB の RPC の戻り値。
 */
export class OpenPropagationPlan {
  private constructor(
    /** 起点の枠の名前。起点が OPEN なら null（何も起きない計画）。 */
    readonly originalName: PlayerName | null,
    /** OPEN になる枠（ラウンド・コート・位置の昇順。起点を含む）。変更なしのときは空。 */
    readonly slots: readonly SlotRef[],
    /** 欠席の開始ラウンドの目安（起点のラウンド）。確定値は RPC 成功後に再取得した名簿の欠席者を使う。変更なしのときは null。 */
    readonly absentFromRound: RoundNumber | null,
  ) {}

  /**
   * 試合表と起点の枠から計画を作る。
   * 起点のラウンド以降で、起点と同じ名前が入っている枠をすべて集める。別の名前に置き換え済みの枠・OPEN の枠は含めない。
   * @param table 試合表
   * @param origin 起点の枠
   * @throws {SlotNotFoundError} 起点の枠が無いとき
   */
  static of(table: MatchTable, origin: SlotRef): OpenPropagationPlan {
    const originalName = table.slotAt(origin).name();
    if (originalName === null) {
      return new OpenPropagationPlan(null, [], null);
    }
    const slots = table.matches
      .filter((match) => match.round.value >= origin.round.value)
      .flatMap((match) =>
        POSITIONS.filter((position) => match.slotAt(position).name()?.equals(originalName) === true).map((position) =>
          SlotRef.of(match.round, match.court, position),
        ),
      );
    return new OpenPropagationPlan(originalName, slots, origin.round);
  }

  /** 変更がない計画（起点がすでに OPEN）か。 */
  isNoChange(): boolean {
    return this.originalName === null;
  }

  /** OPEN になる枠の数。 */
  slotCount(): number {
    return this.slots.length;
  }

  /** 影響を受けるラウンドの数（枠のあるラウンドの種類数）。 */
  roundsAffected(): number {
    return new Set(this.slots.map((slot) => slot.round.value)).size;
  }
}
