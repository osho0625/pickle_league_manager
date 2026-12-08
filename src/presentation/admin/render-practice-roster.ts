import type { MemberSettingsBook } from '@/domain/practice/member-settings';
import type { PracticeError } from '@/domain/practice/practice-error';
import type { PracticeMember } from '@/domain/practice/practice-member';
import { PracticeRoster } from '@/domain/practice/practice-roster';
import { h } from '@/presentation/admin/dom';
import { renderGenderButtons } from '@/presentation/admin/gender-buttons';
import { renderIconButton } from '@/presentation/admin/icon-button';
import { renderParticipationToggle } from '@/presentation/admin/participation-toggle';
import { describeGender, messageOfImportError, messageOfPracticeError } from '@/presentation/admin/practice-messages';
import type { PracticeUiState } from '@/presentation/admin/practice-ui-state';
import { renderMemberSetting } from '@/presentation/admin/render-practice-member-setting';
/** 名簿の画面に渡す値。 */
export interface RosterRenderInput {
  readonly roster: PracticeRoster;
  readonly settings: MemberSettingsBook;
  readonly ui: PracticeUiState;
}
const CSV_HELP =
  '名前,性別 の2列、または名前だけの1列。UTF-8 と Shift_JIS に対応。1行目が「名前」で始まる行は見出しとして飛ばします（1MBまで）。取り込んだ人は不参加で入ります。';
