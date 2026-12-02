/** 取込ファイル1行の未検証データ（パーサーの出力）。検証は MatchTableImportValidator が行う。 */
export interface RawMatchRow {
  /** ファイル内の行番号（ヘッダー行を 1 とする）。 */
  readonly rowNumber: number;
  readonly round: string;
  readonly court: string;
  readonly pair1: string;
  readonly pair2: string;
}
