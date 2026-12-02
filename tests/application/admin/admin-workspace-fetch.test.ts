import { describe, expect, it } from 'vitest';
import { modelChangeOf } from '@/application/admin/admin-workspace-fetch';
import type { EventSummary } from '@/domain/event/event-summary';
import { EventId } from '@/domain/names/event-id';
import { EventName } from '@/domain/names/event-name';
import { buildSnapshot } from '../../support/domain-builders';

const FETCHED_AT = new Date('2026-12-02T10:00:00.000Z');
const ID_A = EventId.of('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
const ID_B = EventId.of('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');

function summary(id: EventId, isCurrent: boolean): EventSummary {
  return {
    id,
    name: EventName.of('交流戦'),
    updatedAt: FETCHED_AT,
    matchTableUpdatedAt: null,
    roundCount: 3,
    isCurrent,
  };
}

describe('modelChangeOf', () => {
  it('modelChangeOf_withLoadedSnapshot_returnsReadyWithSnapshotSummariesAndTime', () => {
    const snapshot = buildSnapshot();
    const summaries = [summary(ID_A, false), summary(ID_B, true)];
    const change = modelChangeOf({ kind: 'loaded', snapshot, summaries }, FETCHED_AT);
    expect(change).toEqual({
      status: 'Ready',
      error: null,
      snapshot,
      summaries,
      currentEventId: ID_B,
      lastFetchedAt: FETCHED_AT,
    });
  });

  it('modelChangeOf_withNoCurrentEventInSummaries_returnsNullCurrentEventId', () => {
    const change = modelChangeOf({ kind: 'loaded', snapshot: buildSnapshot(), summaries: [summary(ID_A, false)] }, FETCHED_AT);
    expect(change.currentEventId).toBeNull();
  });

  it('modelChangeOf_withEmptySummaries_returnsEmptyListAndNullCurrentEventId', () => {
    const change = modelChangeOf({ kind: 'loaded', snapshot: buildSnapshot(), summaries: [] }, FETCHED_AT);
    expect(change).toMatchObject({ status: 'Ready', summaries: [], currentEventId: null });
  });

  it('modelChangeOf_withNoEvent_returnsErrorNoEventClearingSnapshotButKeepingSummaries', () => {
    const summaries = [summary(ID_A, true)];
    const change = modelChangeOf({ kind: 'noEvent', summaries }, FETCHED_AT);
    expect(change).toEqual({
      status: 'Error',
      error: 'NoEvent',
      snapshot: null,
      summaries,
      currentEventId: ID_A,
      lastFetchedAt: FETCHED_AT,
    });
  });

  it('modelChangeOf_withMultipleCurrentFlags_picksFirstCurrent', () => {
    const change = modelChangeOf({ kind: 'noEvent', summaries: [summary(ID_A, true), summary(ID_B, true)] }, FETCHED_AT);
    expect(change.currentEventId).toBe(ID_A);
  });
});
