/** 禁止文字: 制御文字・書式文字・行区切り・段落区切り（Cc/Cf/Zl/Zp）と、HTMLタグの入口になる `<` `>`。 */
const FORBIDDEN_CHAR_PATTERN = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}<>]/u;

/**
 * 名称の保存前正規化を行う。NFKC正規化 → 前後の空白除去 → 連続する空白を半角空白1つに畳む。
 * @param raw 入力された文字列
 * @returns 正規化した文字列
 */
export function normalizeText(raw: string): string {
  return raw.normalize('NFKC').replace(/\s+/gu, ' ').trim();
}

/**
 * Unicodeコードポイント数を数える（絵文字などのサロゲートペアを1文字として数える）。
 * @param text 対象の文字列
 * @returns コードポイント数
 */
export function countCodePoints(text: string): number {
  return Array.from(text).length;
}

/**
 * 禁止文字（制御文字・書式文字・行/段落区切り・`<`・`>`）を含むか判定する。
 * @param text 対象の文字列
 * @returns 含むなら true
 */
export function hasForbiddenChar(text: string): boolean {
  return FORBIDDEN_CHAR_PATTERN.test(text);
}
