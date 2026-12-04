import type { EventSnapshot } from '@/domain/event/event-snapshot';
import type { EventSummary } from '@/domain/event/event-summary';
import type { EventId } from '@/domain/names/event-id';
import { RoundOverviewBuilder } from '@/domain/query/round-overview-builder';
import { formatClock } from '@/shared/format-clock';
import { h } from '@/presentation/admin/dom';
import { renderOverviewBody } from '@/presentation/admin/render-progress';

/** A-EVENTS の描画に必要な値。 */
export interface EventsProps {
  readonly summaries: readonly EventSummary[];
  /** 閲覧中の過去イベント（読み取り専用）。なければ null。 */
  readonly reviewing: EventSnapshot | null;
  /** 運営ページが編集対象にしているイベント。 */
  readonly targetEventId: EventId | null;
  /** 保存中か（ボタンを無効にする）。 */
  readonly busy: boolean;
}

const roundOverviewBuilder = new RoundOverviewBuilder();

function summaryCard(summary: EventSummary, props: EventsProps): HTMLElement {
  const isTarget = props.targetEventId !== null && props.targetEventId.equals(summary.id);
  const badges = [
    ...(summary.isCurrent ? [h('span', { class: 'badge now', text: '表示中' })] : []),
    ...(isTarget ? [h('span', { class: 'badge rest', text: '編集中' })] : []),
  ];
  const makeCurrent = h('button', {
    class: 'btn',
    text: '現在イベントにする',
    attrs: { type: 'button', 'data-action': 'make-current', 'data-event-id': summary.id.value, 'data-event-name': summary.name.value },
  }) as HTMLButtonElement;
  makeCurrent.disabled = props.busy || summary.isCurrent;
  const review = h('button', {
    class: 'btn secondary',
    text: '閲覧',
    attrs: { type: 'button', 'data-action': 'review-event', 'data-event-id': summary.id.value },
  }) as HTMLButtonElement;
  review.disabled = props.busy;
  return h('li', { class: summary.isCurrent ? 'card accent event-card' : 'card event-card' }, [
    h('div', { class: 'card-title' }, [h('h3', { text: summary.name.value }), h('span', { class: 'badges' }, badges)]),
    h('p', { class: 'sub small', text: `最終更新 ${formatClock(summary.updatedAt)}　${summary.roundCount}ラウンド` }),
    h('div', { class: 'two' }, [review, makeCurrent]),
  ]);
}

function reviewSection(snapshot: EventSnapshot): HTMLElement {
  const overviews = snapshot.matchTable === null ? [] : roundOverviewBuilder.build(snapshot);
  const cards = overviews.map((overview) =>
    h('section', { class: 'card', attrs: { 'data-round': String(overview.round.value) } }, [
      h('h3', { text: `R${overview.round.value}　${overview.startTime.format()}` }),
      renderOverviewBody(overview),
    ]),
  );
  return h('section', { class: 'review', attrs: { 'aria-label': '過去イベントの閲覧（読み取り専用）' } }, [
    h('h2', { text: `${snapshot.event.name.value}（閲覧のみ）` }),
    ...(cards.length === 0 ? [h('p', { class: 'sub', text: '試合表はまだ登録されていません' })] : cards),
    h('button', { class: 'btn secondary', text: '閲覧を閉じる', attrs: { type: 'button', 'data-action': 'close-review' } }),
  ]);
}

/**
 * A-EVENTS（イベント一覧・現在イベント・新規作成・閲覧）を描く（gui-design.md 2.13）。
 * イベントが0件のときは新規作成を案内する。過去イベントの閲覧は読み取り専用で、全ラウンドの組み合わせを運営ページ内に表示する。
 * @param props イベント一覧・閲覧中のイベント・編集対象
 * @returns 本文の要素。操作は `data-action`（`back`・`new-event`・`make-current`・`review-event`・`close-review`）で受ける
 */
export function renderEvents(props: EventsProps): HTMLElement {
  const create = h('button', { class: 'btn', text: '新規イベント作成', attrs: { type: 'button', 'data-action': 'new-event' } }) as HTMLButtonElement;
  create.disabled = props.busy;
  const list =
    props.summaries.length === 0
      ? [h('p', { class: 'sub', text: 'イベントがありません。新規作成してください', attrs: { role: 'status' } })]
      : [h('ul', { class: 'event-list' }, props.summaries.map((summary) => summaryCard(summary, props)))];
  return h('main', { class: 'admin-main' }, [
    h('button', { class: 'btn secondary back-button', text: '◀ 戻る', attrs: { type: 'button', 'data-action': 'back' } }),
    h('h1', { text: 'イベント管理' }),
    create,
    ...list,
    ...(props.reviewing === null ? [] : [reviewSection(props.reviewing)]),
  ]);
}
