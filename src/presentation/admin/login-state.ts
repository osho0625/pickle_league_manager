import type { AdminSessionModel } from '@/application/admin/admin-session-model';
import { isValidPinFormat } from '@/application/admin/pin-format';
import { TeamId } from '@/domain/team/team-id';

/** A-LOGIN の表示状態。 */
export interface LoginDescription {
  /** 表示するメッセージ。なければ null。 */
  readonly message: string | null;
  /** メッセージの種類（`error`＝`role="alert"`、`info`＝`role="status"`）。 */
  readonly severity: 'error' | 'info' | null;
  /** ロックの残り秒（ロックでなければ 0）。 */
  readonly lockSeconds: number;
  /** ログインボタンを押せるか。 */
  readonly canSubmit: boolean;
}

/** `describeLogin` の追加の入力。 */
export interface LoginExtra {
  /** 入力中のチームID。指定があれば形式を検査して送信可否に含める。 */
  readonly teamIdInput?: string;
  /** 直前のログインがチームID・PINの不一致で拒否されたか。 */
  readonly rejected?: boolean;
}

const MILLISECONDS_PER_SECOND = 1000;

/** ロック残り秒（切り上げ）。`AdminSession.remainingLockSeconds` と同じ計算。 */
function lockSecondsOf(model: AdminSessionModel, now: Date): number {
  if (model.state !== 'Locked' || model.lockedUntil === null) {
    return 0;
  }
  return Math.max(0, Math.ceil((model.lockedUntil.getTime() - now.getTime()) / MILLISECONDS_PER_SECOND));
}

function messageOf(
  model: AdminSessionModel,
  lockSeconds: number,
  communicationError: boolean,
  rejected: boolean,
): Pick<LoginDescription, 'message' | 'severity'> {
  if (model.state === 'Locked') {
    return { message: `PINの入力に複数回失敗したため、${lockSeconds}秒後に再試行してください`, severity: 'error' };
  }
  if (model.notice === 'TokenRejected') {
    return { message: 'ログインの有効期限が切れました。もう一度ログインしてください', severity: 'info' };
  }
  if (communicationError) {
    return { message: '接続できませんでした。通信を確認して再試行してください', severity: 'error' };
  }
  if (rejected) {
    // チームの有無・残り回数を推測させない同じ文言（AC-114）。
    return { message: 'チームIDまたはPINが正しくありません', severity: 'error' };
  }
  return { message: null, severity: null };
}

/**
 * A-LOGIN の状態（エラー文言・残り回数・ロック秒・ボタンの有効）を決める（gui-design.md 2.7・UC-012）。
 * @param model 認証状態
 * @param now 現在時刻（ロックの残り秒の計算に使う）
 * @param pinInput 入力中のPIN
 * @param communicationError 直前のログインが通信エラーだったか
 * @returns 表示状態
 */
export function describeLogin(
  model: AdminSessionModel,
  now: Date,
  pinInput: string,
  communicationError: boolean,
  extra: LoginExtra = {},
): LoginDescription {
  const lockSeconds = lockSecondsOf(model, now);
  const { message, severity } = messageOf(model, lockSeconds, communicationError, extra.rejected ?? false);
  // チームIDの入力欄があるときだけ形式を検査する（欄がなければ検査しない）。
  const teamIdIsValid = extra.teamIdInput === undefined || TeamId.tryCreate(extra.teamIdInput) !== null;
  const canSubmit = model.state !== 'Verifying' && model.state !== 'Locked' && isValidPinFormat(pinInput) && teamIdIsValid;
  return { message, severity, lockSeconds, canSubmit };
}
