import type { DevTeamEntry } from '@/application/dev/ports/dev-gateway';
import type { DevMessage, DevOperationMessage } from '@/presentation/dev/messages';

/** 開いているダイアログ。 */
export type DevDialog =
  | { readonly kind: 'Create' }
  | { readonly kind: 'Rename'; readonly teamId: string; readonly currentName: string }
  | { readonly kind: 'ResetPin'; readonly teamId: string }
  | { readonly kind: 'Delete'; readonly teamId: string }
  | { readonly kind: 'Qr'; readonly teamId: string; readonly url: string };

/** 開発者ページの画面状態。入力中の PIN 文字列は持たない（送信後に入力欄を空にする）。 */
export interface DevUiState {
  screen: 'LoggedOut' | 'LoggedIn';
  /** ログイン画面の通知。 */
  loginMessage: DevMessage | null;
  /** ログインの確認中か。 */
  verifying: boolean;
  /** 一覧。 */
  teams: readonly DevTeamEntry[];
  /** 一覧の取得に失敗したか。 */
  listFailed: boolean;
  /** 一覧の上に出す成功通知。 */
  notice: string | null;
  dialog: DevDialog | null;
  /** ダイアログ内の失敗。 */
  dialogError: DevOperationMessage | null;
  /** 操作の送信中か（ダイアログのボタンを無効にする）。 */
  busy: boolean;
}

/** 初期状態（ログアウト）を作る。 */
export function createDevUiState(): DevUiState {
  return {
    screen: 'LoggedOut',
    loginMessage: null,
    verifying: false,
    teams: [],
    listFailed: false,
    notice: null,
    dialog: null,
    dialogError: null,
    busy: false,
  };
}

/** ログアウト状態に戻す（一覧・ダイアログ・通知を捨てる）。 */
export function resetToLoggedOut(state: DevUiState, message: DevMessage | null): void {
  state.screen = 'LoggedOut';
  state.loginMessage = message;
  state.verifying = false;
  state.teams = [];
  state.listFailed = false;
  state.notice = null;
  state.dialog = null;
  state.dialogError = null;
  state.busy = false;
}

/** ダイアログを開く（前の失敗は消す）。 */
export function openDialog(state: DevUiState, dialog: DevDialog): void {
  state.dialog = dialog;
  state.dialogError = null;
  state.busy = false;
}

/** ダイアログを閉じる。 */
export function closeDialog(state: DevUiState): void {
  state.dialog = null;
  state.dialogError = null;
  state.busy = false;
}

/** 削除の確認入力が、対象のチームIDと一致しているか。 */
export function isDeleteConfirmed(teamId: string, input: string): boolean {
  return input === teamId;
}
