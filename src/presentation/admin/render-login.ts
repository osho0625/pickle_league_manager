import type { TeamChoiceStatus } from '@/application/admin/team-choice-service';
import { h } from '@/presentation/admin/dom';
import type { LoginDescription } from '@/presentation/admin/login-state';

/** ログイン画面で選べるチーム1件（`id` は選択肢の値、`name` は見える文字）。 */
export interface LoginTeamOption {
  readonly id: string;
  readonly name: string;
}

/** A-LOGIN の描画に必要な値。 */
export interface LoginProps {
  readonly description: LoginDescription;
  /** チーム一覧の読み込み状態と、選べるチーム（`Loaded` 以外では空）。 */
  readonly teams: { readonly status: TeamChoiceStatus; readonly options: readonly LoginTeamOption[] };
  /** 選んでいるチームのID（一覧にあるものだけ。なければ空文字＝案内の行）。 */
  readonly selectedTeamId: string;
  /** 入力中のPIN（再描画で入力が消えないように保持する。永続化しない）。 */
  readonly pinInput: string;
  /** PINを平文で表示しているか。 */
  readonly showPin: boolean;
  /** PINを確認中か（ボタンを「確認中…」にする）。 */
  readonly verifying: boolean;
}

/** チームの選択欄（select）の ID。 */
export const TEAM_SELECT_ID = 'team-select';
/** 一覧の状態の文言の ID。 */
export const TEAM_CHOICE_STATUS_ID = 'team-choice-status';
/** 一覧の再読み込みボタンの ID。 */
export const TEAM_CHOICES_RELOAD_ID = 'team-choices-reload';
/** 「選択中」の行の ID。 */
export const TEAM_SELECTED_ID = 'team-selected';
/** PIN入力欄の ID（フォーカスの復元・入力イベントの識別に使う）。 */
export const PIN_INPUT_ID = 'pin-input';
/** ログインボタンの ID。 */
export const LOGIN_SUBMIT_ID = 'login-submit';

const PLACEHOLDER_PICK = 'チームを選んでください';
const PLACEHOLDER_LOADING = 'チームの一覧を読み込み中…';
const PLACEHOLDER_FAILED = 'チームを選べません';
const PLACEHOLDER_EMPTY = '選べるチームがありません';
const STATUS_LOADING = 'チームの一覧を読み込んでいます…';
const STATUS_FAILED = 'チームの一覧を読み込めませんでした';
const STATUS_EMPTY = '選べるチームがありません';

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

/** 先頭の案内の行の文言（一覧の状態で変わる）。 */
function placeholderOf(props: LoginProps): string {
  switch (props.teams.status) {
    case 'Idle':
    case 'Loading':
      return PLACEHOLDER_LOADING;
    case 'Failed':
      return PLACEHOLDER_FAILED;
    case 'Loaded':
      return props.teams.options.length === 0 ? PLACEHOLDER_EMPTY : PLACEHOLDER_PICK;
  }
}

/** チームの選択欄を作る。値はチームID、見える文字は表示名だけ。 */
function teamSelect(props: LoginProps, hasStatusText: boolean): HTMLSelectElement {
  const selectable = props.teams.status === 'Loaded' && props.teams.options.length > 0;
  const options = [
    h('option', { text: placeholderOf(props), attrs: { value: '' } }),
    ...(selectable ? props.teams.options.map((team) => h('option', { text: team.name, attrs: { value: team.id } })) : []),
  ];
  const attrs: Record<string, string> = { id: TEAM_SELECT_ID, 'data-input': 'team-id' };
  if (props.teams.status === 'Idle' || props.teams.status === 'Loading') {
    attrs['aria-busy'] = 'true';
  }
  if (hasStatusText) {
    attrs['aria-describedby'] = TEAM_CHOICE_STATUS_ID;
  }
  const select = h('select', { class: 'team-select', attrs }, options) as HTMLSelectElement;
  select.disabled = !selectable;
  select.value = selectable ? props.selectedTeamId : '';
  return select;
}

/** 一覧の状態の文言（読み込み中・失敗・0件のときだけ）。それ以外は null。 */
function statusElement(props: LoginProps): HTMLElement | null {
  switch (props.teams.status) {
    case 'Idle':
    case 'Loading':
      return h('p', { class: 'sub small', text: STATUS_LOADING, attrs: { id: TEAM_CHOICE_STATUS_ID, role: 'status' } });
    case 'Failed':
      return h('p', { class: 'err', text: STATUS_FAILED, attrs: { id: TEAM_CHOICE_STATUS_ID, role: 'alert' } });
    case 'Loaded':
      return props.teams.options.length === 0
        ? h('p', { class: 'sub small', text: STATUS_EMPTY, attrs: { id: TEAM_CHOICE_STATUS_ID, role: 'status' } })
        : null;
  }
}

/** 「選択中」の行。常に描き、選択がなければ hidden（選択の変更で描き直さずに文言を更新できるようにする）。 */
function selectedElement(props: LoginProps): HTMLElement {
  const selected = props.teams.options.find((team) => team.id === props.selectedTeamId);
  const element = h('p', {
    class: 'team-selected',
    text: selected === undefined ? '' : `選択中: ${selected.name}`,
    attrs: { id: TEAM_SELECTED_ID, 'aria-live': 'polite' },
  });
  element.hidden = selected === undefined;
  return element;
}

/**
 * A-LOGIN（チームの選択・PIN入力・表示切替・エラー・ロックのカウントダウン）を描く（gui-design.md 2.7）。
 * PINは入力欄の値としてだけ扱い、表示・保存しない。入力欄は `autocomplete="off"`。
 * チーム名は `textContent` で入れる（HTMLとして解釈させない）。
 * @param props 表示状態・チーム一覧・入力中のPIN
 * @returns 本文の要素（DOMへは挿入しない）。送信は `data-form="login"` のフォームで受ける
 */
export function renderLogin(props: LoginProps): HTMLElement {
  const status = statusElement(props);
  const select = teamSelect(props, status !== null);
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
  const reload =
    props.teams.status === 'Failed'
      ? h('button', {
          class: 'btn secondary',
          text: '再読み込み',
          attrs: { id: TEAM_CHOICES_RELOAD_ID, type: 'button', 'data-action': 'team-choices-reload' },
        })
      : null;
  const teamParts = [status, reload].filter((part): part is HTMLElement => part !== null);
  const form = h('form', { class: 'login-form', attrs: { 'data-form': 'login', novalidate: '' } }, [
    h('label', { class: 'field-label', text: 'チーム', attrs: { for: TEAM_SELECT_ID } }),
    select,
    ...teamParts,
    selectedElement(props),
    h('label', { class: 'field-label', text: '運営PIN（8文字以上）', attrs: { for: PIN_INPUT_ID } }),
    h('div', { class: 'pin-row' }, [input, toggle]),
    submit,
    messageElement(props.description),
  ]);
  return h('main', { class: 'admin-main login-main' }, [
    h('h1', { text: '運営ログイン' }),
    form,
    h('p', { class: 'sub small' }, [h('a', { text: '参加者向けページへ戻る', attrs: { href: '../' } })]),
  ]);
}
