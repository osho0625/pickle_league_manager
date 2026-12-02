import { DomainValidationError } from '@/domain/errors/domain-errors';

/** UUID文字列（小文字・ハイフン付き36文字）。 */
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** イベントの識別子。採番はサーバー（DB）が行い、ドメインは生成しない。 */
export class EventId {
  private constructor(readonly value: string) {}

  /**
   * UUID文字列から生成する。
   * @param raw 小文字・ハイフン付き36文字のUUID文字列
   * @throws {DomainValidationError} UUID形式でないとき
   */
  static of(raw: string): EventId {
    if (!UUID_PATTERN.test(raw)) {
      throw new DomainValidationError([{ field: 'eventId', code: 'INVALID_FORMAT' }]);
    }
    return new EventId(raw);
  }

  /** 値が等しいか。 */
  equals(other: EventId): boolean {
    return this.value === other.value;
  }
}