const NAME_FIELD_ID = 'practice-member-name';
const EDIT_NAME_FIELD_ID = 'practice-edit-name';
const NAME_ERROR_ID = 'practice-member-error';
const EDIT_ERROR_ID = 'practice-edit-error';
/** 失敗の理由の段落（なければ null）。 */
function renderError(error: PracticeError | null, id: string): HTMLElement | null {
  return error === null ? null : h('p', { class: 'err small', text: messageOfPracticeError(error), attrs: { id, role: 'alert' } });
}
/** 追加フォーム（名前＋性別ボタン。性別の既定は未設定）。 */
function renderAddForm(ui: PracticeUiState): HTMLElement {
  const invalid = ui.rosterError !== null;
  const children: Array<HTMLElement | null> = [
    h('label', { class: 'field-label', text: '名前（最大20文字）', attrs: { for: NAME_FIELD_ID } }),
    h('input', {
      attrs: {
        id: NAME_FIELD_ID,
        type: 'text',
        autocomplete: 'off',
        maxlength: '20',
        'data-input': 'practice-member-name',
        value: ui.memberNameInput,
        'aria-invalid': String(invalid),
        ...(invalid ? { 'aria-describedby': NAME_ERROR_ID } : {}),
      },
    }),
    renderGenderButtons(ui.memberGenderInput, 'add'),
    h('button', { class: 'btn', text: '追加', attrs: { type: 'submit', id: 'practice-member-add' } }),
    renderError(ui.rosterError, NAME_ERROR_ID),
  ];
  return h('form', { class: 'practice-add-form', attrs: { 'data-form': 'practice-member-add', novalidate: '' } }, children.filter((c): c is HTMLElement => c !== null));
}
/** CSV の取込欄と結果。 */
function renderImport(summary: PracticeUiState['importSummary']): HTMLElement {
  const parts: HTMLElement[] = [
    h('label', { class: 'field-label', text: 'CSV から取り込む', attrs: { for: 'practice-csv-file' } }),
    h('input', { attrs: { id: 'practice-csv-file', type: 'file', accept: '.csv,text/csv', 'data-input': 'practice-roster-file' } }),
    h('p', { class: 'sub small', text: CSV_HELP }),
  ];
  if (summary !== null) {
    const text = 'error' in summary ? messageOfImportError(summary.error) : `追加 ${summary.added} 件・飛ばした ${summary.skipped} 件`;
    parts.push(h('p', { class: 'error' in summary ? 'err small' : 'notice ok', text, attrs: { role: 'error' in summary ? 'alert' : 'status' } }));
  }
  return h('div', { class: 'practice-import' }, parts);
}
/** 修正中の行（名前＋性別ボタン）。 */
function renderEditRow(member: PracticeMember, ui: PracticeUiState): HTMLElement {
  const error = renderError(ui.editError, EDIT_ERROR_ID);
  const children: Array<HTMLElement | null> = [
    h('input', {
      attrs: {
        id: EDIT_NAME_FIELD_ID,
        type: 'text',
        autocomplete: 'off',
        maxlength: '20',
        'aria-label': `${member.name.value}の新しい名前`,
        'data-input': 'practice-edit-name',
        value: ui.editNameInput,
        ...(error === null ? {} : { 'aria-describedby': EDIT_ERROR_ID }),
      },
    }),
    renderGenderButtons(ui.editGenderInput, 'edit'),
    h('button', { class: 'btn', text: '保存', attrs: { type: 'submit', id: 'practice-edit-save' } }),
    h('button', { class: 'btn secondary', text: '取消', attrs: { type: 'button', id: 'practice-edit-cancel', 'data-action': 'practice-member-edit-cancel' } }),
    error,
  ];
  return h('li', { class: 'practice-member editing' }, [
    h('form', { attrs: { 'data-form': 'practice-member-edit', novalidate: '' } }, children.filter((c): c is HTMLElement => c !== null)),
  ]);
}
/** 名簿の行の3つのアイコンボタン（⚙・✐・ゴミ箱）。読み上げ名に名前を含める。 */
function renderRowButtons(member: PracticeMember, ui: PracticeUiState): HTMLElement[] {
  const id = member.id.value;
  const name = member.name.value;
  return [
    renderIconButton({
      icon: 'gear',
      label: `${name}の対戦設定`,
      id: `practice-member-gear-${id}`,
      action: 'practice-settings-open',
      data: { 'data-member': id },
      expanded: ui.settingsMemberId === id,
    }),
    renderIconButton({ icon: 'pencil', label: `${name}を修正`, id: `practice-member-edit-${id}`, action: 'practice-member-edit-start', data: { 'data-member': id } }),
    renderIconButton({ icon: 'trash', label: `${name}を名簿から削除`, id: `practice-member-remove-${id}`, action: 'practice-member-remove', data: { 'data-member': id } }),
  ];
}
/** 通常の行（参加トグル・名前と性別バッジ・⚙・✐・ゴミ箱）。⚙が開いている人だけ、行の下に設定のパネルを出す。 */
function renderMemberRow(member: PracticeMember, input: RosterRenderInput): HTMLElement {
  const { roster, settings, ui } = input;
  const row = h('div', { class: 'practice-member' }, [
    renderParticipationToggle(member),
    h('span', { class: 'practice-member__text' }, [
      h('span', { class: 'practice-name', text: member.name.value }),
      h('span', { class: 'badge', text: describeGender(member.gender) }),
    ]),
    ...renderRowButtons(member, ui),
  ]);
  if (ui.settingsMemberId !== member.id.value) {
    return h('li', { class: 'practice-member-item' }, [row]);
  }
  const others = roster.members.filter((other) => other.id.value !== member.id.value);
  const panel = renderMemberSetting({ member, setting: settings.get(member.id), others, error: ui.settingsError });
  return h('li', { class: 'practice-member-item' }, [row, panel]);
}
/**
 * 名簿の画面を作る（追加フォーム・CSV の取込・人数・一覧。一覧の行は⚙で個人設定のパネルを開く）。削除は確認なし（AC-076）。名前は `textContent` で入れる。
 * @param input 名簿・人ごとの設定・画面の状態
 */
export function renderRoster(input: RosterRenderInput): HTMLElement {
  const { roster, ui } = input;
  const rows = roster.members.map((member) => (ui.editingMemberId === member.id.value ? renderEditRow(member, ui) : renderMemberRow(member, input)));
  const participating = roster.participants().length;
  return h('section', { class: 'practice-roster' }, [
    renderAddForm(ui),
    renderImport(ui.importSummary),
    h('p', { class: 'practice-roster-count', text: `${roster.members.length} / ${PracticeRoster.MAX_ACTIVE}名（参加 ${participating} 名）`, attrs: { role: 'status' } }),
    h('ul', { class: 'practice-member-list' }, rows),
  ]);
}