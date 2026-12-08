import { fromDomainError } from '@/application/admin/admin-operation-error';
import type { AuthorizedCommandExecutor } from '@/application/admin/authorized-command-executor';
import type { AdminCommandGateway } from '@/application/admin/ports/admin-command-gateway';
import { RestoreRoundOperation } from '@/application/admin/undo/restore-round-operation';
import type { UndoRegistry } from '@/application/admin/undo/undo-registry';
import type { EventSnapshot } from '@/domain/event/event-snapshot';
import { CurrentRound } from '@/domain/schedule/current-round';
import type { Logger } from '@/shared/logger';

/** ラウンド切替の結果。`changed` が false のときは現在と同じラウンドのため何もしていない。 */
export interface SwitchOutcome {
  readonly changed: boolean;
}

/** 現在ラウンドの前後切替・直接切替（UC-017・018）。確認ダイアログは出さず、切替ごとに取り消し（5秒）を登録する。 */
export class RoundSwitchService {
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
   * 次のラウンド（未開始の次は1）へ進める。
   * @param snapshot 編集対象イベントの現在のスナップショット
   * @throws {AdminOperationError} すでに最終ラウンド・試合表なし（Conflict）、保存失敗
   */
  async next(snapshot: EventSnapshot): Promise<SwitchOutcome> {
    const target = this.guard(() => snapshot.event.currentRound.next(snapshot.roundCount()));
    return this.switchTo(snapshot, target);
  }

  /**
   * 前のラウンド（1の前は未開始）へ戻す。
   * @param snapshot 編集対象イベントの現在のスナップショット
   * @throws {AdminOperationError} すでに未開始（Conflict）、保存失敗
   */
  async previous(snapshot: EventSnapshot): Promise<SwitchOutcome> {
    const target = this.guard(() => snapshot.event.currentRound.previous());
    return this.switchTo(snapshot, target);
  }

  /**
   * 指定のラウンドへ直接切り替える（確認はプレゼンテーション層のDLG-2）。
   * @param snapshot 編集対象イベントの現在のスナップショット
   * @param target 0（未開始）または 1〜最終ラウンド
   * @throws {AdminOperationError} 整数でない・負（Validation）、最終ラウンド超過（Conflict）、保存失敗
   */
  async jumpTo(snapshot: EventSnapshot, target: number): Promise<SwitchOutcome> {
    const round = this.guard(() => CurrentRound.of(target, snapshot.roundCount()));
    return this.switchTo(snapshot, round);
  }

  /** 現在と同じなら何もしない。変えたら切替前のラウンドへ戻す取り消しを登録する。 */
  private async switchTo(snapshot: EventSnapshot, target: CurrentRound): Promise<SwitchOutcome> {
    const { id, currentRound } = snapshot.event;
    if (target.toInt() === currentRound.toInt()) {
      this.logger.debug('現在と同じラウンドのため、切替を行いませんでした');
      return { changed: false };
    }
    await this.executor.run((token) => this.gateway.setCurrentRound(token, id, target));
    this.undo.register(new RestoreRoundOperation(this.executor, this.gateway, id, currentRound), this.now());
    this.logger.info(`現在ラウンドを切り替えました（${currentRound.toInt()}→${target.toInt()}）`);
    return { changed: true };
  }

  /** ドメインの検証を実行し、ドメイン例外を運営操作の例外へ変換する。 */
  private guard<T>(operation: () => T): T {
    try {
      return operation();
    } catch (cause) {
      throw fromDomainError(cause);
    }
  }
}
