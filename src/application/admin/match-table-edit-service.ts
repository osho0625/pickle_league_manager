import { AdminOperationError, fromDomainError } from '@/application/admin/admin-operation-error';
import type { AuthorizedCommandExecutor } from '@/application/admin/authorized-command-executor';
import type {
  AdminCommandGateway,
  RenameMemberOutcome,
  RestoreRenameRequest,
} from '@/application/admin/ports/admin-command-gateway';
import { RestoreOpenSlotsOperation } from '@/application/admin/undo/restore-open-slots-operation';
import { RestoreRenameOperation } from '@/application/admin/undo/restore-rename-operation';
import type { UndoRegistry } from '@/application/admin/undo/undo-registry';
import type { EventSnapshot } from '@/domain/event/event-snapshot';
import type { Roster } from '@/domain/event/roster';
import type { MatchTable } from '@/domain/match-table/match-table';
import { OpenPropagationPlan } from '@/domain/match-table/open-propagation-plan';
import { RenamePlan, type RenameRejection, type RenameScope } from '@/domain/match-table/rename-plan';
import type { SlotRef } from '@/domain/match-table/slot-ref';
import type { EventId } from '@/domain/names/event-id';
import { PlayerName } from '@/domain/names/player-name';
import type { RoundNumber } from '@/domain/schedule/round-number';
import type { Logger } from '@/shared/logger';

/**
 * 編集で保存は成功したが注意が必要な点。NOT_IN_ROSTER=名簿に無い名前、ABSENT_PLAYER=そのラウンドで欠席として記録されている名前、
 * DUPLICATE_IN_ROUND=同じラウンドに同じ名前が複数ある。
 */
export type EditWarning = 'NOT_IN_ROSTER' | 'ABSENT_PLAYER' | 'DUPLICATE_IN_ROUND';

/** 枠の編集の結果。 */
export interface EditOutcome {
  readonly warnings: readonly EditWarning[];
  /** 取り消し（5秒）を登録した。 */
  readonly undoAvailable: boolean;
  /** OPEN化で実際にOPENになった枠の数（OPEN化以外の操作と、変更なしのときは0）。 */
  readonly openedSlotCount: number;
  /** 名前変更で実際に名前が変わった枠の数（名前変更以外の操作と、変更なしのときは0）。 */
  readonly renamedSlotCount: number;
  /** 名前変更で新しい名前を名簿に加えた。 */
  readonly rosterAdded: boolean;
  /** 名前変更で旧名を名簿から外した。 */
  readonly rosterRemoved: boolean;
  /** 名前変更で旧名の欠席を記録した。 */
  readonly absenceRecorded: boolean;
}

/** 名前変更の保存の前に、範囲の選択が要るかの判断（DLG-9 を出すか）。 */
export type RenameDecision =
  | { readonly kind: 'unchanged' }
  | { readonly kind: 'direct' }
  | { readonly kind: 'choose'; readonly originalName: string; readonly newName: string; readonly fromRoundCount: number; readonly allCount: number };

/** 編集結果（警告なし・取り消しなし・変更なし）。 */
const NO_CHANGE: EditOutcome = {
  warnings: [],
  undoAvailable: false,
  openedSlotCount: 0,
  renamedSlotCount: 0,
  rosterAdded: false,
  rosterRemoved: false,
  absenceRecorded: false,
};

/** そのラウンドに、同じ名前が2か所以上あるか（同じ試合内の2枠も数える）。 */
function appearsTwiceInRound(table: MatchTable, ref: SlotRef, name: PlayerName): boolean {
  const names = table.matchesOf(ref.round).flatMap((match) => [...match.pair1.names(), ...match.pair2.names()]);
  return names.filter((candidate) => candidate.equals(name)).length > 1;
}

