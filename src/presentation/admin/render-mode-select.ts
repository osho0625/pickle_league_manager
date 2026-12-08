import type { DisplayMode } from '@/domain/team/display-mode';
import { h } from '@/presentation/admin/dom';

/** A-MODE の描画に必要な値。 */
export interface ModeSelectProps {
  /** 現在のモード（「選択中」バッジを付ける）。 */
  readonly current: DisplayMode;
  /** 切り替えを保存中か（ボタンを無効にして「切り替えています…」を出す）。 */
  readonly saving: boolean;
  /** 直前の切り替えの失敗メッセージ。なければ null。 */
  readonly errorMessage: string | null;
}

/** 選択中バッジの文言（記号つき。色だけに頼らない）。 */
export const SELECTED_BADGE_TEXT = '✓ 選択中';
/** 保存中の文言。 */
export const SAVING_TEXT = '切り替えています…';
/** 注記。 */
export const MODE_NOTE_TEXT = '選ぶと参加者の画面も切り替わります';

const MODES: readonly { readonly mode: 'practice' | 'match'; readonly label: string }[] = [
  { mode: 'practice', label: '練習' },
  { mode: 'match', label: '交流戦' },
];

function modeButton(props: ModeSelectProps, mode: 'practice' | 'match', label: string): HTMLElement {
  const selected = props.current === mode;
  const button = h('button', {
    class: selected ? 'btn mode-select__button is-selected' : 'btn secondary mode-select__button',
    attrs: { type: 'button', 'data-action': 'select-mode', 'data-mode': mode, 'aria-pressed': String(selected) },
  }) as HTMLButtonElement;
  button.disabled = props.saving;
  button.append(h('span', { text: props.saving ? SAVING_TEXT : label }));
  if (selected) {
    button.append(h('span', { class: 'mode-select__badge', text: SELECTED_BADGE_TEXT }));
  }
  return button;
}

/**
 * A-MODE（練習・交流戦の2つの大きなボタン）を描く。押下の処理はハンドラが `data-action="select-mode"` で受ける。
 * @param props 現在のモード・保存中・失敗メッセージ
 * @returns 本文の要素（DOMへは挿入しない）
 */
export function renderModeSelect(props: ModeSelectProps): HTMLElement {
  const error = h('p', { class: 'login-message err', attrs: { role: 'alert' }, text: props.errorMessage ?? '' });
  error.hidden = props.errorMessage === null;
  return h('main', { class: 'admin-main mode-select' }, [
    h('h1', { text: 'モードを選んでください' }),
    h('div', { class: 'mode-select__buttons' }, MODES.map(({ mode, label }) => modeButton(props, mode, label))),
    h('p', { class: 'sub small', text: MODE_NOTE_TEXT }),
    error,
  ]);
}
