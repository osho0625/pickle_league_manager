/**
 * 秘密の値（開発者 PIN・運営 PIN）の混入検査に使う純粋関数。入出力は scripts/check-secret-leak.mjs が担当する。
 * 値そのものは結果に含めない（ファイル・行番号・コミットの短縮ハッシュだけを返す）。
 * 設計: delta-design-release.md 3章（check-secret-leak.mjs）。
 */
/** 値が短すぎると誤検出が増えるため、検査を拒否する最小の長さ。 */
export const MIN_VALUE_LENGTH = 8;
/** base64 の断片を作るときの、断片の最小の長さ（これより短いと誤検出が増える）。 */
const MIN_FRAGMENT_LENGTH = 6;
/** @param {string} text */
const jsonEscape = (text) => JSON.stringify(text).slice(1, -1);
/** @param {string} text */
const sqlDouble = (text) => text.replaceAll("'", "''");
/** @param {string} text */
const urlEncode = (text) => encodeURIComponent(text);
/**
 * base64 の断片（値がどの位置に埋め込まれても変わらない部分）。位置は 3 通りで、前後に依存する先頭・末尾の文字は除く。
 * base64url（+/ を -_ に置き換えた形）も返す。
 * @param {string} text
 * @returns {string[]}
 */
function base64Fragments(text) {
  const bytes = Buffer.from(text, 'utf8');
  const starts = [0, 2, 3];
  const fragments = [];
  for (let prefix = 0; prefix < 3; prefix += 1) {
    const encoded = Buffer.concat([Buffer.alloc(prefix, 0x41), bytes]).toString('base64');
    const remainder = (prefix + bytes.length) % 3;
    const end = remainder === 0 ? encoded.length : remainder === 1 ? encoded.length - 3 : encoded.length - 2;
    const fragment = encoded.slice(starts[prefix], end);
    if (fragment.length >= MIN_FRAGMENT_LENGTH) {
      fragments.push(fragment, fragment.replaceAll('+', '-').replaceAll('/', '_'));
    }
  }
  return fragments;
}
/**
 * 照合する形を作る。値そのもの＋エンコード変形（JSON の文字列エスケープ・SQL の `''` 二重化・URL エンコード・Base64。
 * JSON・URL は2重のものも含む。Base64 は値・JSON・SQL・URL の各形に対して作る）。
 * @param {string} value 秘密の値
 * @returns {string[]} 重複を除いた、照合する文字列（値そのものを含む）
 * @throws {RangeError} 値が短すぎるとき
 */
export function buildVariants(value) {
  if (typeof value !== 'string' || value.length < MIN_VALUE_LENGTH) {
    throw new RangeError(`値が短すぎます（${MIN_VALUE_LENGTH}文字以上）`);
  }
  const forms = new Set([value, jsonEscape(value), sqlDouble(value), urlEncode(value)]);
  forms.add(jsonEscape(jsonEscape(value)));
  forms.add(urlEncode(urlEncode(value)));
  forms.add(sqlDouble(jsonEscape(value)));
  const variants = new Set(forms);
  for (const form of forms) {
    for (const fragment of base64Fragments(form)) variants.add(fragment);
  }
  return [...variants].filter((variant) => variant !== '');
}
/**
 * テキストの中で、いずれかの形が現れる行の番号（1始まり）を返す。
 * @param {string} text
 * @param {readonly string[]} variants
 * @returns {number[]}
 */
export function findLeakLines(text, variants) {
  const lines = [];
  const all = text.split('\n');
  for (let index = 0; index < all.length; index += 1) {
    const line = all[index];
    if (variants.some((variant) => line.includes(variant))) lines.push(index + 1);
  }
  return lines;
}
/**
 * `git log --all -p` の出力を、塊（チャンク）で受けて照合する。出力全体をメモリに持たない。
 * コミットの短縮ハッシュ・ファイルパス・行番号（追加行は新しい側、削除行は古い側）だけを記録する。
 */
export class GitLogScanner {
  /** @param {readonly string[]} variants */
  constructor(variants) {
    this.variants = variants;
    this.findings = [];
    this.pending = '';
    this.commit = '';
    this.file = '';
    this.oldLine = 0;
    this.newLine = 0;
    this.inHunk = false;
  }
  /** @param {string} chunk */
  feed(chunk) {
    const text = this.pending + chunk;
    const lines = text.split('\n');
    this.pending = lines.pop() ?? '';
    for (const line of lines) this.#scanLine(line);
  }
  /** 残りの行を処理して、見つかった箇所を返す。 */
  finish() {
    if (this.pending !== '') this.#scanLine(this.pending);
    this.pending = '';
    return this.findings;
  }
  /** @param {string} rawLine */
  #scanLine(rawLine) {
    const line = rawLine.endsWith('\r') ? rawLine.slice(0, -1) : rawLine;
    const commit = /^commit ([0-9a-f]{40})/.exec(line);
    if (commit !== null) {
      this.commit = commit[1].slice(0, 7);
      this.file = '';
      this.inHunk = false;
      return;
    }
    const header = /^diff --git a\/(.*) b\/(.*)$/.exec(line);
    if (header !== null) {
      this.file = header[2];
      this.inHunk = false;
      return;
    }
    const hunk = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(line);
    if (hunk !== null) {
      this.oldLine = Number(hunk[1]);
      this.newLine = Number(hunk[2]);
      this.inHunk = true;
      return;
    }
    if (!this.inHunk) {
      // コミットメッセージ・ファイルのヘッダー行（`--- a/...`・`+++ b/...` を含む）。メッセージ本文も照合する。
      if (this.#matches(line)) this.#record(this.file === '' ? '(コミットメッセージ)' : this.file, 0);
      return;
    }
    const marker = line.charAt(0);
    const body = line.slice(1);
    if (marker === '+') {
      if (this.#matches(body)) this.#record(this.file, this.newLine);
      this.newLine += 1;
    } else if (marker === '-') {
      if (this.#matches(body)) this.#record(this.file, this.oldLine);
      this.oldLine += 1;
    } else if (marker === ' ') {
      this.oldLine += 1;
      this.newLine += 1;
    }
  }
  /** @param {string} text */
  #matches(text) {
    return this.variants.some((variant) => text.includes(variant));
  }
  /**
   * @param {string} file
   * @param {number} line
   */
  #record(file, line) {
    this.findings.push({ commit: this.commit, file, line });
  }
}