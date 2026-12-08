import type { DevUiState } from '@/presentation/dev/dev-ui-state';
import { renderDevDialog } from '@/presentation/dev/render-dialogs';
import { renderDevLogin } from '@/presentation/dev/render-login';
import { renderDevTeams } from '@/presentation/dev/render-teams';
import { h } from '@/presentation/dev/dom';

/**
 * 画面状態から開発者ページ全体を描き直す。
 * @param root 描画先（中身を置き換える）
 * @param ui 画面状態
 */
export function renderDevApp(root: HTMLElement, ui: DevUiState): void {
  const children: HTMLElement[] = [];
  if (ui.screen === 'LoggedOut') {
    children.push(renderDevLogin({ message: ui.loginMessage, verifying: ui.verifying }));
  } else {
    children.push(renderDevTeams({ teams: ui.teams, listFailed: ui.listFailed, notice: ui.notice }));
    if (ui.dialog !== null) {
      children.push(renderDevDialog({ dialog: ui.dialog, error: ui.dialogError, busy: ui.busy }));
    }
  }
  root.replaceChildren(...children);
}

/**
 * 接続設定が不正なときの案内を描く。
 * @param root 描画先
 */
export function renderDevConfigError(root: HTMLElement): void {
  root.replaceChildren(
    h('main', { class: 'dev-main' }, [
      h('h1', { text: '開発者ページ' }),
      h('p', { class: 'login-message err', text: '接続設定を読み込めませんでした。管理者に連絡してください。', attrs: { role: 'alert' } }),
    ]),
  );
}
