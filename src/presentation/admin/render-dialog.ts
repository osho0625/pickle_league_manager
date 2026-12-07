import { formatClock } from '@/shared/format-clock';
import { h } from '@/presentation/admin/dom';

/** ダイアログ（DLG-1〜DLG-10）の種別と、表示に必要な値。 */
export type DialogProps =
  | {
      readonly kind: 'DLG-1';
      readonly existing: { readonly roundCount: number; readonly updatedAt: Date | null };
      readonly incomingRoundCount: number;
      readonly busy: boolean;
    }
  | { readonly kind: 'DLG-2'; readonly target: number; readonly busy: boolean }
  | { readonly kind: 'DLG-3'; readonly eventName: string; readonly busy: boolean }
  | { readonly kind: 'DLG-4'; readonly slotLabel: string; readonly currentName: string; readonly busy: boolean }
  | {
      readonly kind: 'DLG-5';
      readonly currentName: string;
      readonly draft: string;
      readonly rosterNames: readonly string[];
      readonly warning: string | null;
      readonly error: string | null;
      readonly busy: boolean;
    }
  | { readonly kind: 'DLG-6'; readonly slotLabel: string; readonly candidates: readonly string[]; readonly selected: string | null; readonly busy: boolean }
  | { readonly kind: 'DLG-7'; readonly draft: string; readonly error: string | null; readonly busy: boolean }
  | { readonly kind: 'DLG-8' }
  | { readonly kind: 'DLG-10'; readonly pendingCount: number }
  | {
      readonly kind: 'DLG-9';
      readonly slotLabel: string;
      readonly originalName: string;
      readonly newName: string;
      readonly originRound: number;
      /** 起点のラウンド以降の旧名の枠の数（起点を含む）。 */
      readonly fromRoundCount: number;
      /** すべてのラウンドの旧名の枠の数（起点を含む）。 */
      readonly allCount: number;
      readonly busy: boolean;
    };

/** ダイアログの ID（フォーカスの復元・テストで使う）。 */
export const DIALOG_ID = 'admin-dialog';
/** 入力ダイアログ（DLG-5・DLG-7）の入力欄の ID。 */
export const DIALOG_INPUT_ID = 'dialog-input';
/** 入力ダイアログのエラー表示の ID（入力のたびに画面を作り直さず、文言だけ差し替える）。 */
export const DIALOG_ERROR_ID = 'dialog-error';
/** DLG-5 の名簿外警告の ID。 */
export const DIALOG_WARNING_ID = 'dialog-warning';

const TITLE_ID = 'dialog-title';

interface ButtonSpec {
  readonly text: string;
  readonly action: string;
  readonly variant?: 'primary' | 'secondary' | 'danger';
  readonly autofocus?: boolean;
  readonly disabled?: boolean;
  readonly type?: 'button' | 'submit';
  /** ボタンの補足説明の要素 ID（`aria-describedby`）。 */
  readonly describedBy?: string;
  /** DLG-9 の変更範囲（`data-scope`）。 */
  readonly scope?: 'SLOT' | 'FROM_ROUND' | 'ALL';
}

/** DLG-4 の「消してOPENにする」の補足説明の ID。 */
const OPEN_NOTE_ID = 'dlg4-open-note';

function button(spec: ButtonSpec): HTMLButtonElement {
  const variant = spec.variant ?? 'primary';
  const element = h('button', {
    class: variant === 'primary' ? 'btn' : `btn ${variant === 'danger' ? 'danger' : 'secondary'}`,
    text: spec.text,
    attrs: {
      type: spec.type ?? 'button',
      'data-action': spec.action,
      ...(spec.autofocus === true ? { autofocus: '' } : {}),
      ...(spec.describedBy === undefined ? {} : { 'aria-describedby': spec.describedBy }),
      ...(spec.scope === undefined ? {} : { 'data-scope': spec.scope }),
    },
  }) as HTMLButtonElement;
  element.disabled = spec.disabled ?? false;
  return element;
}

function frame(title: string, body: readonly Node[], actions: readonly HTMLElement[], wrapper: 'div' | 'form' = 'div'): HTMLDialogElement {
  const content = h(wrapper, wrapper === 'form' ? { class: 'dialog-content', attrs: { 'data-form': 'dialog-input', novalidate: '' } } : { class: 'dialog-content' }, [
    h('h2', { text: title, attrs: { id: TITLE_ID } }),
    ...body,
    h('div', { class: 'two dialog-actions' }, actions),
  ]);
  return h('dialog', { class: 'sheet', attrs: { id: DIALOG_ID, 'aria-labelledby': TITLE_ID } }, [content]) as HTMLDialogElement;
}

