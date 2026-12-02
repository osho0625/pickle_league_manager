/** 再描画の前に覚えておくフォーカスの状態。 */
export interface FocusMemory {
  /** フォーカスしていた要素の目印（なければ空文字）。 */
  readonly key: string;
  /** 入力欄の選択範囲（開始・終了）。入力欄でなければ null。 */
  readonly selection: [number, number] | null;
}

/** 属性セレクタの引用符内に入れる値のエスケープ（`"` と `\` だけを避ける。`CSS.escape` は先頭の数字を `\32 ` にするため使わない）。 */
function escapeAttributeValue(value: string): string {
  return value.replace(/["\\]/g, '\\$&');
}

/** `data-*` 属性のうち、目印に含める名前（同じ `data-action` の要素を区別するもの）。 */
const KEY_DATA_NAMES = ['round', 'court', 'position', 'eventId', 'name'] as const;

function dataAttributeSelector(element: HTMLElement, key: (typeof KEY_DATA_NAMES)[number]): string {
  const value = element.dataset[key];
  if (value === undefined) {
    return '';
  }
  const attributeName = key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
  return `[data-${attributeName}="${escapeAttributeValue(value)}"]`;
}

/**
 * フォーカスしていた要素を、再描画のあとに見つけるための目印（CSSセレクタ）を作る。
 * `id` があれば `#id`、なければ `data-action` と区別用の `data-*` 属性で表す。
 * @param element フォーカスしていた要素
 * @returns 目印。作れなければ空文字
 */
export function focusKeyOf(element: Element | null): string {
  if (!(element instanceof HTMLElement)) {
    return '';
  }
  if (element.id !== '') {
    return `#${CSS.escape(element.id)}`;
  }
  const action = element.dataset['action'];
  if (action === undefined) {
    return '';
  }
  return `[data-action="${escapeAttributeValue(action)}"]${KEY_DATA_NAMES.map((key) => dataAttributeSelector(element, key)).join('')}`;
}

/**
 * 目印から要素を探す。
 * @param root 探す範囲
 * @param key `focusKeyOf` が作った目印
 * @returns 見つかった要素。なければ null
 */
export function findByFocusKey(root: HTMLElement, key: string): HTMLElement | null {
  return key === '' ? null : root.querySelector<HTMLElement>(key);
}

/**
 * 描画前に、`root` 内でフォーカスしている要素と入力欄の選択範囲を覚える。
 * @param root 描画先
 * @returns 覚えた状態
 */
export function captureFocus(root: HTMLElement): FocusMemory {
  const active = document.activeElement;
  if (!(active instanceof HTMLElement) || !root.contains(active)) {
    return { key: '', selection: null };
  }
  const isText = active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement;
  const start = isText ? active.selectionStart : null;
  const end = isText ? active.selectionEnd : null;
  return { key: focusKeyOf(active), selection: start === null || end === null ? null : [start, end] };
}

/**
 * 描画後に、フォーカスと入力欄の選択範囲を元に戻す。元の要素がなく、ダイアログも開いていなければ、呼び出し元（`returnKey`）へ戻す。
 * @param root 描画先
 * @param previous 描画前に覚えた状態
 * @param returnKey ダイアログを閉じたあとに戻す要素の目印
 * @param dialogOpen ダイアログが開いているか（開いている間は呼び出し元へ戻さない）
 */
export function restoreFocus(root: HTMLElement, previous: FocusMemory, returnKey: string | null, dialogOpen: boolean): void {
  const target = findByFocusKey(root, previous.key) ?? (!dialogOpen && returnKey !== null ? findByFocusKey(root, returnKey) : null);
  if (target === null) {
    return;
  }
  target.focus({ preventScroll: true });
  if (previous.selection !== null && (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) {
    try {
      target.setSelectionRange(previous.selection[0], previous.selection[1]);
    } catch {
      // type="time" など、選択範囲を扱えない入力欄では何もしない。
    }
  }
}
