import { describe, expect, it } from 'vitest';
import { Roster } from '@/domain/event/roster';
import { EventName } from '@/domain/names/event-name';
import { TeamName } from '@/domain/names/team-name';
import { TeamNames } from '@/domain/names/team-names';
import { EventSettings } from '@/domain/schedule/event-settings';
import { TimeOfDay } from '@/domain/schedule/time-of-day';
import { AdminRpcPayloadSerializer } from '@/infrastructure/admin/admin-rpc-payload-serializer';
import { SnapshotMapper } from '@/infrastructure/supabase/snapshot-mapper';
import {
  buildEvent,
  buildMatchTable,
  buildRoster,
  EVENT_ID,
  ref,
  SAMPLE_SPECS,
  type MatchSpec,
} from '../../support/domain-builders';

const serializer = new AdminRpcPayloadSerializer();

describe('AdminRpcPayloadSerializer.matches', () => {
  it('matches_withSampleTable_returnsRoundCourtOrderedPayloadWithNullForOpen', () => {
    expect(serializer.matches(buildMatchTable())).toEqual([
      { round: 1, court: 'A', slots: ['山田', '佐藤', '鈴木', '高橋'] },
      { round: 1, court: 'B', slots: ['田中', '伊藤', '渡辺', '中村'] },
      { round: 2, court: 'A', slots: ['山田', '鈴木', '田中', '渡辺'] },
      { round: 2, court: 'B', slots: ['佐藤', '高橋', '伊藤', null] },
      { round: 3, court: 'A', slots: ['山田', '伊藤', '佐藤', '中村'] },
      { round: 3, court: 'B', slots: ['鈴木', '田中', '高橋', '渡辺'] },
    ]);
  });

  it('matches_withUnorderedSpecs_sortsByRoundThenCourt', () => {
    const shuffled: MatchSpec[] = [SAMPLE_SPECS[5]!, SAMPLE_SPECS[0]!, SAMPLE_SPECS[3]!, SAMPLE_SPECS[1]!, SAMPLE_SPECS[4]!, SAMPLE_SPECS[2]!];
    const payload = serializer.matches(buildMatchTable(shuffled));
    expect(payload.map((match) => `${match.round}${match.court}`)).toEqual(['1A', '1B', '2A', '2B', '3A', '3B']);
  });

  it('matches_withAllSlotsOpen_returnsFourNulls', () => {
    const table = buildMatchTable([[1, 'A', ['OPEN', 'OPEN'], ['OPEN', 'OPEN']]]);
    expect(serializer.matches(table)).toEqual([{ round: 1, court: 'A', slots: [null, null, null, null] }]);
  });

  it('matches_withMaximumRoundAndCourt_keepsBoundaryValues', () => {
    const table = buildMatchTable([
      [1, 'A', ['a', 'b'], ['c', 'd']],
      ...Array.from({ length: 29 }, (_, index): MatchSpec => [index + 2, index === 28 ? 'F' : 'A', ['a', 'b'], ['c', 'd']]),
    ]);
    const payload = serializer.matches(table);
    expect(payload).toHaveLength(30);
    expect(payload[29]).toEqual({ round: 30, court: 'F', slots: ['a', 'b', 'c', 'd'] });
  });

  it('matches_roundTripThroughSnapshotMapper_restoresSameTable', () => {
    const original = buildMatchTable();
    const json = {
      api_version: 1,
      event: {
        id: EVENT_ID.value,
        name: '交流戦',
        team1_name: '赤',
        team2_name: '白',
        start_time: '19:25:00',
        match_minutes: 8,
        court_count: 2,
        current_round: 0,
        round_count: 3,
        revision: 1,
        updated_at: '2026-12-02T00:00:00+00:00',
        matches_updated_at: '2026-12-02T00:00:00+00:00',
      },
      roster: { team1: [], team2: [] },
      matches: serializer.matches(original),
    };
    const restored = new SnapshotMapper().toMatchTable(json);
    expect(restored).not.toBeNull();
    expect(serializer.matches(restored!)).toEqual(serializer.matches(original));
    expect(restored!.slotAt(ref(2, 'B', 3)).isOpen()).toBe(true);
  });
});

describe('AdminRpcPayloadSerializer.roster', () => {
  it('roster_withMembersAndNoAbsent_returnsNamesInStoredOrderAndEmptyAbsent', () => {
    const roster = buildRoster(['山田', '佐藤', '田中', '伊藤', '渡辺']);
    expect(serializer.roster(roster)).toEqual({ members: ['山田', '佐藤', '田中', '伊藤', '渡辺'], absent: [] });
  });

  it('roster_withAbsentEntries_returnsNameAndFromRoundInStoredOrder', () => {
    const roster = buildRoster(['山田', '佐藤', '田中'], [['田中', 3], ['山田', 1]]);
    const payload = serializer.roster(roster);
    expect(payload.members).toEqual(['山田', '佐藤', '田中']);
    expect(payload.absent).toEqual([
      { name: '山田', from_round: 1 },
      { name: '田中', from_round: 3 },
    ]);
  });

  it('roster_withEmptyRoster_returnsEmptyArrays', () => {
    expect(serializer.roster(Roster.EMPTY)).toEqual({ members: [], absent: [] });
  });

  it('roster_roundTripThroughSnapshotMapper_restoresSameMembersAndAbsent', () => {
    const original = buildRoster(['山田', '佐藤', '田中'], [['佐藤', 2]]);
    const json = {
      api_version: 1,
      event: {
        id: EVENT_ID.value,
        name: '交流戦',
        team1_name: '赤',
        team2_name: '白',
        start_time: '19:25:00',
        match_minutes: 8,
        court_count: 2,
        current_round: 0,
        round_count: 0,
        revision: 1,
        updated_at: '2026-12-02T00:00:00+00:00',
        matches_updated_at: null,
      },
      roster: serializer.roster(original),
      matches: [],
    };
    const restored = new SnapshotMapper().toSnapshot(json)!.event.roster;
    expect(restored.members.map((name) => name.value)).toEqual(['山田', '佐藤', '田中']);
    expect(restored.absent.map((entry) => `${entry.name.value}:${entry.fromRound.value}`)).toEqual(['佐藤:2']);
  });
});

describe('AdminRpcPayloadSerializer.event', () => {
  it('event_withDefaultEvent_returnsFlatArgumentsWithHhmmStartTime', () => {
    expect(serializer.event(buildEvent())).toEqual({
      p_event_id: EVENT_ID.value,
      p_name: '交流戦',
      p_team1_name: '赤',
      p_team2_name: '白',
      p_start_time: '19:25',
      p_match_minutes: 8,
      p_court_count: 6,
    });
  });

  it('event_withChangedSettingsAndNames_reflectsAllFields', () => {
    const event = buildEvent()
      .rename(EventName.of('2026秋 交流戦'))
      .changeTeamNames(TeamNames.of(TeamName.of('BAY'), TeamName.of('KPC')))
      .changeSettings(EventSettings.of(TimeOfDay.of(9, 5), 60, 1), null);
    const payload = serializer.event(event);
    expect(payload.p_name).toBe('2026秋 交流戦');
    expect(payload.p_team1_name).toBe('BAY');
    expect(payload.p_team2_name).toBe('KPC');
    expect(payload.p_start_time).toBe('09:05');
    expect(payload.p_match_minutes).toBe(60);
    expect(payload.p_court_count).toBe(1);
  });

  it('event_neverIncludesPin', () => {
    expect(Object.keys(serializer.event(buildEvent()))).not.toContain('p_pin');
  });
});
