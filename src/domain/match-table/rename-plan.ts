import { Roster } from '@/domain/event/roster';
import type { MatchTable } from '@/domain/match-table/match-table';
import type { SlotRef } from '@/domain/match-table/slot-ref';
import type { PlayerName } from '@/domain/names/player-name';
import type { RoundNumber } from '@/domain/schedule/round-number';

/** 名前変更の範囲。この枠だけ／このラウンド以降の同名の枠／すべてのラウンドの同名の枠（ゲートウェイの引数・RPC の `p_scope` と同じ文字列）。 */
export type RenameScope = 'SLOT' | 'FROM_ROUND' | 'ALL';

/** 名前変更を保存しない理由。重複・欠席は該当するラウンド（昇順）を持つ。 */
export type RenameRejection =
  | { readonly kind: 'NAME_ALREADY_IN_ROUND'; readonly name: PlayerName; readonly rounds: readonly RoundNumber[] }
  | { readonly kind: 'NAME_ABSENT_IN_ROUND'; readonly name: PlayerName; readonly rounds: readonly RoundNumber[] }
  | { readonly kind: 'ROSTER_FULL' };

/** 範囲選択の件数（起点の枠を含む）。N＝起点のラウンド以降、M＝すべて。 */
export interface RenameScopeCounts {
  readonly fromRoundCount: number;
  readonly allCount: number;
}

/**
 * 名前変更の計画（値オブジェクト）。起点の枠・新しい名前・範囲から、変更される枠・名簿の追加と除外・欠席の記録・拒否の理由を求める。
 * 画面の確認（件数）・サービスの事前拒否・試験の期待値に使う。規則は DB の RPC（admin_rename_member）と同一で、
 * 保存と結果の正は RPC の戻り値（他の端末が先に変更した場合は DB の判定が正）。
 */
export class RenamePlan {
  private constructor(
    /** 起点の枠の旧名。起点が OPEN なら null。 */
    readonly originalName: PlayerName | null,
    /** 有効な範囲。旧名が無い（起点が OPEN）なら、指定に関わらず `SLOT`。 */
    readonly scope: RenameScope,
    /** 変更される枠（ラウンド・コート・位置の昇順。起点を含む）。変更なしのときは空。拒否のときは参考値で保存しない。 */
    readonly slots: readonly SlotRef[],
    /** 新しい名前を名簿の末尾へ追加するか。 */
    readonly rosterAdds: boolean,
    /** 旧名を名簿から外すか（`ALL` で旧名が名簿にあるとき）。 */
    readonly rosterRemovesOriginal: boolean,
    /** 旧名の欠席を記録するか（`FROM_ROUND` で旧名が名簿にあるとき）。 */
    readonly recordsAbsence: boolean,
    /** 欠席の開始ラウンドの目安（起点のラウンド）。記録しないときは null。 */
    readonly absentFromRound: RoundNumber | null,
    /** 保存しない理由。保存できるときは null。 */
    readonly rejection: RenameRejection | null,
  ) {}

  /**
   * 範囲選択の件数を数える。
   * @param table 試合表
   * @param origin 起点の枠
   * @returns 起点が OPEN なら null
   * @throws {SlotNotFoundError} 起点の枠が無いとき
   */
  static countsOf(table: MatchTable, origin: SlotRef): RenameScopeCounts | null {
    const originalName = table.slotAt(origin).name();
    if (originalName === null) {
      return null;
    }
    const refs = table.slotRefsOf(originalName);
    return { fromRoundCount: refs.filter((ref) => ref.round.value >= origin.round.value).length, allCount: refs.length };
  }

