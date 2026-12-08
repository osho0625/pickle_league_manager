import type { TeamStore } from '@/application/viewer/ports/team-store';
import type { VisibilityNotifier } from '@/application/viewer/ports/visibility-notifier';
import { DataAccessError } from '@/domain/errors/data-access-error';
import type { EventSnapshot } from '@/domain/event/event-snapshot';
import type { ChangeSignal, ConnectionState, EventChangeNotifier, Unsubscribe } from '@/domain/ports/event-change-notifier';
import type { EventRepository } from '@/domain/ports/event-repository';
import type { PracticeView, PracticeViewReader } from '@/domain/ports/practice-view-reader';
import type { TeamReader, TeamSummary } from '@/domain/ports/team-reader';
import type { TeamId } from '@/domain/team/team-id';
import type { Logger } from '@/shared/logger';

/** 同期状態。Loading=初回取得中、Live=Realtime接続中、Polling=ポーリングのみ、Stale=更新失敗（取得済みを保持）、Failed=表示できない。 */
export type SyncStatus = 'Loading' | 'Live' | 'Polling' | 'Stale' | 'Failed';

/** `Failed` のときの原因。 */
export type FailureReason = 'NoCurrentEvent' | 'FetchFailed' | 'ServiceSuspected' | 'TeamNotFound';

/** 画面が表示を決めるために必要な、同期の状態（読み取り専用）。 */
export interface SyncModel {
  readonly status: SyncStatus;
  /** 取得済みの最新。Polling・Stale でも保持する。 */
  readonly snapshot: EventSnapshot | null;
  /** 取得済みのチームの公開情報（モード・版数）。未取得・存在しないときは null。 */
  readonly team: TeamSummary | null;
  /** 練習モードで取得済みの表示内容。それ以外は null。 */
  readonly practice: PracticeView | null;
  /** 最後にサーバーから取得できた時刻（フッターの「確認 HH:MM:SS」）。 */
  readonly lastFetchedAt: Date | null;
  readonly failure: FailureReason | null;
  readonly consecutiveFailures: number;
  readonly connection: ConnectionState;
}

/** 同期の設定値。 */
export interface SyncConfig {
  /** ポーリング間隔（15秒。成功基準S3の30秒以内の反映に合わせる）。 */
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
  pollIntervalMs: 15_000,
  maxBackoffMs: 30_000,
  staleAfterFailures: 2,
  suspectAfterFailures: 3,
};

/** 同期状態の購読者。 */
export type SyncListener = (model: SyncModel) => void;

/** 画面が分岐するための表示状態。モデルから純粋に決まる。 */
export type ViewState =
  | { readonly kind: 'TeamError' }
  | { readonly kind: 'Unpublished' }
  | { readonly kind: 'Match'; readonly snapshot: EventSnapshot }
  | { readonly kind: 'Practice'; readonly view: PracticeView }
  | { readonly kind: 'Pending' };
/**
 * 同期状態から表示状態を決める（純粋）。
 * チームが無い（TeamNotFound）→ TeamError、モードが未選択 → Unpublished、match・practice は取得済みの内容があるときだけ。
 * 内容が未取得（Loading・取得失敗）のときは Pending（既存の読み込み中・失敗の画面に任せる）。
 */
