import { beforeEach, describe, expect, it } from 'vitest';
import { ImportHeaderResolver } from '@/infrastructure/admin/import-header-resolver';
import { ImportTextDecoder } from '@/infrastructure/admin/import-text-decoder';
import {
  DEFAULT_MAX_IMPORT_BYTES,
  loadSheetJsModule,
  SheetJsMatchTableFileParser,
  type SheetJsModule,
} from '@/infrastructure/admin/sheetjs-match-table-file-parser';
import { createLogger } from '@/shared/logger';
import invalidCsvUrl from '../../fixtures/match-table-invalid.csv?url';
import sjisCsvUrl from '../../fixtures/match-table-sjis.csv?url';
import utf8CsvUrl from '../../fixtures/match-table-utf8.csv?url';
import xlsxUrl from '../../fixtures/match-table.xlsx?url';
import { RecordingSink } from '../../support/recording-sink';

/**
 * 実ブラウザ・実SheetJS（vendor の xlsx.mini.min.js を動的 import）・実ファイルで解析を確かめる。
 * 実ファイルは tests/fixtures（Excel 保存相当の UTF-8 CSV・Shift_JIS CSV・xlsx）。
 */
async function fixtureBytes(url: string): Promise<ArrayBuffer> {
  const response = await fetch(url);
  return response.arrayBuffer();
}

function textBytes(text: string): ArrayBuffer {
  return new TextEncoder().encode(text).buffer as ArrayBuffer;
}

const loadVendorSheetJs = (): Promise<SheetJsModule> => loadSheetJsModule(() => import('@vendor/sheetjs/xlsx.mini.min.js'));

/** 解析した行を比べやすい形（列の値だけ）にする。 */
function valuesOf(outcome: Awaited<ReturnType<SheetJsMatchTableFileParser['parse']>>): string[][] {
  if (!outcome.ok) {
    throw new Error(`解析に失敗しました: ${JSON.stringify(outcome.issues)}`);
  }
  return outcome.rows.map((row) => [String(row.rowNumber), row.round, row.court, row.pair1, row.pair2]);
}

const EXPECTED_ROWS = [
  ['2', '1', 'A', '山田・佐藤', '鈴木・高橋'],
  ['3', '1', 'B', '田中/伊藤', '渡辺・中村'],
  ['4', '2', 'A', '山田・鈴木', '田中・渡辺'],
  ['5', '2', 'B', '佐藤・高橋', '伊藤・OPEN'],
  ['6', '3', 'A', '山田・伊藤', '佐藤・中村'],
  ['7', '3', 'B', '鈴木・田中', '高橋/渡辺'],
];

let sink = new RecordingSink();
let loadCount = 0;

function newParser(maxBytes: number = DEFAULT_MAX_IMPORT_BYTES, load: () => Promise<SheetJsModule> = loadVendorSheetJs): SheetJsMatchTableFileParser {
  return new SheetJsMatchTableFileParser(
    () => {
      loadCount += 1;
      return load();
    },
    new ImportTextDecoder(),
    new ImportHeaderResolver(),
    { maxBytes },
    createLogger('test/sheetjs-parser', { level: 'DEBUG', sink }),
  );
}

beforeEach(() => {
  sink = new RecordingSink();
  loadCount = 0;
});

describe('SheetJsMatchTableFileParser.parse（実ファイル）', () => {
  it('parse_utf8CsvWithBom_returnsAllRowsWithRealRowNumbers', async () => {
    const outcome = await newParser().parse({ fileName: 'match-table-utf8.csv', bytes: await fixtureBytes(utf8CsvUrl) });
    expect(valuesOf(outcome)).toEqual(EXPECTED_ROWS);
    expect(outcome).toMatchObject({ ok: true, detectedEncoding: 'UTF-8' });
  });

  it('parse_shiftJisCsvSavedByExcel_returnsSameRowsAsUtf8', async () => {
    const outcome = await newParser().parse({ fileName: 'match-table-sjis.csv', bytes: await fixtureBytes(sjisCsvUrl) });
    expect(valuesOf(outcome)).toEqual(EXPECTED_ROWS);
    expect(outcome).toMatchObject({ ok: true, detectedEncoding: 'Shift_JIS' });
  });

  it('parse_xlsxFile_returnsSameRowsAsCsv', async () => {
    const outcome = await newParser().parse({ fileName: 'match-table.xlsx', bytes: await fixtureBytes(xlsxUrl) });
    expect(valuesOf(outcome)).toEqual(EXPECTED_ROWS);
    expect(outcome).toMatchObject({ ok: true, detectedEncoding: 'xlsx' });
  });

  it('parse_upperCaseExtensions_areAccepted', async () => {
    const csv = await newParser().parse({ fileName: 'TABLE.CSV', bytes: await fixtureBytes(utf8CsvUrl) });
    const xlsx = await newParser().parse({ fileName: 'TABLE.XLSX', bytes: await fixtureBytes(xlsxUrl) });
    expect(valuesOf(csv)).toEqual(EXPECTED_ROWS);
    expect(valuesOf(xlsx)).toEqual(EXPECTED_ROWS);
  });

  it('parse_invalidContentCsv_returnsRawValuesWithoutValidating', async () => {
    const outcome = await newParser().parse({ fileName: 'match-table-invalid.csv', bytes: await fixtureBytes(invalidCsvUrl) });
    const rows = valuesOf(outcome);
    expect(rows).toHaveLength(5);
    expect(rows[0]).toEqual(['2', 'x', 'A', '山田・佐藤', '鈴木・高橋']);
    expect(rows[1]?.[2]).toBe('Z');
    expect(rows[2]?.[3]).toBe('山田・佐藤・鈴木');
  });

  it('parse_excelNumericRoundCell_isReadAsText', async () => {
    const sheetJs = (await loadVendorSheetJs()) as unknown as {
      utils: { aoa_to_sheet(rows: unknown[][]): unknown; book_new(): unknown; book_append_sheet(book: unknown, sheet: unknown, name: string): void };
      write(book: unknown, options: { type: 'array'; bookType: 'xlsx' }): ArrayBuffer;
    };
    const book = sheetJs.utils.book_new();
    sheetJs.utils.book_append_sheet(book, sheetJs.utils.aoa_to_sheet([['ラウンド', 'コート', 'ペア1', 'ペア2'], [1, 'A', '山田・佐藤', '鈴木・高橋']]), 'Sheet1');
    const bytes = sheetJs.write(book, { type: 'array', bookType: 'xlsx' });
    const outcome = await newParser().parse({ fileName: 'numeric.xlsx', bytes });
    expect(valuesOf(outcome)).toEqual([['2', '1', 'A', '山田・佐藤', '鈴木・高橋']]);
  });
});

