import type { Result } from '@/domain/common/result';
import type { ValidationIssue } from '@/domain/common/validation-issue';
import { DomainValidationError } from '@/domain/errors/domain-errors';

const FIELD = 'playDate';
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const JST_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Tokyo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** 年月日が実在する暦の日付か（うるう年を含む）。 */
function existsInCalendar(year: number, month: number, day: number): boolean {
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

/** 練習の日付（日本時間 JST の `YYYY-MM-DD`）。時刻を持たず、端末のタイムゾーンに依存しない。 */
export class PlayDate {
  private constructor(readonly value: string) {}

  /**
   * 時刻から、その時刻の日本時間の日付を作る。
   * @param now 時刻
   * @returns JST の日付
   */
  static fromInstant(now: Date): PlayDate {
    const parts = JST_FORMATTER.formatToParts(now);
    const pick = (type: string): string => parts.find((part) => part.type === type)?.value ?? '';
    return new PlayDate(`${pick('year')}-${pick('month')}-${pick('day')}`);
  }

  /**
   * `YYYY-MM-DD` の形で、実在する暦の日付かを検証する。
   * @param raw 入力された日付文字列
   * @returns 成功なら PlayDate、失敗なら `INVALID_FORMAT`
   */
  static parse(raw: string): Result<PlayDate, ValidationIssue> {
    const match = DATE_PATTERN.exec(raw);
    if (match === null) {
      return { ok: false, error: { field: FIELD, code: 'INVALID_FORMAT' } };
    }
    const [, year, month, day] = match;
    if (!existsInCalendar(Number(year), Number(month), Number(day))) {
      return { ok: false, error: { field: FIELD, code: 'INVALID_FORMAT' } };
    }
    return { ok: true, value: new PlayDate(raw) };
  }

  /**
   * 検証して生成する。
   * @throws {DomainValidationError} 形式または暦に合わないとき
   */
  static of(raw: string): PlayDate {
    const result = PlayDate.parse(raw);
    if (!result.ok) {
      throw new DomainValidationError([result.error]);
    }
    return result.value;
  }

  /** 値が等しいか。 */
  equals(other: PlayDate): boolean {
    return this.value === other.value;
  }

  /**
   * 日付の順序比較（古い日が負）。`Array.sort` にそのまま渡せる。
   * @returns 自分が前なら負、同じなら 0、後なら正
   */
  compare(other: PlayDate): number {
    if (this.value === other.value) {
      return 0;
    }
    return this.value < other.value ? -1 : 1;
  }
}
