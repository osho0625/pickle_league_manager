import type { PracticeWorkspaceModel } from '@/application/admin/practice/practice-workspace-model';
import type { ValidationIssue } from '@/domain/common/validation-issue';
import type { PracticeSession } from '@/domain/practice/practice-session';
import type { PracticeSessionSummary } from '@/domain/practice/practice-session-summary';
import { h } from '@/presentation/admin/dom';
import { messageOfRemoteFailure } from '@/presentation/admin/practice-messages';
import type { PracticeRemoteListState, PracticeUiState } from '@/presentation/admin/practice-ui-state';
/** 練習会の画面に渡す値。 */
export interface SessionsRenderInput {
  readonly model: PracticeWorkspaceModel;
  readonly ui: PracticeUiState;
}
const NICKNAME_NOTE = 'アップロードした名前は、閲覧ページで誰でも見られます。ニックネームの使用をおすすめします。';
const NAME_FIELD_ID = 'practice-session-name';
const DATE_FIELD_ID = 'practice-session-date';
const INFO_ERROR_ID = 'practice-session-info-error';
/** 名前・日付の指摘を日本語にする（欄ごとの文言）。 */
function messageOfInfoIssue(issue: ValidationIssue): string {
  const isDate = issue.field === 'practiceDate';
  const label = isDate ? '日付' : '練習会の名前';
  switch (issue.code) {
    case 'REQUIRED':
      return `${label}を入力してください`;
    case 'TOO_LONG':
      return `${label}は${String(issue.params?.['max'] ?? '')}文字以内にしてください`;
    case 'INVALID_CHAR':
      return `${label}に使えない文字が含まれています`;
    case 'INVALID_FORMAT':
      return isDate ? '日付は 2026-12-05 の形式の実在する日付で入力してください' : `${label}の形式が正しくありません`;
    case 'OUT_OF_RANGE':
    case 'RESERVED_WORD':
    case 'DUPLICATE':
      return `${label}を確認してください`;
  }
}
/** 練習会の名前・日付の編集フォーム。入力欄が空のときは開いている練習会の値を出す。 */
function renderInfoForm(session: PracticeSession, ui: PracticeUiState): HTMLElement {
  const error = ui.sessionInfoError;
  const describedBy: Record<string, string> = error === null ? {} : { 'aria-describedby': INFO_ERROR_ID, 'aria-invalid': 'true' };
  const children: HTMLElement[] = [
    h('label', { class: 'field-label', text: '練習会の名前（最大40文字）', attrs: { for: NAME_FIELD_ID } }),
    h('input', {
      attrs: {
        id: NAME_FIELD_ID,
        type: 'text',
        autocomplete: 'off',
        maxlength: '40',
        'data-input': 'practice-session-name',
        value: ui.sessionNameInput === '' ? session.name.value : ui.sessionNameInput,
        ...describedBy,
      },
    }),
    h('label', { class: 'field-label', text: '日付', attrs: { for: DATE_FIELD_ID } }),
    h('input', {
      attrs: {
        id: DATE_FIELD_ID,
        type: 'date',
        'data-input': 'practice-session-date',
        value: ui.sessionDateInput === '' ? session.date.value : ui.sessionDateInput,
        ...describedBy,
      },
    }),
    h('button', { class: 'btn', text: '保存', attrs: { type: 'submit', id: 'practice-session-info-save' } }),
  ];
  if (error !== null) {
    children.push(h('p', { class: 'err small', text: messageOfInfoIssue(error), attrs: { id: INFO_ERROR_ID, role: 'alert' } }));
  }
  return h('form', { class: 'practice-session-info', attrs: { 'data-form': 'practice-session-info', novalidate: '' } }, children);
}
/** 新しい練習会を始める欄（名簿を引き継ぐか選ぶ）。 */
function renderStartNew(ui: PracticeUiState): HTMLElement {
  const checkbox: Record<string, string> = { id: 'practice-carry-roster', type: 'checkbox', 'data-input': 'practice-carry-roster' };
  if (ui.carryRoster) {
    checkbox['checked'] = '';
  }
  return h('div', { class: 'practice-start-new' }, [
    h('label', { class: 'field-label', attrs: { for: 'practice-carry-roster' } }, [h('input', { attrs: checkbox }), h('span', { text: '名簿を引き継ぐ' })]),
    h('button', { class: 'btn secondary', text: '新しい練習会を始める', attrs: { type: 'button', id: 'practice-session-new', 'data-action': 'practice-session-new' } }),
  ]);
}
/** 一覧の1件分の説明（日付・名前・人数・ラウンド数）。 */
function summaryText(summary: PracticeSessionSummary): string {
  return `${summary.date.value} ${summary.name.value}（${summary.memberCount}名・${summary.roundCount}ラウンド）`;
}
/** 端末内の練習会の一覧。開いているものには「開く」を出さない。 */
function renderLocalList(model: PracticeWorkspaceModel, currentId: string): HTMLElement {
  const rows = model.localSessions.map((summary) => {
    const id = summary.id.value;
    const action =
      id === currentId
        ? h('span', { class: 'badge now', text: '開いています' })
        : h('button', {
            class: 'btn secondary',
            text: '開く',
            attrs: { type: 'button', id: `practice-session-open-${id}`, 'data-action': 'practice-session-open', 'data-id': id, 'aria-label': `${summary.name.value}を開く` },
          });
    return h('li', { class: 'practice-session-row' }, [h('span', { class: 'practice-name', text: summaryText(summary) }), action]);
  });
  return h('div', { class: 'practice-local-sessions' }, [h('h3', { class: 'card-title', text: '端末内の練習会' }), h('ul', {}, rows)]);
}
/** アップロード済みの一覧の本体（状態ごと）。 */
function renderRemoteBody(remote: PracticeRemoteListState): HTMLElement {
  if (remote.status === 'Loading') {
    return h('p', { class: 'sub', text: '読み込み中…', attrs: { role: 'status' } });
  }
  if (remote.status === 'Failed') {
    const text = remote.failure === null ? '読み込めませんでした' : messageOfRemoteFailure(remote.failure);
    return h('p', { class: 'err small', text, attrs: { role: 'alert' } });
  }
  if (remote.status === 'Idle') {
    return h('p', { class: 'sub small', text: '「更新」を押すと、アップロード済みの練習会を読み込みます。' });
  }
  if (remote.sessions.length === 0) {
    return h('p', { class: 'practice-empty', text: 'アップロード済みの練習会はありません', attrs: { role: 'status' } });
  }
  const rows = remote.sessions.map((summary) => {
    const id = summary.id.value;
    const name = summary.name.value;
    return h('li', { class: 'practice-session-row' }, [
      h('span', { class: 'practice-name', text: summaryText(summary) }),
      h('button', { class: 'btn secondary', text: '読み込む', attrs: { type: 'button', id: `practice-remote-load-${id}`, 'data-action': 'practice-remote-load', 'data-id': id, 'aria-label': `${name}を読み込む` } }),
      h('button', { class: 'btn danger', text: '削除', attrs: { type: 'button', id: `practice-remote-delete-${id}`, 'data-action': 'practice-remote-delete', 'data-id': id, 'aria-label': `${name}を削除` } }),
    ]);
  });
  return h('ul', {}, rows);
}
/** アップロードとアップロード済みの一覧。 */
function renderRemote(remote: PracticeRemoteListState): HTMLElement {
  const refreshText = remote.status === 'Failed' ? 'もう一度読み込む' : '更新';
  return h('div', { class: 'practice-remote' }, [
    h('h3', { class: 'card-title', text: 'アップロード' }),
    h('p', { class: 'sub small', text: NICKNAME_NOTE }),
    h('button', { class: 'btn', text: 'アップロード（運営PIN）', attrs: { type: 'button', id: 'practice-upload-ask', 'data-action': 'practice-upload-ask' } }),
    h('h3', { class: 'card-title', text: 'アップロード済みの練習会' }),
    h('button', { class: 'btn secondary', text: refreshText, attrs: { type: 'button', id: 'practice-remote-refresh', 'data-action': 'practice-remote-refresh' } }),
    renderRemoteBody(remote),
  ]);
}
/**
 * 練習会の画面を作る（名前・日付の編集、新しい練習会、端末内の一覧、アップロードとアップロード済みの一覧。AC-049・053〜055・107・108・110・111）。
 * 練習会がまだ開かれていないときは準備中の表示にする。名前は `textContent` で入れる。
 * @param input 作業場の状態と画面の状態
 * @returns 練習会の要素
 */
export function renderSessions(input: SessionsRenderInput): HTMLElement {
  const { model, ui } = input;
  if (model.session === null) {
    return h('p', { class: 'sub', text: '練習会を準備しています…', attrs: { role: 'status' } });
  }
  return h('section', { class: 'practice-sessions' }, [
    h('h3', { class: 'card-title', text: 'この練習会' }),
    renderInfoForm(model.session, ui),
    renderStartNew(ui),
    renderLocalList(model, model.session.id.value),
    renderRemote(ui.remote),
  ]);
}
