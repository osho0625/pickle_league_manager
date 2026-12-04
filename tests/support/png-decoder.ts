import { inflateSync } from 'node:zlib';

/** 読み取った PNG の画素。`data` は行ごとに隙間なく並ぶ（幅×チャンネル数×高さ バイト）。 */
export interface DecodedPng {
  readonly width: number;
  readonly height: number;
  /** 3（RGB）または 4（RGBA）。 */
  readonly channels: number;
  readonly data: Uint8Array;
}

const SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const COLOR_TYPE_RGB = 2;
const COLOR_TYPE_RGBA = 6;
const BIT_DEPTH_8 = 8;
const FILTER_NONE = 0;
const FILTER_SUB = 1;
const FILTER_UP = 2;
const FILTER_AVERAGE = 3;
const FILTER_PAETH = 4;

function paeth(left: number, up: number, upLeft: number): number {
  const estimate = left + up - upLeft;
  const distanceLeft = Math.abs(estimate - left);
  const distanceUp = Math.abs(estimate - up);
  const distanceUpLeft = Math.abs(estimate - upLeft);
  if (distanceLeft <= distanceUp && distanceLeft <= distanceUpLeft) return left;
  return distanceUp <= distanceUpLeft ? up : upLeft;
}

function readChunks(bytes: Uint8Array): { type: string; body: Uint8Array }[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const chunks: { type: string; body: Uint8Array }[] = [];
  let offset = SIGNATURE.length;
  while (offset + 8 <= bytes.length) {
    const length = view.getUint32(offset);
    const type = String.fromCharCode(...bytes.subarray(offset + 4, offset + 8));
    const bodyStart = offset + 8;
    if (bodyStart + length + 4 > bytes.length) throw new Error(`PNG のチャンク ${type} が途中で終わっています`);
    chunks.push({ type, body: bytes.subarray(bodyStart, bodyStart + length) });
    offset = bodyStart + length + 4;
    if (type === 'IEND') break;
  }
  return chunks;
}

function unfilter(raw: Uint8Array, width: number, height: number, channels: number): Uint8Array {
  const stride = width * channels;
  if (raw.length !== (stride + 1) * height) throw new Error('PNG の画素データの長さが一致しません');
  const out = new Uint8Array(stride * height);
  for (let y = 0; y < height; y += 1) {
    const filter = raw[y * (stride + 1)];
    const rowIn = y * (stride + 1) + 1;
    const rowOut = y * stride;
    for (let x = 0; x < stride; x += 1) {
      const value = raw[rowIn + x] ?? 0;
      const left = x >= channels ? (out[rowOut + x - channels] ?? 0) : 0;
      const up = y > 0 ? (out[rowOut - stride + x] ?? 0) : 0;
      const upLeft = y > 0 && x >= channels ? (out[rowOut - stride + x - channels] ?? 0) : 0;
      let predicted: number;
      if (filter === FILTER_NONE) predicted = 0;
      else if (filter === FILTER_SUB) predicted = left;
      else if (filter === FILTER_UP) predicted = up;
      else if (filter === FILTER_AVERAGE) predicted = Math.floor((left + up) / 2);
      else if (filter === FILTER_PAETH) predicted = paeth(left, up, upLeft);
      else throw new Error(`PNG のフィルタ種別 ${String(filter)} は未対応です`);
      out[rowOut + x] = (value + predicted) & 0xff;
    }
  }
  return out;
}

/**
 * PNG（8bit の RGB または RGBA・非インターレース）を画素に読む。
 * それ以外の形式・壊れたファイルは例外にする。
 */
export function decodePng(bytes: Uint8Array): DecodedPng {
  if (bytes.length < SIGNATURE.length || SIGNATURE.some((value, index) => bytes[index] !== value)) {
    throw new Error('PNG の署名が正しくありません');
  }
  const chunks = readChunks(bytes);
  const header = chunks.find((chunk) => chunk.type === 'IHDR');
  if (header === undefined || header.body.length < 13) throw new Error('PNG の IHDR がありません');
  const view = new DataView(header.body.buffer, header.body.byteOffset, header.body.byteLength);
  const width = view.getUint32(0);
  const height = view.getUint32(4);
  const bitDepth = header.body[8];
  const colorType = header.body[9];
  const interlace = header.body[12];
  if (bitDepth !== BIT_DEPTH_8) throw new Error(`PNG のビット深度 ${String(bitDepth)} は未対応です`);
  if (colorType !== COLOR_TYPE_RGB && colorType !== COLOR_TYPE_RGBA) {
    throw new Error(`PNG の色種別 ${String(colorType)} は未対応です`);
  }
  if (interlace !== 0) throw new Error('インターレースの PNG は未対応です');
  const channels = colorType === COLOR_TYPE_RGB ? 3 : 4;
  const compressed = Buffer.concat(chunks.filter((chunk) => chunk.type === 'IDAT').map((chunk) => chunk.body));
  if (compressed.length === 0) throw new Error('PNG の IDAT がありません');
  const raw = new Uint8Array(inflateSync(compressed));
  return { width, height, channels, data: unfilter(raw, width, height, channels) };
}
