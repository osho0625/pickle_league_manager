import { describe, expect, it } from 'vitest';
import { EventSnapshot } from '@/domain/event/event-snapshot';
import type { ParticipantRound } from '@/domain/query/participant-round';
import { NextMatchFinder } from '@/domain/query/next-match-finder';
import {
  buildEvent,
  buildMatchTable,
  buildRoster,
  buildSnapshot,
  name,
  ref,
  SAMPLE_ROSTER_NAMES,
  sampleRoster,
  type AbsentSpec,
  type MatchSpec,
} from '../../support/domain-builders';
import { CurrentRound } from '@/domain/schedule/current-round';

const finder = new NextMatchFinder();

/** `Match` 型の予定から、確認しやすい形（ラウンド・時刻・コート・パートナー・相手）に変換する。 */
function describeMatch(entry: ParticipantRound | null): unknown {
  if (entry === null) {
    return null;
  }
  if (entry.kind !== 'Match') {
    return { round: entry.round.value, start: entry.startTime.format(), kind: entry.kind };
  }
  return {
    round: entry.round.value,
    start: entry.startTime.format(),
    kind: 'Match',
    court: entry.court.letter,
    partner: entry.partner.name()?.value ?? 'OPEN',
    opponents: entry.opponents.map((slot) => slot.name()?.value ?? 'OPEN'),
  };
}

describe('NextMatchFinder.find: NotInTable', () => {
  it('find_withNameOnlyInRoster_returnsNotInTable', () => {
    const result = finder.find(buildSnapshot({ currentRound: 1 }), name('小林'));
    expect(result).toEqual({ status: 'NotInTable', current: null, next: null, base: null, upcoming: [] });
  });

  it('find_withNameNotInRosterNorTable_returnsNotInTable', () => {
    expect(finder.find(buildSnapshot(), name('見知らぬ人')).status).toBe('NotInTable');
  });

  it('find_withoutMatchTable_returnsNotInTable', () => {
    expect(finder.find(buildSnapshot({ specs: null }), name('山田')).status).toBe('NotInTable');
  });
});

describe('NextMatchFinder.find: Waiting (before start)', () => {
  const result = finder.find(buildSnapshot({ currentRound: 0 }), name('中村'));

  it('find_withNotStarted_returnsWaitingWithFirstMatchAsNext', () => {
    expect(result.status).toBe('Waiting');
    expect(result.current).toBeNull();
    expect(describeMatch(result.next)).toEqual({
      round: 1, start: '19:25', kind: 'Match', court: 'B', partner: '渡辺', opponents: ['田中', '伊藤'],
    });
  });

  it('find_withNotStarted_baseIsFirstMatchAndUpcomingExcludesBase', () => {
    expect(describeMatch(result.base)).toEqual(describeMatch(result.next));
    expect(result.upcoming.map((entry) => `${entry.round.value}:${entry.kind}`)).toEqual(['2:Rest', '3:Match']);
  });

  it('find_withNotStartedAndPlayerStartingLater_nextIsFirstPlayedRound', () => {
    const specs: readonly MatchSpec[] = [
      [1, 'A', ['a1', 'a2'], ['a3', 'a4']],
      [2, 'A', ['b1', 'b2'], ['b3', 'b4']],
      [3, 'A', ['b1', 'a1'], ['c1', 'c2']],
    ];
    const result2 = finder.find(buildSnapshot({ specs }), name('b3'));
    expect(describeMatch(result2.next)).toMatchObject({ round: 2, start: '19:33', court: 'A' });
    expect(describeMatch(result2.base)).toMatchObject({ round: 2, kind: 'Match' });
    expect(result2.upcoming.map((entry) => entry.round.value)).toEqual([3]);
  });

  it('find_withNotStartedAndFirstMatchIsLastRound_returnsEmptyUpcoming', () => {
    const specs: readonly MatchSpec[] = [
      [1, 'A', ['a1', 'a2'], ['a3', 'a4']],
      [2, 'A', ['a1', 'a2'], ['a3', 'a4']],
      [3, 'A', ['b1', 'b2'], ['a1', 'a2']],
    ];
    const result3 = finder.find(buildSnapshot({ specs }), name('b1'));
    expect(result3.base?.round.value).toBe(3);
    expect(result3.upcoming).toEqual([]);
  });
});

