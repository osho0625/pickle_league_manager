import { DomainValidationError } from '@/domain/errors/domain-errors';

/** UUID文字列（小文字・ハイフン付き36文字）。 */
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** 練習会の識別子。採番（UUID 生成）はドメインの外（運営ページのハンドラ）が行う。 */
export class PracticeSessionId {
  private constructor(readonly value: string) {}

  /**
   * UUID文字列から生成する。
   * @param raw 小文字・ハイフン付き36文字のUUID文字列
   * @throws {DomainValidationError} UUID形式でないとき
   */
  static of(raw: string): PracticeSessionId {
    if (!UUID_PATTERN.test(raw)) {
      throw new DomainValidationError([{ field: 'practiceSessionId', code: 'INVALID_FORMAT' }]);
    }
    return new PracticeSessionId(raw);
  }

  /** 値が等しいか。 */
  equals(other: PracticeSessionId): boolean {
    return this.value === other.value;
  }
}