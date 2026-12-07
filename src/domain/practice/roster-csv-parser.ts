import { parseGenderToken } from '@/domain/practice/gender';
import type { Gender } from '@/domain/practice/gender';

/** 読み取れた1行（名前は未検証の文字列。同名・長さ・上限の検証は名簿の `add` が行う）。 */
export interface RosterCsvEntry {
  readonly name: string;
  readonly gender: Gender;
}

/** 読み取れなかった行。 */
export interface RosterCsvSkip {
  /** 行の開始位置（1始まりの物理行。クォート内の改行も数える）。 */
  readonly lineNumber: number;
  readonly reason: 'EMPTY_NAME' | 'INVALID_GENDER';
}

/** CSV を読んだ結果。 */
export interface RosterCsvParseResult {
  readonly entries: readonly RosterCsvEntry[];
  readonly skippedLines: readonly RosterCsvSkip[];
}

/** 1行（レコード）と、その開始行。 */
interface CsvRecord {
  readonly lineNumber: number;
  readonly cells: readonly string[];
}

const BOM = '\uFEFF';
/** 見出しとみなす先頭セルの接頭辞（AC-007）。 */
const HEADER_PREFIX = '名前';

/** 名簿 CSV（名前 または 名前,性別）を読むドメインサービス。純粋で、状態を持たない。 */
export class RosterCsvParser {
  /**
   * CSV の文字列を読む。BOM を除き、改行は CRLF・LF・CR を受け付ける。空行は無視する。
   * ダブルクォートで囲んだセル（`""` は引用符1つ・クォート内のカンマと改行を許す）に対応する。
   * 最初の行の先頭セルが「名前」で始まるときは見出しとして飛ばす（AC-007）。3列目以降は無視する。
   * 名前が空の行は `EMPTY_NAME`、性別が読めない行は `INVALID_GENDER` として飛ばす（AC-073）。
   * 1列だけの行や性別が空の行の性別は `UNSET`（AC-006・AC-008）。
   * @param text CSV の文字列
   * @returns 読めた行と、飛ばした行
   */
  parse(text: string): RosterCsvParseResult {
    const body = text.startsWith(BOM) ? text.slice(BOM.length) : text;
    const records = RosterCsvParser.tokenize(body).filter((record) => !record.cells.every((cell) => cell.trim() === ''));
    const first = records[0];
    const dataRecords = first !== undefined && (first.cells[0] ?? '').trim().startsWith(HEADER_PREFIX) ? records.slice(1) : records;
    const entries: RosterCsvEntry[] = [];
    const skippedLines: RosterCsvSkip[] = [];
    for (const record of dataRecords) {
      const name = (record.cells[0] ?? '').trim();
      if (name === '') {
        skippedLines.push({ lineNumber: record.lineNumber, reason: 'EMPTY_NAME' });
        continue;
      }
      const gender = parseGenderToken(record.cells[1] ?? '');
      if (gender === 'INVALID') {
        skippedLines.push({ lineNumber: record.lineNumber, reason: 'INVALID_GENDER' });
        continue;
      }
      entries.push({ name, gender });
    }
    return { entries, skippedLines };
  }

  /** 文字列をレコード（行）とセルに分ける。 */
  private static tokenize(body: string): readonly CsvRecord[] {
    const records: CsvRecord[] = [];
    let cells: string[] = [];
    let cell = '';
    let inQuotes = false;
    let recordLine = 1;
    let line = 1;
    const endRecord = (): void => {
      cells.push(cell);
      records.push({ lineNumber: recordLine, cells });
      cells = [];
      cell = '';
    };
    for (let i = 0; i < body.length; i += 1) {
      const ch = body.charAt(i);
      if (inQuotes) {
        if (ch === '"' && body.charAt(i + 1) === '"') {
          cell += '"';
          i += 1;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          cell += ch;
          if (ch === '\n') {
            line += 1;
          }
        }
        continue;
      }
      if (ch === '"' && cell === '') {
        inQuotes = true;
      } else if (ch === ',') {
        cells.push(cell);
        cell = '';
      } else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && body.charAt(i + 1) === '\n') {
          i += 1;
        }
        endRecord();
        line += 1;
        recordLine = line;
      } else {
        cell += ch;
      }
    }
    if (cell !== '' || cells.length > 0) {
      endRecord();
    }
    return records;
  }
}