  /**
   * 試合表・名簿・起点・新しい名前・範囲から計画を作る。
   * 拒否は `FROM_ROUND`・`ALL` の重複と欠席、および名簿の上限（`SLOT` でも判定）。`SLOT` の重複・欠席は警告のみで保存できる。
   * 名簿が空のときは、追加・除外・欠席の記録をしない（空の名簿は「未登録」の扱い）。
   * @param table 試合表
   * @param roster 名簿
   * @param origin 起点の枠
   * @param newName 新しい名前
   * @param scope 範囲
   * @throws {SlotNotFoundError} 起点の枠が無いとき
   */
  static of(table: MatchTable, roster: Roster, origin: SlotRef, newName: PlayerName, scope: RenameScope): RenamePlan {
    const originalName = table.slotAt(origin).name();
    if (originalName?.equals(newName) === true) {
      return new RenamePlan(originalName, scope, [], false, false, false, null, null);
    }
    const effective: RenameScope = originalName === null ? 'SLOT' : scope;
    const slots = RenamePlan.slotsToChange(table, origin, originalName, effective);
    const rounds = RenamePlan.roundsOf(slots);
    const rosterKnown = !roster.isEmpty();
    const oldInRoster = rosterKnown && originalName !== null && roster.contains(originalName);
    const rosterAdds = rosterKnown && !roster.contains(newName);
    const rosterRemovesOriginal = effective === 'ALL' && oldInRoster;
    const recordsAbsence = effective === 'FROM_ROUND' && oldInRoster;
    const rejection =
      (effective === 'SLOT' ? null : RenamePlan.collisionOf(table, roster, slots, rounds, newName)) ??
      RenamePlan.fullnessOf(roster, rosterAdds, rosterRemovesOriginal);
    return new RenamePlan(
      originalName,
      effective,
      slots,
      rosterAdds,
      rosterRemovesOriginal,
      recordsAbsence,
      recordsAbsence ? origin.round : null,
      rejection,
    );
  }

  /** 起点の旧名が新しい名前と同じ（変更なし）か。 */
  isNoChange(): boolean {
    return this.slots.length === 0;
  }

  private static slotsToChange(table: MatchTable, origin: SlotRef, originalName: PlayerName | null, scope: RenameScope): SlotRef[] {
    if (originalName === null || scope === 'SLOT') {
      return [origin];
    }
    const refs = table.slotRefsOf(originalName);
    return scope === 'ALL' ? refs : refs.filter((ref) => ref.round.value >= origin.round.value);
  }

  /** 枠のあるラウンド（重複なし・昇順）。 */
  private static roundsOf(slots: readonly SlotRef[]): RoundNumber[] {
    const byValue = new Map<number, RoundNumber>();
    for (const slot of slots) {
      byValue.set(slot.round.value, slot.round);
    }
    return [...byValue.values()].sort((a, b) => a.compareTo(b));
  }

  /** 新しい名前が、対象のラウンドの変更しない枠にいる（重複）か、対象のラウンドで欠席（欠席）なら拒否の理由を返す。 */
  private static collisionOf(
    table: MatchTable,
    roster: Roster,
    slots: readonly SlotRef[],
    rounds: readonly RoundNumber[],
    newName: PlayerName,
  ): RenameRejection | null {
    const duplicated = rounds.filter((round) =>
      table.slotRefsOf(newName).some((ref) => ref.round.equals(round) && !slots.some((slot) => slot.equals(ref))),
    );
    if (duplicated.length > 0) {
      return { kind: 'NAME_ALREADY_IN_ROUND', name: newName, rounds: duplicated };
    }
    const absentFrom = roster.absentFromRoundOf(newName);
    const absent = absentFrom === null ? [] : rounds.filter((round) => round.value >= absentFrom.value);
    return absent.length > 0 ? { kind: 'NAME_ABSENT_IN_ROUND', name: newName, rounds: absent } : null;
  }

  /** 除外後の人数＋追加の人数が上限を超えるなら拒否の理由を返す。名簿が空のときは追加しないため超えない。 */
  private static fullnessOf(roster: Roster, rosterAdds: boolean, rosterRemovesOriginal: boolean): RenameRejection | null {
    const size = roster.size() - (rosterRemovesOriginal ? 1 : 0) + (rosterAdds ? 1 : 0);
    return size > Roster.MAX_MEMBERS ? { kind: 'ROSTER_FULL' } : null;
  }
}
