import { DataAccessError } from '@/domain/errors/data-access-error';
import type { TeamChoiceReader } from '@/domain/ports/team-choice-reader';
import { Team } from '@/domain/team/team';
import { TeamDisplayName } from '@/domain/team/team-display-name';
import { TeamId } from '@/domain/team/team-id';

/** 試験用のチーム（ID と表示名から作る）。 */
export function teamOf(id: string, displayName: string): Team {
  return Team.of(TeamId.create(id), TeamDisplayName.create(displayName));
}

/**
 * `TeamChoiceReader` を満たす試験用の実クラス。成功・失敗を切り替えられ、`list` の呼び出し回数を数える。
 * `hold()` で読み取りを保留し、`release()` で完了させられる（読み込み中の振る舞いの試験用）。
 */
export class InMemoryTeamChoiceReader implements TeamChoiceReader {
  calls = 0;
  private failing = false;
  private gate: { readonly promise: Promise<void>; readonly open: () => void } | null = null;

  constructor(private teams: readonly Team[]) {}

  /** 次回以降の読み取りで返すチームを差し替える。 */
  setTeams(teams: readonly Team[]): void {
    this.teams = teams;
  }

  /** true なら以降の読み取りが通信失敗（`DataAccessError`）になる。 */
  setFailing(failing: boolean): void {
    this.failing = failing;
  }

  /** 以降の読み取りを `release()` まで保留する。 */
  hold(): void {
    let open: () => void = () => undefined;
    const promise = new Promise<void>((resolve) => {
      open = resolve;
    });
    this.gate = { promise, open };
  }

  /** 保留を解いて、保留中の読み取りを完了させる。 */
  release(): void {
    this.gate?.open();
    this.gate = null;
  }

  async list(): Promise<readonly Team[]> {
    this.calls += 1;
    const gate = this.gate;
    const failing = this.failing;
    const teams = this.teams;
    if (gate !== null) {
      await gate.promise;
    }
    if (failing) {
      throw new DataAccessError('Communication', '通信に失敗しました');
    }
    return teams;
  }
}
