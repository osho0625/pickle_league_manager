import type { ImportIssue } from '@/domain/match-table-import/import-issue';
import type { RawMatchRow } from '@/domain/match-table-import/raw-match-row';

/** 取込ファイル（名前とバイト列）。 */
export interface ImportFileInput {
  readonly fileName: string;
  readonly bytes: ArrayBuffer;
}

/** 検出した取込ファイルの形式・文字コード。 */
export type DetectedEncoding = 'UTF-8' | 'Shift_JIS' | 'xlsx';

/** 解析の結果。内容の妥当性は検証せず、列の欠落・文字コード・形式の問題だけを `issues` で報告する。 */
export type ParseOutcome =
  | { readonly ok: true; readonly rows: readonly RawMatchRow[]; readonly detectedEncoding: DetectedEncoding }
  | { readonly ok: false; readonly issues: readonly ImportIssue[] };

/** 取込ファイル（CSV・xlsx）を行配列へ解析する契約。実装はインフラ層が持つ。例外を送出しない。 */
export interface MatchTableFileParser {
  /** ファイルを解析して未検証の行配列にする。 */
  parse(input: ImportFileInput): Promise<ParseOutcome>;
}
