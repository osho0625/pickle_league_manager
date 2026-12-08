import { h } from '@/presentation/admin/dom';
/** 全消去の確認に渡す値。 */
export interface ClearConfirmInput {
  /** 送信中か（ボタンを無効にする）。 */
  readonly busy: boolean;
}
const TITLE_ID = 'practice-clear-title';
const DESCRIPTION_ID = 'practice-clear-description';
/**
 * 「練習の記録をすべて消す」の確認ダイアログ（AC-130）。キャンセルを先に並べる。名簿と対戦設定は消えないことを示す。
 * 呼び出し側が DOM に加えて `showModal()` を呼ぶ。
 */
export function renderPracticeClearConfirm(input: ClearConfirmInput): HTMLDialogElement {
  const disabled: Record<string, string> = input.busy ? { disabled: '' } : {};
  const dialog = h('dialog', { class: 'dialog', attrs: { id: 'practice-clear-dialog', 'aria-labelledby': TITLE_ID, 'aria-describedby': DESCRIPTION_ID } }, [
    h('h2', { class: 'card-title', text: '練習の記録をすべて消します', attrs: { id: TITLE_ID } }),
    h('p', { text: '試合と結果を消します。元に戻せません。名簿と対戦設定は消えません。', attrs: { id: DESCRIPTION_ID } }),
    h('div', { class: 'two dialog-actions' }, [
      h('button', { class: 'btn secondary', text: 'キャンセル', attrs: { type: 'button', id: 'practice-clear-cancel', 'data-action': 'practice-clear-cancel', ...disabled } }),
      h('button', { class: 'btn danger', text: input.busy ? '消しています…' : '消す', attrs: { type: 'button', id: 'practice-clear-confirm', 'data-action': 'practice-clear-confirm', ...disabled } }),
    ]),
  ]);
  return dialog as HTMLDialogElement;
}