describe('NextMatchFinder.find: Playing', () => {
  it('find_withPlayerInCurrentRound_returnsPlayingWithCurrentAndNext', () => {
    const result = finder.find(buildSnapshot({ currentRound: 1 }), name('山田'));
    expect(result.status).toBe('Playing');
    expect(describeMatch(result.current)).toEqual({
      round: 1, start: '19:25', kind: 'Match', court: 'A', partner: '佐藤', opponents: ['鈴木', '高橋'],
    });
    expect(describeMatch(result.next)).toEqual({
      round: 2, start: '19:33', kind: 'Match', court: 'A', partner: '鈴木', opponents: ['田中', '渡辺'],
    });
    expect(describeMatch(result.base)).toEqual(describeMatch(result.current));
    expect(result.upcoming.map((entry) => entry.round.value)).toEqual([2, 3]);
  });

  it('find_withPlayerOnSecondPairSide_returnsOwnPartnerAndOpposingPair', () => {
    const result = finder.find(buildSnapshot({ currentRound: 1 }), name('高橋'));
    expect(describeMatch(result.current)).toMatchObject({ partner: '鈴木', opponents: ['山田', '佐藤'] });
  });

  it('find_withPlayerInLastRound_hasNoNextAndEmptyUpcoming', () => {
    const result = finder.find(buildSnapshot({ currentRound: 3 }), name('山田'));
    expect(result.status).toBe('Playing');
    expect(result.next).toBeNull();
    expect(result.base?.round.value).toBe(3);
    expect(result.upcoming).toEqual([]);
  });

  it('find_withOpenPartner_returnsOpenSlotAsPartner', () => {
    const result = finder.find(buildSnapshot({ currentRound: 2 }), name('伊藤'));
    expect(result.status).toBe('Playing');
    expect(describeMatch(result.current)).toMatchObject({ court: 'B', partner: 'OPEN', opponents: ['佐藤', '高橋'] });
  });

  it('find_withOpenOpponent_returnsOpenSlotInOpponents', () => {
    const result = finder.find(buildSnapshot({ currentRound: 2 }), name('高橋'));
    expect(describeMatch(result.current)).toMatchObject({ partner: '佐藤', opponents: ['伊藤', 'OPEN'] });
  });

  it('find_withRestPlayerAssignedToOpen_treatsPlayerAsPlayingThatRound', () => {
    const table = buildMatchTable().assignRestPlayer(ref(2, 'B', 3), name('小林'), sampleRoster());
    const snapshot = EventSnapshot.of(buildEvent({ roster: sampleRoster(), currentRound: CurrentRound.of(2, 3) }), table);
    const result = finder.find(snapshot, name('小林'));
    expect(result.status).toBe('Playing');
    expect(describeMatch(result.current)).toMatchObject({ round: 2, court: 'B', partner: '伊藤', opponents: ['佐藤', '高橋'] });
  });
});

describe('NextMatchFinder.find: Resting and Finished', () => {
  it('find_withRestInCurrentRoundAndLaterMatch_returnsRestingWithNext', () => {
    const result = finder.find(buildSnapshot({ currentRound: 2 }), name('中村'));
    expect(result.status).toBe('Resting');
    expect(describeMatch(result.current)).toEqual({ round: 2, start: '19:33', kind: 'Rest' });
    expect(describeMatch(result.next)).toEqual({
      round: 3, start: '19:41', kind: 'Match', court: 'A', partner: '佐藤', opponents: ['山田', '伊藤'],
    });
    expect(describeMatch(result.base)).toEqual({ round: 2, start: '19:33', kind: 'Rest' });
    expect(result.upcoming.map((entry) => `${entry.round.value}:${entry.kind}`)).toEqual(['3:Match']);
  });

  it('find_withNoMatchAfterCurrentRound_returnsFinished', () => {
    const specs: readonly MatchSpec[] = [
      [1, 'A', ['a1', 'a2'], ['a3', 'a4']],
      [2, 'A', ['a1', 'b1'], ['b2', 'b3']],
    ];
    const result = finder.find(buildSnapshot({ specs, currentRound: 2 }), name('a4'));
    expect(result.status).toBe('Finished');
    expect(describeMatch(result.current)).toEqual({ round: 2, start: '19:33', kind: 'Rest' });
    expect(result.next).toBeNull();
    expect(result.base?.round.value).toBe(2);
    expect(result.upcoming).toEqual([]);
  });

  it('find_withPlayerWhoseOpenSlotWasMadeOpenAfterwards_isRestingThatRound', () => {
    const table = buildMatchTable().openSlot(ref(2, 'A', 0));
    const snapshot = EventSnapshot.of(buildEvent({ roster: sampleRoster(), currentRound: CurrentRound.of(2, 3) }), table);
    const result = finder.find(snapshot, name('山田'));
    expect(result.status).toBe('Resting');
    expect(describeMatch(result.next)).toMatchObject({ round: 3 });
  });
});