describe('SheetJsMatchTableFileParser.parse（CSVの形のゆれ）', () => {
  it('parse_blankLineBetweenRows_isSkippedAndRowNumbersAreKept', async () => {
    const csv = 'ラウンド,コート,ペア1,ペア2\r\n1,A,山田・佐藤,鈴木・高橋\r\n\r\n,,,\r\n2,A,山田・鈴木,田中・渡辺\r\n';
    const outcome = await newParser().parse({ fileName: 'gap.csv', bytes: textBytes(csv) });
    expect(valuesOf(outcome)).toEqual([
      ['2', '1', 'A', '山田・佐藤', '鈴木・高橋'],
      ['5', '2', 'A', '山田・鈴木', '田中・渡辺'],
    ]);
  });

  it('parse_reorderedAndExtraColumns_areMappedByHeader', async () => {
    const csv = '備考,ペア2,コート,ペア1,ラウンド\n x,鈴木・高橋,A,山田・佐藤,1\n';
    const outcome = await newParser().parse({ fileName: 'reordered.csv', bytes: textBytes(csv) });
    expect(valuesOf(outcome)).toEqual([['2', '1', 'A', '山田・佐藤', '鈴木・高橋']]);
  });

  it('parse_quotedCellWithComma_keepsCommaInsideCell', async () => {
    const csv = 'ラウンド,コート,ペア1,ペア2\n1,A,"山田,佐藤",鈴木・高橋\n';
    const outcome = await newParser().parse({ fileName: 'quoted.csv', bytes: textBytes(csv) });
    expect(valuesOf(outcome)).toEqual([['2', '1', 'A', '山田,佐藤', '鈴木・高橋']]);
  });

  it('parse_leadingZeroRound_isKeptAsText', async () => {
    const csv = 'ラウンド,コート,ペア1,ペア2\n01,A,山田・佐藤,鈴木・高橋\n';
    const outcome = await newParser().parse({ fileName: 'zero.csv', bytes: textBytes(csv) });
    expect(valuesOf(outcome)[0]?.[1]).toBe('01');
  });

  it('parse_headerOnly_returnsEmptyRows', async () => {
    const outcome = await newParser().parse({ fileName: 'header.csv', bytes: textBytes('ラウンド,コート,ペア1,ペア2\n') });
    expect(outcome).toMatchObject({ ok: true, rows: [] });
  });

  it('parse_emptyFile_returnsEmptyRows', async () => {
    const outcome = await newParser().parse({ fileName: 'empty.csv', bytes: new ArrayBuffer(0) });
    expect(outcome).toMatchObject({ ok: true, rows: [] });
  });
});

