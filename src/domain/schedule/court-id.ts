import type { Result } from '@/domain/common/result';
import { normalizeText } from '@/domain/common/text-rules';
import type { ValidationIssue } from '@/domain/common/validation-issue';
import { DomainValidationError } from '@/domain/errors/domain-errors';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'] as const;
const MIN_COURT_COUNT = 1;

/** コート識別子（A〜F）。 */
export class CourtId {
  private static readonly INSTANCES: readonly CourtId[] = LETTERS.map((letter, index) => new CourtId(letter, index));

  private constructor(
    readonly letter: string,
    /** A=0 から始まる位置。 */
    readonly index: number,
  ) {}

  /**
   * 文字列から生成する。NFKC正規化・空白除去・大文字化の後に A〜F かを検証する。
   * @param raw 入力されたコート名
   * @returns 成功なら CourtId、失敗なら指摘
   */
  static parse(raw: string): Result<CourtId, ValidationIssue> {
    const letter = normalizeText(raw).toUpperCase();
    const found = CourtId.INSTANCES.find((court) => court.letter === letter);
    if (found === undefined) {
      return { ok: false, error: { field: 'court', code: 'INVALID_FORMAT' } };
    }
    return { ok: true, value: found };
  }

  /**
   * 文字列から生成する。
   * @throws {DomainValidationError} A〜Fでないとき
   */
  static of(raw: string): CourtId {
    const result = CourtId.parse(raw);
    if (!result.ok) {
      throw new DomainValidationError([result.error]);
    }
    return result.value;
  }

  /** A〜F の全コートを返す。 */
  static all(): CourtId[] {
    return [...CourtId.INSTANCES];
  }

  /**
   * 先頭から指定数のコートを返す。
   * @param courtCount コート数（1〜6）
   * @throws {DomainValidationError} 1〜6の整数でないとき
   */
  static upTo(courtCount: number): CourtId[] {
    if (!Number.isInteger(courtCount) || courtCount < MIN_COURT_COUNT || courtCount > CourtId.INSTANCES.length) {
      throw new DomainValidationError([
        { field: 'courtCount', code: 'OUT_OF_RANGE', params: { min: MIN_COURT_COUNT, max: CourtId.INSTANCES.length } },
      ]);
    }
    return CourtId.INSTANCES.slice(0, courtCount);
  }

  /** 指定のコート数に収まるか（A=1コート目）。 */
  isWithin(courtCount: number): boolean {
    return this.index < courtCount;
  }

  /** 順序比較。負なら自分が前（A側）、0なら同じ、正なら後。 */
  compareTo(other: CourtId): number {
    return this.index - other.index;
  }
}
