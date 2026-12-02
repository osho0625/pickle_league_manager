import { describe, expect, it } from 'vitest';
import { EventSnapshot } from '@/domain/event/event-snapshot';
import type { ParticipantRound } from '@/domain/query/participant-round';
import { NextMatchFinder } from '@/domain/query/next-match-finder';
import {
  buildEvent,
  buildMatchTable,
  buildSnapshot,
  name,
  ref,
  sampleRoster,
  type MatchSpec,
} from '../../support/domain-builders';
import { CurrentRound } from '@/domain/schedule/current-round';

const finder = new NextMatchFinder();

/** `Match` 型の予定から、確認しやすい形（ラウンド・時刻・コート・パートナー・相手）に変換する。 */
function describeMatch(entry: ParticipantRound | null): unknown {
  if (entry === null) {
    return null;
  }
  if (entry.kind === 'Rest') {
    return { round: entry.round.value, start: entry.startTime.format(), kind: 'Rest' };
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
    expect(result).toEqual({ status: 'NotInTable', current: null, next: null, upcoming: [] });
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

  it('find_withNotStarted_listsAllRoundsIncludingRest', () => {
    expect(result.upcoming.map((entry) => `${entry.round.value}:${entry.kind}`)).toEqual(['1:Match', '2:Rest', '3:Match']);
  });

  it('find_withNotStartedAndPlayerStartingLater_nextIsFirstPlayedRound', () => {
    const specs: readonly MatchSpec[] = [
      [1, 'A', ['a1', 'a2'], ['a3', 'a4']],
      [2, 'A', ['b1', 'b2'], ['b3', 'b4']],
      [3, 'A', ['b1', 'a1'], ['c1', 'c2']],
    ];
    const result2 = finder.find(buildSnapshot({ specs }), name('b3'));
    expect(describeMatch(result2.next)).toMatchObject({ round: 2, start: '19:33', court: 'A' });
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
    expect(result.upcoming).toHaveLength(3);
  });

  it('find_withPlayerOnSecondPairSide_returnsOwnPartnerAndOpposingPair', () => {
    const result = finder.find(buildSnapshot({ currentRound: 1 }), name('高橋'));
    expect(describeMatch(result.current)).toMatchObject({ partner: '鈴木', opponents: ['山田', '佐藤'] });
  });

  it('find_withPlayerInLastRound_hasNoNextAndOneUpcoming', () => {
    const result = finder.find(buildSnapshot({ currentRound: 3 }), name('山田'));
    expect(result.status).toBe('Playing');
    expect(result.next).toBeNull();
    expect(result.upcoming.map((entry) => entry.round.value)).toEqual([3]);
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
    expect(result.upcoming.map((entry) => `${entry.round.value}:${entry.kind}`)).toEqual(['2:Rest', '3:Match']);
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
    expect(result.upcoming).toHaveLength(1);
  });

  it('find_withPlayerWhoseOpenSlotWasMadeOpenAfterwards_isRestingThatRound', () => {
    const table = buildMatchTable().openSlot(ref(2, 'A', 0));
    const snapshot = EventSnapshot.of(buildEvent({ roster: sampleRoster(), currentRound: CurrentRound.of(2, 3) }), table);
    const result = finder.find(snapshot, name('山田'));
    expect(result.status).toBe('Resting');
    expect(describeMatch(result.next)).toMatchObject({ round: 3 });
  });
});
