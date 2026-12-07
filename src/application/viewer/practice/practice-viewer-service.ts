import type { PracticeDetailModel, PracticeViewerModel } from '@/application/viewer/practice/practice-viewer-model';
import { DataAccessError } from '@/domain/errors/data-access-error';
import { DomainValidationError } from '@/domain/errors/domain-errors';
import type { PracticeSessionRepository } from '@/domain/ports/practice-session-repository';
import { PracticeSessionId } from '@/domain/practice/practice-session-id';
import { PracticeStandings } from '@/domain/practice/practice-standings';
import type { Logger } from '@/shared/logger';

type Listener = (model: PracticeViewerModel) => void;
type FailureKind = 'Communication' | 'Unexpected';

const INITIAL_MODEL: PracticeViewerModel = {
  status: 'Idle',
  sessions: [],
  standings: [],
  loadedAt: null,
  failure: null,
  detail: { kind: 'None' },
};

/** 取得の失敗を画面向けの分類にする（通信系はまとめて「通信」）。 */
function classify(error: unknown): FailureKind {
  return error instanceof DataAccessError && error.kind !== 'Unexpected' ? 'Communication' : 'Unexpected';
}

/**
 * 「練習」タブの表示データの取得と保持。交流戦の同期（`ViewerSyncService`）とは独立した状態を持つ。
 * 読み込みは `load`（練習タブを開いたときと手動の更新）と `openSession`（練習日を選んだとき）だけ。定期更新はしない（AC-103）。
 */
export class PracticeViewerService {
  private current: PracticeViewerModel = INITIAL_MODEL;
  private readonly listeners = new Set<Listener>();
  private loadGeneration = 0;
  private detailGeneration = 0;

  constructor(
    private readonly repository: PracticeSessionRepository,
    private readonly logger: Logger,
    private readonly now: () => Date,
  ) {}

  /** 現在の状態。 */
  model(): PracticeViewerModel {
    return this.current;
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
   * 練習日の一覧と通算成績を読み込む（AC-061〜067・104）。連続して呼ばれたときは、最後の呼び出しの結果だけを採用する。
   * 失敗は例外にせず、状態を `Failed` にする。
   */
  async load(): Promise<void> {
    this.loadGeneration += 1;
    const generation = this.loadGeneration;
    this.publish({ ...this.current, status: 'Loading', failure: null });
    try {
      const [sessions, records] = await Promise.all([this.repository.listSessions(), this.repository.loadScoredRecords()]);
      if (generation === this.loadGeneration) {
        this.publish({ ...this.current, status: 'Loaded', sessions, standings: PracticeStandings.of(records).rows, loadedAt: this.now(), failure: null });
      }
    } catch (error) {
      if (generation === this.loadGeneration) {
        const failure = classify(error);
        this.logger.error(`練習の一覧を読み込めませんでした（${failure}）`, error);
        this.publish({ ...this.current, status: 'Failed', sessions: [], standings: [], failure });
      }
    }
  }

  /**
   * 練習日を選んだとき、その練習会の本体を読んで日別の表示にする（AC-059）。ID の形が不正なら読まずに失敗にする。
   * @param id 練習会ID（画面の属性から渡された文字列）
   */
  async openSession(id: string): Promise<void> {
    this.detailGeneration += 1;
    const generation = this.detailGeneration;
    let sessionId: PracticeSessionId;
    try {
      sessionId = PracticeSessionId.of(id);
    } catch (error) {
      if (!(error instanceof DomainValidationError)) {
        throw error;
      }
      this.setDetail({ kind: 'Failed', id, reason: 'Unexpected' });
      return;
    }
    this.setDetail({ kind: 'Loading', id });
    try {
      const session = await this.repository.loadSession(sessionId);
      if (generation === this.detailGeneration) {
        this.setDetail(
          session === null
            ? { kind: 'Failed', id, reason: 'NotFound' }
            : { kind: 'Loaded', session, standings: PracticeStandings.of(session.scoredRecords()).rows },
        );
      }
    } catch (error) {
      if (generation === this.detailGeneration) {
        this.logger.error(`練習日の内容を読み込めませんでした（${classify(error)}）`, error);
        this.setDetail({ kind: 'Failed', id, reason: classify(error) });
      }
    }
  }

  /** 日別の表示を閉じて一覧へ戻す。読み込み中の応答は捨てる。 */
  closeSession(): void {
    this.detailGeneration += 1;
    this.setDetail({ kind: 'None' });
  }

  private setDetail(detail: PracticeDetailModel): void {
    this.publish({ ...this.current, detail });
  }

  private publish(next: PracticeViewerModel): void {
    this.current = next;
    for (const listener of [...this.listeners]) {
      listener(next);
    }
  }
}
