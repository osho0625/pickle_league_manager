import { AdminOperationError, fromDataAccessError } from '@/application/admin/admin-operation-error';
import type { AuthorizedCommandExecutor } from '@/application/admin/authorized-command-executor';
import type { AdminCommandGateway } from '@/application/admin/ports/admin-command-gateway';
import type { ImportFileInput, MatchTableFileParser } from '@/application/admin/ports/match-table-file-parser';
import { RestoreMatchTableOperation } from '@/application/admin/undo/restore-match-table-operation';
import type { UndoRegistry } from '@/application/admin/undo/undo-registry';
import type { EventSnapshot } from '@/domain/event/event-snapshot';
import type { ImportIssue } from '@/domain/match-table-import/import-issue';
import type { MatchTableImportValidator } from '@/domain/match-table-import/match-table-import-validator';
import { MatchTableImportReport } from '@/domain/match-table-import/match-table-import-report';
import type { MatchTable } from '@/domain/match-table/match-table';
import type { MatchTableRepository } from '@/domain/ports/match-table-repository';
import type { Logger } from '@/shared/logger';

/** 取込の種類。New=初回取込、Overwrite=既存の試合表の上書き。 */
export type ImportMode = 'New' | 'Overwrite';

/** 取込プレビュー（保存前の確認用）。 */
export interface ImportPreview {
  readonly fileName: string;
  readonly report: MatchTableImportReport;
  readonly mode: ImportMode;
  /** 上書きされる現行の試合表の情報（初回取込なら null）。 */
  readonly existing: { readonly roundCount: number; readonly updatedAt: Date | null } | null;
  /** エラーが無く、保存できるか。 */
  readonly canCommit: boolean;
}

/** 取込の保存結果。 */
export interface ImportCommitResult {
  readonly roundCount: number;
  /** 取込により現在ラウンドが新しいラウンド数を超えたため、未開始へ戻した。 */
  readonly currentRoundReset: boolean;
  /** 上書き前の試合表を復元する取り消し（10秒）を登録した。 */
  readonly undoAvailable: boolean;
}

/** 解析失敗のときのサマリ（行を読めていないため0）。 */
const EMPTY_SUMMARY = { rowCount: 0, roundCount: 0, usedCourtCount: 0 } as const;

/**
 * 取込の手順（ファイル解析→検証→保存）と、上書き前試合表の保持（Undo）を担う。
 * 解析の具体はパーサー、検証ルールはドメインの `MatchTableImportValidator` が持つ。
 */
export class MatchTableImportService {
  /**
   * @param parser ファイル解析のポート
   * @param validator 取込行の検証（ドメインサービス）
   * @param matchTableRepository 試合表のみの読み取り（上書き前の最新の試合表の取得）
   * @param gateway 運営操作のゲートウェイ
   * @param executor PIN付き実行器
   * @param undo 取り消しの登録先
   * @param logger ロガー
   * @param now 時計（Undoの期限の起点）。既定は現在時刻
   */
  constructor(
    private readonly parser: MatchTableFileParser,
    private readonly validator: MatchTableImportValidator,
    private readonly matchTableRepository: MatchTableRepository,
    private readonly gateway: AdminCommandGateway,
    private readonly executor: AuthorizedCommandExecutor,
    private readonly undo: UndoRegistry,
    private readonly logger: Logger,
    private readonly now: () => Date = () => new Date(),
  ) {}

  /**
   * ファイルを解析・検証して取込プレビューを作る。保存しない（中止してもサーバーは無変更）。
   * 解析できないファイルも、エラーを持つプレビュー（`canCommit=false`）で返す。
   * @param file ファイル名とバイト列
   * @param snapshot 取込先イベントの現在のスナップショット（設定・名簿・既存の試合表）
   */
  async analyze(file: ImportFileInput, snapshot: EventSnapshot): Promise<ImportPreview> {
    const parsed = await this.parser.parse(file);
    const event = snapshot.event;
    const report = parsed.ok
      ? this.validator.validate(event.id, parsed.rows, event.settings, event.roster)
      : this.reportOfParseFailure(parsed.issues);
    const existingTable = snapshot.matchTable;
    this.logger.info(`取込ファイルを検証しました（エラー${report.errors.length}件・警告${report.warnings.length}件）`);
    return {
      fileName: file.fileName,
      report,
      mode: existingTable === null ? 'New' : 'Overwrite',
      existing: existingTable === null ? null : { roundCount: existingTable.roundCount(), updatedAt: event.matchTableUpdatedAt },
      canCommit: report.canImport(),
    };
  }

  /**
   * プレビューの試合表を保存する（試合表の置換は原子的）。上書きのときは上書き前の試合表を最新で取得して保持し、
   * 保存成功後に取り消し（10秒）を登録する。初回取込には取り消しを付けない（戻す先がない）。
   * @param preview `analyze` の結果
   * @param confirmedOverwrite 上書きの確認（DLG-1）を得たか
   * @throws {Error} 取込できないプレビュー、または上書きの確認なしの上書き（プログラミング誤り）
   * @throws {AdminOperationError} 保存失敗（Validation・PinRejected・Communication 等）、
   *   上書き前の試合表を取得できない（Communication 等）、確認後に他の運営者が試合表を取り込んでいた（Conflict）
   */
  async commit(preview: ImportPreview, confirmedOverwrite: boolean): Promise<ImportCommitResult> {
    const table = preview.report.matchTable;
    if (!preview.canCommit || table === null) {
      throw new Error('取込できないプレビューは保存できません');
    }
    if (preview.mode === 'Overwrite' && !confirmedOverwrite) {
      throw new Error('上書きの確認なしに試合表を上書きできません');
    }
    const previous = await this.loadPreviousTable(table, preview.mode, confirmedOverwrite);
    const outcome = await this.executor.run((pin) => this.gateway.replaceMatchTable(pin, table.eventId, table));
    if (previous !== null) {
      this.undo.register(new RestoreMatchTableOperation(this.executor, this.gateway, table.eventId, previous), this.now());
    }
    this.logger.info(`試合表を取り込みました（${outcome.roundCount}ラウンド・上書き${previous === null ? 'なし' : 'あり'}）`);
    return { roundCount: outcome.roundCount, currentRoundReset: outcome.currentRoundReset, undoAvailable: previous !== null };
  }

  /** 解析失敗の指摘だけを持つ検証結果を作る。 */
  private reportOfParseFailure(issues: readonly ImportIssue[]): MatchTableImportReport {
    return MatchTableImportReport.of({ errors: issues, warnings: [], summary: EMPTY_SUMMARY, matchTable: null });
  }

  /**
   * 上書き前の最新の試合表を取得する。プレビュー後に他の運営者が試合表を取り込んでいて（初回取込のはずが既存あり）
   * 上書きの確認も得ていないときは、意図しない上書きを避けて失敗させる。
   */
  private async loadPreviousTable(table: MatchTable, mode: ImportMode, confirmedOverwrite: boolean): Promise<MatchTable | null> {
    let latest: MatchTable | null;
    try {
      latest = await this.matchTableRepository.findByEventId(table.eventId);
    } catch (cause) {
      this.logger.error('上書き前の試合表を取得できませんでした', cause);
      throw fromDataAccessError(cause);
    }
    if (latest !== null && mode === 'New' && !confirmedOverwrite) {
      this.logger.warning('プレビュー後に他の運営者が試合表を取り込んだため、保存を中止しました');
      throw new AdminOperationError('Conflict');
    }
    return latest;
  }
}
