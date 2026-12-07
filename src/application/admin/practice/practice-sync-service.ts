import { AdminOperationError } from '@/application/admin/admin-operation-error';
import type { AuthorizedCommandExecutor } from '@/application/admin/authorized-command-executor';
import type { ConnectivityMonitor } from '@/application/admin/ports/connectivity-monitor';
import type { PracticeChange } from '@/application/admin/ports/practice-change';
import type { PracticeCommandGateway } from '@/application/admin/ports/practice-command-gateway';
import type { PracticeQueueStore } from '@/application/admin/ports/practice-queue-store';
import type { RejectedChange, SyncState } from '@/application/admin/ports/sync-state';
import type { Logger } from '@/shared/logger';

/** 再送までの待ち時間（ミリ秒）。5→10→20→40→60秒（以後 60 秒）。 */
export const RETRY_DELAYS_MS: readonly number[] = [5000, 10000, 20000, 40000, 60000];

/** タイマー。指定時間後に fn を呼び、戻り値の関数で取り消す。 */
export type Scheduler = (fn: () => void, delayMs: number) => () => void;

type Listener = (state: SyncState) => void;

const RESULT_RPCS: ReadonlySet<string> = new Set(['setResult', 'clearResult']);

/** 練習の変更の未送信キュー・畳み込み・再送。 */
export class PracticeSyncService {
  private teamId: string | null = null;
  private queue: PracticeChange[] = [];
  private rejectedList: RejectedChange[] = [];
  private inFlightId: string | null = null;
  private awaitingLogin = false;
  private retryCount = 0;
  private cancelTimer: (() => void) | null = null;
  private pumping: Promise<void> | null = null;
  private readonly listeners = new Set<Listener>();

  constructor(
    private readonly gateway: PracticeCommandGateway,
    private readonly store: PracticeQueueStore,
    private readonly executor: AuthorizedCommandExecutor,
    private readonly connectivity: ConnectivityMonitor,
    private readonly schedule: Scheduler,
    private readonly logger: Logger,
  ) {}

  /** 現在の同期の状態。 */
  syncState(): SyncState {
    if (this.awaitingLogin) {
      return { kind: 'AwaitingLogin', count: this.queue.length };
    }
    if (this.inFlightId !== null) {
      return { kind: 'Sending' };
    }
    if (this.queue.length > 0) {
      return { kind: 'Pending', count: this.queue.length };
    }
    return this.rejectedList.length > 0 ? { kind: 'Rejected', rejected: [...this.rejectedList] } : { kind: 'Saved' };
  }

  /** 状態の変化の購読。戻り値は解除関数。 */
  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /** 拒否された変更の一覧。 */
  rejected(): readonly RejectedChange[] {
    return this.rejectedList;
  }

  /** 起動時にキューを読み、未送信があれば送信を再開する（AC-040）。 */
  restore(teamId: string): void {
    this.teamId = teamId;
    this.queue = [...this.store.load(teamId)];
    this.connectivity.start(() => {
      this.retryNow();
    });
    this.notify();
    this.startPump();
  }

  /** 変更を畳み込んでキューへ積み、保存してから送信を始める。 */
  enqueue(changes: readonly PracticeChange[]): void {
    for (const change of changes) {
      this.fold(change);
    }
    this.persist();
    this.notify();
    this.startPump();
  }

  /** 再ログイン後に送信を再開する（AC-041）。 */
  resume(): void {
    this.awaitingLogin = false;
    this.notify();
    this.startPump();
  }

  /** 拒否の一覧を消す。 */
  discardRejected(): void {
    this.rejectedList = [];
    this.notify();
  }

  /** 未送信のキューを送り切るまで待つ（再読み込みの前に使う）。送れなければそのまま戻る。 */
  async flush(): Promise<void> {
    this.startPump();
    while (this.pumping !== null) {
      await this.pumping;
    }
  }

  /** 実行中の送信が終わるまで待つ（試験用にも使う）。 */
  async idle(): Promise<void> {
    while (this.pumping !== null) {
      await this.pumping;
    }
  }

  /** 練習の記録をすべて消す。キューを経由せず直接送り、成功したら未送信も拒否の一覧も捨てる。 */
  async clearAll(): Promise<void> {
    await this.executor.run((token) => this.gateway.clearAll(token));
    this.queue = [];
    this.rejectedList = [];
    if (this.teamId !== null) {
      this.store.clear(this.teamId);
    }
    this.notify();
  }

