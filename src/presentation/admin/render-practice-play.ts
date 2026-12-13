import type { PracticeRecord } from '@/domain/practice/practice-record';
import { h } from '@/presentation/admin/dom';
import { messageOfPracticeError } from '@/presentation/admin/practice-messages';
import type { PracticeUiState } from '@/presentation/admin/practice-ui-state';
import { renderRoundCard } from '@/presentation/admin/render-practice-round';
/** 試合の画面に渡す値。 */
export interface PlayRenderInput {
  readonly record: PracticeRecord;
  /** 今日（JST。`YYYY-MM-DD`）。今日のラウンドだけを出す。 */
  readonly today: string;
  readonly ui: PracticeUiState;
}
/** ラウンドを作るのに必要な参加者の最少人数。 */
export const MIN_PARTICIPANTS = 4;
/** コート数の上限。 */
export const MAX_COURTS = 25;
const COURT_FIELD_ID = 'practice-court-count';
const SHORT_HINT = `参加者が${MIN_PARTICIPANTS}人未満のため、ラウンドを作れません`;
const EMPTY_ROSTER_TEXT = '名簿の画面で人を追加し、参加にしてください';
/** コート数の初期値（参加者数に関わらず常に3。端末には保存しない）。 */
export const DEFAULT_COURT_COUNT = 3;
/** コート数の入力欄。入力が空のときは初期値（3）を出す。 */
function renderCourtCount(ui: PracticeUiState): HTMLElement {
  return h('div', { class: 'field practice-court-count' }, [
    h('label', { class: 'field-label', text: 'コート数', attrs: { for: COURT_FIELD_ID } }),
    h('input', {
      attrs: {
        id: COURT_FIELD_ID,
        type: 'number',
        inputmode: 'numeric',
        min: '1',
        max: String(MAX_COURTS),
        'data-input': 'practice-court-count',
        value: ui.courtCountInput === '' ? String(DEFAULT_COURT_COUNT) : ui.courtCountInput,
      },
    }),
  ]);
}
/** 試合を作るボタンと、作れない理由。 */
function renderStart(participantCount: number, ui: PracticeUiState): HTMLElement[] {
  const parts: HTMLElement[] = [
    h('button', { class: 'btn', text: '次の試合を組む', attrs: { type: 'button', id: 'practice-round-start', 'data-action': 'practice-round-start' } }),
  ];
  if (participantCount < MIN_PARTICIPANTS) {
    parts.push(h('p', { class: 'sub small', text: SHORT_HINT, attrs: { role: 'status' } }));
  }
  if (ui.roundError !== null) {
    parts.push(h('p', { class: 'err small', text: messageOfPracticeError(ui.roundError), attrs: { id: 'practice-round-error', role: 'alert' } }));
  }
  return parts;
}
/**
 * 試合の画面を作る（次の試合を組む・コート数・今日のラウンドを新しい順に表示）。
 * 参加者はトグルで決めるため、参加者パネルは持たない。名前は `textContent` で入れる。
 */
export function renderPlay(input: PlayRenderInput): HTMLElement {
  const { record, ui } = input;
  const participantCount = record.roster.participants().length;
  const rounds = record.rounds.filter((round) => round.playDate?.value === input.today);
  const lastIndex = rounds.length - 1;
  const cards = rounds
    .map((round, index) => renderRoundCard({ round, roster: record.roster, formerNames: record.formerNames, isLatest: index === lastIndex, swapFirst: ui.swapFirst }))
    .reverse();
  const parts: HTMLElement[] = [h('div', { class: 'practice-start' }, [renderCourtCount(ui), ...renderStart(participantCount, ui)])];
  if (record.roster.members.length === 0) {
    parts.push(h('p', { class: 'practice-empty', text: EMPTY_ROSTER_TEXT, attrs: { role: 'status' } }));
  }
  return h('section', { class: 'practice-play' }, [...parts, ...cards]);
}