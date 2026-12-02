import type { TeamName } from '@/domain/names/team-name';

/** 2チームの名前。同名は許可する（企画上の制約なし）。 */
export class TeamNames {
  private constructor(
    readonly team1: TeamName,
    readonly team2: TeamName,
  ) {}

  /** 2つのチーム名から生成する。 */
  static of(team1: TeamName, team2: TeamName): TeamNames {
    return new TeamNames(team1, team2);
  }

  /** 表示用ラベル（`チーム名 VS チーム名`）を返す。 */
  label(): string {
    return `${this.team1.value} VS ${this.team2.value}`;
  }
}
