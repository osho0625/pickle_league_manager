import type { Result } from '@/domain/common/result';
import { countCodePoints, hasForbiddenChar } from '@/domain/common/text-rules';
import type { ValidationIssue } from '@/domain/common/validation-issue';
import { DomainValidationError } from '@/domain/errors/domain-errors';

const FIELD = 'practiceSessionName';
const MAX_LENGTH = 40;

/** 練習会の名前。前後の空白だけを除いた値を保持する（NFKC 正規化はしない）。 */
export class PracticeSessionName {
  /** 名前を決めないときの既定の名前。 */
  static readonly DEFAULT = '練習';

  private constructor(readonly value: string) {}

  /**
   * 前後の空白を除いて検証する。
   * @param raw 入力された名前
   * @returns 成功なら PracticeSessionName、失敗なら最初に見つかった指摘
   */
  static parse(raw: string): Result<PracticeSessionName, ValidationIssue> {
    const trimmed = raw.trim();
    if (trimmed === '') {
      return { ok: false, error: { field: FIELD, code: 'REQUIRED' } };
    }
    const length = countCodePoints(trimmed);
    if (length > MAX_LENGTH) {
      return { ok: false, error: { field: FIELD, code: 'TOO_LONG', params: { max: MAX_LENGTH, actual: length } } };
    }
    if (hasForbiddenChar(trimmed)) {
      return { ok: false, error: { field: FIELD, code: 'INVALID_CHAR' } };
    }
    return { ok: true, value: new PracticeSessionName(trimmed) };
  }

  /**
   * 検証して生成する。
   * @throws {DomainValidationError} 制約違反のとき
   */
  static of(raw: string): PracticeSessionName {
    const result = PracticeSessionName.parse(raw);
    if (!result.ok) {
      throw new DomainValidationError([result.error]);
    }
    return result.value;
  }

  /** 値が等しいか。 */
  equals(other: PracticeSessionName): boolean {
    return this.value === other.value;
  }
}