  /** 後始末（回線監視・再送タイマーを止める）。 */
  dispose(): void {
    this.connectivity.stop();
    this.clearTimer();
  }

  private fold(change: PracticeChange): void {
    const movable = (entry: PracticeChange): boolean => entry.id !== this.inFlightId;
    if (change.rpc === 'upsertMember') {
      const index = this.queue.findIndex((entry) => entry.targetKey === change.targetKey && movable(entry));
      if (index >= 0) {
        this.queue[index] = change;
        return;
      }
      this.queue.push(change);
      return;
    }
    const removes = (entry: PracticeChange): boolean => {
      if (!movable(entry)) {
        return false;
      }
      if (entry.targetKey === change.targetKey) {
        return true;
      }
      if (change.targetKey === 'participation:all') {
        return entry.targetKey.startsWith('participation:');
      }
      if (change.rpc === 'saveRound') {
        return RESULT_RPCS.has(entry.rpc) && entry.args['roundKey'] === change.args['roundKey'];
      }
      return false;
    };
    this.queue = this.queue.filter((entry) => !removes(entry));
    this.queue.push(change);
  }

  private persist(): void {
    if (this.teamId !== null && !this.store.save(this.teamId, this.queue)) {
      this.logger.warning('未送信の変更を端末に保存できませんでした（このまま送信を続けます）');
    }
  }

  private notify(): void {
    const state = this.syncState();
    for (const listener of this.listeners) {
      listener(state);
    }
  }

  private clearTimer(): void {
    this.cancelTimer?.();
    this.cancelTimer = null;
  }

  private retryNow(): void {
    this.clearTimer();
    this.retryCount = 0;
    this.startPump();
  }

  private startPump(): void {
    if (this.pumping !== null || this.awaitingLogin || this.queue.length === 0 || this.cancelTimer !== null) {
      return;
    }
    this.pumping = this.pump().finally(() => {
      this.pumping = null;
    });
  }

  private async pump(): Promise<void> {
    while (this.queue.length > 0 && !this.awaitingLogin) {
      const head = this.queue[0];
      if (head === undefined) {
        break;
      }
      this.inFlightId = head.id;
      this.notify();
      const outcome = await this.send(head);
      this.inFlightId = null;
      if (outcome === 'retry') {
        this.armRetry();
        break;
      }
      if (outcome === 'login') {
        this.awaitingLogin = true;
        break;
      }
      this.queue = this.queue.filter((entry) => entry.id !== head.id);
      this.persist();
      this.retryCount = 0;
    }
    this.notify();
  }

  private async send(change: PracticeChange): Promise<'done' | 'retry' | 'login'> {
    try {
      await this.executor.run((token) => this.gateway[change.rpc](token, change.args));
      return 'done';
    } catch (cause) {
      if (!(cause instanceof AdminOperationError)) {
        this.logger.error('練習の変更の送信で想定外の例外が発生しました', cause);
        return this.reject(change, 'Unexpected');
      }
      switch (cause.kind) {
        case 'TokenRejected':
        case 'NotLoggedIn':
          return 'login';
        case 'Communication':
        case 'ServiceUnavailable':
          return 'retry';
        case 'Conflict':
          if (cause.code === 'NOT_FOUND' && RESULT_RPCS.has(change.rpc)) {
            return 'done';
          }
          return this.reject(change, 'Conflict');
        case 'Validation':
          return this.reject(change, 'Validation');
        default:
          return this.reject(change, 'Unexpected');
      }
    }
  }

  private reject(change: PracticeChange, reason: RejectedChange['reason']): 'done' {
    this.rejectedList = [...this.rejectedList, { changeId: change.id, rpc: change.rpc, reason }];
    this.logger.warning(`練習の変更が拒否されました（${change.rpc}・${reason}）`);
    return 'done';
  }

  private armRetry(): void {
    const delay = RETRY_DELAYS_MS[Math.min(this.retryCount, RETRY_DELAYS_MS.length - 1)] ?? 60000;
    this.retryCount += 1;
    this.cancelTimer = this.schedule(() => {
      this.cancelTimer = null;
      this.startPump();
    }, delay);
  }
}
