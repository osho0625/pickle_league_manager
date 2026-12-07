import { h } from '@/presentation/admin/dom';
import type { PracticeDialogProps } from '@/presentation/admin/practice-ui-state';
/** ダイアログに渡す値。`error` はダイアログ内に出す失敗の文言、`busy` は送信中。 */
export interface PracticeDialogInput {
  readonly props: PracticeDialogProps;
  readonly error: string | null;
  readonly busy: boolean;
}
const PIN_FIELD_ID = 'practice-dialog-pin';
const DESCRIPTION_ID = 'practice-dialog-description';
const BUSY_TEXT = '送信中…';
const TITLES: Readonly<Record<PracticeDialogProps['kind'], string>> = {
  'PRACTICE-PIN-UPLOAD': 'アップロードには運営PINが必要です',
  'PRACTICE-PIN-DELETE': 'アップロード済みの練習会を削除',
  'PRACTICE-OVERWRITE': '端末に同じ練習会があります',
};
const SUBMIT_TEXTS: Readonly<Record<PracticeDialogProps['kind'], string>> = {
  'PRACTICE-PIN-UPLOAD': 'アップロード',
  'PRACTICE-PIN-DELETE': '削除',
  'PRACTICE-OVERWRITE': '上書きして読み込む',
};
/** 本文の説明文。名前は `textContent` で入れる。 */
function describe(props: PracticeDialogProps): string {
  switch (props.kind) {
    case 'PRACTICE-PIN-UPLOAD':
      return '同じ練習会がすでにアップロードされているときは、上書きされます。';
    case 'PRACTICE-PIN-DELETE':
      return `「${props.sessionName}」（${props.sessionDate}）を削除します。削除すると閲覧ページの一覧・通算成績からも消えます。端末内の写しは残ります。`;
    case 'PRACTICE-OVERWRITE':
      return `「${props.sessionName}」を読み込むと、端末の内容を上書きします。`;
  }
}
function needsPin(props: PracticeDialogProps): boolean {
  return props.kind !== 'PRACTICE-OVERWRITE';
}
/** PIN の入力欄（password・autocomplete=off）。 */
function renderPinField(busy: boolean): HTMLElement {
  const attrs: Record<string, string> = {
    id: PIN_FIELD_ID,
    type: 'password',
    autocomplete: 'off',
    inputmode: 'numeric',
    'data-input': 'practice-dialog-pin',
    'aria-describedby': DESCRIPTION_ID,
  };
  if (busy) {
    attrs['disabled'] = '';
  }
  return h('div', { class: 'field' }, [
    h('label', { class: 'field-label', text: '運営PIN', attrs: { for: PIN_FIELD_ID } }),
    h('input', { attrs }),
  ]);
}
/** 確定・キャンセルのボタン列。キャンセルが先に並ぶ（削除は危険操作の色）。 */
function renderActions(props: PracticeDialogProps, busy: boolean): HTMLElement {
  const disabled: Record<string, string> = busy ? { disabled: '' } : {};
  const submitClass = props.kind === 'PRACTICE-PIN-DELETE' ? 'btn danger' : 'btn';
  return h('div', { class: 'two dialog-actions' }, [
    h('button', {
      class: 'btn secondary',
      text: 'キャンセル',
      attrs: { type: 'button', id: 'practice-dialog-cancel', 'data-action': 'practice-dialog-cancel', ...disabled },
    }),
    h('button', {
      class: submitClass,
      text: busy ? BUSY_TEXT : SUBMIT_TEXTS[props.kind],
      attrs: { type: 'submit', id: 'practice-dialog-submit', ...disabled },
    }),
  ]);
}
/**
 * 練習のダイアログ（PIN の入力・上書きの確認）を作る。誤PIN・ロック・通信失敗は `role="alert"` でダイアログ内に出し、閉じない。
 * PIN 欄が先頭のフォーカス対象になる（キャンセルを既定にしない）。送信中は確定・キャンセル・PIN 欄を無効にする。
 * @param input 種類・失敗の文言・送信中か
 * @returns 開く前の `<dialog>`（呼び出し側が `showModal` する）
 */
export function renderPracticeDialog(input: PracticeDialogInput): HTMLDialogElement {
  const { props, error, busy } = input;
  const body: HTMLElement[] = [
    h('h2', { text: TITLES[props.kind], attrs: { id: 'practice-dialog-title' } }),
    h('p', { text: describe(props), attrs: { id: DESCRIPTION_ID } }),
  ];
  if (needsPin(props)) {
    body.push(renderPinField(busy));
  }
  if (error !== null) {
    body.push(h('p', { class: 'err small', text: error, attrs: { role: 'alert' } }));
  }
  body.push(renderActions(props, busy));
  const form = h('form', { class: 'dialog-content', attrs: { 'data-form': 'practice-dialog', novalidate: '' } }, body);
  return h('dialog', {
    class: 'sheet practice-dialog',
    attrs: { id: 'practice-dialog', 'aria-labelledby': 'practice-dialog-title', 'data-dialog': props.kind },
  }, [form]) as HTMLDialogElement;
}
