import type { PracticeSessionStore, StoreSaveOutcome } from '@/application/admin/ports/practice-session-store';
import type { PracticeOpResult, PracticeWorkspaceModel } from '@/application/admin/practice/practice-workspace-model';
import { PracticeDate } from '@/domain/practice/practice-date';
import type { PracticeResult } from '@/domain/practice/practice-error';
import { PracticeSession } from '@/domain/practice/practice-session';
import { PracticeSessionId } from '@/domain/practice/practice-session-id';
import { PracticeSessionName } from '@/domain/practice/practice-session-name';
import type { PracticeSessionSummary } from '@/domain/practice/practice-session-summary';
import type { Logger } from '@/shared/logger';

/** 作業場が外から受け取る、ID・日付・時刻の採番（ドメインの外で行う）。 */
export interface PracticeWorkspaceDeps {
  /** 新しい練習会の ID（UUID の文字列）。 */
  readonly newSessionId: () => string;
  /** 当日の日付（`YYYY-MM-DD`。端末の現地の日付）。 */
  readonly today: () => string;
  readonly now: () => Date;
}

type Listener = (model: PracticeWorkspaceModel) => void;

const INITIAL_MODEL: PracticeWorkspaceModel = {
  session: null,
  localSessions: [],
  saveStatus: 'Unsaved',
  saveFailure: null,
  storageAvailable: true,
  restoreIssue: null,
};

/** 一覧の並び（日付の新しい順。同じ日は保存時刻の新しい順）。 */
function sortedSummaries(entries: readonly PracticeSessionSummary[]): PracticeSessionSummary[] {
  return [...entries].sort((a, b) => a.date.compareDesc(b.date) || (b.updatedAt?.getTime() ?? 0) - (a.updatedAt?.getTime() ?? 0));
}

/**
 * 練習会の作業場。開いている練習会の保持と、1操作ごとの端末への保存の単一の窓口。
 * 更新は必ず `update` を通る（保存し忘れを防ぐ）。ログには件数・種別だけを出し、名前は出さない。
 */
export class PracticeWorkspace {
  private current: PracticeWorkspaceModel = INITIAL_MODEL;
  private readonly listeners = new Set<Listener>();

  constructor(
    private readonly store: PracticeSessionStore,
    private readonly deps: PracticeWorkspaceDeps,
    private readonly logger: Logger,
  ) {}