function cancel(text = 'キャンセル', autofocus = false): HTMLButtonElement {
  return button({ text, action: 'dialog-cancel', variant: 'secondary', autofocus });
}

function overwriteDialog(props: Extract<DialogProps, { kind: 'DLG-1' }>): HTMLDialogElement {
  const updated = props.existing.updatedAt === null ? '' : `（最終更新 ${formatClock(props.existing.updatedAt)}）`;
  return frame(
    '試合表を上書きします',
    [
      h('p', { class: 'warn', text: '画面上の修正（名前変更・OPEN・休憩者割当・欠席者の記録）は破棄されて上書きされます' }),
      h('dl', { class: 'summary' }, [
        h('dt', { text: '現在の試合表' }),
        h('dd', { text: `${props.existing.roundCount}ラウンド${updated}` }),
        h('dt', { text: '新しい試合表' }),
        h('dd', { text: `${props.incomingRoundCount}ラウンド` }),
      ]),
    ],
    [cancel('キャンセル', true), button({ text: '上書きする', action: 'dialog-confirm', variant: 'danger', disabled: props.busy })],
  );
}

function jumpDialog(props: Extract<DialogProps, { kind: 'DLG-2' }>): HTMLDialogElement {
  const label = props.target === 0 ? '未開始' : `R${props.target}`;
  return frame(
    'ラウンドを切り替えます',
    [h('p', { text: `現在ラウンドを${label}に切り替えます。全員の画面が変わります` })],
    [cancel('キャンセル', true), button({ text: '切り替える', action: 'dialog-confirm', disabled: props.busy })],
  );
}

function currentEventDialog(props: Extract<DialogProps, { kind: 'DLG-3' }>): HTMLDialogElement {
  return frame(
    '表示するイベントを変更します',
    [h('p', { text: `参加者の画面が『${props.eventName}』に切り替わります` })],
    [cancel('キャンセル', true), button({ text: '切り替える', action: 'dialog-confirm', disabled: props.busy })],
  );
}

function menuDialog(props: Extract<DialogProps, { kind: 'DLG-4' }>): HTMLDialogElement {
  return frame(
    props.slotLabel,
    [
      h('p', { class: 'selected-name', text: props.currentName }),
      h('p', { class: 'sub small', text: '以降のラウンドの同じ名前も OPEN になります', attrs: { id: OPEN_NOTE_ID } }),
    ],
    [
      button({ text: '名前を変更', action: 'slot-rename', disabled: props.busy }),
      button({ text: '消してOPENにする', action: 'slot-open', variant: 'secondary', disabled: props.busy, describedBy: OPEN_NOTE_ID }),
      cancel('閉じる'),
    ],
  );
}

function candidateButtons(names: readonly string[], action: string, selected: string | null): HTMLElement {
  return h(
    'ul',
    { class: 'name-grid' },
    names.map((name) =>
      h('li', {}, [
        h('button', {
          class: 'name-button',
          text: name,
          attrs: { type: 'button', 'data-action': action, 'data-name': name, 'aria-pressed': String(name === selected) },
        }),
      ]),
    ),
  );
}

function inputField(label: string, draft: string, error: string | null): HTMLElement[] {
  const input = h('input', {
    attrs: { id: DIALOG_INPUT_ID, type: 'text', autocomplete: 'off', 'data-input': 'dialog-text', 'aria-describedby': DIALOG_ERROR_ID, 'aria-invalid': String(error !== null) },
  }) as HTMLInputElement;
  input.value = draft;
  return [
    h('label', { class: 'field-label', text: label, attrs: { for: DIALOG_INPUT_ID } }),
    input,
    h('p', { class: 'err small', text: error ?? '', attrs: { id: DIALOG_ERROR_ID, role: 'alert' } }),
  ];
}

function renameDialog(props: Extract<DialogProps, { kind: 'DLG-5' }>): HTMLDialogElement {
  const body: Node[] = [
    h('p', { class: 'sub small', text: `現在の名前: ${props.currentName}` }),
    ...inputField('新しい名前', props.draft, props.error),
    h('p', { class: 'warn small', text: props.warning ?? '', attrs: { id: DIALOG_WARNING_ID, role: 'status' } }),
    ...(props.rosterNames.length === 0 ? [] : [h('p', { class: 'sub small', text: '名簿から選ぶ' }), candidateButtons(props.rosterNames, 'pick-candidate', null)]),
  ];
  return frame('名前を変更', body, [cancel(), button({ text: '保存', action: 'dialog-confirm', type: 'submit', disabled: props.busy })], 'form');
}

