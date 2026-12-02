import type { VisibilityNotifier } from '@/application/viewer/ports/visibility-notifier';
import { DataAccessError } from '@/domain/errors/data-access-error';
import type { EventSnapshot } from '@/domain/event/event-snapshot';
import type { ChangeSignal, ConnectionState, EventChangeNotifier, Unsubscribe } from '@/domain/ports/event-change-notifier';
import type { EventRepository } from '@/domain/ports/event-repository';
import type { Logger } from '@/shared/logger';

/** 同期状態。Loading=初回取得中、Live=Realtime接続中、Polling=ポーリングのみ、Stale=更新失敗（取得済みを保持）、Failed=表示できない。 */
export type SyncStatus = 'Loading' | 'Live' | 'Polling' | 'Stale' | 'Failed';

/** `Failed` のときの原因。 */
export type FailureReason = 'NoCurrentEvent' | 'FetchFailed' | 'ServiceSuspected';

/** 画面が表示を決めるために必要な、同期の状態（読み取り専用）。 */
export interface SyncModel {
  readonly status: SyncStatus;
  /** 取得済みの最新。Polling・Stale でも保持する。 */
  readonly snapshot: EventSnapshot | null;
  /** 最後にサーバーから取得できた時刻（フッターの「確認 HH:MM:SS」）。 */
  readonly lastFetchedAt: Date | null;
  readonly failure: FailureReason | null;
  readonly consecutiveFailures: number;
  readonly connection: ConnectionState;
}

/** 同期の設定値。 */
export interface SyncConfig {
  /** ポーリング間隔。成功基準S3（30秒以内の反映）に合わせる。 */
  readonly pollIntervalMs: number;
  /** 失敗が続いたときの間隔の上限。 */
  readonly maxBackoffMs: number;
  /** この回数以上連続で失敗したら Stale（gui-design.md 3.4「2回連続のポーリング失敗」）。 */
  readonly staleAfterFailures: number;
  /** この回数以上連続で失敗したら「サービス停止の疑い」（初回取得が連続失敗のとき）。 */
  readonly suspectAfterFailures: number;
}

/** 既定の同期設定。 */
export const DEFAULT_SYNC_CONFIG: SyncConfig = {
  pollIntervalMs: 30_000,
  maxBackoffMs: 120_000,
  staleAfterFailures: 2,
  suspectAfterFailures: 3,
};

/** 同期状態の購読者。 */
export type SyncListener = (model: SyncModel) => void;

/** 1回の取得の結果。 */
type FetchOutcome =
  | { readonly kind: 'snapshot'; readonly snapshot: EventSnapshot }
  | { readonly kind: 'noCurrentEvent' }
  | { readonly kind: 'failure'; readonly cause: unknown };

/**
 * 現在イベントの取得・購読・再取得の手順と、同期状態（Loading/Live/Polling/Stale/Failed）の遷移を管理し、
 * 状態を購読者へ通知する。取得は常に直列（同時に2本のリクエストを出さない）。
 * 状態遷移を1か所に集めるため、設計（object-design-viewer-page-application.md）の遷移表を1クラスで実装する。
 */
export class ViewerSyncService {
  private readonly config: SyncConfig;
  private readonly listeners = new Set<SyncListener>();
  private state: SyncModel;
  private running = false;
  /** start・stop のたびに進める。停止後に戻ってきた古い取得結果を捨てるために使う。 */
  private runId = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private inFlight: Promise<void> | null = null;
  private refetchRequested = false;
  private stopNotifier: Unsubscribe | null = null;
  private stopVisibility: Unsubscribe | null = null;

  constructor(
    private readonly eventRepository: EventRepository,
    private readonly notifier: EventChangeNotifier,
    private readonly visibility: VisibilityNotifier,
    private readonly logger: Logger,
    config: Partial<SyncConfig> = {},
    private readonly now: () => Date = () => new Date(),
  ) {
    this.config = { ...DEFAULT_SYNC_CONFIG, ...config };
    this.state = this.initialModel();
  }

  /** 状態を Loading にして初回取得を始め、変更通知・画面復帰の購読とポーリングを開始する。すでに開始済みなら一度止めてからやり直す。 */
  start(): void {
    if (this.running) {
      this.stop();
    }
    this.running = true;
    this.runId += 1;
    this.update(this.initialModel());
    this.stopNotifier = this.notifier.start({
      onChange: (signal) => this.handleSignal(signal),
      onConnectionChange: (connection) => this.handleConnection(connection),
    });
    this.logger.info('Realtime購読を開始');
    this.stopVisibility = this.visibility.start(() => {
      void this.refresh();
    });
    void this.refresh();
  }

  /** タイマーと購読を解除する（ページ離脱・試験終了時）。購読者には通知しない。 */
  stop(): void {
    this.running = false;
    this.runId += 1;
    this.inFlight = null;
    this.refetchRequested = false;
    this.clearTimer();
    this.stopNotifier?.();
    this.stopNotifier = null;
    this.stopVisibility?.();
    this.stopVisibility = null;
  }

  /** 即時に1回再取得する。取得中に呼ばれたときは、完了後にもう1回だけ取得する（通知の取りこぼし防止）。 */
  async refresh(): Promise<void> {
    if (this.inFlight !== null) {
      this.refetchRequested = true;
      await this.inFlight;
      return;
    }
    this.clearTimer();
    this.inFlight = this.fetchUntilSettled();
    await this.inFlight;
  }

