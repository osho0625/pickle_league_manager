import type { PracticeSession } from '@/domain/practice/practice-session';
import type { PracticeSessionId } from '@/domain/practice/practice-session-id';

/** アップロード・削除の失敗コード。 */
export type PracticeUploadErrorCode =
  | 'PIN_INVALID'
  | 'LOCKED'
  | 'PIN_NOT_SET'
  | 'VALIDATION'
  | 'LIMIT_EXCEEDED'
  | 'COMMUNICATION'
  | 'TIMEOUT'
  | 'SERVICE_UNAVAILABLE'
  | 'UNEXPECTED';

/** 失敗の結果。 */
export interface PracticeUploadFailure {
  readonly ok: false;
  readonly code: PracticeUploadErrorCode;
  /** PIN 違いのときの残り試行回数。 */
  readonly remainingAttempts?: number;
  /** ロック中のときの待ち秒数。 */
  readonly retryAfterSeconds?: number;
}

/** アップロード・削除の結果。 */
export type PracticeUploadResult<T> = { readonly ok: true; readonly value: T } | PracticeUploadFailure;

/**
 * PIN 付きのアップロード・削除の契約。既存の `AdminCommandGateway` とは別（失敗コードを混ぜない）。
 * 例外を送出しない。PIN を保持・ログ出力しない。
 */
export interface PracticeUploadGateway {
  /**
   * 練習会を送る。同じ練習会IDは上書き（冪等）。
   * @param pin 運営PIN（この呼び出しだけで使う）
   * @param session 送る練習会
   */
  upload(pin: string, session: PracticeSession): Promise<PracticeUploadResult<{ readonly created: boolean }>>;

  /**
   * 練習会を削除する。すでに無くても成功（`deleted=false`）。
   * @param pin 運営PIN（この呼び出しだけで使う）
   * @param id 練習会ID
   */
  remove(pin: string, id: PracticeSessionId): Promise<PracticeUploadResult<{ readonly deleted: boolean }>>;
}
