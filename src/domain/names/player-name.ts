import type { Result } from '@/domain/common/result';
import { countCodePoints, hasForbiddenChar, normalizeText } from '@/domain/common/text-rules';
import type { ValidationIssue } from '@/domain/common/validation-issue';
import { DomainValidationError } from '@/domain/errors/domain-errors';

const FIELD = 'playerName';
const MAX_LENGTH = 20;
/** 取込CSVのペアセルの区切りと衝突する文字（NFKC後。全角の `／` `，` は NFKC で `/` `,` になる）。 */
const SEPARATOR_PATTERN = /[・/,、]/u;
/** 取込CSVの OPEN 表記と衝突する予約語（比較は大文字化後）。 */
const RESERVED_WORD = 'OPEN';

/** 参加者の表示名。正規化（NFKC・空白畳み）後の値を保持する。 */
export class PlayerName {
  private constructor(readonly value: string) {}

  /**
   * 入力を正規化して検証する。
   * @param raw 入力された名前
   * @returns 成功なら PlayerName、失敗なら最初に見つかった指摘
   */
  static parse(raw: string): Result<PlayerName, ValidationIssue> {
    const normalized = normalizeText(raw);
    if (normalized === '') {
      return { ok: false, error: { field: FIELD, code: 'REQUIRED' } };
    }
    const length = countCodePoints(normalized);
    if (length > MAX_LENGTH) {
      return { ok: false, error: { field: FIELD, code: 'TOO_LONG', params: { max: MAX_LENGTH, actual: length } } };
    }
    if (hasForbiddenChar(normalized) || SEPARATOR_PATTERN.test(normalized)) {
      return { ok: false, error: { field: FIELD, code: 'INVALID_CHAR' } };
    }
    if (normalized.toUpperCase() === RESERVED_WORD) {
      return { ok: false, error: { field: FIELD, code: 'RESERVED_WORD' } };
    }
    return { ok: true, value: new PlayerName(normalized) };
  }

  /**
   * 入力を検証して生成する。
   * @throws {DomainValidationError} 制約違反のとき
   */
  static of(raw: string): PlayerName {
    const result = PlayerName.parse(raw);
    if (!result.ok) {
      throw new DomainValidationError([result.error]);
    }
    return result.value;
  }

  /** 取込CSVのOPEN表記（大文字小文字・全角半角を区別しない）か。 */
  static isOpenToken(raw: string): boolean {
    return normalizeText(raw).toUpperCase() === RESERVED_WORD;
  }

  /** 照合キー（正規化済みの値と同一）。 */
  get key(): string {
    return this.value;
  }

  /** 値が等しいか。 */
  equals(other: PlayerName): boolean {
    return this.value === other.value;
  }
}
