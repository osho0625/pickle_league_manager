/** 開発者操作の失敗の種別。画面は `kind` から日本語メッセージを決める。 */
export type DevOperationErrorKind =
  | 'DevPinRejected'
  | 'DevLocked'
  | 'TeamIdTaken'
  | 'TeamIdReserved'
  | 'TeamNotFound'
  | 'Validation'
  | 'ConfirmMismatch'
  | 'Communication'
  | 'ServiceUnavailable'
  | 'Unexpected';

/** 種別ごとの汎用メッセージ。内部コード・PIN を含めない。 */
const KIND_MESSAGES: Readonly<Record<DevOperationErrorKind, string>> = {
  DevPinRejected: '開発者PINが正しくありません。',
  DevLocked: '開発者PINの入力が一時的にロックされています。',
  TeamIdTaken: 'このチームIDはすでに使われています。',
  TeamIdReserved: 'このチームIDは予約されているため使えません。',
  TeamNotFound: 'チームが見つかりません。',
  Validation: '入力内容を確認してください。',
  ConfirmMismatch: '確認のチームIDが一致しません。',
  Communication: '通信に失敗しました。',
  ServiceUnavailable: 'サービスを利用できません。',
  Unexpected: '予期しないエラーが発生しました。',
};

/** 開発者操作（アプリケーション層）の共通の例外。PIN を保持しない。 */
export class DevOperationError extends Error {
  readonly kind: DevOperationErrorKind;
  /** `DevLocked` のとき、解除までの秒数。 */
  readonly retryAfterSeconds?: number;

  constructor(kind: DevOperationErrorKind, retryAfterSeconds?: number) {
    super(KIND_MESSAGES[kind]);
    this.name = 'DevOperationError';
    this.kind = kind;
    if (retryAfterSeconds !== undefined) {
      this.retryAfterSeconds = retryAfterSeconds;
    }
  }
}