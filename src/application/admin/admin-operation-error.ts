import type { ValidationIssue } from '@/domain/common/validation-issue';
import { DataAccessError, type DataAccessErrorKind } from '@/domain/errors/data-access-error';
import { DomainError, DomainValidationError } from '@/domain/errors/domain-errors';
import type { GatewayErrorCode } from '@/application/admin/ports/admin-command-gateway';

/** 運営操作の失敗の種別。画面は `kind` から日本語メッセージを決める。 */
export type AdminOperationErrorKind =
  | 'NotLoggedIn'
  | 'PinRejected'
  | 'TokenRejected'
  | 'Locked'
  | 'Validation'
  | 'Conflict'
  | 'Communication'
  | 'ServiceUnavailable'
  | 'Unexpected';

/** `AdminOperationError` に付ける詳細。 */
export interface AdminOperationErrorDetail {
  /** `Validation` のとき、欄ごとの指摘。 */
  readonly issues?: readonly ValidationIssue[];
  /** 失敗の元になったゲートウェイのコード（ログ・画面の出し分け用）。 */
  readonly code?: GatewayErrorCode;
  /** 名前変更の拒否（`NAME_ALREADY_IN_ROUND`・`NAME_ABSENT_IN_ROUND`）のとき、該当する名前とラウンド。 */
  readonly conflict?: { readonly name: string; readonly rounds: readonly number[] };
  /** `Locked` のとき、解除までの秒数。 */
  readonly retryAfterSeconds?: number;
  /** `PinRejected` のとき、ロックまでの残り回数。 */
  readonly remainingAttempts?: number;
  /** 通信系の連続失敗が3回以上か（「サービス停止の疑い」。UC-032 AF-2）。既定 false。 */
  readonly serviceSuspected?: boolean;
  /** 原因の例外（ログ用）。PINを含めない。 */
  readonly cause?: unknown;
}

/** 種別ごとの汎用メッセージ。内部コード・PIN・スタックを含めない（system-requirements.md 6.4・UR-022）。 */
const KIND_MESSAGES: Readonly<Record<AdminOperationErrorKind, string>> = {
  NotLoggedIn: 'ログインしていません。',
  PinRejected: 'PINが確認できませんでした。',
  TokenRejected: 'ログインの有効期限が切れました。もう一度ログインしてください。',
  Locked: 'PINの入力が一時的にロックされています。',
  Validation: '入力内容を確認してください。',
  Conflict: '他の運営者の変更により操作できませんでした。',
  Communication: '通信に失敗しました。',
  ServiceUnavailable: 'サービスを利用できません。',
  Unexpected: '予期しないエラーが発生しました。',
};

/** 読み取りの失敗種別（`DataAccessError.kind`）から運営操作の失敗種別への対応。 */
const KIND_OF_DATA_ACCESS: Readonly<Record<DataAccessErrorKind, AdminOperationErrorKind>> = {
  Communication: 'Communication',
  Timeout: 'Communication',
  ServiceUnavailable: 'ServiceUnavailable',
  Unexpected: 'Unexpected',
};

/** ドメイン例外の識別子（DomainError.code）から、競合として扱うゲートウェイのコードへの対応。 */
const CONFLICT_CODE_OF_DOMAIN: Readonly<Record<string, GatewayErrorCode>> = {
  SLOT_NOT_FOUND: 'NOT_FOUND',
  SLOT_NOT_OPEN: 'SLOT_NOT_OPEN',
  NOT_REST_PLAYER: 'NOT_REST_PLAYER',
  COURT_IN_USE: 'COURT_IN_USE',
  ROUND_OUT_OF_RANGE: 'ROUND_OUT_OF_RANGE',
};

/** 運営操作（アプリケーション層）の共通の例外。画面は `kind` と詳細から利用者向けの文言を決める。 */
export class AdminOperationError extends Error {
  readonly kind: AdminOperationErrorKind;
  readonly issues?: readonly ValidationIssue[];
  readonly code?: GatewayErrorCode;
  readonly conflict?: { readonly name: string; readonly rounds: readonly number[] };
  readonly retryAfterSeconds?: number;
  readonly remainingAttempts?: number;
  readonly serviceSuspected: boolean;

  constructor(kind: AdminOperationErrorKind, detail: AdminOperationErrorDetail = {}) {
    super(KIND_MESSAGES[kind], detail.cause === undefined ? undefined : { cause: detail.cause });
    this.name = 'AdminOperationError';
    this.kind = kind;
    this.serviceSuspected = detail.serviceSuspected ?? false;
    if (detail.issues !== undefined) {
      this.issues = detail.issues;
    }
    if (detail.code !== undefined) {
      this.code = detail.code;
    }
    if (detail.conflict !== undefined) {
      this.conflict = detail.conflict;
    }
    if (detail.retryAfterSeconds !== undefined) {
      this.retryAfterSeconds = detail.retryAfterSeconds;
    }
    if (detail.remainingAttempts !== undefined) {
      this.remainingAttempts = detail.remainingAttempts;
    }
  }
}

/**
 * 読み取り（リポジトリ）の失敗を運営操作の例外へ変換する。通信・タイムアウトは `Communication`、停止は `ServiceUnavailable`、
 * それ以外（`DataAccessError` 以外を含む）は `Unexpected`。原因は `cause` に残す。
 * @param error リポジトリが送出した例外
 */
export function fromDataAccessError(error: unknown): AdminOperationError {
  const kind = error instanceof DataAccessError ? KIND_OF_DATA_ACCESS[error.kind] : 'Unexpected';
  return new AdminOperationError(kind, { cause: error });
}

/**
 * ドメイン層の例外を運営操作の例外へ変換する（サーバーへ送る前の検証で拒否した場合）。
 * 値の検証失敗は `Validation`（欄ごとの指摘付き）、存在しない枠・OPENでない枠・休憩者でない名前・使用中コート・範囲外ラウンドは
 * サーバー側の拒否と同じ `Conflict`（同じコード）、それ以外は `Unexpected`。原因は `cause` に残す。
 * @param error ドメイン層が送出した例外
 */
export function fromDomainError(error: unknown): AdminOperationError {
  if (error instanceof DomainValidationError) {
    return new AdminOperationError('Validation', { issues: error.issues, code: 'VALIDATION', cause: error });
  }
  if (error instanceof DomainError && Object.hasOwn(CONFLICT_CODE_OF_DOMAIN, error.code)) {
    return new AdminOperationError('Conflict', { code: CONFLICT_CODE_OF_DOMAIN[error.code], cause: error });
  }
  return new AdminOperationError('Unexpected', { cause: error });
}
