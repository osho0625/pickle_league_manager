import type { PracticeMember } from '@/domain/practice/practice-member';
import { PracticeSession } from '@/domain/practice/practice-session';
import { h } from '@/presentation/admin/dom';
import { messageOfPracticeError } from '@/presentation/admin/practice-messages';
import type { PracticeUiState } from '@/presentation/admin/practice-ui-state';
import { renderRoundCard } from '@/presentation/admin/render-practice-round';
/** 試合の画面に渡す値。 */
export interface PlayRenderInput {
  readonly session: PracticeSession;
  readonly ui: PracticeUiState;
}
/** ラウンドを作るのに必要な参加者の最少人数。 */
const MIN_PARTICIPANTS = 4;
const COURT_FIELD_ID = 'practice-court-count';
const COURT_HINT = '参加者が足りないときは自動で減ります';
const EMPTY_ROSTER_TEXT = '名簿タブで人を追加してください';
const SHORT_HINT = `参加者が${MIN_PARTICIPANTS}人未満のため、ラウンドを作れません`;
/** 参加者を選ぶボタン（選択中は `aria-pressed`・チェック記号・色）。 */
function renderParticipantButton(member: PracticeMember, selected: boolean): HTMLElement {
  const id = String(member.id.value);
  return h('button', {
    class: 'name-button',
    text: selected ? `✓ ${member.name.value}` : member.name.value,
    attrs: {
      type: 'button',
      id: `practice-participant-${id}`,
      'data-action': 'practice-participant',
      'data-member': id,
      'aria-pressed': String(selected),
      'aria-label': member.name.value,
    },
  });
}
/** 「全員を選ぶ」「選択を解除」。 */
function renderBulkButtons(): HTMLElement {
  return h('div', { class: 'practice-bulk' }, [
    h('button', { class: 'btn secondary', text: '全員を選ぶ', attrs: { type: 'button', id: 'practice-participants-all', 'data-action': 'practice-participants-all' } }),
    h('button', { class: 'btn secondary', text: '選択を解除', attrs: { type: 'button', id: 'practice-participants-none', 'data-action': 'practice-participants-none' } }),
  ]);
}
/** 参加者の一覧。ラウンドがないときは展開し、あるときは閉じる（100名でも縦に長くなりすぎない）。 */
function renderParticipants(session: PracticeSession): HTMLElement {
  const members = session.roster.active();
  const summary = h('summary', { text: `参加者 ${session.participants.length}名を選択中` });
  const body =
    members.length === 0
      ? [h('p', { class: 'practice-empty', text: EMPTY_ROSTER_TEXT, attrs: { role: 'status' } })]
      : [renderBulkButtons(), h('div', { class: 'choice-list practice-participants' }, members.map((member) => renderParticipantButton(member, session.isParticipant(member.id))))];
  const attrs: Record<string, string> = { id: 'practice-participants' };
  if (session.rounds.length === 0) {
    attrs['open'] = '';
  }
  return h('details', { class: 'practice-participants-panel', attrs }, [summary, ...body]);
}
/** コート数の入力欄。入力が空のときは練習会の値を出す。 */
function renderCourtCount(session: PracticeSession, ui: PracticeUiState): HTMLElement {
  return h('div', { class: 'field practice-court-count' }, [
    h('label', { class: 'field-label', text: 'コート数', attrs: { for: COURT_FIELD_ID } }),
    h('input', {
      attrs: {
        id: COURT_FIELD_ID,
        type: 'number',
        inputmode: 'numeric',
        min: '1',
        max: String(PracticeSession.MAX_COURT_COUNT),
        'data-input': 'practice-court-count',
        'aria-describedby': 'practice-court-hint',
        value: ui.courtCountInput === '' ? String(session.courtCount) : ui.courtCountInput,
      },
    }),
    h('p', { class: 'sub small', text: COURT_HINT, attrs: { id: 'practice-court-hint' } }),
  ]);
}
/** 試合を作るボタンと、作れない理由。 */
function renderStart(session: PracticeSession, ui: PracticeUiState): HTMLElement[] {
  const label = session.rounds.length === 0 ? '試合を始める' : '次のラウンド';
  const parts: HTMLElement[] = [
    h('button', { class: 'btn', text: label, attrs: { type: 'button', id: 'practice-round-start', 'data-action': 'practice-round-start' } }),
  ];
  if (session.participants.length < MIN_PARTICIPANTS) {
    parts.push(h('p', { class: 'sub small', text: SHORT_HINT, attrs: { role: 'status' } }));
  }
  if (ui.roundError !== null) {
    parts.push(h('p', { class: 'err small', text: messageOfPracticeError(ui.roundError), attrs: { id: 'practice-round-error', role: 'alert' } }));
  }
  return parts;
}
/** ラウンドの表示（新しい順。最新だけ操作つき）。 */
function renderRounds(session: PracticeSession, ui: PracticeUiState): HTMLElement[] {
  const lastIndex = session.rounds.length - 1;
  return session.rounds
    .map((round, index) => renderRoundCard({ round, roster: session.roster, isLatest: index === lastIndex, swapMode: ui.swapMode, swapFirst: ui.swapFirst }))
    .reverse();
}
/**
 * 試合の画面を作る（参加者・コート数・開始/次のラウンド・ラウンドの表示。AC-010・011・016・017・078）。
 * ラウンドがあるときは参加者の一覧を閉じる。名前は `textContent` で入れる。
 * @param input 練習会と画面の状態
 * @returns 試合の要素
 */
export function renderPlay(input: PlayRenderInput): HTMLElement {
  const { session, ui } = input;
  return h('section', { class: 'practice-play' }, [
    renderParticipants(session),
    renderCourtCount(session, ui),
    ...renderStart(session, ui),
    ...renderRounds(session, ui),
  ]);
}
