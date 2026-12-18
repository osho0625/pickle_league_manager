import { describe, expect, it } from 'vitest';
import { NO_PINNED_ROUNDS, type PinnedRounds } from '@/application/viewer/round-navigation';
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

describe('ViewerHomeQuery.buildRound', () => {
  it('buildRound_withCurrentRound2_displaysCurrentRoundAsBase', () => {
    const view = query.buildRound(buildSnapshot({ currentRound: 2 }));
    expect(view.roundCount).toBe(3);
    expect(view.isNotStarted).toBe(false);
    expect(view.hasMatchTable).toBe(true);
    expect(view.overview?.round.value).toBe(2);
    expect(view.overview?.isCurrent).toBe(true);
    expect(view.overview?.matches).toHaveLength(2);
    expect(view.navigation).toEqual({
      displayRound: 2,
      baseRound: 2,
      roundCount: 3,
      isBase: true,
      previous: { round: 1, pin: 1 },
      next: { round: 3, pin: 3 },
      back: null,
    });
  });

  it('buildRound_withNotStarted_displaysRound1AsBaseAndMarksNotStarted', () => {
    const view = query.buildRound(buildSnapshot({ currentRound: 0 }));
    expect(view.isNotStarted).toBe(true);
    expect(view.currentRound).toEqual({ kind: 'NotStarted' });
    expect(view.overview?.round.value).toBe(1);
    expect(view.overview?.isCurrent).toBe(false);
    expect(view.navigation?.isBase).toBe(true);
    expect(view.navigation?.previous).toBeNull();
  });

  it('buildRound_withLastRoundCurrent_hasNoNext', () => {
    const view = query.buildRound(buildSnapshot({ currentRound: 3 }));
    expect(view.overview?.round.value).toBe(3);
    expect(view.navigation?.next).toBeNull();
    expect(view.navigation?.previous).toEqual({ round: 2, pin: 2 });
  });

  it('buildRound_withPinnedRound_displaysPinnedRoundWithBackToBase', () => {
    const view = query.buildRound(buildSnapshot({ currentRound: 2 }), 1);
    expect(view.overview?.round.value).toBe(1);
    expect(view.overview?.isCurrent).toBe(false);
    expect(view.navigation?.isBase).toBe(false);
    expect(view.navigation?.back).toEqual({ round: 2, pin: null });
    expect(view.navigation?.next).toEqual({ round: 2, pin: null });
  });

  it('buildRound_withPinnedRoundEqualToBase_treatsAsBase', () => {
    const view = query.buildRound(buildSnapshot({ currentRound: 2 }), 2);
    expect(view.navigation?.isBase).toBe(true);
    expect(view.navigation?.back).toBeNull();
  });

  it('buildRound_withPinnedRoundBeyondLastRound_clampsToLastRound', () => {
    const view = query.buildRound(buildSnapshot({ currentRound: 2 }), 99);
    expect(view.overview?.round.value).toBe(3);
    expect(view.navigation?.next).toBeNull();
  });

  it('buildRound_withPinnedRoundBelowOne_clampsToFirstRound', () => {
    const view = query.buildRound(buildSnapshot({ currentRound: 2 }), 0);
    expect(view.overview?.round.value).toBe(1);
  });

  it('buildRound_includesRestPlayersOfDisplayedRound', () => {
    const view = query.buildRound(buildSnapshot({ currentRound: 1 }));
    expect(view.overview?.restPlayers.map((player) => player.value)).toEqual(['小林']);
  });

  it('buildRound_withDefaultSettings_returnsSettingsCourtCount', () => {
    const snapshot = buildSnapshot({ currentRound: 1 });
    expect(query.buildRound(snapshot).courtCount).toBe(snapshot.event.settings.courtCount);
  });

  it('buildRound_withSixCourtsSetting_returnsSixEvenIfOnlyTwoCourtsAreUsed', () => {
    const event = buildEvent({ settings: EventSettings.of(TimeOfDay.of(19, 25), 8, 6) });
    expect(query.buildRound(EventSnapshot.of(event, buildMatchTable())).courtCount).toBe(6);
  });

  it('buildRound_withoutMatchTable_returnsNullOverviewAndNavigationWithSettingsCourtCount', () => {
    const event = buildEvent({ settings: EventSettings.of(TimeOfDay.of(19, 25), 8, 4) });
    const view = query.buildRound(EventSnapshot.of(event, null), 2);
    expect(view.overview).toBeNull();
    expect(view.navigation).toBeNull();
    expect(view.roundCount).toBe(0);
    expect(view.courtCount).toBe(4);
    expect(view.hasMatchTable).toBe(false);
  });

  it('buildRound_calledTwiceWithSameInput_returnsEqualViews', () => {
    const snapshot = buildSnapshot({ currentRound: 2 });
    expect(query.buildRound(snapshot, 1)).toEqual(query.buildRound(snapshot, 1));
  });
});

