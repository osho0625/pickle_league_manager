import { describe, expect, it } from 'vitest';
import { ImportTextDecoder } from '@/infrastructure/admin/import-text-decoder';
import { TextDecoderRosterCsvReader } from '@/infrastructure/admin/text-decoder-roster-csv-reader';
/** 実ブラウザの `TextDecoder` で、実際のバイト列を読む（文字コードの判別も実物）。 */
const CONTENT = '名前,性別\n山口,男\n田中,女\n';
/** 「山口」「田中」を含む名簿を Shift_JIS で保存したバイト列（名前,性別 の見出しと2行）。 */
const SHIFT_JIS_BYTES = new Uint8Array([
  0x96, 0xbc, 0x91, 0x4f, 0x2c, 0x90, 0xab, 0x95, 0xca, 0x0a, // 名前,性別\n
  0x8e, 0x52, 0x8c, 0xfb, 0x2c, 0x92, 0x6a, 0x0a, // 山口,男\n
  0x93, 0x63, 0x92, 0x86, 0x2c, 0x8f, 0x97, 0x0a, // 田中,女\n
]);
function toBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}
function utf8(text: string, withBom: boolean): ArrayBuffer {
  const body = new TextEncoder().encode(text);
  const bytes = withBom ? new Uint8Array([0xef, 0xbb, 0xbf, ...body]) : body;
  return toBuffer(bytes);
}
const reader = (options?: { maxBytes?: number }): TextDecoderRosterCsvReader => new TextDecoderRosterCsvReader(new ImportTextDecoder(), options);
describe('TextDecoderRosterCsvReader', () => {
  it('read_withUtf8WithoutBom_returnsText_AC071', () => {
    expect(reader().read(utf8(CONTENT, false))).toEqual({ ok: true, text: CONTENT });
  });
  it('read_withUtf8WithBom_returnsTextWithoutBom_AC071', () => {
    const outcome = reader().read(utf8(CONTENT, true));
    expect(outcome).toEqual({ ok: true, text: CONTENT });
  });
  it('read_withShiftJis_returnsSameTextAsUtf8_AC071', () => {
    expect(reader().read(toBuffer(SHIFT_JIS_BYTES))).toEqual({ ok: true, text: CONTENT });
  });
  it('read_sameContentInThreeEncodings_returnsIdenticalText_AC071', () => {
    const texts = [utf8(CONTENT, false), utf8(CONTENT, true), toBuffer(SHIFT_JIS_BYTES)].map((bytes) => {
      const outcome = reader().read(bytes);
      return outcome.ok ? outcome.text : null;
    });
    expect(new Set(texts).size).toBe(1);
  });
  it('read_withExactlyMaxBytes_isAccepted', () => {
    const bytes = new TextEncoder().encode('a'.repeat(100));
    expect(reader({ maxBytes: 100 }).read(toBuffer(bytes)).ok).toBe(true);
  });
  it('read_withOneByteOverMax_returnsTooLarge', () => {
    const bytes = new TextEncoder().encode('a'.repeat(101));
    expect(reader({ maxBytes: 100 }).read(toBuffer(bytes))).toEqual({ ok: false, reason: 'TOO_LARGE' });
  });
  it('read_withDefaultLimit_acceptsOneMegabyteAndRejectsOneMoreByte', () => {
    expect(reader().read(new ArrayBuffer(1_048_577))).toEqual({ ok: false, reason: 'TOO_LARGE' });
    expect(reader().read(toBuffer(new TextEncoder().encode('a'.repeat(1_048_576)))).ok).toBe(true);
  });
  it('read_withBinaryBytes_returnsUnreadable', () => {
    const binary = new Uint8Array([0xff, 0xfe, 0xfd, 0x00, 0x81, 0x20, 0x80]);
    expect(reader().read(toBuffer(binary))).toEqual({ ok: false, reason: 'UNREADABLE' });
  });
  it('read_withEmptyBytes_returnsEmptyText', () => {
    expect(reader().read(new ArrayBuffer(0))).toEqual({ ok: true, text: '' });
  });
});
