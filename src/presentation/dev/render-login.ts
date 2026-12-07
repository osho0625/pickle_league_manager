import { h } from '@/presentation/dev/dom';
import type { DevMessage } from '@/presentation/dev/messages';

/** D-LOGIN の描画に必要な値。PIN の入力値は受け取らない（再描画では空欄になる）。 */
export interface DevLoginProps {
  readonly message: DevMessage | null;
  readonly verifying: boolean;
}

/** 開発者PIN入力欄の ID。 */
export const DEV_PIN_INPUT_ID = 'dev-pin-input';
/** ログインボタンの ID。 */
export const DEV_LOGIN_SUBMIT_ID = 'dev-login-submit';
/** 公開ページへ戻るリンクの文言。 */
export const BACK_LINK_TEXT = '公開ページへ戻る';

/**
 * D-LOGIN（開発者PIN入力・ログイン）を描く。
 * PIN は入力欄の値としてだけ扱い、表示・保存しない。送信は `data-form="login"` のフォームで受ける。
 * @param props 通知と確認中の状態
 * @returns 本文の要素（DOM へは挿入しない）
 */
export function renderDevLogin(props: DevLoginProps): HTMLElement {
  const input = h('input', {
    class: 'pin-input',
    attrs: {
      id: DEV_PIN_INPUT_ID,
      type: 'password',
      autocomplete: 'off',
      autocapitalize: 'off',
      autocorrect: 'off',
      spellcheck: 'false',
      enterkeyhint: 'go',
      'aria-describedby': 'dev-login-message',
    },
  }) as HTMLInputElement;
  const submit = h('button', {
    class: 'btn',
    text: props.verifying ? '確認中…' : 'ログイン',
    attrs: { id: DEV_LOGIN_SUBMIT_ID, type: 'submit' },
  }) as HTMLButtonElement;
  submit.disabled = props.verifying;
  const message = h('p', {
    class: props.message?.severity === 'warn' ? 'login-message warn' : 'login-message err',
    attrs: { id: 'dev-login-message', role: props.message?.severity === 'warn' ? 'status' : 'alert' },
  });
  message.textContent = props.message?.text ?? '';
  message.hidden = props.message === null;
  const form = h('form', { class: 'login-form', attrs: { 'data-form': 'login', novalidate: '' } }, [
    h('label', { class: 'field-label', text: '開発者PIN', attrs: { for: DEV_PIN_INPUT_ID } }),
    input,
    submit,
    message,
  ]);
  return h('main', { class: 'dev-main login-main' }, [
    h('h1', { text: '開発者ページ' }),
    form,
    h('p', { class: 'sub small' }, [h('a', { text: BACK_LINK_TEXT, attrs: { href: '../' } })]),
  ]);
}