export function viewStateOf(model: SyncModel): ViewState {
  if (model.failure === 'TeamNotFound') {
    return { kind: 'TeamError' };
  }
  const mode = model.team?.mode;
  if (mode === 'unselected') {
    return { kind: 'Unpublished' };
  }
  if (mode === 'match' && model.snapshot !== null) {
    return { kind: 'Match', snapshot: model.snapshot };
  }
  if (mode === 'practice' && model.practice !== null) {
    return { kind: 'Practice', view: model.practice };
  }
  return { kind: 'Pending' };
}
/** 1回の取得の結果。 */
type FetchOutcome =
  | { readonly kind: 'teamNotFound' }
  | { readonly kind: 'unpublished'; readonly team: TeamSummary }
  | { readonly kind: 'practice'; readonly team: TeamSummary; readonly view: PracticeView }
  | { readonly kind: 'snapshot'; readonly team: TeamSummary; readonly snapshot: EventSnapshot }
  | { readonly kind: 'noCurrentEvent'; readonly team: TeamSummary }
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
  private team: TeamId | null = null;
  constructor(
    private readonly teamReader: TeamReader,
    private readonly eventRepository: EventRepository,
    private readonly practiceViewReader: PracticeViewReader,
    private readonly teamStore: TeamStore,
    private readonly notifier: EventChangeNotifier,
    private readonly visibility: VisibilityNotifier,
    private readonly logger: Logger,
    config: Partial<SyncConfig> = {},
    private readonly now: () => Date = () => new Date(),
  ) {
    this.config = { ...DEFAULT_SYNC_CONFIG, ...config };
    this.state = this.initialModel();
  }

  /**
   * 状態を Loading にして初回取得を始め、変更通知・画面復帰の購読とポーリングを開始する。すでに開始済みなら一度止めてからやり直す。
   * @param team TeamResolver が形式検証したチームID
   */
  start(team: TeamId): void {
    if (this.running) {
      this.stop();
    }
    this.team = team;
    this.running = true;
    this.runId += 1;
    this.update(this.initialModel());
    this.stopNotifier = this.notifier.start(team, {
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
      team: null,
      practice: null,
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
    const team = this.team;
    if (team === null) {
      return;
    }
    let outcome: FetchOutcome;
    try {
      outcome = await this.fetchDetail(team);
    } catch (cause) {
      outcome = { kind: 'failure', cause };
    }
    if (runId === this.runId) {
      this.apply(outcome);
    }
  }

  /**
   * チームの公開情報を読み、モードに応じて詳細を取得する。版数もモードも前回と同じで取得済みの内容があれば、詳細は再取得しない。
   * チームが無ければ（削除済み）、記憶したチームを消して 	eamNotFound にする。
   */
  private async fetchDetail(team: TeamId): Promise<FetchOutcome> {
    const summary = await this.teamReader.find(team);
    if (summary === null) {
      this.teamStore.clear();
      return { kind: 'teamNotFound' };
    }
    if (summary.mode === 'unselected') {
      return { kind: 'unpublished', team: summary };
    }
    const previous = this.state.team;
    const unchanged =
      previous !== null &&
      previous.mode === summary.mode &&
      previous.revision === summary.revision &&
      previous.practiceRevision === summary.practiceRevision &&
      this.state.failure === null;
    if (summary.mode === 'practice') {
      const kept = this.state.practice;
      return { kind: 'practice', team: summary, view: unchanged && kept !== null ? kept : await this.practiceViewReader.read(team) };
    }
    const kept = this.state.snapshot;
    if (unchanged && kept !== null) {
      return { kind: 'snapshot', team: summary, snapshot: kept };
    }
    const snapshot = await this.eventRepository.loadCurrent(team);
    return snapshot === null ? { kind: 'noCurrentEvent', team: summary } : { kind: 'snapshot', team: summary, snapshot };
  }
  private apply(outcome: FetchOutcome): void {
    if (outcome.kind === 'failure') {
      this.applyFailure(outcome.cause);
      return;
    }
    const lastFetchedAt = this.now();
    const common = { lastFetchedAt, consecutiveFailures: 0 };
    if (outcome.kind === 'teamNotFound') {
      this.update({ ...common, status: 'Failed', failure: 'TeamNotFound', team: null, snapshot: null, practice: null });
      return;
    }
    if (outcome.kind === 'noCurrentEvent') {
      this.update({ ...common, status: 'Failed', failure: 'NoCurrentEvent', team: outcome.team, snapshot: null, practice: null });
      return;
    }
    const status: SyncStatus = this.state.connection === 'Disconnected' ? 'Polling' : 'Live';
    const live = { ...common, status, failure: null, team: outcome.team };
    if (outcome.kind === 'unpublished') {
      this.update({ ...live, snapshot: null, practice: null });
    } else if (outcome.kind === 'practice') {
      this.update({ ...live, snapshot: null, practice: outcome.view });
    } else {
      this.update({ ...live, snapshot: outcome.snapshot, practice: null });
    }
  }

  /** 失敗を数え、取得済みのデータがあれば Stale（取得済みを保持）、なければ Failed にする。 */
  private applyFailure(cause: unknown): void {
    const failures = this.state.consecutiveFailures + 1;
    this.logFailure(cause, failures);
    if (this.state.snapshot === null && this.state.practice === null && this.state.team?.mode !== 'unselected') {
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
    if (signal.kind === 'PracticeChanged' && this.state.team?.mode !== 'practice') {
      return;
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
