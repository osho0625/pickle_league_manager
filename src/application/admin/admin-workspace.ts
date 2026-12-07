import {
  DEFAULT_WORKSPACE_CONFIG,
  idleWorkspaceModel,
  type WorkspaceConfig,
  type WorkspaceListener,
  type WorkspaceModel,
} from '@/application/admin/admin-workspace-model';
import { fetchWorkspaceData, modelChangeOf } from '@/application/admin/admin-workspace-fetch';
import type { EventId } from '@/domain/names/event-id';
import type { ChangeSignal, ConnectionState, EventChangeNotifier, Unsubscribe } from '@/domain/ports/event-change-notifier';
import type { EventRepository } from '@/domain/ports/event-repository';
import type { TeamId } from '@/domain/team/team-id';
import type { Logger } from '@/shared/logger';

/**
 * 運営ページの編集対象イベント（スナップショットとイベント一覧）を保持し、他端末の変更を検知して再取得する（UC-034）。
 * 変更通知は再取得の合図にのみ使う。取得は常に直列で、取得中の要求は完了後の1回に畳む。
 * 編集中のダイアログ・入力値は触らない（画面側が自分で保持する）。常に最新の `snapshot` へ更新するだけである。
 */
export class AdminWorkspace {
  private readonly config: WorkspaceConfig;
  private readonly listeners = new Set<WorkspaceListener>();
  private current: WorkspaceModel;
  private running = false;
  /** 開始・停止・対象切替のたびに進める。古い取得結果を捨てるために使う。 */
  private runId = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private inFlight: Promise<void> | null = null;
  private refetchRequested = false;
  private stopNotifier: Unsubscribe | null = null;
  /** 開始時に渡されたチーム。停止後も保持し、再取得は開始中だけ行う。 */
  private team: TeamId | null = null;

  constructor(
    private readonly eventRepository: EventRepository,
    private readonly notifier: EventChangeNotifier,
    private readonly logger: Logger,
    config: Partial<WorkspaceConfig> = {},
    private readonly now: () => Date = () => new Date(),
  ) {
    this.config = { ...DEFAULT_WORKSPACE_CONFIG, ...config };
    this.current = this.idleModel();
  }

  /**
   * 指定チームの変更通知の購読を始め、現在イベントを初回に読み込む。開始済みなら一度止めてからやり直す。
   * @param team ログイン中のチーム
   */
  start(team: TeamId): void {
    if (this.running) {
      this.stop();
    }
    this.team = team;
    this.running = true;
    this.runId += 1;
    this.update({ ...this.idleModel(), status: 'Loading' });
    this.stopNotifier = this.notifier.start(team, {
      onChange: (signal) => this.handleSignal(signal),
      onConnectionChange: (connection) => this.handleConnection(connection),
    });
    void this.reload();
  }

  /** タイマーと購読を解除する。購読者には通知しない。 */
  stop(): void {
    this.running = false;
    this.runId += 1;
    this.inFlight = null;
    this.refetchRequested = false;
    this.clearTimer();
    this.stopNotifier?.();
    this.stopNotifier = null;
  }

  /**
   * 編集対象を切り替えて読み込む。読み込みに失敗しても例外は送出せず、`error` として状態に表す。
   * @param id 編集対象。null なら現在イベント
   */
  async openEvent(id: EventId | null): Promise<void> {
    this.runId += 1;
    this.inFlight = null;
    this.refetchRequested = false;
    this.clearTimer();
    this.update({ status: 'Loading', targetEventId: id, snapshot: null, error: null });
    await this.reload();
  }

  /** 対象イベントとイベント一覧を再取得する。取得中に呼ばれたときは、完了後にもう1回だけ取得する。 */
  async reload(): Promise<void> {
    if (this.inFlight !== null) {
      this.refetchRequested = true;
      await this.inFlight;
      return;
    }
    this.clearTimer();
    this.inFlight = this.fetchUntilSettled();
    await this.inFlight;
  }

  /**
   * 購読者を登録し、登録時に現在の状態を1回通知する。
   * @returns 購読を解除する関数
   */
  subscribe(listener: WorkspaceListener): Unsubscribe {
    this.listeners.add(listener);
    this.callListener(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /** 現在の状態を返す。 */
  model(): WorkspaceModel {
    return this.current;
  }

  private idleModel(): WorkspaceModel {
    return idleWorkspaceModel(this.notifier.connectionState());
  }

  /** 要求が溜まらなくなるまで直列に取得し、終わったら必要ならポーリングを予約する。 */
  private async fetchUntilSettled(): Promise<void> {
    const runId = this.runId;
    try {
      do {
        this.refetchRequested = false;
        await this.fetchOnce(runId);
      } while (this.refetchRequested && runId === this.runId);
    } finally {
      if (runId === this.runId) {
        this.inFlight = null;
        this.schedulePollUnlessConnected();
      }
    }
  }

  /** 1回取得して反映する。停止・対象切替で世代が変わっていたら結果を捨てる。 */
  private async fetchOnce(runId: number): Promise<void> {
    const team = this.team;
    if (team === null) {
      return;
    }
    let change: Partial<WorkspaceModel>;
    try {
      change = modelChangeOf(await fetchWorkspaceData(this.eventRepository, team, this.current.targetEventId), this.now());
    } catch (cause) {
      if (runId === this.runId) {
        this.logger.error('編集対象の取得に失敗しました', cause);
        this.update({ status: 'Error', error: 'Communication' });
      }
      return;
    }
    if (runId === this.runId) {
      this.update(change);
    }
  }

  private handleSignal(signal: ChangeSignal): void {
    if (signal.kind === 'EventUpdated') {
      const shown = this.current.snapshot?.event.id;
      if (shown !== undefined && !shown.equals(signal.eventId)) {
        return;
      }
    }
    void this.reload();
  }

  private handleConnection(connection: ConnectionState): void {
    const previous = this.current.connection;
    if (connection === previous) {
      return;
    }
    this.update({ connection });
    if (connection !== 'Connected') {
      if (connection === 'Disconnected') {
        this.logger.warning('Realtime切断を検知。ポーリングに切替');
      }
      this.schedulePollUnlessConnected();
    } else {
      this.clearTimer();
      if (previous === 'Disconnected') {
        this.logger.info('Realtime再接続。購読に戻します');
        void this.reload();
      }
    }
  }

  /** 稼働中で変更通知が使えていない（接続中・切断）あいだ、取得中でなければ次のポーリングを予約する。 */
  private schedulePollUnlessConnected(): void {
    if (!this.running || this.current.connection === 'Connected' || this.inFlight !== null) {
      return;
    }
    this.clearTimer();
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.reload();
    }, this.config.pollIntervalMs);
  }

  private clearTimer(): void {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  private update(change: Partial<WorkspaceModel>): void {
    this.current = { ...this.current, ...change };
    [...this.listeners].forEach((listener) => this.callListener(listener));
  }

  private callListener(listener: WorkspaceListener): void {
    try {
      listener(this.current);
    } catch (cause) {
      this.logger.error('編集対象の購読者の処理で例外が発生しました', cause);
    }
  }
}
