import type { AdminLogin } from '@/application/admin/ports/admin-login';
import type { DisplayMode } from '@/domain/team/display-mode';

/** 認証状態。LoggedOut=未ログイン、Verifying=ログイン確認中、LoggedIn=ログイン済み、Locked=失敗ロック中。 */
export type AuthState = 'LoggedOut' | 'Verifying' | 'LoggedIn' | 'Locked';

/** 画面が認証状態の表示を決めるために必要な値（読み取り専用）。 */
export interface AdminSessionModel {
  readonly state: AuthState;
  /** `Locked` のとき、ロック解除時刻。それ以外は null。 */
  readonly lockedUntil: Date | null;
  /** RPCがトークン無効を返したとき `TokenRejected`（ログイン画面のメッセージ表示用）。ログイン成功・ログアウトでクリアする。 */
  readonly notice: 'TokenRejected' | null;
}

/** `login` の成功の内容。画面は表示名とモードで次の画面を決める。 */
export interface LoginSuccess {
  readonly kind: 'Success';
  readonly login: AdminLogin;
  readonly displayName: string;
  readonly mode: DisplayMode;
}

/** `login` の結果。`Rejected` は残り回数を持たない（チームの有無を推測させないため）。 */
export type LoginOutcome =
  | LoginSuccess
  | { readonly kind: 'InvalidFormat' }
  | { readonly kind: 'Rejected' }
  | { readonly kind: 'Locked'; readonly until: Date }
  | { readonly kind: 'CommunicationError' };

/** 認証状態の購読者。 */
export type AdminSessionListener = (model: AdminSessionModel) => void;

/** サーバーがロック秒数を返さなかったときの既定（連続失敗ロックは60秒。infra-interface-design.md 1.4）。 */
export const DEFAULT_LOCK_SECONDS = 60;

/** 秒からミリ秒への換算。 */
export const MILLISECONDS_PER_SECOND = 1000;
