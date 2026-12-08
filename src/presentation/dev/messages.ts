import type { DevLoginOutcome } from '@/application/dev/dev-session';
import type { DevOperationError } from '@/application/dev/dev-operation-error';

/** メッセージの重大度。 */
export type MessageSeverity = 'error' | 'warn';

/** 画面に出す文言。入力値・PIN・内部コードを含めない。 */
export interface DevMessage {
  readonly severity: MessageSeverity;
  readonly text: string;
}

/** ロックの解除までの秒数を、分に切り上げる（最小1分）。 */
function lockMinutes(seconds: number): number {
  return Math.max(1, Math.ceil(seconds / 60));
}

/** ロックの文言。 */
export function lockedText(retryAfterSeconds: number): string {
  return `${lockMinutes(retryAfterSeconds)}分後に再試行してください`;
}

/**
 * ログイン結果の文言を返す。成功は null。残り回数は出さない。
 * @param outcome `DevSession.login` の結果
 */
export function describeLogin(outcome: DevLoginOutcome): DevMessage | null {
  switch (outcome.kind) {
    case 'Success':
      return null;
    case 'Rejected':
      return { severity: 'error', text: '開発者PINが正しくありません' };
    case 'Locked':
      return { severity: 'warn', text: lockedText(outcome.retryAfterSeconds) };
    case 'NotSet':
      return { severity: 'error', text: '開発者PINが設定されていません' };
    case 'CommunicationError':
      return { severity: 'error', text: '通信に失敗しました。接続を確認してもう一度お試しください' };
  }
}

/** 失敗が、どの入力欄の直下に出るか。`form` はダイアログ全体。 */
export type ErrorField = 'teamId' | 'form';

/** 操作の失敗の表示（欄と文言）。 */
export interface DevOperationMessage {
  readonly field: ErrorField;
  readonly text: string;
}

/**
 * 開発者操作の失敗を画面の文言にする。
 * @param error アプリケーション層の失敗
 */
export function describeOperationError(error: DevOperationError): DevOperationMessage {
  switch (error.kind) {
    case 'TeamIdTaken':
      return { field: 'teamId', text: 'このチームIDはすでに使われています' };
    case 'TeamIdReserved':
      return { field: 'teamId', text: 'このチームIDは予約されているため使えません' };
    case 'TeamNotFound':
      return { field: 'form', text: 'チームが見つかりません。一覧を更新しました' };
    case 'ConfirmMismatch':
      return { field: 'form', text: '確認のチームIDが一致しません' };
    case 'Validation':
      return { field: 'form', text: '入力内容を確認してください（チームID・表示名・運営PINの形式）' };
    case 'DevPinRejected':
      return { field: 'form', text: '開発者PINが正しくありません' };
    case 'DevLocked':
      return { field: 'form', text: lockedText(error.retryAfterSeconds ?? 60) };
    case 'Communication':
      return { field: 'form', text: '通信に失敗しました。一覧を読み直して結果を確認してください' };
    case 'ServiceUnavailable':
      return { field: 'form', text: 'サービスを利用できません。しばらくしてからお試しください' };
    case 'Unexpected':
      return { field: 'form', text: '予期しないエラーが発生しました' };
  }
}

/** 運営PIN欄の注記（推奨表示のみ。保存・拒否はしない）。 */
export const PIN_ADVICE = '推測されにくい PIN を使ってください（12文字以上を推奨。8文字未満は受け付けません）';
/** チームID欄の説明。 */
export const TEAM_ID_HINT = '英小文字・数字・ハイフン。3〜30文字。作成後は変更できません';
/** 運営PIN再設定の注記。 */
export const RESET_PIN_NOTE = 'このチームの全端末のログインが切れます';
/** 一覧が空のときの文言。 */
export const EMPTY_TEAMS_TEXT = 'チームはまだありません';
/** 一覧の取得に失敗したときの文言。 */
export const LIST_FAILED_TEXT = 'チーム一覧を取得できませんでした';
/** 操作の成功通知（PIN・入力値を含めない）。 */
export const SUCCESS_TEXT = {
  create: 'チームを作成しました',
  rename: '表示名を変更しました',
  resetPin: '運営PINを再設定しました',
  remove: 'チームを削除しました',
} as const;
