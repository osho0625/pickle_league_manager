import type {
  DetectedEncoding,
  ImportFileInput,
  MatchTableFileParser,
  ParseOutcome,
} from '@/application/admin/ports/match-table-file-parser';
import type { ImportIssue } from '@/domain/match-table-import/import-issue';
import type { RawMatchRow } from '@/domain/match-table-import/raw-match-row';
import type { ColumnIndex, ImportHeaderResolver } from '@/infrastructure/admin/import-header-resolver';
import type { ImportTextDecoder } from '@/infrastructure/admin/import-text-decoder';
import type { Logger } from '@/shared/logger';

/** SheetJS のシート（中身は SheetJS が管理するため不透明な型として扱う）。 */
export type SheetJsWorkSheet = Record<string, unknown>;

/** 使用するSheetJSの公開APIだけを宣言した最小の型（ライブラリの型を層の外へ出さない）。 */
export interface SheetJsModule {
  /** CSV 文字列（`string`）または xlsx のバイト列（`array`）からブックを読む。`raw: true` で CSV の値を推測変換しない。 */
  read(
    data: string | Uint8Array,
    options: { readonly type: 'string' | 'array'; readonly raw?: boolean },
  ): { readonly SheetNames: string[]; readonly Sheets: Record<string, SheetJsWorkSheet> };
  readonly utils: {
    /** シートを行配列（セルは文字列）にする。 */
    sheet_to_json(
      sheet: SheetJsWorkSheet,
      options: {
        readonly header: 1;
        readonly raw: boolean;
        readonly blankrows: boolean;
        readonly defval: string;
        readonly range: number;
      },
    ): string[][];
  };
}

/** パーサーの設定。 */
export interface SheetJsParserOptions {
  /** 受け付けるファイルの最大バイト数（既定は 1MB。想定ファイルは数KB）。 */
  readonly maxBytes: number;
}

/** 既定の最大バイト数（1MB）。 */
export const DEFAULT_MAX_IMPORT_BYTES = 1_048_576;

/** xlsx（zip）の先頭4バイト。 */
const ZIP_SIGNATURE = [0x50, 0x4b, 0x03, 0x04];

/** 拡張子から決めた入力の種類。 */
type FileKind = 'csv' | 'xlsx' | null;

/** ファイル名の拡張子（大文字小文字を区別しない）から種類を決める。`.xls` などは対象外。 */
function kindOfFileName(fileName: string): FileKind {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.csv')) {
    return 'csv';
  }
  return lower.endsWith('.xlsx') ? 'xlsx' : null;
}

/** バイト列の先頭が zip（xlsx）の署名か。 */
function hasZipSignature(bytes: ArrayBuffer): boolean {
  const head = new Uint8Array(bytes, 0, Math.min(bytes.byteLength, ZIP_SIGNATURE.length));
  return head.length === ZIP_SIGNATURE.length && ZIP_SIGNATURE.every((value, position) => head[position] === value);
}

/** 解析失敗の結果を作る。 */
function failure(...issues: ImportIssue[]): ParseOutcome {
  return { ok: false, issues };
}

/** 行内のセルを文字列として取り出す（無ければ空文字）。 */
function cellAt(row: readonly string[], index: number): string {
  return String(row[index] ?? '');
}

/** すべてのセルが空（空白のみを含む）の行か。 */
function isBlankRow(row: readonly string[]): boolean {
  return row.every((cell) => String(cell).trim() === '');
}

/** データ行（ヘッダーの次の行から）を `RawMatchRow` にする。全セルが空の行は読み飛ばす。行番号はヘッダー行を 1 とする。 */
function toRawRows(sheetRows: readonly string[][], index: ColumnIndex): RawMatchRow[] {
  const rows: RawMatchRow[] = [];
  sheetRows.forEach((row, position) => {
    if (position === 0 || isBlankRow(row)) {
      return;
    }
    rows.push({
      rowNumber: position + 1,
      round: cellAt(row, index.round),
      court: cellAt(row, index.court),
      pair1: cellAt(row, index.pair1),
      pair2: cellAt(row, index.pair2),
    });
  });
  return rows;
}

/**
 * 動的 import した SheetJS（UMD）から公開APIを取り出す。
 * vendor の `xlsx.mini.min.js` は UMD で、ES モジュールとして評価される環境（vite dev・Vitest ブラウザ）では
 * モジュールの export が空になり、代わりに `globalThis.XLSX` へ公開される。本番ビルド等で export が得られる場合はそれを使う。
 * @param importer `() => import('...xlsx.mini.min.js')` の形の動的 import
 * @param scope グローバル（既定は `globalThis`）
 * @throws {Error} どちらからも `read` と `utils` が得られないとき
 */
