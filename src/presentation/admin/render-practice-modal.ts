import type { MemberSettingsBook } from '@/domain/practice/member-settings';
import type { PracticeError } from '@/domain/practice/practice-error';
import type { PracticeMember } from '@/domain/practice/practice-member';
import type { PracticeRoster } from '@/domain/practice/practice-roster';
import { h } from '@/presentation/admin/dom';
import { renderGenderButtons } from '@/presentation/admin/gender-buttons';
import { messageOfPracticeError } from '@/presentation/admin/practice-messages';
import { activePracticeModal, type PracticeUiState } from '@/presentation/admin/practice-ui-state';
import { renderMemberSetting } from '@/presentation/admin/render-practice-member-setting';
/** 練習用モーダルの `<dialog>` の ID（`renderAdminApp` が `showModal()` の対象を探す・イベントの振り分けで使う）。 */
export const PRACTICE_MODAL_ID = 'practice-modal';
/** モーダルに渡す値。 */
export interface PracticeModalInput {
  readonly roster: PracticeRoster;
  readonly settings: MemberSettingsBook;
  readonly ui: PracticeUiState;
}
const TITLE_ID = 'practice-modal-title';
const EDIT_NAME_FIELD_ID = 'practice-edit-name';
const EDIT_ERROR_ID = 'practice-edit-error';
/** 失敗の理由の段落（なければ null）。 */
function renderError(error: PracticeError | null): HTMLElement | null {
  return error === null ? null : h('p', { class: 'err small', text: messageOfPracticeError(error), attrs: { id: EDIT_ERROR_ID, role: 'alert' } });
}
/** ✐の中身（名前の入力欄・性別ボタン・保存・失敗理由）。入力欄が `autofocus`（開いたとき最初にフォーカスを受ける）。 */
function renderEditForm(member: PracticeMember, ui: PracticeUiState): HTMLElement {
  const error = renderError(ui.editError);
  const children: Array<HTMLElement | null> = [
    h('input', {
      attrs: {
        id: EDIT_NAME_FIELD_ID,
        type: 'text',
        autocomplete: 'off',
        maxlength: '20',
        autofocus: '',
        'aria-label': `${member.name.value}の新しい名前`,
        'data-input': 'practice-edit-name',
        value: ui.editNameInput,
        ...(error === null ? {} : { 'aria-describedby': EDIT_ERROR_ID }),
      },
    }),
    renderGenderButtons(ui.editGenderInput, 'edit'),
    h('button', { class: 'btn', text: '保存', attrs: { type: 'submit', id: 'practice-edit-save' } }),
    error,
  ];
  return h('form', { attrs: { 'data-form': 'practice-member-edit', novalidate: '' } }, children.filter((c): c is HTMLElement => c !== null));
}
/** 閉じるボタン（フッター）。 */
function renderFooter(): HTMLElement {
  return h('div', { class: 'practice-modal-footer' }, [
    h('button', { class: 'btn secondary', text: '閉じる', attrs: { type: 'button', id: 'practice-modal-close', 'data-action': 'practice-modal-close' } }),
  ]);
}
/**
 * 名簿の⚙（対戦設定）・✐（名前の修正）で開く練習用モーダルを作る。開いていない・対象の人が名簿にいないときは null（古い状態は描かない）。
 * ⚙と✐が両方設定されているときは⚙。`<dialog>` を返すだけで、`showModal()` は呼び出し側（`renderAdminApp`）が行う。名前は `textContent`／`value` で入れる。
 * @param input 名簿・人ごとの設定・画面の状態
 * @returns ダイアログ要素（DOMへは挿入しない）または null
 */
export function renderPracticeModal(input: PracticeModalInput): HTMLDialogElement | null {
  const { roster, settings, ui } = input;
  const active = activePracticeModal(ui);
  if (active === null) {
    return null;
  }
  const member = roster.members.find((candidate) => candidate.id.value === active.memberId);
  if (member === undefined) {
    return null;
  }
  const name = member.name.value;
  const body =
    active.kind === 'settings'
      ? [
          h('h2', { text: `${name}さんの設定`, attrs: { id: TITLE_ID } }),
          renderMemberSetting({
            member,
            setting: settings.get(member.id),
            others: roster.members.filter((other) => other.id.value !== member.id.value),
            error: ui.settingsError,
          }),
        ]
      : [h('h2', { text: `${name}を修正`, attrs: { id: TITLE_ID } }), renderEditForm(member, ui)];
  return h(
    'dialog',
    {
      class: 'sheet practice-modal',
      attrs: { id: PRACTICE_MODAL_ID, role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': TITLE_ID, 'data-modal-kind': active.kind },
    },
    [h('div', { class: 'practice-modal-body' }, body), renderFooter()],
  ) as HTMLDialogElement;
}
