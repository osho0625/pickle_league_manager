import type { AuthorizedCommandExecutor } from '@/application/admin/authorized-command-executor';
import type { AdminCommandGateway } from '@/application/admin/ports/admin-command-gateway';
import type { UndoableOperation } from '@/application/admin/undo/undoable-operation';
import type { EventId } from '@/domain/names/event-id';
import type { CurrentRound } from '@/domain/schedule/current-round';

/** ラウンド切替の取り消し受付時間（UC-016・017）。 */
const ROUND_UNDO_TTL_MS = 5000;

/** 現在ラウンドを切替前のラウンドへ戻す取り消し操作。 */
export class RestoreRoundOperation implements UndoableOperation {
  readonly label = 'ラウンド切替';
  readonly ttlMs = ROUND_UNDO_TTL_MS;

  /**
   * @param executor トークン付きでRPCを実行する実行器
   * @param gateway 運営操作のゲートウェイ
   * @param eventId 対象イベント
   * @param previous 切替前の現在ラウンド
   */
  constructor(
    private readonly executor: AuthorizedCommandExecutor,
    private readonly gateway: AdminCommandGateway,
    private readonly eventId: EventId,
    private readonly previous: CurrentRound,
  ) {}

  /**
   * 切替前のラウンドへ戻す。
   * @throws {AdminOperationError} RPCが失敗したとき（未ログイン・トークン無効・範囲外・通信失敗など）
   */
  async undo(): Promise<void> {
    await this.executor.run((token) => this.gateway.setCurrentRound(token, this.eventId, this.previous));
  }
}
