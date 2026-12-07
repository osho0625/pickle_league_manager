/** 名簿の人の性別。`UNSET`（未設定）は組み合わせの判定では男として扱う。 */
export type Gender = 'MALE' | 'FEMALE' | 'UNSET';

/** 取り込みの表記が読めなかったことを表す印。 */
export type GenderToken = Gender | 'INVALID';

const MALE_TOKENS: ReadonlySet<string> = new Set(['男', '男性', 'm']);
const FEMALE_TOKENS: ReadonlySet<string> = new Set(['女', '女性', 'f']);

/**
 * 組み合わせの判定に使う性別を返す。未設定は男（AC-009・AC-027）。
 * @param gender 名簿の性別
 * @returns 男または女
 */
export function effectiveGender(gender: Gender): 'MALE' | 'FEMALE' {
  return gender === 'FEMALE' ? 'FEMALE' : 'MALE';
}

/**
 * CSV・手動入力の性別の表記を読む。前後の空白は除く。M・F は大文字小文字を問わない（AC-008・AC-070）。
 * @param raw 性別の表記（例: `男`・`女性`・`m`・空文字）
 * @returns 読めたら性別（空は `UNSET`）、読めなければ `INVALID`
 */
export function parseGenderToken(raw: string): GenderToken {
  const token = raw.trim().toLowerCase();
  if (token === '') {
    return 'UNSET';
  }
  if (MALE_TOKENS.has(token)) {
    return 'MALE';
  }
  if (FEMALE_TOKENS.has(token)) {
    return 'FEMALE';
  }
  return 'INVALID';
}