/** 名前変更の拒否を、サーバーの拒否と同じ形の運営操作の例外（Conflict・同じコード・名前とラウンド）にする。 */
function rejectionError(rejection: RenameRejection): AdminOperationError {
  if (rejection.kind === 'ROSTER_FULL') {
    return new AdminOperationError('Conflict', { code: 'ROSTER_FULL' });
  }
  const conflict = { name: rejection.name.value, rounds: rejection.rounds.map((round) => round.value) };
  return new AdminOperationError('Conflict', { code: rejection.kind, conflict });
}

/** 名前変更の結果から取り消しの依頼を作る（旧名があるときだけ）。 */
function restoreRequestOf(outcome: RenameMemberOutcome, oldName: PlayerName): RestoreRenameRequest {
  return {
    oldName,
    newName: outcome.newName,
    slots: outcome.slots,
    scope: outcome.scope,
    previousAbsentFromRound: outcome.previousAbsentFromRound,
    rosterAdded: outcome.rosterAdded,
    rosterRemovedIndex: outcome.rosterRemovedIndex,
  };
}

/**
 * 名前変更後の試合表について、保存は成功するが注意が必要な点を調べる（純粋）。
 * 名簿が空のときは名簿の照合を行わない（未登録として扱う）。警告の順序は NOT_IN_ROSTER・ABSENT_PLAYER・DUPLICATE_IN_ROUND。
 * @param renamed 名前変更後の試合表
 * @param roster 名簿
 * @param ref 変更した枠
 * @param name 変更後の名前
 */
export function findRenameWarnings(renamed: MatchTable, roster: Roster, ref: SlotRef, name: PlayerName): EditWarning[] {
  const warnings: EditWarning[] = [];
  if (!roster.isEmpty() && !roster.contains(name)) {
    warnings.push('NOT_IN_ROSTER');
  }
  if (roster.isAbsentAt(name, ref.round)) {
    warnings.push('ABSENT_PLAYER');
  }
  if (appearsTwiceInRound(renamed, ref, name)) {
    warnings.push('DUPLICATE_IN_ROUND');
  }
  return warnings;
}

/** 枠の名前変更・OPEN化・休憩者割当（UC-020〜022）。書き込みは1操作=1RPC。 */
export class MatchTableEditService {
  /**
   * @param gateway 運営操作のゲートウェイ
   * @param executor トークン付き実行器
   * @param undo 取り消しの登録先
   * @param logger ロガー
   * @param now 時計（Undoの期限の起点）。既定は現在時刻
   */
  constructor(
    private readonly gateway: AdminCommandGateway,
    private readonly executor: AuthorizedCommandExecutor,
    private readonly undo: UndoRegistry,
    private readonly logger: Logger,
    private readonly now: () => Date = () => new Date(),
  ) {}

  /**
   * 名前変更の保存の前に、範囲の選択（DLG-9）が要るかを決める（RPCを出さない問い合わせ）。
   * 新しい名前＝旧名なら `unchanged`、旧名の枠が全体で1つ（または起点が OPEN）なら `direct`、旧名の枠が2つ以上なら `choose`。
   * @param snapshot 編集対象イベントの現在のスナップショット
   * @param ref 対象の枠
   * @param rawName 入力された名前
   * @throws {AdminOperationError} 名前が不正（Validation）、試合表・枠が存在しない（Conflict）
   */
  planRename(snapshot: EventSnapshot, ref: SlotRef, rawName: string): RenameDecision {
    const name = this.parseName(rawName);
    const table = this.requireTable(snapshot);
    const original = this.guard(() => table.slotAt(ref)).name();
    if (original?.equals(name) === true) {
      return { kind: 'unchanged' };
    }
    const counts = RenamePlan.countsOf(table, ref);
    if (original === null || counts === null || counts.allCount < 2) {
      return { kind: 'direct' };
    }
    return { kind: 'choose', originalName: original.value, newName: name.value, ...counts };
  }