describe('SheetJsMatchTableFileParser.parse（回復不能な問題）', () => {
  it('parse_missingColumns_returnsOneIssuePerMissingColumn', async () => {
    const outcome = await newParser().parse({ fileName: 'missing.csv', bytes: textBytes('ラウンド,ペア1\n1,山田・佐藤\n') });
    expect(outcome).toEqual({
      ok: false,
      issues: [
        { rowNumber: null, column: 'コート', code: 'MISSING_COLUMN', params: { column: 'コート' } },
        { rowNumber: null, column: 'ペア2', code: 'MISSING_COLUMN', params: { column: 'ペア2' } },
      ],
    });
  });

  it('parse_fileOverMaxBytes_returnsFileTooLargeWithoutLoadingSheetJs', async () => {
    const bytes = await fixtureBytes(utf8CsvUrl);
    const outcome = await newParser(bytes.byteLength - 1).parse({ fileName: 'big.csv', bytes });
    expect(outcome).toMatchObject({ ok: false, issues: [{ code: 'FILE_TOO_LARGE' }] });
    expect(loadCount).toBe(0);
  });

  it('parse_fileExactlyMaxBytes_isAccepted', async () => {
    const bytes = await fixtureBytes(utf8CsvUrl);
    const outcome = await newParser(bytes.byteLength).parse({ fileName: 'exact.csv', bytes });
    expect(outcome.ok).toBe(true);
  });

  it.each(['table.xls', 'table.txt', 'table', 'table.csv.exe'])('parse_unsupportedExtension_%s_returnsFileUnsupported', async (fileName) => {
    const outcome = await newParser().parse({ fileName, bytes: textBytes('a') });
    expect(outcome).toMatchObject({ ok: false, issues: [{ code: 'FILE_UNSUPPORTED' }] });
    expect(loadCount).toBe(0);
  });

  it('parse_xlsxExtensionButNotZip_returnsFileUnsupported', async () => {
    const outcome = await newParser().parse({ fileName: 'fake.xlsx', bytes: textBytes('ラウンド,コート,ペア1,ペア2\n') });
    expect(outcome).toMatchObject({ ok: false, issues: [{ code: 'FILE_UNSUPPORTED' }] });
  });

  it('parse_corruptedZipBody_returnsFileUnsupportedAndLogsErrorWithoutFileName', async () => {
    const bytes = Uint8Array.from([0x50, 0x4b, 0x03, 0x04, 0x00, 0x01, 0x02, 0x03, 0x04]).buffer;
    const outcome = await newParser().parse({ fileName: '秘密の名前.xlsx', bytes });
    expect(outcome).toMatchObject({ ok: false, issues: [{ code: 'FILE_UNSUPPORTED' }] });
    expect(sink.includes('[ERROR]')).toBe(true);
    expect(sink.includes('秘密の名前')).toBe(false);
  });

  it('parse_csvBytesInvalidInBothEncodings_returnsEncodingSuspect', async () => {
    const outcome = await newParser().parse({ fileName: 'broken.csv', bytes: Uint8Array.from([0x31, 0xff, 0xff, 0x41]).buffer });
    expect(outcome).toMatchObject({ ok: false, issues: [{ code: 'ENCODING_SUSPECT' }] });
    expect(loadCount).toBe(0);
  });

  it('parse_whenSheetJsFailsToLoad_returnsFileUnsupportedAndLogsError', async () => {
    const outcome = await newParser(DEFAULT_MAX_IMPORT_BYTES, () => Promise.reject(new Error('読み込めません'))).parse({
      fileName: 'a.csv',
      bytes: await fixtureBytes(utf8CsvUrl),
    });
    expect(outcome).toMatchObject({ ok: false, issues: [{ code: 'FILE_UNSUPPORTED' }] });
    expect(sink.includes('[ERROR]')).toBe(true);
  });

  it('parse_calledTwice_loadsSheetJsOnEachParseButWorksRepeatedly', async () => {
    const parser = newParser();
    const bytes = await fixtureBytes(utf8CsvUrl);
    expect(valuesOf(await parser.parse({ fileName: 'a.csv', bytes }))).toEqual(EXPECTED_ROWS);
    expect(valuesOf(await parser.parse({ fileName: 'a.csv', bytes }))).toEqual(EXPECTED_ROWS);
    expect(loadCount).toBe(2);
  });
});

describe('loadSheetJsModule', () => {
  it('loadSheetJsModule_withModuleExposingApiOnNamespace_usesNamespace', async () => {
    const api = { read: () => ({ SheetNames: [], Sheets: {} }), utils: { sheet_to_json: () => [] } };
    expect(await loadSheetJsModule(() => Promise.resolve(api), {})).toBe(api);
  });

  it('loadSheetJsModule_withApiOnDefaultExport_usesDefault', async () => {
    const api = { read: () => ({ SheetNames: [], Sheets: {} }), utils: { sheet_to_json: () => [] } };
    expect(await loadSheetJsModule(() => Promise.resolve({ default: api }), {})).toBe(api);
  });

  it('loadSheetJsModule_withEmptyNamespaceAndGlobal_usesGlobalXlsx', async () => {
    const api = { read: () => ({ SheetNames: [], Sheets: {} }), utils: { sheet_to_json: () => [] } };
    expect(await loadSheetJsModule(() => Promise.resolve({}), { XLSX: api })).toBe(api);
  });

  it('loadSheetJsModule_withNoApiAnywhere_throws', async () => {
    await expect(loadSheetJsModule(() => Promise.resolve({}), {})).rejects.toThrow('SheetJS');
  });

  it('loadSheetJsModule_realVendorModule_exposesReadAndSheetToJson', async () => {
    const module = await loadVendorSheetJs();
    expect(typeof module.read).toBe('function');
    expect(typeof module.utils.sheet_to_json).toBe('function');
  });
});
