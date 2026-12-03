import { describe, expect, it } from 'vitest';
import { ViewerHomeQuery } from '@/application/viewer/viewer-home-query';
import { EventSnapshot } from '@/domain/event/event-snapshot';
import { Roster } from '@/domain/event/roster';
import { NextMatchFinder } from '@/domain/query/next-match-finder';
import { RoundOverviewBuilder } from '@/domain/query/round-overview-builder';
import { EventSettings } from '@/domain/schedule/event-settings';
import { TimeOfDay } from '@/domain/schedule/time-of-day';
import {
  buildEvent,
  buildMatchTable,
  buildRoster,
  buildSnapshot,
  name,
  SAMPLE_ROSTER_NAMES,
  type AbsentSpec,
  type MatchSpec,
} from '../../support/domain-builders';

const query = new ViewerHomeQuery(new NextMatchFinder(), new RoundOverviewBuilder());

describe('ViewerHomeQuery.buildHome', () => {
  it('buildHome_withoutSelection_returnsNoSelectionWithHeader', () => {
    const view = query.buildHome(buildSnapshot({ currentRound: 1 }), null);
    expect(view.selection).toEqual({ kind: 'NoSelection' });
    expect(view.teamLabel).toBe('赤 VS 白');
    expect(view.team1Name).toBe('赤');
    expect(view.team2Name).toBe('白');
    expect(view.hasMatchTable).toBe(true);
  });

  it('buildHome_whenRoundNotStarted_returnsNotStartedCurrentRound', () => {
    expect(query.buildHome(buildSnapshot({ currentRound: 0 }), null).currentRound).toEqual({ kind: 'NotStarted' });
  });

  it('buildHome_whenRoundInProgress_returnsRoundWithStartTime', () => {
    const snapshot = buildSnapshot({ currentRound: 2 });
    const view = query.buildHome(snapshot, null);
    expect(view.currentRound.kind).toBe('Round');
    if (view.currentRound.kind === 'Round') {
      expect(view.currentRound.round.value).toBe(2);
      expect(view.currentRound.startTime.format()).toBe(snapshot.schedule().startTimeOf(view.currentRound.round).format());
    }
  });

  it('buildHome_withSelectedPlayingName_returnsFinderResult', () => {
    const snapshot = buildSnapshot({ currentRound: 1 });
    const view = query.buildHome(snapshot, name('山田'));
    expect(view.selection.kind).toBe('Selected');
    if (view.selection.kind === 'Selected') {
      expect(view.selection.name.value).toBe('山田');
      expect(view.selection.result).toEqual(new NextMatchFinder().find(snapshot, name('山田')));
      expect(view.selection.result.status).toBe('Playing');
    }
  });

  it('buildHome_withSelectedNameOnlyInRoster_returnsNotInTable', () => {
    const view = query.buildHome(buildSnapshot({ currentRound: 1 }), name('小林'));
    expect(view.selection.kind === 'Selected' && view.selection.result.status).toBe('NotInTable');
  });

  it('buildHome_withoutMatchTable_marksNoMatchTableAndNoUpdateTime', () => {
    const view = query.buildHome(buildSnapshot({ specs: null }), name('山田'));
    expect(view.hasMatchTable).toBe(false);
    expect(view.matchTableUpdatedAt).toBeNull();
    expect(view.currentRound).toEqual({ kind: 'NotStarted' });
    expect(view.selection.kind === 'Selected' && view.selection.result.status).toBe('NotInTable');
  });

  it('buildHome_withMatchTable_returnsMatchTableUpdatedAt', () => {
    const view = query.buildHome(buildSnapshot({ currentRound: 1 }), null);
    expect(view.matchTableUpdatedAt?.toISOString()).toBe('2026-11-30T10:05:00.000Z');
  });

  it('buildHome_calledTwiceWithSameInput_returnsEqualViews', () => {
    const snapshot = buildSnapshot({ currentRound: 2 });
    expect(query.buildHome(snapshot, name('佐藤'))).toEqual(query.buildHome(snapshot, name('佐藤')));
  });
});

