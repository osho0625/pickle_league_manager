/** 検証指摘の種類。ユーザー向けの日本語メッセージへの変換はプレゼンテーション層が行う。 */
export type ValidationIssueCode =
  | 'REQUIRED'
  | 'TOO_LONG'
  | 'OUT_OF_RANGE'
  | 'INVALID_CHAR'
  | 'RESERVED_WORD'
  | 'DUPLICATE'
  | 'INVALID_FORMAT';

/** 検証指摘のパラメータ（上限値・行番号など）。 */
export type ValidationIssueParams = Readonly<Record<string, string | number>>;

/** 値の検証で見つかった指摘1件。表示文言は持たない。 */
export interface ValidationIssue {
  /** 指摘のあった欄の識別子（例: `playerName`・`startTime`）。 */
  readonly field: string;
  readonly code: ValidationIssueCode;
  readonly params?: ValidationIssueParams;
}
