import type { AuthorizedCommandExecutor } from '@/application/admin/authorized-command-executor';
import type { PracticeStateReader } from '@/application/admin/ports/practice-state-reader';
import { createPracticeChanges } from '@/application/admin/practice/practice-change-factory';
import { buildProgress } from '@/application/admin/practice/practice-progress';
import type { PracticeApplyResult, PracticeComputed, PracticeRecordWorkspaceModel } from '@/application/admin/practice/practice-record-workspace-model';
import type { PracticeSyncService } from '@/application/admin/practice/practice-sync-service';
import type { PlayDate } from '@/domain/practice/play-date';
import type { PracticeResult } from '@/domain/practice/practice-error';
import { PracticeRecord } from '@/domain/practice/practice-record';
import type { PlayerStanding } from '@/domain/practice/practice-standings';
import type { Logger } from '@/shared/logger';

/** 作業場が外から受け取る、日付・時刻・ID の採番（ドメインの外で行う）。 */
export interface PracticeRecordWorkspaceDeps {
  /** 今日（JST）の日付。 */
  readonly today: () => PlayDate;
  readonly now: () => Date;
  /** 新しい ID（`crypto.randomUUID()`）。試合・名簿の人の ID の採番はこれだけを使う。 */
  readonly newId: () => string;
}

type Listener = (model: PracticeRecordWorkspaceModel) => void;

function emptyModel(syncState: PracticeRecordWorkspaceModel['syncState']): PracticeRecordWorkspaceModel {
  const record = PracticeRecord.empty();
  return { record, syncState, loadStatus: 'Idle', progress: buildProgress(record, null) };
}

/**
 * 運営の練習の作業場。サーバーから復元した記録を保持し、操作ごとに未送信キューへ積む単一の窓口。
 * ログには件数・種別だけを出し、名前は出さない。
 */
export class PracticeRecordWorkspace {
  private current: PracticeRecordWorkspaceModel;
  private serverStandings: readonly PlayerStanding[] | null = null;
  private readonly listeners = new Set<Listener>();
  private readonly stopSync: () => void;

  constructor(
    private readonly reader: PracticeStateReader,
    private readonly executor: AuthorizedCommandExecutor,
    private readonly sync: PracticeSyncService,
    private readonly deps: PracticeRecordWorkspaceDeps,
    private readonly logger: Logger,
  ) {
    this.current = emptyModel(sync.syncState());
    let lastKind = sync.syncState().kind;
    this.stopSync = sync.subscribe((state) => {
      const becameSaved = state.kind === 'Saved' && lastKind !== 'Saved';
      lastKind = state.kind;
      this.publish({ ...this.current, syncState: state });
      if (becameSaved) {
        void this.refreshProgress();
      }
    });
  }

  /** 現在の状態。 */
  model(): PracticeRecordWorkspaceModel {
    return this.current;
  }

  /** 今日（JST）の日付。 */
  today(): PlayDate {
    return this.deps.today();
  }

  /** 新しい ID。 */
  newId(): string {
    return this.deps.newId();
  }

  /**
   * 状態の変化の購読を始める。
   * @returns 購読の解除関数
   */
  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /** サーバーの状態を読み込んで記録を復元する（AC-042）。失敗したら `loadStatus` を `Failed` にして手元の記録は変えない。 */
  async start(): Promise<void> {
    this.publish({ ...this.current, loadStatus: 'Loading' });
    try {
      const state = await this.executor.run((token) => this.reader.read(token));
      this.serverStandings = state.standings;
      this.publish({ ...this.current, record: state.record, loadStatus: 'Ready', progress: buildProgress(state.record, state.standings) });
      this.logger.info(`練習の状態を読み込みました（名簿 ${state.record.roster.members.length} 人・ラウンド ${state.record.rounds.length}）`);
    } catch {
      this.logger.warning('練習の状態を読み込めませんでした');
      this.publish({ ...this.current, loadStatus: 'Failed' });
    }
  }

  /** 未送信のキューを先に送ってから、サーバーの状態を読み直す（破棄・読み込み直しの操作）。 */
  async reload(): Promise<void> {
    await this.sync.flush();
    await this.start();
  }

  /**
   * 手元の記録を更新し、変更を未送信キューへ積む。`compute` が失敗したら何も変えない。
   * @param compute 直前の記録から、次の記録と操作を作る関数（ドメイン操作の失敗は値で返す）
   */
  apply(compute: (record: PracticeRecord) => PracticeResult<PracticeComputed>): PracticeApplyResult {
    const computed = compute(this.current.record);
    if (!computed.ok) {
      return { ok: false, error: computed.error };
    }
    const { record, operation } = computed.value;
    this.publish({ ...this.current, record, progress: buildProgress(record, this.serverStandings) });
    if (operation !== null) {
      this.sync.enqueue(createPracticeChanges(operation, record, { newId: this.deps.newId, now: this.deps.now }));
    }
    return { ok: true };
  }

  /** 全期間の成績をサーバーから取り直す。失敗しても手元の表示は変えない（次の周期で再試行）。 */
  async refreshProgress(): Promise<void> {
    try {
      const state = await this.executor.run((token) => this.reader.read(token));
      this.serverStandings = state.standings;
      this.publish({ ...this.current, progress: buildProgress(this.current.record, state.standings) });
    } catch {
      this.logger.warning('成績を取り直せませんでした');
    }
  }

  /** 購読を止める。 */
  dispose(): void {
    this.stopSync();
    this.listeners.clear();
  }

  private publish(next: PracticeRecordWorkspaceModel): void {
    this.current = next;
    for (const listener of [...this.listeners]) {
      listener(next);
    }
  }
}
