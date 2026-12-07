import type { RosterCsvReader, RosterCsvReadOutcome } from '@/application/admin/ports/roster-csv-reader';
import type { ImportTextDecoder } from './import-text-decoder';
/** `TextDecoderRosterCsvReader` の指定。 */
export interface RosterCsvReaderOptions {
  /** 読み込める上限（バイト）。既定は 1MB。 */
  readonly maxBytes?: number;
}
/** 名簿 CSV の上限（1MB）。 */
export const DEFAULT_MAX_ROSTER_CSV_BYTES = 1_048_576;
/**
 * `RosterCsvReader` の実装。UTF-8 → Shift_JIS の順に文字コードを判別して文字列にする（`ImportTextDecoder` を使う）。
 * 上限を超えるときは読まない。UTF-8 の BOM は取り除かれる。例外を送出しない（AC-071）。
 */
export class TextDecoderRosterCsvReader implements RosterCsvReader {
  private readonly maxBytes: number;
  constructor(
    private readonly decoder: ImportTextDecoder,
    options: RosterCsvReaderOptions = {},
  ) {
    this.maxBytes = options.maxBytes ?? DEFAULT_MAX_ROSTER_CSV_BYTES;
  }
  /**
   * バイト列を文字列にする。
   * @param bytes 読み込んだファイルの内容
   * @returns 文字列、または読めなかった理由（`TOO_LARGE`＝上限超過、`UNREADABLE`＝どちらの文字コードでも読めない）
   */
  read(bytes: ArrayBuffer): RosterCsvReadOutcome {
    if (bytes.byteLength > this.maxBytes) {
      return { ok: false, reason: 'TOO_LARGE' };
    }
    const decoded = this.decoder.decode(bytes);
    return decoded === null ? { ok: false, reason: 'UNREADABLE' } : { ok: true, text: decoded.text };
  }
}
