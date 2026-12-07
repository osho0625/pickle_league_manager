import { DomainError } from '@/domain/errors/domain-errors';

/** チームIDが規則に合わない理由。判定は上から順に行い、最初の違反を返す。 */
export type TeamIdErrorCode = 'TOO_SHORT' | 'TOO_LONG' | 'INVALID_CHARACTER' | 'HYPHEN_AT_EDGE' | 'RESERVED';

/** チーム表示名が規則に合わない理由。 */
export type TeamDisplayNameErrorCode = 'EMPTY' | 'TOO_LONG';

/** チームIDの検証エラー。表示文言は持たない（プレゼンテーション層が日本語にする）。入力値は保持しない。 */
export class TeamIdError extends DomainError {
  readonly reason: TeamIdErrorCode;

  constructor(reason: TeamIdErrorCode) {
    super('TEAM_ID_INVALID', `チームIDが規則に合いません (${reason})`);
    this.reason = reason;
  }
}

/** チーム表示名の検証エラー。表示文言は持たない。入力値は保持しない。 */
export class TeamDisplayNameError extends DomainError {
  readonly reason: TeamDisplayNameErrorCode;

  constructor(reason: TeamDisplayNameErrorCode) {
    super('TEAM_DISPLAY_NAME_INVALID', `チーム表示名が規則に合いません (${reason})`);
    this.reason = reason;
  }
}
