import type { PickerName, PickerView } from '@/application/viewer/viewer-home-query';
import { h } from '@/presentation/viewer/dom';
import { VIEWER_MESSAGES as M } from '@/presentation/viewer/view-text';

const SELECTED_MARK = '✓ ';

/** 名前ボタン1つ。選択中の名前はチェックマークと `aria-pressed` で示す（色だけに頼らない）。 */
function nameButton(entry: PickerName, buttonId: string): HTMLElement {
  return h('li', {}, [
    h('button', {
      class: 'name-button',
      text: `${entry.isSelected ? SELECTED_MARK : ''}${entry.name.value}`,
      attrs: {
        type: 'button',
        id: buttonId,
        'data-action': 'pick-name',
        'data-name': entry.name.value,
        'aria-pressed': String(entry.isSelected),
      },
    }),
  ]);
}

/**
 * V-PICK（名前選択のボトムシート）を描く。`<dialog>` を返し、表示（`showModal`）は呼び出し側が行う
 * （フォーカスの閉じ込め・Escape は `<dialog>` の標準動作を使う）。
 * 名前を選んでもサーバーへは何も書かない（UR-004）。操作は `data-action` 属性で示し、処理は `bindHandlers` が行う。
 * @param view 表示用データ
 * @returns `<dialog>` 要素（DOMへは挿入しない）
 */
export function renderPickerSheet(view: PickerView): HTMLElement {
  const header = h('div', { class: 'sheet-header' }, [
    h('h2', { text: M.selectPrompt, attrs: { id: 'picker-title' } }),
    h('button', { class: 'btn secondary', text: M.closeSheet, attrs: { type: 'button', id: 'close-picker', 'data-action': 'close-picker' } }),
  ]);
  if (view.rosterEmpty) {
    return h('dialog', { class: 'sheet', attrs: { id: 'picker', 'aria-labelledby': 'picker-title' } }, [
      header,
      h('p', { text: M.rosterEmpty, attrs: { role: 'status' } }),
    ]);
  }
  const grid = h('ul', { class: 'name-grid' }, view.names.map((entry, index) => nameButton(entry, `name-${index}`)));
  return h('dialog', { class: 'sheet', attrs: { id: 'picker', 'aria-labelledby': 'picker-title' } }, [header, grid]);
}
