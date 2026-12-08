import type { TeamDisplayName } from '@/domain/team/team-display-name';
import type { TeamId } from '@/domain/team/team-id';

/** チーム。IDは作成後に変わらず、表示名だけを変えられる（不変。変更は新しいインスタンス）。 */
export class Team {
  private constructor(
    readonly id: TeamId,
    readonly displayName: TeamDisplayName,
  ) {}

  /**
   * チームを生成する。
   * @param id チームID
   * @param displayName 表示名
   */
  static of(id: TeamId, displayName: TeamDisplayName): Team {
    return new Team(id, displayName);
  }

  /** 表示名を変えた新しいチームを返す。IDは変えない。 */
  withDisplayName(displayName: TeamDisplayName): Team {
    return new Team(this.id, displayName);
  }
}