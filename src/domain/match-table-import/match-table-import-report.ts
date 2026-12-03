import { DomainValidationError } from '@/domain/errors/domain-errors';
import type { ImportIssue } from '@/domain/match-table-import/import-issue';
import type { MatchTable } from '@/domain/match-table/match-table';

/** 取込内容のサマリ。 */
export interface ImportSummary {
  readonly rowCount: number;
  readonly roundCount: number;
  /** 使われているコートの数（種類数）。 */
  readonly usedCourtCount: number;
  /** 完全に解析できた行から作る出場者（名簿）の人数。解析できた行が無ければ 0。 */
  readonly rosterCount: number;
}

/** MatchTableImportReport の構成値。 */
export interface MatchTableImportReportProps {
  readonly errors: readonly ImportIssue[];
  readonly warnings: readonly ImportIssue[];
  readonly summary: ImportSummary;
  /** エラーが0件のときのみ設定する。 */
  readonly matchTable: MatchTable | null;
}

/** 取込検証結果（エラー・警告・サマリ・試合表）。 */
export class MatchTableImportReport {
  private constructor(
    readonly errors: readonly ImportIssue[],
    readonly warnings: readonly ImportIssue[],
    readonly summary: ImportSummary,
    readonly matchTable: MatchTable | null,
  ) {}

  /**
   * 検証結果から生成する。
   * @throws {DomainValidationError} エラーがあるのに試合表が設定されているとき
   */
  static of(props: MatchTableImportReportProps): MatchTableImportReport {
    if (props.errors.length > 0 && props.matchTable !== null) {
      throw new DomainValidationError([{ field: 'matchTable', code: 'INVALID_FORMAT' }]);
    }
    return new MatchTableImportReport(props.errors, props.warnings, props.summary, props.matchTable);
  }

  /** 取込できるか（エラーが0件で試合表がある）。 */
  canImport(): boolean {
    return this.errors.length === 0 && this.matchTable !== null;
  }
}
