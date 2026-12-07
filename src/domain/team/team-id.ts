import { ReservedTeamIds } from '@/domain/team/reserved-team-ids';
import { TeamIdError, type TeamIdErrorCode } from '@/domain/team/team-errors';

const MIN_LENGTH = 3;
const MAX_LENGTH = 30;

/** 違反があれば最初の1件の理由を返す。順序: 短い→長い→使えない文字→端のハイフン→予約語。 */
function firstViolation(raw: string): TeamIdErrorCode | null {
  if (raw.length < MIN_LENGTH) {
    return 'TOO_SHORT';
  }
  if (raw.length > MAX_LENGTH) {
    return 'TOO_LONG';
  }
  if (!/^[a-z0-9-]+$/.test(raw)) {
    return 'INVALID_CHARACTER';
  }
  if (raw.startsWith('-') || raw.endsWith('-')) {
    return 'HYPHEN_AT_EDGE';
  }
  if (ReservedTeamIds.isReserved(raw)) {
    return 'RESERVED';
  }
  return null;
}

/** チームID（3〜30文字・`[a-z0-9-]`・先頭末尾は英小文字か数字・予約語でない）。作成後に変更できない。 */
export class TeamId {
  private constructor(readonly value: string) {}

  /**
   * 検証して生成する。
   * @param raw 入力されたチームID
   * @throws {TeamIdError} 規則に合わないとき（最初の違反の理由を持つ）
   */
  static create(raw: string): TeamId {
    const violation = firstViolation(raw);
    if (violation !== null) {
      throw new TeamIdError(violation);
    }
    return new TeamId(raw);
  }

  /**
   * 検証して生成する。例外を投げない。URL・共有リンクなどの外部入力に使う。
   * @param raw 入力されたチームID
   * @returns 規則に合えば TeamId、合わなければ null
   */
  static tryCreate(raw: string): TeamId | null {
    return firstViolation(raw) === null ? new TeamId(raw) : null;
  }

  /** 値が等しいか。 */
  equals(other: TeamId): boolean {
    return this.value === other.value;
  }
}
