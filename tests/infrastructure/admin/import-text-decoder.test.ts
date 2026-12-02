import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ImportTextDecoder } from '@/infrastructure/admin/import-text-decoder';

/** 実ファイル（Excel 保存相当のバイト列）を読み、ArrayBuffer にする。 */
function fixtureBytes(fileName: string): ArrayBuffer {
  const buffer = readFileSync(new URL(`../../fixtures/${fileName}`, import.meta.url));
  return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer;
}

function bytesOf(...values: number[]): ArrayBuffer {
  return Uint8Array.from(values).buffer;
}

const decoder = new ImportTextDecoder();
const HEADER_LINE = 'ラウンド,コート,ペア1,ペア2';

describe('ImportTextDecoder.decode', () => {
  it('decode_utf8CsvWithBom_returnsTextWithoutBomAsUtf8', () => {
    const result = decoder.decode(fixtureBytes('match-table-utf8.csv'));
    expect(result?.encoding).toBe('UTF-8');
    expect(result?.text.startsWith(HEADER_LINE)).toBe(true);
    expect(result?.text.includes('\uFEFF')).toBe(false);
  });

  it('decode_utf8CsvWithoutBom_returnsTextAsUtf8', () => {
    const result = decoder.decode(new TextEncoder().encode(`${HEADER_LINE}\r\n1,A,山田・佐藤,鈴木・高橋\r\n`).buffer as ArrayBuffer);
    expect(result).toEqual({ text: `${HEADER_LINE}\r\n1,A,山田・佐藤,鈴木・高橋\r\n`, encoding: 'UTF-8' });
  });

  it('decode_shiftJisCsvSavedByExcel_fallsBackToShiftJis', () => {
    const result = decoder.decode(fixtureBytes('match-table-sjis.csv'));
    expect(result?.encoding).toBe('Shift_JIS');
    expect(result?.text.startsWith(HEADER_LINE)).toBe(true);
    expect(result?.text).toContain('田中/伊藤');
    expect(result?.text).toContain('伊藤・OPEN');
  });

  it('decode_shiftJisAndUtf8Fixtures_yieldSameText', () => {
    const utf8 = decoder.decode(fixtureBytes('match-table-utf8.csv'));
    const sjis = decoder.decode(fixtureBytes('match-table-sjis.csv'));
    expect(sjis?.text).toBe(utf8?.text);
  });

  it('decode_asciiOnly_isTreatedAsUtf8', () => {
    expect(decoder.decode(bytesOf(0x31, 0x2c, 0x41))).toEqual({ text: '1,A', encoding: 'UTF-8' });
  });

  it('decode_emptyBytes_returnsEmptyUtf8Text', () => {
    expect(decoder.decode(new ArrayBuffer(0))).toEqual({ text: '', encoding: 'UTF-8' });
  });

  it('decode_bytesInvalidInBothEncodings_returnsNull', () => {
    // 0xFF は UTF-8 としても Windows-31J としても不正。
    expect(decoder.decode(bytesOf(0x31, 0xff, 0xff, 0x41))).toBeNull();
  });

  it('decode_shiftJisLeadByteWithoutTrailByte_returnsNull', () => {
    // Shift_JIS の先頭バイト 0x83 で終わる切れた入力は、置換文字になるため読めないものとする。
    expect(decoder.decode(bytesOf(0x31, 0x2c, 0x83))).toBeNull();
  });

  it('decode_utf8ContainingReplacementCharacter_returnsNull', () => {
    expect(decoder.decode(new TextEncoder().encode('1,A,\uFFFD').buffer as ArrayBuffer)).toBeNull();
  });
});
