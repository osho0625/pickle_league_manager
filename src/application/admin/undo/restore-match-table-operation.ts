import type { AuthorizedCommandExecutor } from '@/application/admin/authorized-command-executor';
import type { AdminCommandGateway } from '@/application/admin/ports/admin-command-gateway';
import type { UndoableOperation } from '@/application/admin/undo/undoable-operation';
import type { Roster } from '@/domain/event/roster';
import type { MatchTable } from '@/domain/match-table/match-table';
import type { EventId } from '@/domain/names/event-id';

/** 取込上書きの取り消し受付時間（UC-016）。 */
const IMPORT_UNDO_TTL_MS = 10_000;

/** 取込で上書きした試合表と名簿・欠席者を、上書き前の内容へ復元する取り消し操作（取込RPCは置換で冪等。サーバーに履歴は持たない）。 */
export class RestoreMatchTableOperation implements UndoableOperation {
  readonly label = '試合表の取込';
  readonly ttlMs = IMPORT_UNDO_TTL_MS;

  /**
   * @param executor トークン付きでRPCを実行する実行器
   * @param gateway 運営操作のゲートウェイ
   * @param eventId 対象イベント
   * @param previous 上書き前の試合表
   * @param previousRoster 上書き前の名簿・欠席者（取込の直前に再取得したスナップショットの値）
   */
  constructor(
    private readonly executor: AuthorizedCommandExecutor,
    private readonly gateway: AdminCommandGateway,
    private readonly eventId: EventId,
    private readonly previous: MatchTable,
    private readonly previousRoster: Roster,
  ) {}

  /**
   * 試合表と名簿・欠席者を上書き前の内容に同時に置き換える。復元後のラウンド数を現在ラウンドが超える場合はRPCが未開始へ戻す。
   * @throws {AdminOperationError} RPCが失敗したとき（未ログイン・トークン無効・検証失敗・通信失敗など）
   */
  async undo(): Promise<void> {
    await this.executor.run((token) => this.gateway.importMatchTable(token, this.eventId, this.previous, this.previousRoster));
  }
}