describe('ViewerHomeQuery.buildAll', () => {
  it('buildAll_withMatchTable_returnsAllRoundsWithCurrentFlag', () => {
    const view = query.buildAll(buildSnapshot({ currentRound: 2 }));
    expect(view.rounds.map((round) => round.round.value)).toEqual([1, 2, 3]);
    expect(view.rounds.map((round) => round.isCurrent)).toEqual([false, true, false]);
    expect(view.rounds[0]?.matches).toHaveLength(2);
    expect(view.hasMatchTable).toBe(true);
  });

  it('buildAll_includesRestPlayersOfEachRound', () => {
    const view = query.buildAll(buildSnapshot({ currentRound: 1 }));
    expect(view.rounds[0]?.restPlayers.map((player) => player.value)).toEqual(['小林']);
  });

  it('buildAll_withoutMatchTable_returnsEmptyRounds', () => {
    const view = query.buildAll(buildSnapshot({ specs: null }));
    expect(view.rounds).toEqual([]);
    expect(view.hasMatchTable).toBe(false);
  });

  it('buildAll_withDefaultSettings_returnsSettingsCourtCount', () => {
    const snapshot = buildSnapshot({ currentRound: 1 });
    expect(query.buildAll(snapshot).courtCount).toBe(snapshot.event.settings.courtCount);
  });

  it('buildAll_withSixCourtsSetting_returnsSixEvenIfOnlyTwoCourtsAreUsed', () => {
    const event = buildEvent({ settings: EventSettings.of(TimeOfDay.of(19, 25), 8, 6) });
    const view = query.buildAll(EventSnapshot.of(event, buildMatchTable()));
    expect(view.courtCount).toBe(6);
  });

  it('buildAll_withoutMatchTable_returnsSettingsCourtCount', () => {
    const event = buildEvent({ settings: EventSettings.of(TimeOfDay.of(19, 25), 8, 4) });
    expect(query.buildAll(EventSnapshot.of(event, null)).courtCount).toBe(4);
  });

  it('buildAll_whenNotStarted_marksNoRoundAsCurrent', () => {
    const view = query.buildAll(buildSnapshot({ currentRound: 0 }));
    expect(view.rounds.some((round) => round.isCurrent)).toBe(false);
    expect(view.currentRound).toEqual({ kind: 'NotStarted' });
  });
});

describe('ViewerHomeQuery.buildPicker', () => {
  it('buildPicker_withRoster_returnsOneListInRosterOrder', () => {
    const view = query.buildPicker(buildSnapshot(), null);
    expect(view.rosterEmpty).toBe(false);
    expect(view.names.map((entry) => entry.name.value)).toEqual(['山田', '佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '中村', '小林']);
  });

  it('buildPicker_withAbsentPlayer_stillListsTheAbsentPlayer', () => {
    const roster = buildRoster(['山田', '佐藤', '小林'], [['小林', 2]]);
    const view = query.buildPicker(buildSnapshot({ roster }), null);
    expect(view.names.map((entry) => entry.name.value)).toEqual(['山田', '佐藤', '小林']);
  });

  it('buildPicker_withSelectedName_marksOnlyThatNameSelected', () => {
    const view = query.buildPicker(buildSnapshot(), name('伊藤'));
    expect(view.names.filter((entry) => entry.isSelected).map((entry) => entry.name.value)).toEqual(['伊藤']);
  });

  it('buildPicker_withoutSelection_marksNothingSelected', () => {
    const view = query.buildPicker(buildSnapshot(), null);
    expect(view.names.some((entry) => entry.isSelected)).toBe(false);
  });

  it('buildPicker_withSelectedNameNotInRoster_marksNothingSelected', () => {
    const view = query.buildPicker(buildSnapshot(), name('存在しない人'));
    expect(view.names.some((entry) => entry.isSelected)).toBe(false);
  });

  it('buildPicker_withEmptyRoster_returnsRosterEmptyAndNoNames', () => {
    const view = query.buildPicker(buildSnapshot({ roster: Roster.EMPTY, specs: null }), null);
    expect(view.rosterEmpty).toBe(true);
    expect(view.names).toEqual([]);
  });
});

describe('ViewerHomeQuery.buildHome: 欠席者', () => {
  const specs: readonly MatchSpec[] = [
    [1, 'A', ['山田', '佐藤'], ['鈴木', '高橋']],
    [2, 'A', ['山田', '鈴木'], ['田中', '高橋']],
    [3, 'A', ['山田', '鈴木'], ['佐藤', '高橋']],
    [4, 'A', ['山田', '鈴木'], ['佐藤', '高橋']],
  ];
  const snapshotWith = (absent: readonly AbsentSpec[]): EventSnapshot =>
    buildSnapshot({ specs, currentRound: 3, roster: buildRoster(SAMPLE_ROSTER_NAMES, absent) });

  it('buildHome_withAbsentPlayerSelected_passesAbsentRoundsThroughInUpcoming', () => {
    const view = query.buildHome(snapshotWith([['田中', 3]]), name('田中'));
    expect(view.selection.kind).toBe('Selected');
    if (view.selection.kind === 'Selected') {
      expect(view.selection.result.status).toBe('Finished');
      expect(view.selection.result.upcoming.map((entry) => `${entry.round.value}:${entry.kind}`)).toEqual(['3:Absent', '4:Absent']);
    }
  });

  it('buildHome_withAbsentPlayerSelected_returnsSameResultAsFinder', () => {
    const snapshot = snapshotWith([['田中', 3]]);
    const view = query.buildHome(snapshot, name('田中'));
    expect(view.selection.kind === 'Selected' && view.selection.result).toEqual(new NextMatchFinder().find(snapshot, name('田中')));
  });

  it('buildHome_withoutAbsentRecord_returnsRestRounds', () => {
    const view = query.buildHome(snapshotWith([]), name('田中'));
    expect(view.selection.kind === 'Selected' && view.selection.result.upcoming.map((entry) => entry.kind)).toEqual(['Rest', 'Rest']);
  });
});
