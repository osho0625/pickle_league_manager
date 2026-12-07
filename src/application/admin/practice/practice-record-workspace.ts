import type { AuthorizedCommandExecutor } from '@/application/admin/authorized-command-executor';
import type { PracticeStateReader } from '@/application/admin/ports/practice-state-reader';
import { replayChanges } from '@/application/admin/practice/practice-change-replayer';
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
  /** start() ごとに進める世代。読み取り中に start() が呼ばれたら、古い読み取りの結果を捨てる。 */
  private generation = 0;
  /** 手元の記録を変えるたびに進める版。読み取り中に手元が進んだら、読み取り結果で記録を上書きしない。 */
  private version = 0;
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
        void this.refreshProgress(true);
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

  /**
   * サーバーの状態を読み込み、未送信キューの変更を順に重ねて記録を復元する（AC-040・AC-042）。
   * 通信できないときは、読み取り口が返す端末の直近の写し（初回表示だけに使う）に重ねる。
   * 読み込み前に記録を空に戻す（チーム切替・再ログインで、前のチームの名簿・結果を出さない）。失敗したら `loadStatus` を `Failed` にする。
   */
  async start(): Promise<void> {
    const empty = PracticeRecord.empty();
    this.generation += 1;
    const generation = this.generation;
    this.version += 1;
    this.serverStandings = null;
    this.publish({ ...this.current, record: empty, loadStatus: 'Loading', progress: buildProgress(empty, null) });
    try {
      const state = await this.executor.run((token) => this.reader.read(token));
      if (generation !== this.generation) {
        return;
      }
      this.serverStandings = state.standings;
      const pending = this.sync.pendingChanges();
      const replayed = replayChanges(state.record, pending);
      this.version += 1;
      this.publish({ ...this.current, record: replayed.record, loadStatus: 'Ready', progress: buildProgress(replayed.record, state.standings) });
      this.logger.info(
        `練習の状態を読み込みました（名簿 ${replayed.record.roster.members.length} 人・ラウンド ${replayed.record.rounds.length}・未送信 ${pending.length} 件を反映・反映できず ${replayed.skipped} 件）`,
      );
    } catch {
      if (generation !== this.generation) {
        return;
      }
      this.logger.warning('練習の状態を読み込めませんでした');
      this.publish({ ...this.current, ...this.overlayPendingOnEmpty(empty), loadStatus: 'Failed' });
    }
  }

  /** 読み込めなかったとき、未送信のキューがあれば空の記録に重ねて返す（重ねられなければ空のまま）。 */
  private overlayPendingOnEmpty(empty: PracticeRecord): Pick<PracticeRecordWorkspaceModel, 'record' | 'progress'> {
    const pending = this.sync.pendingChanges();
    const record = pending.length === 0 ? empty : replayChanges(empty, pending).record;
    this.version += 1;
    return { record, progress: buildProgress(record, null) };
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
    this.version += 1;
    this.publish({ ...this.current, record, progress: buildProgress(record, this.serverStandings) });
    if (operation !== null) {
      this.sync.enqueue(createPracticeChanges(operation, record, { newId: this.deps.newId, now: this.deps.now }));
    }
    return { ok: true };
  }

  /**
   * 全期間の成績をサーバーから取り直す。失敗しても、端末の写しが返っても、手元の表示は変えない（次の周期で再試行）。
   * @param syncRecord true のとき、読み終えた時点でも保存済み（未送信なし）ならば、記録もサーバーの状態に合わせる
   */
  async refreshProgress(syncRecord = false): Promise<void> {
    const generation = this.generation;
    const version = this.version;
    try {
      const state = await this.executor.run((token) => this.reader.read(token));
      if (state.fromCache === true || generation !== this.generation) {
        return;
      }
      this.serverStandings = state.standings;
      if (syncRecord && version === this.version && this.sync.syncState().kind === 'Saved') {
        this.version += 1;
        this.publish({ ...this.current, record: state.record, progress: buildProgress(state.record, state.standings) });
        return;
      }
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
