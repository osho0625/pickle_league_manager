/**
 * 取込試験用の実ファイル（UTF-8 CSV・Shift_JIS CSV・xlsx・不正CSV）を生成する。
 * 実行: node tests/fixtures/generate-match-table-fixtures.mjs
 *
 * 日本語 Windows の Excel が保存するファイルと同じ形にする:
 * - UTF-8 CSV は「CSV UTF-8（コンマ区切り）」相当（BOM 付き・改行 CRLF）
 * - Shift_JIS CSV は「CSV（コンマ区切り）」相当（Windows-31J・BOM なし・改行 CRLF）
 * - xlsx は SheetJS（vendor）で書き出した1シートのブック
 * 実際の Excel 保存ファイルでの確認は manual-test-plan.md の手動試験で行う。
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
/** vendor の SheetJS は UMD。package.json が type: module のため require では公開APIが得られないので、スクリプトとして評価して取り出す。 */
const sheetJsSource = readFileSync(join(here, '..', '..', 'vendor', 'sheetjs', 'xlsx.mini.min.js'), 'utf8');
const XLSX = runInNewContext(`${sheetJsSource}\n;XLSX`);

const HEADER = ['ラウンド', 'コート', 'ペア1', 'ペア2'];

/** 標準の試合表（3ラウンド×2コート。R2コートBの2枠目がOPEN）。区切り文字は ・ と / を混在させる。 */
const VALID_ROWS = [
  ['1', 'A', '山田・佐藤', '鈴木・高橋'],
  ['1', 'B', '田中/伊藤', '渡辺・中村'],
  ['2', 'A', '山田・鈴木', '田中・渡辺'],
  ['2', 'B', '佐藤・高橋', '伊藤・OPEN'],
  ['3', 'A', '山田・伊藤', '佐藤・中村'],
  ['3', 'B', '鈴木・田中', '高橋/渡辺'],
];

/** 検証エラーになる行（列は揃っているので解析は成功し、検証でエラーになる）。 */
const INVALID_ROWS = [
  ['x', 'A', '山田・佐藤', '鈴木・高橋'],
  ['1', 'Z', '田中・伊藤', '渡辺・中村'],
  ['1', 'B', '山田・佐藤・鈴木', '高橋・小林'],
  ['3', 'A', '山田・伊藤', '佐藤・中村'],
  ['3', 'A', '鈴木・田中', '高橋・渡辺'],
];

/** 行配列を CRLF 区切りの CSV 文字列にする（セルにカンマ・引用符・改行は含めない）。 */
function toCsv(rows) {
  return [HEADER, ...rows].map((row) => row.join(',')).join('\r\n') + '\r\n';
}

/** Windows-31J の逆引き表（文字→バイト列）を、標準の TextDecoder から作る。 */
function buildCp932Table() {
  const decoder = new TextDecoder('shift_jis');
  const table = new Map();
  for (let byte = 0x20; byte < 0x7f; byte += 1) {
    table.set(String.fromCharCode(byte), [byte]);
  }
  for (let lead = 0x81; lead <= 0xfc; lead += 1) {
    if (lead > 0x9f && lead < 0xe0) continue;
    for (let trail = 0x40; trail <= 0xfc; trail += 1) {
      if (trail === 0x7f) continue;
      const text = decoder.decode(Uint8Array.from([lead, trail]));
      if (text.length === 1 && text !== '\uFFFD' && !table.has(text)) {
        table.set(text, [lead, trail]);
      }
    }
  }
  return table;
}

/** 文字列を Windows-31J のバイト列にする。表にない文字は例外にする。 */
function encodeCp932(text) {
  const table = buildCp932Table();
  const bytes = [];
  for (const char of text) {
    const encoded = table.get(char) ?? (char === '\r' ? [0x0d] : char === '\n' ? [0x0a] : null);
    if (encoded === null) {
      throw new Error(`Shift_JIS で表せない文字です: ${char}`);
    }
    bytes.push(...encoded);
  }
  return Uint8Array.from(bytes);
}

const utf8Bom = Uint8Array.from([0xef, 0xbb, 0xbf]);
const utf8Body = new TextEncoder().encode(toCsv(VALID_ROWS));
writeFileSync(join(here, 'match-table-utf8.csv'), Buffer.concat([utf8Bom, utf8Body]));
writeFileSync(join(here, 'match-table-sjis.csv'), encodeCp932(toCsv(VALID_ROWS)));
writeFileSync(join(here, 'match-table-invalid.csv'), Buffer.concat([utf8Bom, new TextEncoder().encode(toCsv(INVALID_ROWS))]));

const sheet = XLSX.utils.aoa_to_sheet([HEADER, ...VALID_ROWS]);
const book = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(book, sheet, 'シート1');
writeFileSync(join(here, 'match-table.xlsx'), XLSX.write(book, { type: 'buffer', bookType: 'xlsx' }));
console.log('fixtures generated');
