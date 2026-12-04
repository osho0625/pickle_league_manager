import { crc32, deflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { decodePng } from './png-decoder';

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function chunk(type: string, body: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(body.length);
  const typeAndBody = Buffer.concat([Buffer.from(type, 'ascii'), body]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(typeAndBody));
  return Buffer.concat([length, typeAndBody, crc]);
}

function header(width: number, height: number, bitDepth: number, colorType: number, interlace: number): Buffer {
  const body = Buffer.alloc(13);
  body.writeUInt32BE(width, 0);
  body.writeUInt32BE(height, 4);
  body[8] = bitDepth;
  body[9] = colorType;
  body[12] = interlace;
  return chunk('IHDR', body);
}

/** フィルタ済みの行（先頭1バイトがフィルタ種別）から PNG を組み立てる。 */
function buildPng(options: {
  width: number;
  height: number;
  colorType?: number;
  bitDepth?: number;
  interlace?: number;
  filteredRows: number[][];
}): Uint8Array {
  const { width, height, colorType = 6, bitDepth = 8, interlace = 0, filteredRows } = options;
  const raw = Buffer.from(filteredRows.flat());
  return new Uint8Array(
    Buffer.concat([
      SIGNATURE,
      header(width, height, bitDepth, colorType, interlace),
      chunk('IDAT', deflateSync(raw)),
      chunk('IEND', Buffer.alloc(0)),
    ]),
  );
}

describe('decodePng', () => {
  it('decodePng_withFilterNone_returnsPixelsAsIs', () => {
    const png = buildPng({ width: 2, height: 1, filteredRows: [[0, 10, 20, 30, 255, 40, 50, 60, 128]] });
    const decoded = decodePng(png);
    expect(decoded.width).toBe(2);
    expect(decoded.height).toBe(1);
    expect(decoded.channels).toBe(4);
    expect([...decoded.data]).toEqual([10, 20, 30, 255, 40, 50, 60, 128]);
  });

  it('decodePng_withFilterSub_addsLeftPixel', () => {
    const png = buildPng({ width: 2, height: 1, filteredRows: [[1, 10, 20, 30, 255, 1, 2, 3, 0]] });
    expect([...decodePng(png).data]).toEqual([10, 20, 30, 255, 11, 22, 33, 255]);
  });

  it('decodePng_withFilterUp_addsPixelAbove', () => {
    const png = buildPng({
      width: 1,
      height: 2,
      filteredRows: [
        [0, 10, 20, 30, 40],
        [2, 1, 2, 3, 4],
      ],
    });
    expect([...decodePng(png).data]).toEqual([10, 20, 30, 40, 11, 22, 33, 44]);
  });

  it('decodePng_withFilterAverage_addsAverageOfLeftAndAbove', () => {
    const png = buildPng({
      width: 2,
      height: 2,
      filteredRows: [
        [0, 100, 100, 100, 100, 50, 50, 50, 50],
        [3, 10, 10, 10, 10, 10, 10, 10, 10],
      ],
    });
    // 左端: 左0・上100 の平均50。2画素目: 左60・上50 の平均55。
    expect([...decodePng(png).data]).toEqual([100, 100, 100, 100, 50, 50, 50, 50, 60, 60, 60, 60, 65, 65, 65, 65]);
  });

  it('decodePng_withFilterPaeth_usesNearestNeighbour', () => {
    const png = buildPng({
      width: 2,
      height: 2,
      filteredRows: [
        [0, 10, 10, 10, 10, 20, 20, 20, 20],
        [4, 1, 1, 1, 1, 1, 1, 1, 1],
      ],
    });
    // 左端: 左0・上10・左上0 → 上(10) を使い 11。2画素目: 左11・上20・左上10 → 推定21。上(20)が最も近い → 21。
    expect([...decodePng(png).data]).toEqual([10, 10, 10, 10, 20, 20, 20, 20, 11, 11, 11, 11, 21, 21, 21, 21]);
  });

  it('decodePng_withRgb_returnsThreeChannels', () => {
    const png = buildPng({ width: 2, height: 1, colorType: 2, filteredRows: [[0, 1, 2, 3, 4, 5, 6]] });
    const decoded = decodePng(png);
    expect(decoded.channels).toBe(3);
    expect([...decoded.data]).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('decodePng_withBadSignature_throws', () => {
    const png = buildPng({ width: 1, height: 1, filteredRows: [[0, 1, 2, 3, 4]] });
    png[0] = 0;
    expect(() => decodePng(png)).toThrow('署名');
  });

  it('decodePng_withInterlace_throws', () => {
    const png = buildPng({ width: 1, height: 1, interlace: 1, filteredRows: [[0, 1, 2, 3, 4]] });
    expect(() => decodePng(png)).toThrow('インターレース');
  });

  it('decodePng_with16BitDepth_throws', () => {
    const png = buildPng({ width: 1, height: 1, bitDepth: 16, filteredRows: [[0, 1, 2, 3, 4]] });
    expect(() => decodePng(png)).toThrow('ビット深度');
  });

  it('decodePng_withPaletteColorType_throws', () => {
    const png = buildPng({ width: 1, height: 1, colorType: 3, filteredRows: [[0, 1]] });
    expect(() => decodePng(png)).toThrow('色種別');
  });

  it('decodePng_withUnknownFilterType_throws', () => {
    const png = buildPng({ width: 1, height: 1, filteredRows: [[9, 1, 2, 3, 4]] });
    expect(() => decodePng(png)).toThrow('フィルタ');
  });

  it('decodePng_withWrongDataLength_throws', () => {
    const png = buildPng({ width: 2, height: 1, filteredRows: [[0, 1, 2, 3, 4]] });
    expect(() => decodePng(png)).toThrow('長さ');
  });

  it('decodePng_withEmptyBytes_throws', () => {
    expect(() => decodePng(new Uint8Array(0))).toThrow('署名');
  });
});
