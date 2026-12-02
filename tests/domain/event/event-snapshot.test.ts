import { describe, expect, it } from 'vitest';
import { EventSnapshot } from '@/domain/event/event-snapshot';
import { RoundNumber } from '@/domain/schedule/round-number';
import { buildEvent, buildMatchTable, buildSnapshot, sampleRoster } from '../../support/domain-builders';

const round = (n: number): RoundNumber => RoundNumber.of(n);

describe('EventSnapshot.of', () => {
  it('of_withEventAndTable_keepsBoth', () => {
    const event = buildEvent();
    const table = buildMatchTable();
    const snapshot = EventSnapshot.of(event, table);
    expect(snapshot.event).toBe(event);
    expect(snapshot.matchTable).toBe(table);
  });

  it('of_withoutTable_keepsNull', () => {
    expect(EventSnapshot.of(buildEvent(), null).matchTable).toBeNull();
  });
});

describe('EventSnapshot.roundCount', () => {
  it('roundCount_withTable_returnsTableRoundCount', () => {
    expect(buildSnapshot().roundCount()).toBe(3);
  });

  it('roundCount_withoutTable_returnsZero', () => {
    expect(buildSnapshot({ specs: null }).roundCount()).toBe(0);
  });
});

describe('EventSnapshot.schedule', () => {
  it('schedule_withDefaultSettings_computesRoundStartTimes', () => {
    const schedule = buildSnapshot().schedule();
    expect(schedule.startTimeOf(round(1)).format()).toBe('19:25');
    expect(schedule.startTimeOf(round(2)).format()).toBe('19:33');
  });
});

describe('EventSnapshot.restPlayersOf', () => {
  it('restPlayersOf_withTable_returnsRosterMembersNotPlaying', () => {
    expect(buildSnapshot().restPlayersOf(round(2)).map((n) => n.value)).toEqual(['中村', '小林']);
  });

  it('restPlayersOf_withoutTable_returnsWholeRoster', () => {
    const snapshot = buildSnapshot({ specs: null });
    expect(snapshot.restPlayersOf(round(1)).map((n) => n.value)).toEqual(sampleRoster().allNames().map((n) => n.value));
  });

  it('restPlayersOf_withoutTableAndEmptyRoster_returnsEmpty', () => {
    const event = buildEvent();
    expect(EventSnapshot.of(event, null).restPlayersOf(round(1))).toEqual([]);
  });
});
