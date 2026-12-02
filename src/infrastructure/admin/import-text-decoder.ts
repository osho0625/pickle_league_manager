/** 解析に使った文字コード（CSV のバイト列を文字列にしたときのもの）。 */
export type TextEncodingName = 'UTF-8' | 'Shift_JIS';

/** 文字列にした結果と、使った文字コード。 */
export interface DecodedText {
  readonly text: string;
  readonly encoding: TextEncodingName;
}

/** 文字コードを判別できなかった（読めない）ことを示す置換文字。 */
const REPLACEMENT_CHARACTER = '\uFFFD';

/** 標準の `TextDecoder` が Shift_JIS として扱うラベル（実体は Windows-31J。Excel 保存の CSV はこれ）。 */
const SHIFT_JIS_LABEL = 'shift_jis';

/**
 * CSV のバイト列を、UTF-8 でだめなら Shift_JIS で文字列にする（純粋。状態を持たない）。
 * 日本語 Windows の Excel が保存する CSV は Shift_JIS のことが多いため、UTF-8 として読めなければ再読込する。
 */
export class ImportTextDecoder {
  /**
   * バイト列を文字列にする。UTF-8 の BOM は取り除く。例外は送出しない。
   * @param bytes CSV のバイト列
   * @returns 文字列と文字コード。UTF-8 でも Shift_JIS でも読めない（置換文字を含む）、または実行環境が Shift_JIS に対応しないときは null
   */
  decode(bytes: ArrayBuffer): DecodedText | null {
    const utf8 = this.tryUtf8(bytes);
    if (utf8 !== null) {
      return { text: utf8, encoding: 'UTF-8' };
    }
    const shiftJis = this.tryShiftJis(bytes);
    return shiftJis === null ? null : { text: shiftJis, encoding: 'Shift_JIS' };
  }

  /** UTF-8 として厳密に読む。不正なバイト列や置換文字を含むときは null。BOM は `TextDecoder` が取り除く。 */
  private tryUtf8(bytes: ArrayBuffer): string | null {
    try {
      const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
      return text.includes(REPLACEMENT_CHARACTER) ? null : text;
    } catch {
      // UTF-8 として不正なバイト列は想定内（Shift_JIS の CSV）。次の文字コードで読み直す。
      return null;
    }
  }

  /** Shift_JIS として読む。置換文字を含むとき、または環境が対応しないときは null。 */
  private tryShiftJis(bytes: ArrayBuffer): string | null {
    try {
      const text = new TextDecoder(SHIFT_JIS_LABEL).decode(bytes);
      return text.includes(REPLACEMENT_CHARACTER) ? null : text;
    } catch {
      // この環境が Shift_JIS を扱えない場合。読めなかったものとして呼び出し側が ENCODING_SUSPECT を返す。
      return null;
    }
  }
}