export async function loadSheetJsModule(
  importer: () => Promise<unknown>,
  scope: { XLSX?: unknown } = globalThis as { XLSX?: unknown },
): Promise<SheetJsModule> {
  const loaded = await importer();
  const candidates = [loaded, (loaded as { default?: unknown } | null)?.default, scope.XLSX];
  const found = candidates.find(isSheetJsModule);
  if (found === undefined) {
    throw new Error('SheetJS の公開APIを取得できませんでした');
  }
  return found;
}

/** `read` と `utils.sheet_to_json` を持つか。 */
function isSheetJsModule(value: unknown): value is SheetJsModule {
  const candidate = value as Partial<SheetJsModule> | null | undefined;
  return (
    typeof candidate?.read === 'function' && typeof candidate.utils?.sheet_to_json === 'function'
  );
}

/**
 * 取込ファイル（CSV・xlsx）を共通の行配列（`RawMatchRow[]`）へ解析する（Adapter）。内容の妥当性は検証しない。
 * 例外は送出せず、問題は `issues` で返す。
 */
export class SheetJsMatchTableFileParser implements MatchTableFileParser {
  /**
   * @param loadSheetJs SheetJS を読み込む関数（初回の解析時にだけ呼ぶ。実装は運営ページの `main` が動的 import で渡す）
   * @param decoder CSV の文字コード判別
   * @param headerResolver ヘッダー行の列決定
   * @param options 最大バイト数
   * @param logger ロガー（ファイル名は出さない）
   */
  constructor(
    private readonly loadSheetJs: () => Promise<SheetJsModule>,
    private readonly decoder: ImportTextDecoder,
    private readonly headerResolver: ImportHeaderResolver,
    private readonly options: SheetJsParserOptions,
    private readonly logger: Logger,
  ) {}

  /**
   * ファイルを解析して未検証の行配列にする。列の欠落・文字コード・形式の問題だけを `issues` で報告する。
   * 全セルが空の行は読み飛ばし、データ行が0件のときは空の `rows` を返す（検証側が `EMPTY_FILE` にする）。
   * @param input ファイル名とバイト列
   * @returns 解析結果。例外は送出しない
   */
  async parse(input: ImportFileInput): Promise<ParseOutcome> {
    if (input.bytes.byteLength > this.options.maxBytes) {
      return failure({ rowNumber: null, column: null, code: 'FILE_TOO_LARGE', params: { maxBytes: this.options.maxBytes } });
    }
    const kind = kindOfFileName(input.fileName);
    if (kind === null || (kind === 'xlsx' && !hasZipSignature(input.bytes))) {
      return failure({ rowNumber: null, column: null, code: 'FILE_UNSUPPORTED' });
    }
    if (kind === 'xlsx') {
      return this.parseSheet('xlsx', input.bytes);
    }
    const decoded = this.decoder.decode(input.bytes);
    if (decoded === null) {
      return failure({ rowNumber: null, column: null, code: 'ENCODING_SUSPECT' });
    }
    return this.parseSheet(decoded.encoding, decoded.text);
  }

  /** CSV 文字列または xlsx のバイト列を SheetJS で行配列にし、ヘッダーに従って `RawMatchRow` にする。 */
  private async parseSheet(encoding: DetectedEncoding, source: string | ArrayBuffer): Promise<ParseOutcome> {
    const sheetRows = await this.readSheetRows(source);
    if (sheetRows === null) {
      return failure({ rowNumber: null, column: null, code: 'FILE_UNSUPPORTED' });
    }
    const [headerRow = [], ...dataRows] = sheetRows;
    if (sheetRows.every(isBlankRow)) {
      return { ok: true, rows: [], detectedEncoding: encoding };
    }
    const resolution = this.headerResolver.resolve(headerRow);
    if (!resolution.ok) {
      return failure(
        ...resolution.missing.map<ImportIssue>((column) => ({ rowNumber: null, column, code: 'MISSING_COLUMN', params: { column } })),
      );
    }
    const rows = toRawRows([headerRow, ...dataRows], resolution.index);
    this.logger.info(`取込ファイルを解析しました（${encoding}・データ${rows.length}行）`);
    return { ok: true, rows, detectedEncoding: encoding };
  }

  /** SheetJS で先頭シートを行配列（セルは文字列）にする。読み込み・解析に失敗したら null。 */
  private async readSheetRows(source: string | ArrayBuffer): Promise<string[][] | null> {
    try {
      const sheetJs = await this.loadSheetJs();
      const book =
        typeof source === 'string'
          ? sheetJs.read(source, { type: 'string', raw: true })
          : sheetJs.read(new Uint8Array(source), { type: 'array' });
      const firstSheetName = book.SheetNames[0];
      const sheet = firstSheetName === undefined ? undefined : book.Sheets[firstSheetName];
      if (sheet === undefined) {
        return [];
      }
      return sheetJs.utils.sheet_to_json(sheet, { header: 1, raw: false, blankrows: true, defval: '', range: 0 });
    } catch (cause) {
      this.logger.error('取込ファイルの解析に失敗しました', cause);
      return null;
    }
  }
}