describe('ViewerHomeQuery.buildHome: ラウンドカード（基準ラウンド）', () => {
  const finishedSpecs: readonly MatchSpec[] = [
    [1, 'A', ['a1', 'a2'], ['a3', 'a4']],
    [2, 'A', ['a1', 'b1'], ['b2', 'b3']],
  ];
  const absentSpecs: readonly MatchSpec[] = [
    [1, 'A', ['山田', '佐藤'], ['鈴木', '高橋']],
    [2, 'A', ['山田', '鈴木'], ['田中', '高橋']],
    [3, 'A', ['山田', '鈴木'], ['佐藤', '高橋']],
    [4, 'A', ['山田', '鈴木'], ['佐藤', '高橋']],
  ];
  const cardOf = (view: ReturnType<ViewerHomeQuery['buildHome']>) => (view.selection.kind === 'Selected' ? view.selection.roundCard : undefined);

  it('buildHome_whenNotStarted_usesFirstPlayingRoundAsBase', () => {
    const card = cardOf(query.buildHome(buildSnapshot({ specs: absentSpecs, currentRound: 0 }), name('田中')));
    expect(card?.entry.round.value).toBe(2);
    expect(card?.entry.kind).toBe('Match');
  });

  it('buildHome_whenNotStartedAndPlayingFromRound1_usesRound1', () => {
    const card = cardOf(query.buildHome(buildSnapshot({ currentRound: 0 }), name('山田')));
    expect(card?.entry.round.value).toBe(1);
  });

  it('buildHome_whenStartedAndPlaying_usesCurrentRound', () => {
    const card = cardOf(query.buildHome(buildSnapshot({ currentRound: 1 }), name('山田')));
    expect(card?.entry.round.value).toBe(1);
    expect(card?.entry.kind).toBe('Match');
  });

  it('buildHome_whenCurrentRoundIsRest_usesCurrentRoundNotNextMatch', () => {
    const view = query.buildHome(buildSnapshot({ currentRound: 2 }), name('中村'));
    const card = cardOf(view);
    expect(view.selection.kind === 'Selected' && view.selection.result.status).toBe('Resting');
    expect(card?.entry.round.value).toBe(2);
    expect(card?.entry.kind).toBe('Rest');
  });

  it('buildHome_whenCurrentRoundIsAbsent_usesCurrentRoundWithAbsentKind', () => {
    const roster = buildRoster(SAMPLE_ROSTER_NAMES, [['田中', 3]]);
    const view = query.buildHome(buildSnapshot({ specs: absentSpecs, currentRound: 3, roster }), name('田中'));
    const card = cardOf(view);
    expect(card?.entry.round.value).toBe(3);
    expect(card?.entry.kind).toBe('Absent');
  });

  it('buildHome_withNoMatchAfterCurrentRound_usesCurrentRoundAndFinished', () => {
    const view = query.buildHome(buildSnapshot({ specs: finishedSpecs, currentRound: 2 }), name('a4'));
    const card = cardOf(view);
    expect(view.selection.kind === 'Selected' && view.selection.result.status).toBe('Finished');
    expect(card?.entry.round.value).toBe(2);
    expect(card?.entry.kind).toBe('Rest');
  });

  it('buildHome_whenLastRoundCurrent_usesLastRound', () => {
    const card = cardOf(query.buildHome(buildSnapshot({ currentRound: 3 }), name('山田')));
    expect(card?.entry.round.value).toBe(3);
  });

  it('buildHome_roundCard_hasBaseKindEntryAndNavigation', () => {
    const card = cardOf(query.buildHome(buildSnapshot({ currentRound: 1 }), name('山田')));
    expect(Object.keys(card ?? {})).toEqual(['baseKind', 'entry', 'navigation']);
  });

  it('buildHome_whenNotStarted_baseKindIsFirstMatch', () => {
    expect(cardOf(query.buildHome(buildSnapshot({ currentRound: 0 }), name('山田')))?.baseKind).toBe('FirstMatch');
  });

  it('buildHome_whenStarted_baseKindIsCurrentRoundForPlayingRestingAndFinished', () => {
    expect(cardOf(query.buildHome(buildSnapshot({ currentRound: 1 }), name('山田')))?.baseKind).toBe('CurrentRound');
    expect(cardOf(query.buildHome(buildSnapshot({ currentRound: 2 }), name('中村')))?.baseKind).toBe('CurrentRound');
    expect(cardOf(query.buildHome(buildSnapshot({ specs: finishedSpecs, currentRound: 2 }), name('a4')))?.baseKind).toBe('CurrentRound');
  });

  it('buildHome_withoutPin_navigationIsBaseWithPreviousNextAndNoBack', () => {
    const card = cardOf(query.buildHome(buildSnapshot({ currentRound: 2 }), name('中村')));
    expect(card?.navigation).toEqual({
      displayRound: 2,
      baseRound: 2,
      roundCount: 3,
      isBase: true,
      previous: { round: 1, pin: 1 },
      next: { round: 3, pin: 3 },
      back: null,
    });
  });

  it('buildHome_whenNotStartedAndFirstMatchIsRound2_baseIsRound2AndRound1IsReachable', () => {
    const card = cardOf(query.buildHome(buildSnapshot({ specs: absentSpecs, currentRound: 0 }), name('田中')));
    expect(card?.navigation.baseRound).toBe(2);
    expect(card?.navigation.previous).toEqual({ round: 1, pin: 1 });
    expect(card?.navigation.roundCount).toBe(4);
  });

  it('buildHome_atEndsOfSchedule_hasNoPreviousOrNext', () => {
    const first = cardOf(query.buildHome(buildSnapshot({ currentRound: 1 }), name('山田')));
    expect(first?.navigation.previous).toBeNull();
    const last = cardOf(query.buildHome(buildSnapshot({ currentRound: 3 }), name('山田')));
    expect(last?.navigation.next).toBeNull();
  });

  it('buildHome_withPinnedRound_showsPinnedRoundEntryWithBackToBase', () => {
    const snapshot = buildSnapshot({ currentRound: 2 });
    const card = cardOf(query.buildHome(snapshot, name('中村'), 3));
    expect(card?.entry.round.value).toBe(3);
    expect(card?.entry.kind).toBe('Match');
    expect(card?.navigation.isBase).toBe(false);
    expect(card?.navigation.back).toEqual({ round: 2, pin: null });
    expect(card?.entry).toEqual(new NextMatchFinder().scheduleOf(snapshot, name('中村'))[2]);
  });

  it('buildHome_withPinnedRoundThatIsRest_showsRestEntryOfThatRound', () => {
    const card = cardOf(query.buildHome(buildSnapshot({ currentRound: 1 }), name('中村'), 2));
    expect(card?.entry.round.value).toBe(2);
    expect(card?.entry.kind).toBe('Rest');
  });

  it('buildHome_withPinnedRoundEqualToBase_treatsAsBase', () => {
    const card = cardOf(query.buildHome(buildSnapshot({ currentRound: 2 }), name('中村'), 2));
    expect(card?.navigation.isBase).toBe(true);
    expect(card?.navigation.back).toBeNull();
  });

  it('buildHome_withPinnedRoundBeyondRange_clampsToEnds', () => {
    const snapshot = buildSnapshot({ currentRound: 2 });
    expect(cardOf(query.buildHome(snapshot, name('中村'), 99))?.entry.round.value).toBe(3);
    expect(cardOf(query.buildHome(snapshot, name('中村'), 0))?.entry.round.value).toBe(1);
  });

  it('buildHome_withPinnedRound_keepsUpcomingOfResultUnchanged', () => {
    const snapshot = buildSnapshot({ currentRound: 1 });
    const free = query.buildHome(snapshot, name('山田'));
    const pinned = query.buildHome(snapshot, name('山田'), 3);
    expect(pinned.selection.kind === 'Selected' && pinned.selection.result).toEqual(free.selection.kind === 'Selected' && free.selection.result);
  });

  it('buildHome_withPinnedRoundButNoSelectionOrNoName_hasNoCard', () => {
    expect(query.buildHome(buildSnapshot({ currentRound: 2 }), null, 3).selection).toEqual({ kind: 'NoSelection' });
    expect(cardOf(query.buildHome(buildSnapshot({ currentRound: 2 }), name('小林'), 3))).toBeNull();
    expect(cardOf(query.buildHome(buildSnapshot({ specs: null }), name('山田'), 3))).toBeNull();
  });

  it('buildHome_navigationBaseMatchesResultBaseForEveryNameAndRound', () => {
    for (const currentRound of [0, 1, 2, 3]) {
      const snapshot = buildSnapshot({ currentRound });
      for (const rosterName of SAMPLE_ROSTER_NAMES) {
        const view = query.buildHome(snapshot, name(rosterName));
        if (view.selection.kind !== 'Selected' || view.selection.roundCard === null) {
          continue;
        }
        expect(view.selection.roundCard.navigation.baseRound).toBe(view.selection.result.base?.round.value);
      }
    }
  });

  it('buildHome_entryEqualsScheduleEntryOfBaseRound', () => {
    const snapshot = buildSnapshot({ currentRound: 2 });
    const card = cardOf(query.buildHome(snapshot, name('中村')));
    expect(card?.entry).toEqual(new NextMatchFinder().scheduleOf(snapshot, name('中村'))[1]);
  });

  it('buildHome_withNameNotInTable_returnsNullRoundCard', () => {
    expect(cardOf(query.buildHome(buildSnapshot({ currentRound: 1 }), name('小林')))).toBeNull();
  });

  it('buildHome_withoutMatchTable_returnsNullRoundCard', () => {
    expect(cardOf(query.buildHome(buildSnapshot({ specs: null }), name('山田')))).toBeNull();
  });

  it('buildHome_withoutSelection_hasNoRoundCard', () => {
    expect(query.buildHome(buildSnapshot({ currentRound: 2 }), null).selection).toEqual({ kind: 'NoSelection' });
  });
});

