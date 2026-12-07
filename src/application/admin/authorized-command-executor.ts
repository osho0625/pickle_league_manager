import { AdminOperationError, type AdminOperationErrorKind } from '@/application/admin/admin-operation-error';
import type { AdminSession } from '@/application/admin/admin-session';
import { DEFAULT_LOCK_SECONDS, MILLISECONDS_PER_SECOND } from '@/application/admin/admin-session-model';
import type { AdminToken } from '@/application/admin/ports/admin-login';
import type { GatewayErrorCode, GatewayFailure, GatewayResult } from '@/application/admin/ports/admin-command-gateway';
import type { Logger } from '@/shared/logger';

/** 通信系の失敗がこの回数以上続いたら「サービス停止の疑い」とする（UC-032 AF-2）。 */
const SERVICE_SUSPECTED_AFTER_FAILURES = 3;

/** ゲートウェイの失敗コードから利用者向けの失敗種別への対応（object-design-admin-page-application.md 分類表）。 */
const KIND_OF_CODE: Readonly<Record<GatewayErrorCode, AdminOperationErrorKind>> = {
  PIN_INVALID: 'PinRejected',
  TOKEN_INVALID: 'TokenRejected',
  LOCKED: 'Locked',
  PIN_NOT_SET: 'ServiceUnavailable',
  VALIDATION: 'Validation',
  NOT_FOUND: 'Conflict',
  SLOT_NOT_OPEN: 'Conflict',
  NOT_REST_PLAYER: 'Conflict',
  COURT_IN_USE: 'Conflict',
  ROUND_OUT_OF_RANGE: 'Conflict',
  NAME_ALREADY_IN_ROUND: 'Conflict',
  NAME_ABSENT_IN_ROUND: 'Conflict',
  ROSTER_FULL: 'Conflict',
  DUPLICATE: 'Validation',
  RESULT_OUT_OF_RANGE: 'Validation',
  COMMUNICATION: 'Communication',
  TIMEOUT: 'Communication',
  SERVICE_UNAVAILABLE: 'ServiceUnavailable',
  UNEXPECTED: 'Unexpected',
};

/** サービスに届かなかった（結果不明の）失敗か。 */
function isTransportFailure(code: GatewayErrorCode): boolean {
  return code === 'COMMUNICATION' || code === 'TIMEOUT' || code === 'SERVICE_UNAVAILABLE';
}

/**
 * 保持中のトークンを付けてRPCを呼び、結果を `AdminOperationError` へ分類する。
 * トークン無効・ロックはセッションへ反映してから送出する。通信系の連続失敗を数え、停止の疑いを判定する。
 */
export class AuthorizedCommandExecutor {
  private transportFailures = 0;

  constructor(
    private readonly session: AdminSession,
    private readonly logger: Logger,
    private readonly now: () => Date = () => new Date(),
  ) {}

  /**
   * トークンを付けて操作を実行する。
   * @param operation 保持中のトークンを受け取り、ゲートウェイのメソッドを呼んで結果を返す関数
   * @returns 成功時の値
   * @throws {AdminOperationError} 未ログイン・トークン無効・ロック・検証失敗・競合・通信失敗・想定外の例外
   */
  async run<T>(operation: (token: AdminToken) => Promise<GatewayResult<T>>): Promise<T> {
    const token = this.session.requireToken();
    let result: GatewayResult<T>;
    try {
      result = await operation(token);
    } catch (cause) {
      if (cause instanceof AdminOperationError) {
        throw cause;
      }
      this.logger.error('運営操作の実行中に想定外の例外が発生しました', cause);
      throw new AdminOperationError('Unexpected', { code: 'UNEXPECTED', cause });
    }
    if (result.ok) {
      this.transportFailures = 0;
      return result.value;
    }
    throw this.toError(result);
  }

  /** 失敗結果をセッションへ反映し、送出する例外を作る。 */
  private toError(failure: GatewayFailure): AdminOperationError {
    this.transportFailures = isTransportFailure(failure.code) ? this.transportFailures + 1 : 0;
    const kind = KIND_OF_CODE[failure.code];
    this.logger.error(`運営操作に失敗しました（${failure.code}）`);
    if (kind === 'TokenRejected') {
      this.session.onTokenRejected();
    } else if (kind === 'Locked') {
      const seconds = failure.retryAfterSeconds ?? DEFAULT_LOCK_SECONDS;
      this.session.onLocked(new Date(this.now().getTime() + seconds * MILLISECONDS_PER_SECOND));
    }
    return new AdminOperationError(kind, {
      code: failure.code,
      serviceSuspected: isTransportFailure(failure.code) && this.transportFailures >= SERVICE_SUSPECTED_AFTER_FAILURES,
      ...(failure.issues === undefined ? {} : { issues: failure.issues }),
      ...(failure.conflict === undefined ? {} : { conflict: failure.conflict }),
      ...(failure.remainingAttempts === undefined ? {} : { remainingAttempts: failure.remainingAttempts }),
      ...(kind === 'Locked' ? { retryAfterSeconds: failure.retryAfterSeconds ?? DEFAULT_LOCK_SECONDS } : {}),
    });
  }
}