function assignDialog(props: Extract<DialogProps, { kind: 'DLG-6' }>): HTMLDialogElement {
  const body: Node[] =
    props.candidates.length === 0
      ? [h('p', { class: 'warn', text: '割り当て可能な休憩者がいません', attrs: { role: 'status' } })]
      : [h('p', { class: 'sub small', text: 'このラウンドの休憩者から1名を選んでください' }), candidateButtons(props.candidates, 'select-rest', props.selected)];
  return frame(`${props.slotLabel} に割り当てる`, body, [cancel(), button({ text: '割り当てる', action: 'dialog-confirm', disabled: props.busy || props.selected === null })]);
}

function createEventDialog(props: Extract<DialogProps, { kind: 'DLG-7' }>): HTMLDialogElement {
  return frame('新規イベント', inputField('イベント名', props.draft, props.error), [cancel(), button({ text: '作成', action: 'dialog-confirm', type: 'submit', disabled: props.busy })], 'form');
}

function unsavedDialog(): HTMLDialogElement {
  return frame(
    '保存していない変更があります',
    [h('p', { text: '移動すると、入力した内容は破棄されます' })],
    [cancel('とどまる', true), button({ text: '破棄して移動', action: 'dialog-confirm', variant: 'danger' })],
  );
}

/** DLG-10: 未送信の変更があるままログアウトするときの確認（未送信は端末に残り、同じチームで再ログインすると送られる）。 */
function logoutPendingDialog(props: Extract<DialogProps, { kind: 'DLG-10' }>): HTMLDialogElement {
  return frame(
    'ログアウトしますか',
    [h('p', { text: `未送信の変更が ${props.pendingCount} 件あります。ログアウトしても端末に残り、同じチームで再ログインすると送られます` })],
    [cancel('キャンセル', true), button({ text: 'ログアウトする', action: 'dialog-confirm', variant: 'danger' })],
  );
}

/** DLG-9 の選択肢（範囲）1つ分: ボタンと、その下の補足1行。補足はボタンの `aria-describedby` で結ぶ。 */
function scopeChoice(scope: 'SLOT' | 'FROM_ROUND' | 'ALL', text: string, note: string, busy: boolean): HTMLElement {
  const noteId = `dlg9-note-${scope.toLowerCase()}`;
  return h('div', {}, [
    button({ text, action: 'rename-scope', scope, disabled: busy, describedBy: noteId }),
    h('p', { class: 'sub small', text: note, attrs: { id: noteId } }),
  ]);
}

function renameScopeDialog(props: Extract<DialogProps, { kind: 'DLG-9' }>): HTMLDialogElement {
  const old = props.originalName;
  return frame(
    'どこまで変更しますか',
    [
      h('p', { class: 'selected-name', text: `${old} → ${props.newName}` }),
      h('p', { class: 'sub small', text: `${props.slotLabel}。同じ名前の枠がほかにもあります` }),
      h('div', { class: 'choice-list' }, [
        scopeChoice('SLOT', 'この枠だけ', `ほかの${old}の枠・名簿・欠席の記録は変わりません`, props.busy),
        scopeChoice('FROM_ROUND', `このラウンド以降の${old}（${props.fromRoundCount}件）`, `${old}はR${props.originRound}から欠席になります`, props.busy),
        scopeChoice('ALL', `すべてのラウンドの${old}（${props.allCount}件）`, `${old}は名簿から外れます`, props.busy),
      ]),
    ],
    [cancel('キャンセル', true)],
  );
}

/**
 * 確認・入力ダイアログ（DLG-1〜DLG-9）を種別ごとに描く（gui-design.md 2.14）。
 * 標準の `<dialog>` を返す。呼び出し側が `showModal()` で開く（フォーカスはダイアログ内に閉じ込められ、Escape は `cancel` イベントになる）。
 * 危険操作（DLG-1・DLG-8）はキャンセル側を既定フォーカスにする。確定は `dialog-confirm`、取り消しは `dialog-cancel` の `data-action`。
 * @param props 種別と表示に必要な値
 * @returns ダイアログ要素（DOMへは挿入しない）
 */
export function renderDialog(props: DialogProps): HTMLDialogElement {
  switch (props.kind) {
    case 'DLG-1':
      return overwriteDialog(props);
    case 'DLG-2':
      return jumpDialog(props);
    case 'DLG-3':
      return currentEventDialog(props);
    case 'DLG-4':
      return menuDialog(props);
    case 'DLG-5':
      return renameDialog(props);
    case 'DLG-6':
      return assignDialog(props);
    case 'DLG-7':
      return createEventDialog(props);
    case 'DLG-8':
      return unsavedDialog();
    case 'DLG-9':
      return renameScopeDialog(props);
    case 'DLG-10':
      return logoutPendingDialog(props);
  }
}
