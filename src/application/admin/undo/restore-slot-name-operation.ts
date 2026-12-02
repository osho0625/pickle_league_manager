import type { AuthorizedCommandExecutor } from '@/application/admin/authorized-command-executor';
import type { AdminCommandGateway } from '@/application/admin/ports/admin-command-gateway';
import type { UndoableOperation } from '@/application/admin/undo/undoable-operation';
import type { SlotRef } from '@/domain/match-table/slot-ref';
import type { EventId } from '@/domain/names/event-id';
import type { PlayerName } from '@/domain/names/player-name';

/** 枠のOPEN化の取り消し受付時間（UC-019・020）。 */
const SLOT_UNDO_TTL_MS = 5000;

/** OPEN化した枠を元の名前に戻す取り消し操作（枠は元は名前ありだった。後勝ち）。 */
export class RestoreSlotNameOperation implements UndoableOperation {
  readonly label = '枠のOPEN化';
  readonly ttlMs = SLOT_UNDO_TTL_MS;

  /**
   * @param executor PIN付きでRPCを実行する実行器
   * @param gateway 運営操作のゲートウェイ
   * @param eventId 対象イベント
   * @param ref 対象の枠
   * @param originalName OPEN化する前の名前
   */
  constructor(
    private readonly executor: AuthorizedCommandExecutor,
    private readonly gateway: AdminCommandGateway,
    private readonly eventId: EventId,
    private readonly ref: SlotRef,
    private readonly originalName: PlayerName,
  ) {}

  /**
   * 枠を元の名前に戻す。
   * @throws {AdminOperationError} RPCが失敗したとき（未ログイン・PIN無効・枠なし・通信失敗など）
   */
  async undo(): Promise<void> {
    await this.executor.run((pin) => this.gateway.renameSlot(pin, this.eventId, this.ref, this.originalName));
  }
}