describe('ViewerHomeQuery.settlePins', () => {
  const NONE: PinnedRounds = { home: null, round: null };

  it('settlePins_withRoundPinEqualToCurrentRound_clearsRoundPin', () => {
    expect(query.settlePins(buildSnapshot({ currentRound: 2 }), null, { home: null, round: 2 })).toEqual(NONE);
  });

  it('settlePins_withRoundPinOtherThanCurrentRound_keepsRoundPin', () => {
    const pinned: PinnedRounds = { home: null, round: 1 };
    expect(query.settlePins(buildSnapshot({ currentRound: 2 }), null, pinned)).toBe(pinned);
  });

  it('settlePins_withRoundPinBeyondLastRound_clampsToLastRound', () => {
    expect(query.settlePins(buildSnapshot({ currentRound: 2 }), null, { home: null, round: 99 })).toEqual({ home: null, round: 3 });
  });

  it('settlePins_withRoundPinBeyondLastRoundAndLastRoundCurrent_clearsRoundPin', () => {
    expect(query.settlePins(buildSnapshot({ currentRound: 3 }), null, { home: null, round: 99 })).toEqual(NONE);
  });

  it('settlePins_withNotStartedAndRoundPin1_clearsRoundPin', () => {
    expect(query.settlePins(buildSnapshot({ currentRound: 0 }), null, { home: null, round: 1 })).toEqual(NONE);
  });

  it('settlePins_withHomePinEqualToBase_clearsHomePin', () => {
    expect(query.settlePins(buildSnapshot({ currentRound: 2 }), name('中村'), { home: 2, round: null })).toEqual(NONE);
  });

  it('settlePins_withHomePinEqualToFirstMatchWhenNotStarted_clearsHomePin', () => {
    expect(query.settlePins(buildSnapshot({ currentRound: 0 }), name('中村'), { home: 1, round: null })).toEqual(NONE);
  });

  it('settlePins_withHomePinOtherThanBase_keepsSameObject', () => {
    const pinned: PinnedRounds = { home: 3, round: null };
    expect(query.settlePins(buildSnapshot({ currentRound: 2 }), name('中村'), pinned)).toBe(pinned);
  });

  it('settlePins_withHomePinBeyondRange_clampsToEnd', () => {
    expect(query.settlePins(buildSnapshot({ currentRound: 2 }), name('中村'), { home: 99, round: null })).toEqual({ home: 3, round: null });
  });

  it('settlePins_withHomePinBeyondRangeAndLastRoundBase_clearsHomePin', () => {
    expect(query.settlePins(buildSnapshot({ currentRound: 3 }), name('中村'), { home: 99, round: null })).toEqual(NONE);
  });

  it('settlePins_withNameNotInTable_clearsHomePin', () => {
    expect(query.settlePins(buildSnapshot({ currentRound: 2 }), name('小林'), { home: 3, round: null })).toEqual(NONE);
  });

  it('settlePins_whenBaseOfHomeCatchesUpWithPin_followsAgain', () => {
    const kept = query.settlePins(buildSnapshot({ currentRound: 1 }), name('中村'), { home: 3, round: null });
    expect(kept.home).toBe(3);
    expect(query.settlePins(buildSnapshot({ currentRound: 3 }), name('中村'), kept).home).toBeNull();
  });

  it('settlePins_withHomePinAndRoundPin_settlesEachIndependently', () => {
    expect(query.settlePins(buildSnapshot({ currentRound: 2 }), name('中村'), { home: 3, round: 1 })).toEqual({ home: 3, round: 1 });
    expect(query.settlePins(buildSnapshot({ currentRound: 2 }), name('中村'), { home: 2, round: 1 })).toEqual({ home: null, round: 1 });
    expect(query.settlePins(buildSnapshot({ currentRound: 2 }), name('中村'), { home: 3, round: 2 })).toEqual({ home: 3, round: null });
  });

  it('settlePins_withoutSelectionAndWithHomePin_clearsHomePin', () => {
    expect(query.settlePins(buildSnapshot({ currentRound: 2 }), null, { home: 3, round: null })).toEqual(NONE);
  });

  it('settlePins_withoutMatchTable_clearsBothPins', () => {
    expect(query.settlePins(buildSnapshot({ specs: null }), name('山田'), { home: 2, round: 2 })).toEqual(NONE);
  });

  it('settlePins_withNoPins_returnsSameObject', () => {
    expect(query.settlePins(buildSnapshot({ currentRound: 2 }), name('山田'), NO_PINNED_ROUNDS)).toBe(NO_PINNED_ROUNDS);
  });

  it('settlePins_whenBaseCatchesUpWithPinnedRound_followsAgain', () => {
    const before = buildSnapshot({ currentRound: 1 });
    const kept = query.settlePins(before, null, { home: null, round: 2 });
    expect(kept.round).toBe(2);
    const after = buildSnapshot({ currentRound: 2 });
    expect(query.settlePins(after, null, kept).round).toBeNull();
  });

  it('settlePins_forEveryPinAndCurrentRound_agreesWithBuildRoundBase', () => {
    for (const currentRound of [0, 1, 2, 3]) {
      const snapshot = buildSnapshot({ currentRound });
      for (const pin of [1, 2, 3, 99]) {
        const settled = query.settlePins(snapshot, name('中村'), { home: pin, round: pin });
        expect(settled.round === null).toBe(query.buildRound(snapshot, pin).navigation?.isBase);
        const view = query.buildHome(snapshot, name('中村'), pin);
        const card = view.selection.kind === 'Selected' ? view.selection.roundCard : null;
        expect(settled.home === null).toBe(card?.navigation.isBase);
      }
    }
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
      expect(view.selection.result.upcoming.map((entry) => `${entry.round.value}:${entry.kind}`)).toEqual(['4:Absent']);
    }
  });

  it('buildHome_withAbsentPlayerSelected_returnsSameResultAsFinder', () => {
    const snapshot = snapshotWith([['田中', 3]]);
    const view = query.buildHome(snapshot, name('田中'));
    expect(view.selection.kind === 'Selected' && view.selection.result).toEqual(new NextMatchFinder().find(snapshot, name('田中')));
  });

  it('buildHome_withoutAbsentRecord_returnsRestRounds', () => {
    const view = query.buildHome(snapshotWith([]), name('田中'));
    expect(view.selection.kind === 'Selected' && view.selection.result.upcoming.map((entry) => entry.kind)).toEqual(['Rest']);
  });
});
