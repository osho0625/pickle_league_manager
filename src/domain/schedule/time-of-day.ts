import type { Result } from '@/domain/common/result';
import { normalizeText } from '@/domain/common/text-rules';
import type { ValidationIssue } from '@/domain/common/validation-issue';
import { DomainValidationError } from '@/domain/errors/domain-errors';

const MINUTES_PER_HOUR = 60;
const MINUTES_PER_DAY = 24 * MINUTES_PER_HOUR;
const MAX_HOUR = 23;
const MAX_MINUTE_OR_SECOND = 59;
/** `HH:MM` または `HH:MM:SS`（DBの time 型の表記）。 */
const TIME_PATTERN = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/;

/** 時刻（分単位）。0〜1439分。ラウンド時刻は24時間で折り返す。 */
export class TimeOfDay {
  private constructor(readonly totalMinutes: number) {}

  /**
   * 時と分から生成する。
   * @throws {DomainValidationError} 時が0〜23、分が0〜59の整数でないとき
   */
  static of(hour: number, minute: number): TimeOfDay {
    const issues: ValidationIssue[] = [];
    if (!Number.isInteger(hour) || hour < 0 || hour > MAX_HOUR) {
      issues.push({ field: 'hour', code: 'OUT_OF_RANGE', params: { min: 0, max: MAX_HOUR } });
    }
    if (!Number.isInteger(minute) || minute < 0 || minute > MAX_MINUTE_OR_SECOND) {
      issues.push({ field: 'minute', code: 'OUT_OF_RANGE', params: { min: 0, max: MAX_MINUTE_OR_SECOND } });
    }
    if (issues.length > 0) {
      throw new DomainValidationError(issues);
    }
    return new TimeOfDay(hour * MINUTES_PER_HOUR + minute);
  }

  /**
   * `HH:MM` または `HH:MM:SS` の文字列から生成する（秒は検証のみで保持しない）。
   * @param text 時刻文字列
   * @returns 成功なら TimeOfDay、失敗なら指摘
   */
  static parse(text: string): Result<TimeOfDay, ValidationIssue> {
    const normalized = normalizeText(text);
    if (normalized === '') {
      return { ok: false, error: { field: 'time', code: 'REQUIRED' } };
    }
    const match = TIME_PATTERN.exec(normalized);
    if (match === null) {
      return { ok: false, error: { field: 'time', code: 'INVALID_FORMAT' } };
    }
    const [, hour, minute, second] = match;
    const secondValue = second === undefined ? 0 : Number(second);
    if (Number(hour) > MAX_HOUR || Number(minute) > MAX_MINUTE_OR_SECOND || secondValue > MAX_MINUTE_OR_SECOND) {
      return { ok: false, error: { field: 'time', code: 'OUT_OF_RANGE' } };
    }
    return { ok: true, value: new TimeOfDay(Number(hour) * MINUTES_PER_HOUR + Number(minute)) };
  }

  /**
   * 分を足した時刻を返す。24時間で折り返す（負の値は戻る）。
   * @throws {DomainValidationError} 整数でないとき
   */
  plusMinutes(minutes: number): TimeOfDay {
    if (!Number.isInteger(minutes)) {
      throw new DomainValidationError([{ field: 'minutes', code: 'INVALID_FORMAT' }]);
    }
    const wrapped = (((this.totalMinutes + minutes) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
    return new TimeOfDay(wrapped);
  }

  /** `HH:MM`（24時間・ゼロ埋め）で表す。 */
  format(): string {
    const hour = Math.floor(this.totalMinutes / MINUTES_PER_HOUR);
    const minute = this.totalMinutes % MINUTES_PER_HOUR;
    return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  }

  /** 時刻の順序比較。負なら自分が早く、0なら同時刻、正なら遅い。 */
  compareTo(other: TimeOfDay): number {
    return this.totalMinutes - other.totalMinutes;
  }
}
