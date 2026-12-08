import { isDeleteConfirmed, type DevDialog } from '@/presentation/dev/dev-ui-state';
import { h } from '@/presentation/dev/dom';
import { PIN_ADVICE, RESET_PIN_NOTE, TEAM_ID_HINT, type DevOperationMessage } from '@/presentation/dev/messages';

/** ダイアログの描画に必要な値。 */
export interface DevDialogProps {
  readonly dialog: DevDialog;
  readonly error: DevOperationMessage | null;
  readonly busy: boolean;
}

export const DEV_DIALOG_ID = 'dev-dialog';
export const TEAM_ID_FIELD_ID = 'dev-team-id';
export const DISPLAY_NAME_FIELD_ID = 'dev-display-name';
export const NEW_PIN_FIELD_ID = 'dev-new-pin';
export const CONFIRM_FIELD_ID = 'dev-confirm-id';
export const QR_CANVAS_ID = 'dev-qr-canvas';
export const QR_URL_ID = 'dev-qr-url';
const TITLE_ID = 'dev-dialog-title';

function textInput(id: string, value = '', type = 'text'): HTMLInputElement {
  const input = h('input', {
    class: 'pin-input',
    attrs: { id, type, autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false' },
  }) as HTMLInputElement;
  input.value = value;
  return input;
}

function field(label: string, input: HTMLElement, ...notes: readonly HTMLElement[]): HTMLElement {
  return h('div', { class: 'field' }, [h('label', { text: label, attrs: { for: input.id } }), input, ...notes]);
}

function note(text: string, id?: string): HTMLElement {
  return h('p', { class: 'sub small', text, attrs: id === undefined ? {} : { id } });
}

function errorElement(id: string, message: string | null): HTMLElement {
  const element = h('p', { class: 'login-message err', attrs: { id, role: 'alert' } });
  element.textContent = message ?? '';
  element.hidden = message === null;
  return element;
}

function actions(submitText: string, busy: boolean, options: { readonly danger?: boolean; readonly submitDisabled?: boolean } = {}): HTMLElement {
  const submit = h('button', {
    class: options.danger === true ? 'btn danger' : 'btn',
    text: busy ? '送信中…' : submitText,
    attrs: { type: 'submit', 'data-role': 'dialog-submit' },
  }) as HTMLButtonElement;
  submit.disabled = busy || options.submitDisabled === true;
  const cancel = h('button', { class: 'btn secondary', text: 'キャンセル', attrs: { type: 'button', 'data-action': 'close-dialog' } });
  return h('div', { class: 'dialog-actions' }, [cancel, submit]);
}

function form(name: string, children: readonly HTMLElement[]): HTMLElement {
  return h('form', { class: 'login-form', attrs: { 'data-form': name, novalidate: '' } }, children);
}

function body(props: DevDialogProps): { readonly title: string; readonly content: HTMLElement } {
  const { dialog, error, busy } = props;
  const teamIdError = error?.field === 'teamId' ? error.text : null;
  const formError = error?.field === 'form' ? error.text : null;
  switch (dialog.kind) {
    case 'Create':
      return {
        title: 'チームを作成',
        content: form('create', [
          field('チームID', textInput(TEAM_ID_FIELD_ID), note(TEAM_ID_HINT), errorElement('dev-team-id-error', teamIdError)),
          field('表示名', textInput(DISPLAY_NAME_FIELD_ID)),
          field('運営PIN（8〜64文字）', textInput(NEW_PIN_FIELD_ID, '', 'password'), note(PIN_ADVICE)),
          errorElement('dev-dialog-error', formError),
          actions('作成する', busy),
        ]),
      };
    case 'Rename':
      return {
        title: '表示名を変更',
        content: form('rename', [
          note(`チームID: ${dialog.teamId}`),
          field('新しい表示名', textInput(DISPLAY_NAME_FIELD_ID, dialog.currentName)),
          errorElement('dev-dialog-error', error?.text ?? null),
          actions('変更する', busy),
        ]),
      };
    case 'ResetPin':
      return {
        title: '運営PINを再設定',
        content: form('reset-pin', [
          note(`チームID: ${dialog.teamId}`),
          note(RESET_PIN_NOTE),
          field('新しい運営PIN（8〜64文字）', textInput(NEW_PIN_FIELD_ID, '', 'password'), note(PIN_ADVICE)),
          errorElement('dev-dialog-error', error?.text ?? null),
          actions('再設定する', busy),
        ]),
      };
    case 'Delete':
      return {
        title: 'チームを削除',
        content: form('delete', [
          note(`削除するには、チームID「${dialog.teamId}」を入力してください。この操作は取り消せません。`),
          field('チームID（確認）', textInput(CONFIRM_FIELD_ID)),
          errorElement('dev-dialog-error', error?.text ?? null),
          actions('削除する', busy, { danger: true, submitDisabled: !isDeleteConfirmed(dialog.teamId, '') }),
        ]),
      };
    case 'Qr': {
      const canvas = h('canvas', { class: 'qr-canvas', attrs: { id: QR_CANVAS_ID, 'aria-label': 'QRコード' } });
      return {
        title: 'QRコード',
        content: h('div', { class: 'qr-body' }, [
          note(dialog.url, QR_URL_ID),
          canvas,
          h('div', { class: 'dialog-actions' }, [
            h('button', { class: 'btn secondary', text: 'URLをコピー', attrs: { type: 'button', 'data-action': 'copy-url' } }),
            h('button', { class: 'btn', text: '閉じる', attrs: { type: 'button', 'data-action': 'close-dialog' } }),
          ]),
          h('p', { class: 'sub small', attrs: { id: 'dev-qr-status', role: 'status' } }),
        ]),
      };
    }
  }
}

/**
 * 開発者ページのダイアログ（作成・表示名変更・運営PIN再設定・削除・QR）を描く。
 * 運営PINの入力値は再描画で保持しない。
 * @param props 開いているダイアログ・失敗・送信中か
 * @returns 背景付きのダイアログ要素（DOM へは挿入しない）
 */
export function renderDevDialog(props: DevDialogProps): HTMLElement {
  const { title, content } = body(props);
  const panel = h('div', { class: 'dialog-content', attrs: { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': TITLE_ID } }, [
    h('h2', { text: title, attrs: { id: TITLE_ID } }),
    content,
  ]);
  return h('div', { class: 'dev-dialog-backdrop', attrs: { id: DEV_DIALOG_ID } }, [panel]);
}
