/** 名簿 CSV のバイト列を文字列にした結果。失敗は読めない理由で返す（例外にしない）。 */
export type RosterCsvReadOutcome =
  | { readonly ok: true; readonly text: string }
  | { readonly ok: false; readonly reason: 'TOO_LARGE' | 'UNREADABLE' };

/**
 * 名簿 CSV のバイト列を文字列にする入口（UTF-8 → Shift_JIS の順に試す）。
 * プレゼンテーション層がインフラ層の文字コード判定を直接 import しないためのポート。例外を送出しない。
 */
export interface RosterCsvReader {
  /**
   * バイト列を文字列にする。
   * @param bytes 読み込んだファイルの内容
   * @returns 文字列、または読めなかった理由（`TOO_LARGE`・`UNREADABLE`）
   */
  read(bytes: ArrayBuffer): RosterCsvReadOutcome;
}