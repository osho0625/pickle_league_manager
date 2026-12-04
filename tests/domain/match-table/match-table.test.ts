import { describe, expect, it } from 'vitest';
import {
  DomainValidationError,
  NotRestPlayerError,
  SlotNotFoundError,
  SlotNotOpenError,
} from '@/domain/errors/domain-errors';
import { Roster } from '@/domain/event/roster';
import { MatchTable } from '@/domain/match-table/match-table';
import { RoundNumber } from '@/domain/schedule/round-number';
import { EVENT_ID, buildMatch, buildMatchTable, buildRoster, name, ref, sampleRoster } from '../../support/domain-builders';

const round = (n: number): RoundNumber => RoundNumber.of(n);
const values = (names: readonly { value: string }[]): string[] => names.map((n) => n.value);

describe('MatchTable.create', () => {
  it('create_withUnorderedMatches_sortsByRoundThenCourt', () => {
    const table = MatchTable.create(EVENT_ID, [
      buildMatch([2, 'B', ['a1', 'a2'], ['a3', 'a4']]),
      buildMatch([1, 'B', ['b1', 'b2'], ['b3', 'b4']]),
      buildMatch([2, 'A', ['c1', 'c2'], ['c3', 'c4']]),
      buildMatch([1, 'A', ['d1', 'd2'], ['d3', 'd4']]),
    ]);
    expect(table.matches.map((m) => `${m.round.value}${m.court.letter}`)).toEqual(['1A', '1B', '2A', '2B']);
    expect(table.eventId).toBe(EVENT_ID);
  });

  it('create_withNoMatches_throwsRequired', () => {
    expect(() => MatchTable.create(EVENT_ID, [])).toThrow(
      expect.objectContaining({ issues: [{ field: 'matches', code: 'REQUIRED' }] }),
    );
  });

  it('create_withMissingMiddleRound_throwsWithMissingRound', () => {
    const matches = [buildMatch([1, 'A', ['a', 'b'], ['c', 'd']]), buildMatch([3, 'A', ['a', 'b'], ['c', 'd']])];
    expect(() => MatchTable.create(EVENT_ID, matches)).toThrow(
      expect.objectContaining({ issues: [{ field: 'matches', code: 'OUT_OF_RANGE', params: { missingRound: 2 } }] }),
    );
  });

  it('create_withRoundsNotStartingAtOne_throwsDomainValidationError', () => {
    expect(() => MatchTable.create(EVENT_ID, [buildMatch([2, 'A', ['a', 'b'], ['c', 'd']])])).toThrow(DomainValidationError);
  });

  it('create_withSameCourtTwiceInRound_throwsDuplicate', () => {
    const matches = [buildMatch([1, 'A', ['a', 'b'], ['c', 'd']]), buildMatch([1, 'A', ['e', 'f'], ['g', 'h']])];
    expect(() => MatchTable.create(EVENT_ID, matches)).toThrow(
      expect.objectContaining({ issues: [{ field: 'matches', code: 'DUPLICATE', params: { round: 1, court: 'A' } }] }),
    );
  });

  it('create_withSameCourtInDifferentRounds_succeeds', () => {
    expect(buildMatchTable([[1, 'A', ['a', 'b'], ['c', 'd']], [2, 'A', ['a', 'b'], ['c', 'd']]]).roundCount()).toBe(2);
  });

  it('create_withThirtyRounds_succeedsAndThirtyOneIsRejectedByRoundNumber', () => {
    const specs = Array.from({ length: 30 }, (_, i) => [i + 1, 'A', ['a', 'b'], ['c', 'd']] as const);
    expect(buildMatchTable(specs).roundCount()).toBe(30);
    expect(() => RoundNumber.of(31)).toThrow(DomainValidationError);
  });
});

describe('MatchTable.roundCount / matchesOf / highestUsedCourt', () => {
  const table = buildMatchTable();

  it('roundCount_withSampleTable_returnsThree', () => {
    expect(table.roundCount()).toBe(3);
  });

  it('matchesOf_withRound2_returnsMatchesInCourtOrder', () => {
    expect(table.matchesOf(round(2)).map((m) => m.court.letter)).toEqual(['A', 'B']);
  });

  it('matchesOf_withRoundWithoutMatches_returnsEmpty', () => {
    expect(table.matchesOf(round(4))).toEqual([]);
  });

  it('highestUsedCourt_withCourtsAAndB_returnsB', () => {
    expect(table.highestUsedCourt()?.letter).toBe('B');
  });

  it('highestUsedCourt_withOnlyCourtC_returnsC', () => {
    expect(buildMatchTable([[1, 'C', ['a', 'b'], ['c', 'd']]]).highestUsedCourt()?.letter).toBe('C');
  });
});

