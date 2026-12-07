import type { PracticeDetailModel } from '@/application/viewer/practice/practice-viewer-model';
import type { MemberId } from '@/domain/practice/member-id';
import type { PracticeMatch } from '@/domain/practice/practice-match';
import type { PracticeRound } from '@/domain/practice/practice-round';
import type { PracticeSession } from '@/domain/practice/practice-session';
import type { PlayerStanding } from '@/domain/practice/practice-standings';
import { h } from '@/presentation/viewer/dom';
import {
  PRACTICE_VIEWER_MESSAGES as MESSAGES,
  formatCourtLabel,
  formatPracticeDate,
  formatRoundTitle,
} from '@/presentation/viewer/practice-view-text';
import { renderStandingsTable } from '@/presentation/viewer/render-practice-standings';

/** 点数の表示（未入力は「—」）。 */
function scoreText(value: { readonly value: number } | null): string {
  return value === null ? MESSAGES.unrecorded : String(value.value);
}

/** 「← 一覧へ」ボタン。 */
function backButton(): HTMLElement {
  return h('button', { class: 'btn practice-back', text: MESSAGES.backToList, attrs: { type: 'button', id: 'practice-back', 'data-action': 'practice-back' } });
}

/** 練習会の名前・削除済みの人も出すため、名簿の記録から名前を引く。 */
function pairText(session: PracticeSession, pair: readonly [MemberId, MemberId]): string {
  return pair.map((id) => session.roster.nameOf(id)).join('・');
}

function renderMatchRow(session: PracticeSession, match: PracticeMatch): HTMLElement {
  return h('tr', {}, [
    h('th', { text: formatCourtLabel(match.courtNumber), attrs: { scope: 'row' } }),
    h('td', { class: 'practice-pair', text: pairText(session, match.pairA) }),
    h('td', { class: 'practice-number', text: scoreText(match.score.a) }),
    h('td', { class: 'practice-versus', text: MESSAGES.versus }),
    h('td', { class: 'practice-pair', text: pairText(session, match.pairB) }),
    h('td', { class: 'practice-number', text: scoreText(match.score.b) }),
  ]);
}

function renderRound(session: PracticeSession, round: PracticeRound): HTMLElement {
  const title = formatRoundTitle(round.number);
  const table = h('table', { class: 'practice-round-table' }, [
    h('caption', { text: title }),
    h('tbody', {}, round.matches.map((match) => renderMatchRow(session, match))),
  ]);
  const rest =
    round.resting.length === 0 ? [] : [h('p', { class: 'practice-rest', text: `${MESSAGES.rest}: ${round.resting.map((id) => session.roster.nameOf(id)).join('・')}` })];
  return h('section', { class: 'card practice-round' }, [h('h3', { text: title }), table, ...rest]);
}

function renderLoaded(session: PracticeSession, standings: readonly PlayerStanding[], now: Date): HTMLElement {
  const rounds = session.rounds.length === 0 ? [h('p', { class: 'practice-empty', text: MESSAGES.noRounds, attrs: { role: 'status' } })] : session.rounds.map((round) => renderRound(session, round));
  return h('div', { class: 'practice-detail' }, [
    backButton(),
    h('h2', { class: 'practice-detail-title', text: `${formatPracticeDate(session.date, now)} ${session.name.value}` }),
    ...rounds,
    h('section', { class: 'card' }, [renderStandingsTable(standings, MESSAGES.dayStandings)]),
  ]);
}

function renderFailed(detail: Extract<PracticeDetailModel, { kind: 'Failed' }>): HTMLElement {
  const message = detail.reason === 'NotFound' ? MESSAGES.notFound : MESSAGES.loadFailed;
  const reload = h('button', {
    class: 'btn',
    text: MESSAGES.reload,
    attrs: { type: 'button', id: `practice-open-${detail.id}`, 'data-action': 'practice-open', 'data-id': detail.id },
  });
  return h('div', { class: 'practice-detail' }, [backButton(), h('p', { class: 'notice error', text: message, attrs: { role: 'alert' } }), ...(detail.reason === 'NotFound' ? [] : [reload])]);
}

/**
 * 日別の画面（AC-059）。コート・ペア・点数（未入力は「—」）・休み・その日の成績を出す。名簿から外れた人の名前も出す。
 * 閲覧ページには作成・変更・削除の操作を出さない。名前はすべて `textContent`。
 * @param detail 日別の表示状態
 * @param now 現在時刻（日付の年の表示判断に使う）
 * @returns 表示状態に応じた要素。`None` のときは空の要素
 */
export function renderPracticeDetail(detail: PracticeDetailModel, now: Date): HTMLElement {
  switch (detail.kind) {
    case 'None':
      return h('div', { class: 'practice-detail' });
    case 'Loading':
      return h('div', { class: 'practice-detail' }, [backButton(), h('p', { class: 'practice-loading skeleton', text: MESSAGES.loading, attrs: { role: 'status' } })]);
    case 'Loaded':
      return renderLoaded(detail.session, detail.standings, now);
    case 'Failed':
      return renderFailed(detail);
  }
}
