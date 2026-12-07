import type { Result } from '@/domain/common/result';
import type { ValidationIssue } from '@/domain/common/validation-issue';
import { DomainValidationError } from '@/domain/errors/domain-errors';

const FIELD = 'practiceDate';
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** 年月日が実在する暦の日付か（うるう年を含む）。 */
function existsInCalendar(year: number, month: number, day: number): boolean {
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

/** 練習日（現地の日付 `YYYY-MM-DD`）。時刻を持たない。 */
export class PracticeDate {
  private constructor(readonly value: string) {}

  /**
   * `YYYY-MM-DD` の形で、実在する暦の日付かを検証する。
   * @param raw 入力された日付文字列
   * @returns 成功なら PracticeDate、失敗なら `INVALID_FORMAT`
   */
  static parse(raw: string): Result<PracticeDate, ValidationIssue> {
    const match = DATE_PATTERN.exec(raw);
    if (match === null) {
      return { ok: false, error: { field: FIELD, code: 'INVALID_FORMAT' } };
    }
    const [, year, month, day] = match;
    if (!existsInCalendar(Number(year), Number(month), Number(day))) {
      return { ok: false, error: { field: FIELD, code: 'INVALID_FORMAT' } };
    }
    return { ok: true, value: new PracticeDate(raw) };
  }

  /**
   * 検証して生成する。
   * @throws {DomainValidationError} 形式または暦に合わないとき
   */
  static of(raw: string): PracticeDate {
    const result = PracticeDate.parse(raw);
    if (!result.ok) {
      throw new DomainValidationError([result.error]);
    }
    return result.value;
  }

  /** 値が等しいか。 */
  equals(other: PracticeDate): boolean {
    return this.value === other.value;
  }

  /**
   * 新しい順に並べるための比較（AC-058）。`Array.sort` にそのまま渡せる。
   * @returns 自分が新しければ負、同じなら 0、古ければ正
   */
  compareDesc(other: PracticeDate): number {
    if (this.value === other.value) {
      return 0;
    }
    return this.value > other.value ? -1 : 1;
  }
}