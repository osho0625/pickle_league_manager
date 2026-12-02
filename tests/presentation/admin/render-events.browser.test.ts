import { afterEach, describe, expect, it } from 'vitest';
import type { EventSummary } from '@/domain/event/event-summary';
import { EventId } from '@/domain/names/event-id';
import { EventName } from '@/domain/names/event-name';
import { renderEvents, type EventsProps } from '@/presentation/admin/render-events';
import { buildSnapshot, EVENT_ID } from '../../support/domain-builders';
import { cleanupAdminDom, mountAdminRoot, noHorizontalOverflow, pick, sizeOf } from '../../support/admin-browser-dom';

afterEach(() => {
  cleanupAdminDom();
});

const OTHER_ID = EventId.of('22222222-2222-4222-8222-222222222222');

function summary(id: EventId, name: string, isCurrent: boolean, roundCount = 3): EventSummary {
  return { id, name: EventName.of(name), updatedAt: new Date(2026, 10, 30, 19, 12), matchTableUpdatedAt: null, roundCount, isCurrent };
}

function draw(overrides: Partial<EventsProps> & { width?: number } = {}): HTMLElement {
  const root = mountAdminRoot(overrides.width);
  root.append(
    renderEvents({
      summaries: overrides.summaries ?? [summary(EVENT_ID, '2026秋 交流戦', true), summary(OTHER_ID, '2025春 交流戦', false, 5)],
      reviewing: overrides.reviewing ?? null,
      targetEventId: overrides.targetEventId === undefined ? EVENT_ID : overrides.targetEventId,
      busy: overrides.busy ?? false,
    }),
  );
  return root;
}

const cards = (root: HTMLElement): HTMLElement[] => [...root.querySelectorAll<HTMLElement>('li.event-card')];

describe('renderEvents: 一覧', () => {
  it('renderEvents_listsEachEventWithNameUpdateTimeAndRoundCount', () => {
    const root = draw();
    expect(cards(root)).toHaveLength(2);
    expect(pick(cards(root)[0] as HTMLElement, 'h3').textContent).toBe('2026秋 交流戦');
    expect(cards(root)[0]?.textContent).toContain('最終更新 19:12');
    expect(cards(root)[1]?.textContent).toContain('5ラウンド');
  });

  it('renderEvents_currentEvent_hasDisplayedBadgeAndAccentBorder', () => {
    const [current, other] = cards(draw());
    expect(pick(current as HTMLElement, '.badge.now').textContent).toBe('表示中');
    expect(current?.classList.contains('accent')).toBe(true);
    expect(other?.querySelector('.badge.now')).toBeNull();
  });

  it('renderEvents_targetEvent_hasEditingBadge', () => {
    const [current, other] = cards(draw({ targetEventId: OTHER_ID }));
    expect(current?.querySelector('.badge.rest')).toBeNull();
    expect(pick(other as HTMLElement, '.badge.rest').textContent).toBe('編集中');
  });

  it('renderEvents_currentEvent_disablesMakeCurrentButton', () => {
    const [current, other] = cards(draw());
    expect(pick<HTMLButtonElement>(current as HTMLElement, '[data-action="make-current"]').disabled).toBe(true);
    expect(pick<HTMLButtonElement>(other as HTMLElement, '[data-action="make-current"]').disabled).toBe(false);
  });

  it('renderEvents_buttons_carryEventIdAndName', () => {
    const other = cards(draw())[1] as HTMLElement;
    const makeCurrent = pick(other, '[data-action="make-current"]');
    expect([makeCurrent.dataset['eventId'], makeCurrent.dataset['eventName']]).toEqual([OTHER_ID.value, '2025春 交流戦']);
    expect(pick(other, '[data-action="review-event"]').dataset['eventId']).toBe(OTHER_ID.value);
    expect(pick(other, '[data-action="review-event"]').textContent).toBe('閲覧');
  });

  it('renderEvents_noEvents_showsEmptyGuidance', () => {
    const root = draw({ summaries: [], targetEventId: null });
    expect(root.textContent).toContain('イベントがありません。新規作成してください');
    expect(cards(root)).toHaveLength(0);
  });

  it('renderEvents_alwaysHasBackAndNewEventButtons', () => {
    const root = draw({ summaries: [] });
    expect(pick(root, '[data-action="back"]').textContent).toBe('◀ 戻る');
    expect(pick(root, '[data-action="new-event"]').textContent).toBe('新規イベント作成');
  });

  it('renderEvents_busy_disablesAllActionButtons', () => {
    const root = draw({ busy: true });
    expect([...root.querySelectorAll<HTMLButtonElement>('[data-action="make-current"], [data-action="review-event"], [data-action="new-event"]')].every((button) => button.disabled)).toBe(true);
  });

  it('renderEvents_eventNameWithMarkup_isRenderedAsText', () => {
    const root = draw({ summaries: [summary(EVENT_ID, '&lt;i&gt;交流戦', true)] });
    expect(root.querySelector('i')).toBeNull();
    expect(pick(root, 'h3').textContent).toBe('&lt;i&gt;交流戦');
  });
});

describe('renderEvents: 過去イベントの閲覧', () => {
  it('renderEvents_reviewing_showsReadOnlyRoundsLikeAllCourtsView', () => {
    const root = draw({ reviewing: buildSnapshot({ currentRound: 1 }) });
    const review = pick(root, 'section.review');
    expect(pick(review, 'h2').textContent).toBe('交流戦（閲覧のみ）');
    expect(review.querySelectorAll('section.card[data-round]')).toHaveLength(3);
    expect(review.textContent).toContain('R1　19:25');
    expect(review.textContent).toContain('山田・佐藤');
    expect(review.querySelector('[data-action="slot-menu"], [data-action="assign-slot"]')).toBeNull();
    expect(pick(review, '[data-action="close-review"]').textContent).toBe('閲覧を閉じる');
  });

  it('renderEvents_reviewingWithoutMatchTable_saysNoTableYet', () => {
    const root = draw({ reviewing: buildSnapshot({ specs: null }) });
    expect(pick(root, 'section.review').textContent).toContain('試合表はまだ登録されていません');
  });

  it('renderEvents_notReviewing_hasNoReviewSection', () => {
    expect(draw().querySelector('section.review')).toBeNull();
  });
});

describe('renderEvents: レイアウト', () => {
  it('renderEvents_buttons_haveAtLeast48pxHeight', () => {
    for (const button of draw().querySelectorAll('button')) {
      expect(sizeOf(button).height).toBeGreaterThanOrEqual(48);
    }
  });

  it('renderEvents_at360px_hasNoHorizontalOverflow', () => {
    expect(noHorizontalOverflow(draw({ reviewing: buildSnapshot({ currentRound: 1 }) }))).toBe(true);
  });

  it('renderEvents_at320px_hasNoHorizontalOverflow', () => {
    expect(noHorizontalOverflow(draw({ width: 320 }))).toBe(true);
  });
});
