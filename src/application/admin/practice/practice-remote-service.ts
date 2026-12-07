import type { PracticeUploadFailure, PracticeUploadGateway } from '@/application/admin/ports/practice-upload-gateway';
import type { PracticeWorkspace } from '@/application/admin/practice/practice-workspace';
import { DataAccessError } from '@/domain/errors/data-access-error';
import type { PracticeSessionRepository } from '@/domain/ports/practice-session-repository';
import type { PracticeSessionId } from '@/domain/practice/practice-session-id';
import type { PracticeSessionSummary } from '@/domain/practice/practice-session-summary';
import type { Logger } from '@/shared/logger';

/** アップロード・読み込み・削除の失敗（画面向けの分類）。 */
export type PracticeRemoteFailure =
  | { readonly kind: 'PinRejected'; readonly remainingAttempts: number | null }
  | { readonly kind: 'Locked'; readonly retryAfterSeconds: number }
  | { readonly kind: 'PinNotSet' }
  | { readonly kind: 'Rejected' }
  | { readonly kind: 'LimitExceeded' }
  | { readonly kind: 'Communication' }
  | { readonly kind: 'Unexpected' };

type Failed = { readonly ok: false; readonly failure: PracticeRemoteFailure };

/** 一覧の取得結果。 */
export type ListRemoteOutcome = { readonly ok: true; readonly sessions: readonly PracticeSessionSummary[] } | Failed;
/** 読み込みの結果。上書きの確認が要るとき・サーバーに無いときは、何も読まず／開かずに返す。 */
export type LoadRemoteOutcome =
  | { readonly ok: true }
  | { readonly ok: false; readonly needsConfirm: true }
  | { readonly ok: false; readonly notFound: true }
  | Failed;
/** アップロードの結果。 */
export type UploadOutcome = { readonly ok: true; readonly created: boolean } | Failed;
/** 削除の結果。 */
export type RemoveOutcome = { readonly ok: true; readonly deleted: boolean } | Failed;

const UNEXPECTED: Failed = { ok: false, failure: { kind: 'Unexpected' } };

/** ゲートウェイの失敗コードを画面向けの分類にする。 */
function failureOf(failure: PracticeUploadFailure): PracticeRemoteFailure {
  switch (failure.code) {
    case 'PIN_INVALID':
      return { kind: 'PinRejected', remainingAttempts: failure.remainingAttempts ?? null };
    case 'LOCKED':
      return { kind: 'Locked', retryAfterSeconds: failure.retryAfterSeconds ?? 0 };
    case 'PIN_NOT_SET':
      return { kind: 'PinNotSet' };
    case 'VALIDATION':
      return { kind: 'Rejected' };
    case 'LIMIT_EXCEEDED':
      return { kind: 'LimitExceeded' };
    case 'COMMUNICATION':
    case 'TIMEOUT':
    case 'SERVICE_UNAVAILABLE':
      return { kind: 'Communication' };
    case 'UNEXPECTED':
      return { kind: 'Unexpected' };
    default:
      return assertNever(failure.code);
  }
}

function assertNever(value: never): never {
  throw new Error(`未対応の失敗コード: ${String(value)}`);
}

/** 読み取りの失敗（`DataAccessError`）を画面向けの分類にする。 */
function readFailureOf(error: unknown): PracticeRemoteFailure {
  return error instanceof DataAccessError && error.kind !== 'Unexpected' ? { kind: 'Communication' } : { kind: 'Unexpected' };
}

/**
 * アップロード済みの練習会の一覧・読み込み・アップロード・削除。
 * PIN は `upload`・`remove` の引数としてだけ使い、フィールドに保持せず、ログに出さない（AC-050）。
 * `AdminSession`・`AuthorizedCommandExecutor` は使わない（PIN の拒否でログイン画面へ戻る動作を避ける）。
 */
export class PracticeRemoteService {
  constructor(
    private readonly repository: PracticeSessionRepository,
    private readonly gateway: PracticeUploadGateway,
    private readonly workspace: PracticeWorkspace,
    private readonly logger: Logger,
  ) {}

  /** アップロード済みの一覧を取る（PIN なし。AC-053）。 */
  async listRemote(): Promise<ListRemoteOutcome> {
    try {
      return { ok: true, sessions: await this.repository.listSessions() };
    } catch (error) {
      return this.readFailed('一覧', error);
    }
  }

  /**
   * アップロード済みの練習会を読み込んで開く（AC-054・101）。同じ ID が端末にあり確認されていなければ、何も読まず確認を求める（AC-102）。
   * @param id 練習会ID
   * @param confirmedOverwrite 端末の同じ練習会を上書きしてよいと確認済みか
   */
  async loadRemote(id: PracticeSessionId, confirmedOverwrite: boolean): Promise<LoadRemoteOutcome> {
    if (this.workspace.hasLocal(id) && !confirmedOverwrite) {
      return { ok: false, needsConfirm: true };
    }
    try {
      const session = await this.repository.loadSession(id);
      if (session === null) {
        return { ok: false, notFound: true };
      }
      this.workspace.importRemote(session);
      return { ok: true };
    } catch (error) {
      return this.readFailed('本体', error);
    }
  }

  /**
   * 開いている練習会をアップロードする（AC-049〜051）。失敗しても端末の内容は変えない（AC-052）。
   * @param pin 運営PIN（この呼び出しだけで使い、保持しない）
   */
  async upload(pin: string): Promise<UploadOutcome> {
    const session = this.workspace.model().session;
    if (session === null) {
      return UNEXPECTED;
    }
    const result = await this.gateway.upload(pin, session);
    if (result.ok) {
      this.logger.info(`練習会をアップロードしました（${result.value.created ? '新規' : '上書き'}）`);
      return { ok: true, created: result.value.created };
    }
    this.logger.warning(`練習会のアップロードに失敗しました（${result.code}）`);
    return { ok: false, failure: failureOf(result) };
  }

  /**
   * アップロード済みの練習会を削除する（AC-055）。端末内の写しは残す。
   * @param pin 運営PIN（この呼び出しだけで使い、保持しない）
   * @param id 削除する練習会ID
   */
  async remove(pin: string, id: PracticeSessionId): Promise<RemoveOutcome> {
    const result = await this.gateway.remove(pin, id);
    if (result.ok) {
      this.logger.info(`アップロード済みの練習会を削除しました（${result.value.deleted ? '削除' : 'すでに無し'}）`);
      return { ok: true, deleted: result.value.deleted };
    }
    this.logger.warning(`練習会の削除に失敗しました（${result.code}）`);
    return { ok: false, failure: failureOf(result) };
  }

  private readFailed(what: string, error: unknown): Failed {
    const failure = readFailureOf(error);
    this.logger.error(`アップロード済みの練習会の${what}を読み込めませんでした（${failure.kind}）`, error);
    return { ok: false, failure };
  }
}
