import type { ValidationIssue } from '@/domain/common/validation-issue';
import type { GatewayErrorCode } from '@/application/admin/ports/admin-command-gateway';

/** 運営操作の失敗の種別。画面は `kind` から日本語メッセージを決める。 */
export type AdminOperationErrorKind =
  | 'NotLoggedIn'
  | 'PinRejected'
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
  Locked: 'PINの入力が一時的にロックされています。',
  Validation: '入力内容を確認してください。',
  Conflict: '他の運営者の変更により操作できませんでした。',
  Communication: '通信に失敗しました。',
  ServiceUnavailable: 'サービスを利用できません。',
  Unexpected: '予期しないエラーが発生しました。',
};

/** 運営操作（アプリケーション層）の共通の例外。画面は `kind` と詳細から利用者向けの文言を決める。 */
export class AdminOperationError extends Error {
  readonly kind: AdminOperationErrorKind;
  readonly issues?: readonly ValidationIssue[];
  readonly code?: GatewayErrorCode;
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
    if (detail.retryAfterSeconds !== undefined) {
      this.retryAfterSeconds = detail.retryAfterSeconds;
    }
    if (detail.remainingAttempts !== undefined) {
      this.remainingAttempts = detail.remainingAttempts;
    }
  }
}
