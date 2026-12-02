/** 取込検証の指摘の種類。エラー（取込不可）と警告（取込可）に分かれる。 */
export type ImportIssueCode =
  // エラー（取込不可）
  | 'ENCODING_SUSPECT'
  | 'MISSING_COLUMN'
  | 'FILE_TOO_LARGE'
  | 'FILE_UNSUPPORTED'
  | 'EMPTY_FILE'
  | 'ROUND_INVALID'
  | 'ROUND_TOO_LARGE'
  | 'ROUND_MISSING'
  | 'COURT_INVALID'
  | 'COURT_OVER_LIMIT'
  | 'COURT_DUPLICATE'
  | 'PAIR_NOT_TWO_NAMES'
  | 'NAME_INVALID'
  // 警告（取込可）
  | 'NAME_NOT_IN_ROSTER'
  | 'NAME_DUPLICATE_IN_ROUND'
  | 'ROSTER_EMPTY_SKIPPED';

/** 指摘のあった列名（取込ファイルの見出し）。 */
export type ImportColumn = 'ラウンド' | 'コート' | 'ペア1' | 'ペア2';

/** 取込検証の指摘1件。 */
export interface ImportIssue {
  /** ファイル内の行番号（ヘッダー行を 1 とする）。行に紐づかない指摘は null。 */
  readonly rowNumber: number | null;
  /** 列に紐づかない指摘は null。 */
  readonly column: ImportColumn | null;
  readonly code: ImportIssueCode;
  readonly params?: Readonly<Record<string, string | number>>;
}