  /**
   * 枠の名前を範囲を指定して変更する（枠・名簿・欠席の記録を1回の保存で）。変更したときは取り消し（5秒）を登録する。
   * 変更なしは保存しない。重複・欠席・名簿の上限で拒否するときは保存せず Conflict（サーバーの拒否と同じコード）。
   * 名簿外の名前・欠席者・同一ラウンド内の同名重複（この枠だけのとき）は警告として返す（保存は成功する）。
   * @param snapshot 編集対象イベントの現在のスナップショット
   * @param ref 対象の枠（起点）
   * @param rawName 入力された名前
   * @param scope 範囲（既定はこの枠だけ）
   * @param onUndoSkipped 取り消しで、他の操作で変わっていて戻せなかった枠・名簿があったときに件数で呼ぶ
   * @throws {AdminOperationError} 名前が不正（Validation）、枠が存在しない・拒否（Conflict）、保存失敗
   */
  async renameSlot(
    snapshot: EventSnapshot,
    ref: SlotRef,
    rawName: string,
    scope: RenameScope = 'SLOT',
    onUndoSkipped?: (skippedCount: number) => void,
  ): Promise<EditOutcome> {
    const name = this.parseName(rawName);
    const table = this.requireTable(snapshot);
    const roster = snapshot.event.roster;
    const plan = this.guard(() => RenamePlan.of(table, roster, ref, name, scope));
    if (plan.isNoChange()) {
      this.logger.debug('名前が同じため、名前の変更を行いませんでした');
      return NO_CHANGE;
    }
    if (plan.rejection !== null) {
      throw rejectionError(plan.rejection);
    }
    const eventId = snapshot.event.id;
    const outcome = await this.executor.run((token) => this.gateway.renameMember(token, eventId, ref, name, scope));
    if (outcome.slots.length === 0) {
      this.logger.debug('他の端末が先に変更していたため、変更はありませんでした');
      return NO_CHANGE;
    }
    if (outcome.name !== null) {
      this.registerRenameUndo(eventId, restoreRequestOf(outcome, outcome.name), onUndoSkipped);
    }
    const warnings = findRenameWarnings(table.renameSlot(ref, name), roster, ref, name);
    const rosterRemoved = outcome.rosterRemovedIndex !== null;
    this.logger.info(
      `名前を変更しました（範囲${outcome.scope}・${outcome.slots.length}件・名簿への追加${outcome.rosterAdded ? 'あり' : 'なし'}・警告${warnings.length}件）`,
    );
    return {
      warnings,
      undoAvailable: outcome.name !== null,
      openedSlotCount: 0,
      renamedSlotCount: outcome.slots.length,
      rosterAdded: outcome.rosterAdded,
      rosterRemoved,
      absenceRecorded: outcome.absenceRecorded,
    };
  }

