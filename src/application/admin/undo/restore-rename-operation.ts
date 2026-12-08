import type { AuthorizedCommandExecutor } from '@/application/admin/authorized-command-executor';
import type { AdminCommandGateway, RestoreRenameRequest } from '@/application/admin/ports/admin-command-gateway';
import type { UndoableOperation } from '@/application/admin/undo/undoable-operation';
import type { EventId } from '@/domain/names/event-id';

/** 名前変更の取り消し受付時間（UC-022）。 */
const RENAME_UNDO_TTL_MS = 5000;

/** 名前変更（範囲指定）を元の名前・名簿・欠席の記録に戻す取り消し操作。一部の枠や名簿が戻せなくても成功として扱う。 */
export class RestoreRenameOperation implements UndoableOperation {
  readonly label = '名前の変更';
  readonly ttlMs = RENAME_UNDO_TTL_MS;

  /**
   * @param executor トークン付きでRPCを実行する実行器
   * @param gateway 運営操作のゲートウェイ
   * @param eventId 対象イベント
   * @param request 取り消しの依頼（名前変更の結果をそのまま渡す）
   * @param onSkipped 戻せなかった枠・名簿があるとき、枠の件数で1回呼ぶ（画面側が取り消し通知に反映する）
   */
  constructor(
    private readonly executor: AuthorizedCommandExecutor,
    private readonly gateway: AdminCommandGateway,
    private readonly eventId: EventId,
    private readonly request: RestoreRenameRequest,
    private readonly onSkipped?: (skippedCount: number) => void,
  ) {}

  /**
   * 新しい名前の枠を元の名前に戻し、名簿・欠席の記録を元に戻す。他の操作で別の名前に変わっていた枠は戻さず、RPCが成功すれば例外にしない。
   * @throws {AdminOperationError} RPCが失敗したとき（未ログイン・トークン無効・検証失敗・通信失敗など）。期限内の再試行のため呼び出し側は保持する
   */
  async undo(): Promise<void> {
    const outcome = await this.executor.run((token) => this.gateway.restoreRenameMember(token, this.eventId, this.request));
    if (outcome.skippedCount > 0 || !outcome.rosterRestored) {
      this.onSkipped?.(outcome.skippedCount);
    }
  }
}
