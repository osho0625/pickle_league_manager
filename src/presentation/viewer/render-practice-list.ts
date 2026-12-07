import type { PracticeSessionSummary } from '@/domain/practice/practice-session-summary';
import { h } from '@/presentation/viewer/dom';
import { PRACTICE_VIEWER_MESSAGES, formatPracticeDate, formatSessionCounts } from '@/presentation/viewer/practice-view-text';

/** 日付の新しい順。同じ日は更新の新しい順（AC-058）。 */
function newestFirst(sessions: readonly PracticeSessionSummary[]): PracticeSessionSummary[] {
  return [...sessions].sort((a, b) => a.date.compareDesc(b.date) || (b.updatedAt?.getTime() ?? 0) - (a.updatedAt?.getTime() ?? 0));
}

/** 練習日1件のボタン。`id` はフォーカスの維持用に練習会IDから決める。 */
function renderItem(session: PracticeSessionSummary, now: Date): HTMLElement {
  const button = h(
    'button',
    {
      class: 'btn practice-open',
      attrs: { type: 'button', id: `practice-open-${session.id.value}`, 'data-action': 'practice-open', 'data-id': session.id.value },
    },
    [
      h('span', { class: 'practice-open-date', text: formatPracticeDate(session.date, now) }),
      h('span', { class: 'practice-open-name', text: session.name.value }),
      h('span', { class: 'practice-open-counts', text: formatSessionCounts(session.memberCount, session.roundCount) }),
    ],
  );
  return h('li', {}, [button]);
}

/**
 * 練習日の一覧。同じ日の複数の練習会は別の項目にする（AC-058）。閲覧ページには作成・変更・削除の操作を出さない（AC-060）。
 * @param sessions アップロード済みの練習会の要約
 * @param now 現在時刻（日付の年の表示判断に使う）
 * @returns 一覧。0件のときは「練習会はまだありません」の段落（AC-061）
 */
export function renderPracticeList(sessions: readonly PracticeSessionSummary[], now: Date): HTMLElement {
  if (sessions.length === 0) {
    return h('p', { class: 'practice-empty', text: PRACTICE_VIEWER_MESSAGES.noSessions, attrs: { role: 'status' } });
  }
  return h('ul', { class: 'practice-list' }, newestFirst(sessions).map((session) => renderItem(session, now)));
}