/** 4ラウンドの試合表。田中は R2 だけ出場（R1 は休憩）、佐藤は R1・R3・R4 に出場する。 */
const ABSENCE_SPECS: readonly MatchSpec[] = [
  [1, 'A', ['山田', '佐藤'], ['鈴木', '高橋']],
  [2, 'A', ['山田', '鈴木'], ['田中', '高橋']],
  [3, 'A', ['山田', '鈴木'], ['佐藤', '高橋']],
  [4, 'A', ['山田', '鈴木'], ['佐藤', '高橋']],
];

/** 名簿（標準の9名）に欠席者を加えたスナップショット。 */
function absenceSnapshot(currentRound: number, absent: readonly AbsentSpec[]): EventSnapshot {
  return buildSnapshot({ specs: ABSENCE_SPECS, currentRound, roster: buildRoster(SAMPLE_ROSTER_NAMES, absent) });
}

const kindsOf = (rounds: readonly ParticipantRound[]): string[] => rounds.map((entry) => `${entry.round.value}:${entry.kind}`);

describe('NextMatchFinder.find: 欠席者（欠席開始以降は「欠席」。「休憩」にしない）', () => {
  it('find_withAbsentFromRound3AndCurrentRound3_returnsFinishedWithAbsentUpcoming', () => {
    const result = finder.find(absenceSnapshot(3, [['田中', 3]]), name('田中'));
    expect(result.status).toBe('Finished');
    expect(describeMatch(result.current)).toEqual({ round: 3, start: '19:41', kind: 'Absent' });
    expect(result.next).toBeNull();
    expect(describeMatch(result.base)).toEqual({ round: 3, start: '19:41', kind: 'Absent' });
    expect(kindsOf(result.upcoming)).toEqual(['4:Absent']);
  });

  it('find_withAbsentFromRound3AndCurrentRound2_returnsPlayingWithoutNextAndAbsentUpcoming', () => {
    const result = finder.find(absenceSnapshot(2, [['田中', 3]]), name('田中'));
    expect(result.status).toBe('Playing');
    expect(result.next).toBeNull();
    expect(kindsOf(result.upcoming)).toEqual(['3:Absent', '4:Absent']);
  });

  it('find_withAbsentFromRound3AndNotStarted_returnsWaitingWithEarlierMatchAsNext', () => {
    const result = finder.find(absenceSnapshot(0, [['田中', 3]]), name('田中'));
    expect(result.status).toBe('Waiting');
    expect(describeMatch(result.next)).toMatchObject({ round: 2, kind: 'Match', court: 'A' });
    expect(result.base?.round.value).toBe(2);
    expect(kindsOf(result.upcoming)).toEqual(['3:Absent', '4:Absent']);
  });

  it('find_withAbsentFromRound4_keepsRound3AsRestAndMakesRound4Absent', () => {
    const result = finder.find(absenceSnapshot(0, [['田中', 4]]), name('田中'));
    expect(kindsOf(result.upcoming)).toEqual(['3:Rest', '4:Absent']);
  });

  it('find_withAbsentFromRound1AndNameNotInTable_returnsNotInTable', () => {
    const result = finder.find(absenceSnapshot(2, [['中村', 1]]), name('中村'));
    expect(result).toEqual({ status: 'NotInTable', current: null, next: null, base: null, upcoming: [] });
  });

  it('find_withAbsentRecordButPlayingEveryRound_returnsMatchEveryRound', () => {
    const result = finder.find(absenceSnapshot(0, [['山田', 1]]), name('山田'));
    expect(kindsOf(result.upcoming)).toEqual(['2:Match', '3:Match', '4:Match']);
  });

  it('find_withAbsentPlayerAssignedToLaterRounds_returnsRestingWithAbsentCurrentAndLaterNext', () => {
    const result = finder.find(absenceSnapshot(2, [['佐藤', 2]]), name('佐藤'));
    expect(result.status).toBe('Resting');
    expect(describeMatch(result.current)).toEqual({ round: 2, start: '19:33', kind: 'Absent' });
    expect(describeMatch(result.next)).toMatchObject({ round: 3, kind: 'Match' });
    expect(kindsOf(result.upcoming)).toEqual(['3:Match', '4:Match']);
  });

  it('find_withoutAbsentRecord_returnsRestNotAbsent', () => {
    const result = finder.find(absenceSnapshot(0, []), name('田中'));
    expect(kindsOf(result.upcoming)).toEqual(['3:Rest', '4:Rest']);
  });

  it('find_withAnotherPlayerAbsent_keepsThisPlayersRestAsRest', () => {
    const result = finder.find(absenceSnapshot(0, [['佐藤', 2]]), name('田中'));
    expect(kindsOf(result.upcoming)).toEqual(['3:Rest', '4:Rest']);
  });
});

