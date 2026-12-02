import type { Result } from '@/domain/common/result';
import { countCodePoints, hasForbiddenChar, normalizeText } from '@/domain/common/text-rules';
import type { ValidationIssue } from '@/domain/common/validation-issue';
import { DomainValidationError } from '@/domain/errors/domain-errors';

const FIELD = 'teamName';
const MAX_LENGTH = 20;

/** チーム名。正規化（NFKC・空白畳み）後の値を保持する。 */
export class TeamName {
  private constructor(readonly value: string) {}

  /**
   * 入力を正規化して検証する。
   * @param raw 入力されたチーム名
   * @returns 成功なら TeamName、失敗なら最初に見つかった指摘
   */
  static parse(raw: string): Result<TeamName, ValidationIssue> {
    const normalized = normalizeText(raw);
    if (normalized === '') {
      return { ok: false, error: { field: FIELD, code: 'REQUIRED' } };
    }
    const length = countCodePoints(normalized);
    if (length > MAX_LENGTH) {
      return { ok: false, error: { field: FIELD, code: 'TOO_LONG', params: { max: MAX_LENGTH, actual: length } } };
    }
    if (hasForbiddenChar(normalized)) {
      return { ok: false, error: { field: FIELD, code: 'INVALID_CHAR' } };
    }
    return { ok: true, value: new TeamName(normalized) };
  }

  /**
   * 入力を検証して生成する。
   * @throws {DomainValidationError} 制約違反のとき
   */
  static of(raw: string): TeamName {
    const result = TeamName.parse(raw);
    if (!result.ok) {
      throw new DomainValidationError([result.error]);
    }
    return result.value;
  }
}