  /** 「再読み込み」操作。Failed なら Loading に戻して即時に取得する。 */
  async retry(): Promise<void> {
    if (this.state.status === 'Failed') {
      this.update({ status: 'Loading', failure: null });
    }
    await this.refresh();
  }

  /**
   * 購読者を登録し、登録時に現在の状態を1回通知する。
   * @param listener 状態が変わるたびに呼ばれる関数（例外は捕捉してログに残す）
   * @returns 購読を解除する関数
   */
  subscribe(listener: SyncListener): Unsubscribe {
    this.listeners.add(listener);
    this.callListener(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /** 現在の同期状態を返す。 */
  model(): SyncModel {
    return this.state;
  }

  private initialModel(): SyncModel {
    return {
      status: 'Loading',
      snapshot: null,
      lastFetchedAt: null,
      failure: null,
      consecutiveFailures: 0,
      connection: this.notifier.connectionState(),
    };
  }

  /** 要求が溜まらなくなるまで直列に取得し、終わったら次のポーリングを予約する。 */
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
        if (this.running) {
          this.scheduleNextPoll();
        }
      }
    }
  }

  private async fetchOnce(runId: number): Promise<void> {
    let outcome: FetchOutcome;
    try {
      const snapshot = await this.eventRepository.loadCurrent();
      outcome = snapshot === null ? { kind: 'noCurrentEvent' } : { kind: 'snapshot', snapshot };
    } catch (cause) {
      outcome = { kind: 'failure', cause };
    }
    if (runId === this.runId) {
      this.apply(outcome);
    }
  }

  private apply(outcome: FetchOutcome): void {
    if (outcome.kind === 'failure') {
      this.applyFailure(outcome.cause);
      return;
    }
    const lastFetchedAt = this.now();
    if (outcome.kind === 'noCurrentEvent') {
      this.update({ status: 'Failed', snapshot: null, lastFetchedAt, failure: 'NoCurrentEvent', consecutiveFailures: 0 });
      return;
    }
    const status = this.state.connection === 'Disconnected' ? 'Polling' : 'Live';
    this.update({ status, snapshot: outcome.snapshot, lastFetchedAt, failure: null, consecutiveFailures: 0 });
  }

  /** 失敗を数え、取得済みのデータがあれば Stale（取得済みを保持）、なければ Failed にする。 */
  private applyFailure(cause: unknown): void {
    const failures = this.state.consecutiveFailures + 1;
    this.logFailure(cause, failures);
    if (this.state.snapshot === null) {
      const failure = failures >= this.config.suspectAfterFailures ? 'ServiceSuspected' : 'FetchFailed';
      this.update({ status: 'Failed', failure, consecutiveFailures: failures });
      return;
    }
    const status = failures >= this.config.staleAfterFailures ? 'Stale' : this.state.status;
    this.update({ status, consecutiveFailures: failures });
  }

  /** 失敗の種別（通信・タイムアウト・停止）は画面に出さず、ログだけに残す。ペイロード・個人名は出さない。 */
  private logFailure(cause: unknown, failures: number): void {
    if (!(cause instanceof DataAccessError)) {
      this.logger.error('取得中に想定外の例外が発生しました', cause);
    } else if (this.state.status === 'Loading') {
      this.logger.error('初回取得に失敗', cause);
    } else {
      this.logger.warning(`再取得に失敗（連続${failures}回）: ${cause.kind}`);
    }
  }

  private handleSignal(signal: ChangeSignal): void {
    if (signal.kind === 'EventUpdated') {
      const shown = this.state.snapshot?.event.id;
      if (shown !== undefined && !shown.equals(signal.eventId)) {
        return;
      }
    }
    void this.refresh();
  }

  private handleConnection(connection: ConnectionState): void {
    const previous = this.state.connection;
    if (connection === previous) {
      return;
    }
    let { status } = this.state;
    if (connection === 'Disconnected' && status === 'Live') {
      status = 'Polling';
      this.logger.warning('Realtime切断を検知。ポーリングに切替');
    } else if (connection === 'Connected' && status === 'Polling') {
      status = 'Live';
      this.logger.info('Realtime再接続。購読に戻します');
    }
    this.update({ connection, status });
    if (connection === 'Connected' && previous === 'Disconnected') {
      void this.refresh();
    }
  }

  /** 連続失敗が2回以上なら間隔を倍々に延ばす（上限あり）。成功すると失敗回数が 0 に戻り、元の間隔になる。 */
  private nextDelayMs(): number {
    const failures = this.state.consecutiveFailures;
    if (failures <= 1) {
      return this.config.pollIntervalMs;
    }
    return Math.min(this.config.pollIntervalMs * 2 ** (failures - 1), this.config.maxBackoffMs);
  }

  private scheduleNextPoll(): void {
    this.clearTimer();
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.refresh();
    }, this.nextDelayMs());
  }

  private clearTimer(): void {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  private update(change: Partial<SyncModel>): void {
    this.state = { ...this.state, ...change };
    [...this.listeners].forEach((listener) => this.callListener(listener));
  }

  private callListener(listener: SyncListener): void {
    try {
      listener(this.state);
    } catch (cause) {
      this.logger.error('同期状態の購読者の処理で例外が発生しました', cause);
    }
  }
}
