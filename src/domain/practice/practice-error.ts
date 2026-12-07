import type { Result } from '@/domain/common/result';
import type { ValidationIssue } from '@/domain/common/validation-issue';

/** 練習会の操作が失敗した理由。表示文言は持たない（プレゼンテーション層が日本語にする）。 */
export type PracticeErrorCode =
  | 'NAME_REQUIRED'
  | 'NAME_TOO_LONG'
  | 'NAME_INVALID_CHAR'
  | 'NAME_DUPLICATE'
  | 'ROSTER_FULL'
  | 'MEMBER_NOT_FOUND'
  | 'NOT_PARTICIPANT'
  | 'ALREADY_PARTICIPANT'
  | 'COURT_COUNT_INVALID'
  | 'SELF_REFERENCE'
  | 'FIXED_PARTNER_TAKEN'
  | 'FIXED_AND_AVOID_PAIR'
  | 'NO_ROUND'
  | 'ROUND_LIMIT'
  | 'NOT_ENOUGH_PARTICIPANTS'
  | 'SESSION_NOT_FOUND'
  | 'MATCH_NOT_FOUND'
  | 'SWAP_INVALID'
  | 'RESULT_OUT_OF_RANGE';

/** 操作の失敗を値で返すための型。 */
export interface PracticeError {
  readonly code: PracticeErrorCode;
  readonly params?: Readonly<Record<string, string | number>>;
}

/** 練習会の操作の結果。 */
export type PracticeResult<T> = Result<T, PracticeError>;

/**
 * 値の検証の指摘を、名前の操作の失敗に変換する。
 * `REQUIRED`→`NAME_REQUIRED`、`TOO_LONG`→`NAME_TOO_LONG`（params を引き継ぐ）、それ以外→`NAME_INVALID_CHAR`。
 * @param issue 名前の検証の指摘
 * @param prefix 変換先の接頭辞（現在は `NAME` のみ）
 * @returns 操作の失敗
 */
export function fromIssue(issue: ValidationIssue, prefix: 'NAME'): PracticeError {
  switch (issue.code) {
    case 'REQUIRED':
      return { code: `${prefix}_REQUIRED` };
    case 'TOO_LONG':
      return issue.params === undefined
        ? { code: `${prefix}_TOO_LONG` }
        : { code: `${prefix}_TOO_LONG`, params: issue.params };
    default:
      return { code: `${prefix}_INVALID_CHAR` };
  }
}