import type { Result } from '@/domain/common/result';
import { countCodePoints, hasForbiddenChar } from '@/domain/common/text-rules';
import type { ValidationIssue } from '@/domain/common/validation-issue';
import { DomainValidationError } from '@/domain/errors/domain-errors';

const FIELD = 'practiceMemberName';
const MAX_LENGTH = 20;

/**
 * 練習会の名簿の人の名前。前後の空白だけを除いた値を保持する。
 * NFKC 正規化・連続空白の畳み込み・区切り文字と予約語 OPEN の拒否はしない（全角と半角・空白の有無は別の名前。AC-063）。
 */
export class PracticeMemberName {
  private constructor(readonly value: string) {}

  /**
   * 前後の空白を除いて検証する。
   * @param raw 入力された名前
   * @returns 成功なら PracticeMemberName、失敗なら最初に見つかった指摘
   */
  static parse(raw: string): Result<PracticeMemberName, ValidationIssue> {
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
    return { ok: true, value: new PracticeMemberName(trimmed) };
  }

  /**
   * 検証して生成する。
   * @throws {DomainValidationError} 制約違反のとき
   */
  static of(raw: string): PracticeMemberName {
    const result = PracticeMemberName.parse(raw);
    if (!result.ok) {
      throw new DomainValidationError([result.error]);
    }
    return result.value;
  }

  /** 値が等しいか（完全一致）。 */
  equals(other: PracticeMemberName): boolean {
    return this.value === other.value;
  }
}