  /** 現在の状態。 */
  model(): PracticeWorkspaceModel {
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

  /** 端末内の一覧を読み、最後に開いた練習会を復元する。復元できなければ新しい練習会を作って開く（AC-047）。 */
  start(): void {
    const listed = this.store.list();
    const storageAvailable = listed.ok;
    const localSessions = listed.ok ? sortedSummaries(listed.entries) : [];
    const lastId = this.store.lastOpenedId();
    const loaded = lastId === null ? null : this.store.load(lastId);
    if (loaded?.ok === true) {
      this.store.markOpened(loaded.session.id);
      this.publish({ ...INITIAL_MODEL, session: loaded.session, localSessions, storageAvailable, saveStatus: 'Saved' });
      this.logger.info(`練習会を復元しました（参加者 ${loaded.session.participants.length} 人・ラウンド ${loaded.session.rounds.length}）`);
      return;
    }
    const restoreIssue = loaded !== null && !loaded.ok && loaded.reason === 'CORRUPT' ? 'CORRUPT' : null;
    if (restoreIssue !== null) {
      this.logger.warning('最後に開いた練習会が壊れていたため、新しい練習会を開きます');
    }
    this.openFresh(PracticeSession.create(this.newInput()), { ...INITIAL_MODEL, localSessions, storageAvailable, restoreIssue });
  }

  /**
   * 新しい練習会を作って開く。それまで開いていた練習会は端末に残る（AC-111）。
   * @param options.carryRoster 真なら、直前に開いていた練習会の名簿（名前・性別）を引き継ぐ
   */
  startNew(options: { readonly carryRoster: boolean }): PracticeOpResult {
    const previous = this.current.session;
    const input = this.newInput();
    const session = options.carryRoster && previous !== null ? previous.carryRosterTo(input) : PracticeSession.create(input);
    this.openFresh(session, { ...this.current, restoreIssue: null });
    return { ok: true };
  }

  /**
   * 端末内の練習会を読み込んで開く（AC-110）。
   * @param id 練習会ID
   */
  open(id: PracticeSessionId): PracticeOpResult {
    const loaded = this.store.load(id);
    if (!loaded.ok) {
      this.publish({ ...this.current, restoreIssue: loaded.reason === 'CORRUPT' ? 'CORRUPT' : this.current.restoreIssue });
      return { ok: false, error: { code: 'SESSION_NOT_FOUND' } };
    }
    this.store.markOpened(id);
    this.publish({ ...this.current, session: loaded.session, saveStatus: 'Saved', saveFailure: null, restoreIssue: null });
    return { ok: true };
  }

  /**
   * アップロード済みの練習会を開く。同じ ID が端末にあれば上書きする（呼び出し側が確認済みであること。AC-102）。
   * @param session 読み込んだ練習会
   */
  importRemote(session: PracticeSession): PracticeOpResult {
    this.openFresh(session, { ...this.current, restoreIssue: null });
    return { ok: true };
  }

  /** 同じ ID の練習会が端末内にあるか（上書き確認の判定。AC-102）。 */
  hasLocal(id: PracticeSessionId): boolean {
    return this.current.localSessions.some((entry) => entry.id.equals(id));
  }

  /**
   * 開いている練習会を更新し、1操作ごとに端末へ保存する。
   * `change` が失敗したら何も変えない。保存に失敗したときはメモリ上の更新を残し、保存の状態を `Failed` にする（AC-098）。
   * @param change 練習会を更新する関数
   */
  update(change: (session: PracticeSession) => PracticeResult<PracticeSession>): PracticeOpResult {
    const session = this.current.session;
    if (session === null) {
      return { ok: false, error: { code: 'SESSION_NOT_FOUND' } };
    }
    const changed = change(session);
    if (!changed.ok) {
      return { ok: false, error: changed.error };
    }
    this.publish({ ...this.current, ...this.afterSave(changed.value, this.store.save(changed.value, this.deps.now())) });
    return { ok: true };
  }

  private newInput(): { id: PracticeSessionId; name: PracticeSessionName; date: PracticeDate } {
    return {
      id: PracticeSessionId.of(this.deps.newSessionId()),
      name: PracticeSessionName.of(PracticeSessionName.DEFAULT),
      date: PracticeDate.of(this.deps.today()),
    };
  }

  private openFresh(session: PracticeSession, base: PracticeWorkspaceModel): void {
    this.publish({ ...base, ...this.afterSave(session, this.store.save(session, this.deps.now())) });
  }

  /** 保存の結果を反映した、開く練習会・一覧・保存の状態。 */
  private afterSave(session: PracticeSession, outcome: StoreSaveOutcome): Partial<PracticeWorkspaceModel> {
    if (outcome.ok) {
      const others = this.current.localSessions.filter((entry) => !entry.id.equals(session.id));
      return { session, localSessions: sortedSummaries([...others, session.summarize(this.deps.now())]), saveStatus: 'Saved', saveFailure: null };
    }
    this.logger.warning(`練習会を端末に保存できませんでした（理由: ${outcome.reason}）`);
    return { session, saveStatus: 'Failed', saveFailure: outcome.reason, storageAvailable: this.current.storageAvailable && outcome.reason !== 'UNAVAILABLE' };
  }

  private publish(next: PracticeWorkspaceModel): void {
    this.current = next;
    for (const listener of [...this.listeners]) {
      listener(next);
    }
  }
}
