import { TeamDisplayNameError } from '@/domain/team/team-errors';

const MAX_LENGTH = 20;

/** チームの表示名（前後の空白を除いて 1〜20 文字）。 */
export class TeamDisplayName {
  private constructor(readonly value: string) {}

  /**
   * 前後の空白を除いて検証し、生成する。
   * @param raw 入力された表示名
   * @throws {TeamDisplayNameError} 空（空白のみを含む）か 20 文字を超えるとき
   */
  static create(raw: string): TeamDisplayName {
    const trimmed = raw.trim();
    if (trimmed.length === 0) {
      throw new TeamDisplayNameError('EMPTY');
    }
    if (Array.from(trimmed).length > MAX_LENGTH) {
      throw new TeamDisplayNameError('TOO_LONG');
    }
    return new TeamDisplayName(trimmed);
  }

  /** 値が等しいか。 */
  equals(other: TeamDisplayName): boolean {
    return this.value === other.value;
  }
}