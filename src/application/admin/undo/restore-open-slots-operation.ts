import type { AuthorizedCommandExecutor } from '@/application/admin/authorized-command-executor';
import type { AdminCommandGateway } from '@/application/admin/ports/admin-command-gateway';
import type { UndoableOperation } from '@/application/admin/undo/undoable-operation';
import type { SlotRef } from '@/domain/match-table/slot-ref';
import type { EventId } from '@/domain/names/event-id';
import type { PlayerName } from '@/domain/names/player-name';
import type { RoundNumber } from '@/domain/schedule/round-number';

/** 枠のOPEN化の取り消し受付時間（UC-019・020）。 */
const SLOT_UNDO_TTL_MS = 5000;

/** OPEN化（起点ラウンド以降の同名の枠）を元の名前と欠席の記録に戻す取り消し操作。一部の枠が戻せなくても成功として扱う。 */
export class RestoreOpenSlotsOperation implements UndoableOperation {
  readonly label = '枠のOPEN化';
  readonly ttlMs = SLOT_UNDO_TTL_MS;

  /**
   * @param executor トークン付きでRPCを実行する実行器
   * @param gateway 運営操作のゲートウェイ
   * @param eventId 対象イベント
   * @param name OPEN化する前の名前
   * @param slots OPENになった枠
   * @param previousAbsentFromRound OPEN化の前の欠席の開始ラウンド（欠席でなければ null）
   * @param onSkipped 戻せなかった枠があるとき、その件数で1回呼ぶ（画面側が取り消し通知に反映する）
   */
  constructor(
    private readonly executor: AuthorizedCommandExecutor,
    private readonly gateway: AdminCommandGateway,
    private readonly eventId: EventId,
    private readonly name: PlayerName,
    private readonly slots: readonly SlotRef[],
    private readonly previousAbsentFromRound: RoundNumber | null,
    private readonly onSkipped?: (skippedCount: number) => void,
  ) {}

  /**
   * まだOPENの枠を元の名前に戻し、欠席の記録を元の値に戻す。他の操作で埋まっていた枠は戻さず、RPCが成功すれば例外にしない。
   * @throws {AdminOperationError} RPCが失敗したとき（未ログイン・トークン無効・検証失敗・通信失敗など）
   */
  async undo(): Promise<void> {
    const outcome = await this.executor.run((token) =>
      this.gateway.restoreOpenSlots(token, this.eventId, this.name, this.slots, this.previousAbsentFromRound),
    );
    if (outcome.skippedCount > 0) {
      this.onSkipped?.(outcome.skippedCount);
    }
  }
}