  /**
   * 起点の枠の名前を、そのラウンド以降のすべての同名の枠でOPENにし、欠席者を記録する。実際にOPENになった枠があるときだけ
   * 取り消し（元の名前と欠席の記録へ戻す。5秒）を登録する。起点がすでにOPENなら何もしない（冪等）。
   * @param snapshot 編集対象イベントの現在のスナップショット
   * @param ref 起点の枠
   * @param onUndoSkipped 取り消しで、他の操作で埋まっていて戻せなかった枠があったときに件数で呼ぶ（画面側が通知に反映する）
   * @throws {AdminOperationError} 枠が存在しない（Conflict）、保存失敗
   */
  async openSlot(snapshot: EventSnapshot, ref: SlotRef, onUndoSkipped?: (skippedCount: number) => void): Promise<EditOutcome> {
    const table = this.requireTable(snapshot);
    const plan = this.guard(() => OpenPropagationPlan.of(table, ref));
    if (plan.isNoChange()) {
      this.logger.debug('すでにOPENの枠のため、OPEN化を行いませんでした');
      return NO_CHANGE;
    }
    const eventId = table.eventId;
    const outcome = await this.executor.run((token) => this.gateway.openSlotFromRound(token, eventId, ref));
    if (outcome.name === null) {
      this.logger.debug('他の端末が先にOPENにしていたため、変更はありませんでした');
      return NO_CHANGE;
    }
    this.undo.register(
      new RestoreOpenSlotsOperation(this.executor, this.gateway, eventId, outcome.name, outcome.slots, outcome.previousAbsentFromRound, this.skipLogger(onUndoSkipped)),
      this.now(),
    );
    this.logger.info(`枠をOPENにしました（${outcome.slots.length}件）`);
    return { ...NO_CHANGE, undoAvailable: true, openedSlotCount: outcome.slots.length };
  }
  /**
   * OPEN枠に休憩者を割り当てる。他の運営者が先に埋めた・休憩者でなくなった場合は競合（Conflict）。
   * @param snapshot 編集対象イベントの現在のスナップショット
   * @param ref 対象の枠
   * @param name 割り当てる名前（休憩者の候補から選ぶ）
   * @throws {AdminOperationError} 枠がOPENでない・休憩者でない・枠が存在しない（Conflict）、保存失敗
   */
  async assignRestPlayer(snapshot: EventSnapshot, ref: SlotRef, name: PlayerName): Promise<EditOutcome> {
    const table = this.requireTable(snapshot);
    const roster = snapshot.event.roster;
    this.guard(() => table.assignRestPlayer(ref, name, roster));
    const eventId = snapshot.event.id;
    await this.executor.run((token) => this.gateway.assignRestPlayer(token, eventId, ref, name));
    this.logger.info('OPEN枠に休憩者を割り当てました');
    return NO_CHANGE;
  }

  /**
   * そのラウンドの休憩者（DLG-6の候補）を返す。欠席者は含まない。試合表が無ければ欠席でない名簿の全員、休憩者がいなければ空配列。
   * @param snapshot 編集対象イベントの現在のスナップショット
   * @param round 対象のラウンド
   */
  restPlayersOf(snapshot: EventSnapshot, round: RoundNumber): PlayerName[] {
    return snapshot.restPlayersOf(round);
  }

  /** 名前変更の取り消し（5秒）を登録する。 */
  private registerRenameUndo(eventId: EventId, request: RestoreRenameRequest, onUndoSkipped?: (skippedCount: number) => void): void {
    this.undo.register(new RestoreRenameOperation(this.executor, this.gateway, eventId, request, this.skipLogger(onUndoSkipped)), this.now());
  }

  /** 取り消しで戻せなかった件数を INFO ログに残してから、画面側の通知を呼ぶ。 */
  private skipLogger(onUndoSkipped?: (skippedCount: number) => void): (skippedCount: number) => void {
    return (skippedCount: number): void => {
      this.logger.info(`取り消しで戻せなかった枠があります（${skippedCount}件）`);
      onUndoSkipped?.(skippedCount);
    };
  }

  /** 入力された名前を検証する（不正は Validation）。 */
  private parseName(rawName: string): PlayerName {
    const parsed = PlayerName.parse(rawName);
    if (!parsed.ok) {
      throw new AdminOperationError('Validation', { issues: [parsed.error], code: 'VALIDATION' });
    }
    return parsed.value;
  }

  /** 試合表がなければ競合として拒否する（編集対象の枠が存在しない）。 */
  private requireTable(snapshot: EventSnapshot): MatchTable {
    if (snapshot.matchTable === null) {
      throw new AdminOperationError('Conflict', { code: 'NOT_FOUND' });
    }
    return snapshot.matchTable;
  }

  /** ドメインの検証（枠の存在・OPENか・休憩者か）を実行し、ドメイン例外を運営操作の例外へ変換する。 */
  private guard<T>(operation: () => T): T {
    try {
      return operation();
    } catch (cause) {
      throw fromDomainError(cause);
    }
  }
}