describe('NextMatchFinder.scheduleOf: 全ラウンドの予定', () => {
  it('scheduleOf_withPlayerInStandardTable_returnsOneEntryPerRoundInOrder', () => {
    const schedule = finder.scheduleOf(buildSnapshot({ currentRound: 2 }), name('中村'));
    expect(kindsOf(schedule)).toEqual(['1:Match', '2:Rest', '3:Match']);
    expect(schedule.map((entry) => entry.round.value)).toEqual([1, 2, 3]);
    expect(describeMatch(schedule[0] ?? null)).toEqual({
      round: 1, start: '19:25', kind: 'Match', court: 'B', partner: '渡辺', opponents: ['田中', '伊藤'],
    });
  });

  it('scheduleOf_withNameOnlyInRoster_returnsEmpty', () => {
    expect(finder.scheduleOf(buildSnapshot({ currentRound: 1 }), name('小林'))).toEqual([]);
  });

  it('scheduleOf_withUnknownName_returnsEmpty', () => {
    expect(finder.scheduleOf(buildSnapshot(), name('見知らぬ三人'))).toEqual([]);
  });

  it('scheduleOf_withoutMatchTable_returnsEmpty', () => {
    expect(finder.scheduleOf(buildSnapshot({ specs: null }), name('山田'))).toEqual([]);
  });

  it('scheduleOf_withAbsentFromRound3_returnsRestBeforeAndAbsentFromThen', () => {
    const schedule = finder.scheduleOf(absenceSnapshot(0, [['田中', 3]]), name('田中'));
    expect(kindsOf(schedule)).toEqual(['1:Rest', '2:Match', '3:Absent', '4:Absent']);
  });

  it('scheduleOf_withAbsentFromRound4_keepsRound3AsRest', () => {
    const schedule = finder.scheduleOf(absenceSnapshot(0, [['田中', 4]]), name('田中'));
    expect(kindsOf(schedule)).toEqual(['1:Rest', '2:Match', '3:Rest', '4:Absent']);
  });

  it('scheduleOf_withRestPlayerAssignedToOpen_returnsMatchForThatRound', () => {
    const table = buildMatchTable().assignRestPlayer(ref(2, 'B', 3), name('小林'), sampleRoster());
    const snapshot = EventSnapshot.of(buildEvent({ roster: sampleRoster(), currentRound: CurrentRound.of(2, 3) }), table);
    const schedule = finder.scheduleOf(snapshot, name('小林'));
    expect(schedule[1]?.kind).toBe('Match');
    expect(schedule).toHaveLength(3);
  });

  it('scheduleOf_forEveryNameAndCurrentRound_matchesUpcomingOfFind', () => {
    for (const currentRound of [0, 1, 2, 3]) {
      const snapshot = buildSnapshot({ currentRound });
      for (const rosterName of SAMPLE_ROSTER_NAMES) {
        const found = finder.find(snapshot, name(rosterName));
        const schedule = finder.scheduleOf(snapshot, name(rosterName));
        if (found.status === 'NotInTable') {
          expect(schedule).toEqual([]);
        } else {
          const baseRound = found.base?.round.value ?? 0;
          expect(baseRound).toBeGreaterThanOrEqual(1);
          expect(schedule.slice(baseRound).map((entry) => describeMatch(entry))).toEqual(
            found.upcoming.map((entry) => describeMatch(entry)),
          );
          expect(found.upcoming.every((entry) => entry.round.value > baseRound)).toBe(true);
        }
      }
    }
  });
});