describe('MatchTable.participantsOf / restPlayersOf / appears', () => {
  const table = buildMatchTable();
  const roster = sampleRoster();

  it('participantsOf_withRound1_returnsEightNames', () => {
    expect(values(table.participantsOf(round(1)))).toEqual(['山田', '佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '中村']);
  });

  it('participantsOf_withOpenSlotInRound2_excludesOpen', () => {
    expect(table.participantsOf(round(2))).toHaveLength(7);
  });

  it('restPlayersOf_withRound1_returnsRosterMembersNotPlayingInRosterOrder', () => {
    expect(values(table.restPlayersOf(round(1), roster))).toEqual(['小林']);
  });

  it('restPlayersOf_withRound2_includesPlayersWhoAreOutThatRound', () => {
    expect(values(table.restPlayersOf(round(2), roster))).toEqual(['中村', '小林']);
  });

  it('restPlayersOf_withEmptyRoster_returnsEmpty', () => {
    expect(table.restPlayersOf(round(1), Roster.EMPTY)).toEqual([]);
  });

  it('restPlayersOf_afterAssigningRestPlayerToOpen_excludesAssignedPlayer', () => {
    const assigned = table.assignRestPlayer(ref(2, 'B', 3), name('小林'), roster);
    expect(values(assigned.restPlayersOf(round(2), roster))).toEqual(['中村']);
  });

  it('appears_withPlayerInTableAndPlayerOnlyInRoster_returnsTrueAndFalse', () => {
    expect(table.appears(name('山田'))).toBe(true);
    expect(table.appears(name('小林'))).toBe(false);
  });

  it('appears_withPlayerOnlyInOpenAssignedSlot_returnsTrue', () => {
    expect(table.assignRestPlayer(ref(2, 'B', 3), name('小林'), roster).appears(name('小林'))).toBe(true);
  });
});

describe('MatchTable.slotAt', () => {
  const table = buildMatchTable();

  it('slotAt_withNamedSlot_returnsSlotWithName', () => {
    expect(table.slotAt(ref(1, 'A', 0)).name()?.value).toBe('山田');
    expect(table.slotAt(ref(3, 'B', 2)).name()?.value).toBe('高橋');
  });

  it('slotAt_withOpenSlot_returnsOpen', () => {
    expect(table.slotAt(ref(2, 'B', 3)).isOpen()).toBe(true);
  });

  it('slotAt_withMissingRound_throwsSlotNotFoundWithRef', () => {
    const missing = ref(4, 'A', 0);
    expect(() => table.slotAt(missing)).toThrow(SlotNotFoundError);
    expect(() => table.slotAt(missing)).toThrow(expect.objectContaining({ ref: missing }));
  });

  it('slotAt_withUnusedCourt_throwsSlotNotFound', () => {
    expect(() => table.slotAt(ref(1, 'C', 0))).toThrow(SlotNotFoundError);
  });
});

describe('MatchTable.renameSlot', () => {
  const table = buildMatchTable();

  it('renameSlot_withNamedSlot_changesOnlyThatSlot', () => {
    const renamed = table.renameSlot(ref(1, 'A', 1), name('小林'));
    expect(renamed.slotAt(ref(1, 'A', 1)).name()?.value).toBe('小林');
    expect(renamed.slotAt(ref(1, 'A', 0)).name()?.value).toBe('山田');
    expect(renamed.slotAt(ref(1, 'B', 1)).name()?.value).toBe('伊藤');
  });

  it('renameSlot_withOpenSlot_setsName', () => {
    expect(table.renameSlot(ref(2, 'B', 3), name('小林')).slotAt(ref(2, 'B', 3)).name()?.value).toBe('小林');
  });

  it('renameSlot_withNameNotInRoster_isNotRejected', () => {
    expect(() => table.renameSlot(ref(1, 'A', 0), name('名簿に無い人'))).not.toThrow();
  });

  it('renameSlot_withDuplicateNameInRound_isNotRejected', () => {
    const renamed = table.renameSlot(ref(1, 'A', 1), name('山田'));
    expect(values(renamed.participantsOf(round(1)))).toContain('山田');
  });

  it('renameSlot_always_doesNotMutateOriginalAndKeepsOrder', () => {
    const renamed = table.renameSlot(ref(1, 'A', 0), name('小林'));
    expect(table.slotAt(ref(1, 'A', 0)).name()?.value).toBe('山田');
    expect(renamed.matches.map((m) => `${m.round.value}${m.court.letter}`)).toEqual(['1A', '1B', '2A', '2B', '3A', '3B']);
  });

  it('renameSlot_withMissingSlot_throwsSlotNotFound', () => {
    expect(() => table.renameSlot(ref(9, 'A', 0), name('小林'))).toThrow(SlotNotFoundError);
  });
});

describe('MatchTable.openSlot', () => {
  const table = buildMatchTable();

  it('openSlot_withNamedSlot_makesSlotOpenAndKeepsOthers', () => {
    const opened = table.openSlot(ref(1, 'A', 0));
    expect(opened.slotAt(ref(1, 'A', 0)).isOpen()).toBe(true);
    expect(opened.slotAt(ref(1, 'A', 1)).name()?.value).toBe('佐藤');
  });

  it('openSlot_withAlreadyOpenSlot_returnsSameContent', () => {
    const again = table.openSlot(ref(2, 'B', 3));
    expect(again.slotAt(ref(2, 'B', 3)).isOpen()).toBe(true);
    expect(again.matches).toHaveLength(table.matches.length);
  });

  it('openSlot_withMissingSlot_throwsSlotNotFound', () => {
    expect(() => table.openSlot(ref(1, 'F', 0))).toThrow(SlotNotFoundError);
  });

  it('openSlot_thenRestPlayersOf_addsOpenedPlayerToRest', () => {
    const roster = sampleRoster();
    const opened = table.openSlot(ref(1, 'A', 0));
    expect(values(opened.restPlayersOf(round(1), roster))).toEqual(['山田', '小林']);
  });
});

describe('MatchTable.assignRestPlayer', () => {
  const table = buildMatchTable();
  const roster = sampleRoster();

  it('assignRestPlayer_withRestPlayerOnOpenSlot_setsName', () => {
    const assigned = table.assignRestPlayer(ref(2, 'B', 3), name('中村'), roster);
    expect(assigned.slotAt(ref(2, 'B', 3)).name()?.value).toBe('中村');
  });

  it('assignRestPlayer_withNamedSlot_throwsSlotNotOpen', () => {
    const target = ref(2, 'B', 0);
    expect(() => table.assignRestPlayer(target, name('小林'), roster)).toThrow(SlotNotOpenError);
    expect(() => table.assignRestPlayer(target, name('小林'), roster)).toThrow(expect.objectContaining({ ref: target }));
  });

  it('assignRestPlayer_withPlayerAlreadyPlayingThatRound_throwsNotRestPlayer', () => {
    expect(() => table.assignRestPlayer(ref(2, 'B', 3), name('山田'), roster)).toThrow(NotRestPlayerError);
    expect(() => table.assignRestPlayer(ref(2, 'B', 3), name('山田'), roster)).toThrow(
      expect.objectContaining({ playerName: name('山田') }),
    );
  });

  it('assignRestPlayer_withNameNotInRoster_throwsNotRestPlayer', () => {
    expect(() => table.assignRestPlayer(ref(2, 'B', 3), name('名簿に無い人'), roster)).toThrow(NotRestPlayerError);
  });

  it('assignRestPlayer_withEmptyRoster_throwsNotRestPlayer', () => {
    expect(() => table.assignRestPlayer(ref(2, 'B', 3), name('中村'), Roster.EMPTY)).toThrow(NotRestPlayerError);
  });

  it('assignRestPlayer_withMissingSlot_throwsSlotNotFoundBeforeOtherChecks', () => {
    expect(() => table.assignRestPlayer(ref(9, 'A', 0), name('中村'), roster)).toThrow(SlotNotFoundError);
  });

  it('assignRestPlayer_whenPlayerRestsOnlyInOtherRound_stillRejects', () => {
    // 中村はR2では休憩だがR3では出場している。R3のOPENを作っても休憩者ではない。
    const opened = table.openSlot(ref(3, 'B', 0));
    expect(() => opened.assignRestPlayer(ref(3, 'B', 0), name('中村'), roster)).toThrow(NotRestPlayerError);
  });
});

describe('MatchTable: 欠席者の扱い', () => {
  const table = buildMatchTable();
  // 小林は R2 から欠席。R1 では休憩者、R2 以降は休憩者に含まれない。
  const roster = buildRoster(['山田', '佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '中村', '小林'], [['小林', 2]]);

  it('restPlayersOf_withAbsentPlayerBeforeStartRound_includesAbsentPlayer', () => {
    expect(values(table.restPlayersOf(round(1), roster))).toEqual(['小林']);
  });

  it('restPlayersOf_withAbsentPlayerAtStartRound_excludesAbsentPlayer', () => {
    expect(values(table.restPlayersOf(round(2), roster))).toEqual(['中村']);
  });

  it('restPlayersOf_withAbsentPlayerAfterStartRound_excludesAbsentPlayer', () => {
    expect(values(table.restPlayersOf(round(3), roster))).toEqual([]);
  });

  it('assignRestPlayer_withAbsentPlayerAtStartRound_throwsNotRestPlayer', () => {
    expect(() => table.assignRestPlayer(ref(2, 'B', 3), name('小林'), roster)).toThrow(NotRestPlayerError);
  });

  it('assignRestPlayer_withPlayerAbsentFromLaterRound_succeedsBeforeStartRound', () => {
    const laterAbsent = buildRoster(['山田', '佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '中村', '小林'], [['小林', 3]]);
    expect(table.assignRestPlayer(ref(2, 'B', 3), name('小林'), laterAbsent).slotAt(ref(2, 'B', 3)).name()?.value).toBe('小林');
  });

  it('assignRestPlayer_withRestPlayerNotAbsent_stillSucceedsWhenOtherPlayerIsAbsent', () => {
    expect(table.assignRestPlayer(ref(2, 'B', 3), name('中村'), roster).slotAt(ref(2, 'B', 3)).name()?.value).toBe('中村');
  });

  it('matchTable_afterNamesNotInRemoval_hasNoNamesNotInMethod', () => {
    expect('namesNotIn' in table).toBe(false);
  });
});
﻿
describe('MatchTable.slotRefsOf', () => {
  const table = buildMatchTable();
  const labels = (refs: readonly { round: RoundNumber; court: { letter: string }; position: { index: number } }[]): string[] =>
    refs.map((r) => `${r.round.value}${r.court.letter}${r.position.index}`);

  it('slotRefsOf_withNameInEveryRound_returnsRefsInRoundCourtPositionOrder', () => {
    expect(labels(table.slotRefsOf(name('山田')))).toEqual(['1A0', '2A0', '3A0']);
  });

  it('slotRefsOf_withNameAtVariousPositions_returnsAscendingPositions', () => {
    // 伊藤: R1B ペア1の2人目(1)・R2B ペア2の1人目(2)・R3A ペア1の2人目(1)
    expect(labels(table.slotRefsOf(name('伊藤')))).toEqual(['1B1', '2B2', '3A1']);
  });

  it('slotRefsOf_withNameTwiceInSameMatch_returnsBothPositions', () => {
    const doubled = buildMatchTable([[1, 'A', ['山田', '佐藤'], ['山田', '高橋']]]);
    expect(labels(doubled.slotRefsOf(name('山田')))).toEqual(['1A0', '1A2']);
  });

  it('slotRefsOf_withNameNotInTable_returnsEmptyArray', () => {
    expect(table.slotRefsOf(name('小林'))).toEqual([]);
  });

  it('slotRefsOf_afterRenameSlot_followsTheNewTable', () => {
    const renamed = table.renameSlot(ref(2, 'A', 0), name('小林'));
    expect(labels(renamed.slotRefsOf(name('山田')))).toEqual(['1A0', '3A0']);
    expect(labels(renamed.slotRefsOf(name('小林')))).toEqual(['2A0']);
  });

  it('slotRefsOf_doesNotChangeExistingQueries', () => {
    table.slotRefsOf(name('山田'));
    expect(table.appears(name('山田'))).toBe(true);
    expect(values(table.participantsOf(round(1)))).toContain('山田');
  });
});
