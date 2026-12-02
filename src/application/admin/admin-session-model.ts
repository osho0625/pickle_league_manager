/** 認証状態。LoggedOut=未ログイン、Verifying=PIN確認中、LoggedIn=ログイン済み、Locked=失敗ロック中。 */
export type AuthState = 'LoggedOut' | 'Verifying' | 'LoggedIn' | 'Locked';

/** 画面が認証状態の表示を決めるために必要な値（読み取り専用）。 */
export interface AdminSessionModel {
  readonly state: AuthState;
  /** `Locked` のとき、ロック解除時刻。それ以外は null。 */
  readonly lockedUntil: Date | null;
  /** 直近のPIN失敗で、ロックまでに許される残り回数。不明・失敗直後でなければ null。 */
  readonly remainingAttempts: number | null;
  /** RPCがPIN無効を返したとき `PinRejected`（UC-031のメッセージ表示用）。ログイン成功でクリアする。 */
  readonly notice: 'PinRejected' | null;
}

/** `login` の結果。 */
export type LoginOutcome =
  | { readonly kind: 'Success' }
  | { readonly kind: 'InvalidFormat' }
  | { readonly kind: 'Rejected'; readonly remainingAttempts: number | null }
  | { readonly kind: 'Locked'; readonly until: Date }
  | { readonly kind: 'CommunicationError' };

/** 認証状態の購読者。 */
export type AdminSessionListener = (model: AdminSessionModel) => void;

/** サーバーがロック秒数を返さなかったときの既定（連続失敗ロックは60秒。infra-interface-design.md 1.4）。 */
export const DEFAULT_LOCK_SECONDS = 60;

/** 秒からミリ秒への換算。 */
export const MILLISECONDS_PER_SECOND = 1000;
