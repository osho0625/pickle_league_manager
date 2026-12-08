import type { TeamStore } from '@/application/viewer/ports/team-store';
import { DataAccessError } from '@/domain/errors/data-access-error';
import type { PracticeView, PracticeViewReader } from '@/domain/ports/practice-view-reader';
import type { TeamReader, TeamSummary } from '@/domain/ports/team-reader';
import type { DisplayMode } from '@/domain/team/display-mode';
import { TeamId } from '@/domain/team/team-id';

/** 閲覧の同期サービスの試験で使うチームID。 */
export const VIEWER_TEST_TEAM = TeamId.create('viewer-test');

/** 常に通信失敗で reject するチームの読み取り（接続できない状況の再現）。 */
export class FailingTeamReader implements TeamReader {
  find(): Promise<TeamSummary | null> {
    return Promise.reject(new DataAccessError('Communication', 'test: unreachable'));
  }
}

/** 指定モードのチームを返す読み取り。版数を呼ぶたびに進めるので、詳細は毎回再取得される。 */
export class FixedModeTeamReader implements TeamReader {
  private revision = 0;
  constructor(
    private readonly mode: DisplayMode | 'missing',
    private readonly id: TeamId = VIEWER_TEST_TEAM,
  ) {}
  find(): Promise<TeamSummary | null> {
    if (this.mode === 'missing') {
      return Promise.resolve(null);
    }
    this.revision += 1;
    return Promise.resolve({
      id: this.id,
      displayName: '試験チーム',
      mode: this.mode,
      currentEventId: null,
      revision: this.revision,
      practiceRevision: this.revision,
    });
  }
}

/** 練習の表示内容を返さない（呼ばれたら通信失敗）。 */
export class FailingPracticeViewReader implements PracticeViewReader {
  read(): Promise<PracticeView> {
    return Promise.reject(new DataAccessError('Communication', 'test: unreachable'));
  }
}

/** 記憶したチームを持つだけのストア。 */
export class MemoryTeamStore implements TeamStore {
  private value: TeamId | null = null;
  cleared = 0;
  load(): TeamId | null {
    return this.value;
  }
  save(id: TeamId): boolean {
    this.value = id;
    return true;
  }
  clear(): void {
    this.value = null;
    this.cleared += 1;
  }
}
/** 固定の練習の表示内容を返す読み取り。 */
export class FixedPracticeViewReader implements PracticeViewReader {
  constructor(private readonly view: PracticeView) {}
  read(): Promise<PracticeView> {
    return Promise.resolve(this.view);
  }
}
