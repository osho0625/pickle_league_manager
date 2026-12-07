import { h } from '@/presentation/admin/dom';
import type { LoginDescription } from '@/presentation/admin/login-state';

/** A-LOGIN の描画に必要な値。 */
export interface LoginProps {
  readonly description: LoginDescription;
  /** 入力中のチームID。 */
  readonly teamIdInput?: string;
  /** 入力中のPIN（再描画で入力が消えないように保持する。永続化しない）。 */
  readonly pinInput: string;
  /** PINを平文で表示しているか。 */
  readonly showPin: boolean;
  /** PINを確認中か（ボタンを「確認中…」にする）。 */
  readonly verifying: boolean;
}

/** チームID入力欄の ID。 */
export const TEAM_ID_INPUT_ID = 'team-id-input';
/** PIN入力欄の ID（フォーカスの復元・入力イベントの識別に使う）。 */
export const PIN_INPUT_ID = 'pin-input';
/** 練習の画面（運営 PIN なしで使える）への入口のリンクの文言。 */
export const PRACTICE_LINK_TEXT = '練習（PINなしで使えます）';
/** ログインボタンの ID。 */
export const LOGIN_SUBMIT_ID = 'login-submit';

function messageElement(description: LoginDescription): HTMLElement {
  const isError = description.severity === 'error';
  const element = h('p', {
    class: isError ? 'login-message err' : 'login-message warn',
    attrs: { id: 'login-message', role: isError ? 'alert' : 'status' },
  });
  element.textContent = description.message ?? '';
  element.hidden = description.message === null;
  return element;
}

/**
 * A-LOGIN（PIN入力・表示切替・エラー・ロックのカウントダウン）を描く（gui-design.md 2.7）。
 * PINは入力欄の値としてだけ扱い、表示・保存しない。入力欄は `autocomplete="off"`。
 * @param props 表示状態と入力中のPIN
 * @returns 本文の要素（DOMへは挿入しない）。送信は `data-form="login"` のフォームで受ける
 */
export function renderLogin(props: LoginProps): HTMLElement {
  const teamInput = h('input', {
    class: 'pin-input',
    attrs: {
      id: TEAM_ID_INPUT_ID,
      type: 'text',
      autocomplete: 'off',
      autocapitalize: 'off',
      autocorrect: 'off',
      spellcheck: 'false',
      enterkeyhint: 'next',
      'data-input': 'team-id',
    },
  }) as HTMLInputElement;
  teamInput.value = props.teamIdInput ?? '';
  const input = h('input', {
    class: 'pin-input',
    attrs: {
      id: PIN_INPUT_ID,
      type: props.showPin ? 'text' : 'password',
      autocomplete: 'off',
      autocapitalize: 'off',
      autocorrect: 'off',
      spellcheck: 'false',
      enterkeyhint: 'go',
      'aria-describedby': 'login-message',
      'data-input': 'pin',
    },
  }) as HTMLInputElement;
  input.value = props.pinInput;
  const toggle = h('button', {
    class: 'btn secondary pin-toggle',
    text: props.showPin ? '隠す' : '表示',
    attrs: { type: 'button', 'data-action': 'toggle-pin', 'aria-pressed': String(props.showPin) },
  });
  const submit = h('button', {
    class: 'btn',
    text: props.verifying ? '確認中…' : 'ログイン',
    attrs: { id: LOGIN_SUBMIT_ID, type: 'submit' },
  }) as HTMLButtonElement;
  submit.disabled = !props.description.canSubmit;
  const form = h('form', { class: 'login-form', attrs: { 'data-form': 'login', novalidate: '' } }, [
    h('label', { class: 'field-label', text: 'チームID', attrs: { for: TEAM_ID_INPUT_ID } }),
    teamInput,
    h('label', { class: 'field-label', text: '運営PIN（8文字以上）', attrs: { for: PIN_INPUT_ID } }),
    h('div', { class: 'pin-row' }, [input, toggle]),
    submit,
    messageElement(props.description),
  ]);
  return h('main', { class: 'admin-main login-main' }, [
    h('h1', { text: '運営ログイン' }),
    form,
    h('p', { class: 'sub small' }, [h('a', { text: PRACTICE_LINK_TEXT, attrs: { href: '#/practice' } })]),
    h('p', { class: 'sub small' }, [h('a', { text: '参加者向けページへ戻る', attrs: { href: '../' } })]),
  ]);
}
