import type { Result } from '@/domain/common/result';
import { normalizeText } from '@/domain/common/text-rules';
import type { ValidationIssue } from '@/domain/common/validation-issue';
import { DomainValidationError } from '@/domain/errors/domain-errors';
import { CourtId } from '@/domain/schedule/court-id';
import { TimeOfDay } from '@/domain/schedule/time-of-day';

const MIN_MATCH_MINUTES = 1;
const MAX_MATCH_MINUTES = 60;
const MIN_COURT_COUNT = 1;
const MAX_COURT_COUNT = 6;
const INTEGER_TEXT_PATTERN = /^[+-]?\d+$/;

/** 画面入力の未検証の設定値。 */
export interface RawEventSettings {
  readonly startTime: string;
  readonly matchMinutes: number | string;
  readonly courtCount: number | string;
}

/** 整数欄（数値または数字文字列）を検証して数値にする。 */
function parseIntegerField(field: string, raw: number | string, min: number, max: number): Result<number, ValidationIssue> {
  let value: number;
  if (typeof raw === 'string') {
    const text = normalizeText(raw);
    if (text === '') {
      return { ok: false, error: { field, code: 'REQUIRED' } };
    }
    if (!INTEGER_TEXT_PATTERN.test(text)) {
      return { ok: false, error: { field, code: 'INVALID_FORMAT' } };
    }
    value = Number(text);
  } else {
    value = raw;
  }
  if (!Number.isInteger(value)) {
    return { ok: false, error: { field, code: 'INVALID_FORMAT' } };
  }
  if (value < min || value > max) {
    return { ok: false, error: { field, code: 'OUT_OF_RANGE', params: { min, max } } };
  }
  return { ok: true, value };
}

/** 試合設定（開始時刻・1試合の長さ・コート数）。 */
export class EventSettings {
  /** 初期値（19:25開始・8分・6コート）。 */
  static readonly DEFAULT = new EventSettings(TimeOfDay.of(19, 25), 8, 6);

  private constructor(
    readonly startTime: TimeOfDay,
    readonly matchMinutes: number,
    readonly courtCount: number,
  ) {}

  /**
   * 画面入力を検証する。欄ごとの問題をすべて返す。
   * @param raw 開始時刻（HH:MM）・試合の長さ（分）・コート数
   * @returns 成功なら EventSettings、失敗なら欄ごとの指摘すべて
   */
  static parse(raw: RawEventSettings): Result<EventSettings, ValidationIssue[]> {
    const issues: ValidationIssue[] = [];
    const startTime = TimeOfDay.parse(raw.startTime);
    if (!startTime.ok) {
      issues.push({ ...startTime.error, field: 'startTime' });
    }
    const matchMinutes = parseIntegerField('matchMinutes', raw.matchMinutes, MIN_MATCH_MINUTES, MAX_MATCH_MINUTES);
    if (!matchMinutes.ok) {
      issues.push(matchMinutes.error);
    }
    const courtCount = parseIntegerField('courtCount', raw.courtCount, MIN_COURT_COUNT, MAX_COURT_COUNT);
    if (!courtCount.ok) {
      issues.push(courtCount.error);
    }
    if (!startTime.ok || !matchMinutes.ok || !courtCount.ok) {
      return { ok: false, error: issues };
    }
    return { ok: true, value: new EventSettings(startTime.value, matchMinutes.value, courtCount.value) };
  }

  /**
   * 検証して生成する。
   * @throws {DomainValidationError} 試合の長さが1〜60、コート数が1〜6の整数でないとき
   */
  static of(startTime: TimeOfDay, matchMinutes: number, courtCount: number): EventSettings {
    const issues: ValidationIssue[] = [];
    const minutes = parseIntegerField('matchMinutes', matchMinutes, MIN_MATCH_MINUTES, MAX_MATCH_MINUTES);
    if (!minutes.ok) {
      issues.push(minutes.error);
    }
    const courts = parseIntegerField('courtCount', courtCount, MIN_COURT_COUNT, MAX_COURT_COUNT);
    if (!courts.ok) {
      issues.push(courts.error);
    }
    if (issues.length > 0) {
      throw new DomainValidationError(issues);
    }
    return new EventSettings(startTime, matchMinutes, courtCount);
  }

  /** 使用するコート（A から コート数まで）。 */
  courtIds(): CourtId[] {
    return CourtId.upTo(this.courtCount);
  }
}
