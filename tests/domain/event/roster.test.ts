import { describe, expect, it } from 'vitest';
import { AbsentEntry } from '@/domain/event/absent-entry';
import { DomainValidationError } from '@/domain/errors/domain-errors';
import { Roster } from '@/domain/event/roster';
import { PlayerName } from '@/domain/names/player-name';
import { RoundNumber } from '@/domain/schedule/round-number';

const names = (...texts: string[]): PlayerName[] => texts.map((text) => PlayerName.of(text));
const round = (n: number): RoundNumber => RoundNumber.of(n);
const absent = (text: string, from: number): AbsentEntry => AbsentEntry.of(PlayerName.of(text), round(from));
const numbered = (count: number): PlayerName[] => Array.from({ length: count }, (_, i) => PlayerName.of(`選手${i}`));

function issuesOf(action: () => unknown) {
  try {
    action();
  } catch (error) {
    if (error instanceof DomainValidationError) {
      return error.issues;
    }
    throw error;
  }
  throw new Error('例外が発生しませんでした');
}

describe('Roster.of', () => {
  it('of_withUniqueNames_keepsMembersInGivenOrder', () => {
    const roster = Roster.of(names('山田', '佐藤', '田中'));
    expect(roster.members.map((n) => n.value)).toEqual(['山田', '佐藤', '田中']);
    expect(roster.absent).toEqual([]);
  });

  it('of_withNoMembers_returnsEmptyRoster', () => {
    expect(Roster.of([]).isEmpty()).toBe(true);
  });

  it('of_withSingleMember_succeeds', () => {
    expect(Roster.of(names('山田')).size()).toBe(1);
  });

  it('of_withOneHundredMembers_succeeds', () => {
    expect(Roster.of(numbered(100)).size()).toBe(100);
  });

  it('of_withOneHundredAndOneMembers_throwsTooLargeIssue', () => {
    expect(issuesOf(() => Roster.of(numbered(101)))).toEqual([{ field: 'members', code: 'TOO_LONG', params: { max: 100 } }]);
  });

  it('of_withDuplicateMembers_throwsDuplicateIssueWithName', () => {
    expect(issuesOf(() => Roster.of(names('山田', '佐藤', '山田')))).toEqual([
      { field: 'members', code: 'DUPLICATE', params: { name: '山田' } },
    ]);
  });

  it('of_withNormalizedDuplicate_detectsDuplicate', () => {
    expect(issuesOf(() => Roster.of(names('ＡＢ', 'AB'))).map((issue) => issue.code)).toEqual(['DUPLICATE']);
  });

  it('of_withAbsentNotInMembers_throwsInvalidFormatIssue', () => {
    expect(issuesOf(() => Roster.of(names('山田'), [absent('佐藤', 2)]))).toEqual([
      { field: 'absent', code: 'INVALID_FORMAT', params: { name: '佐藤' } },
    ]);
  });

  it('of_withDuplicateAbsentName_throwsDuplicateIssue', () => {
    expect(issuesOf(() => Roster.of(names('山田'), [absent('山田', 2), absent('山田', 3)]))).toEqual([
      { field: 'absent', code: 'DUPLICATE', params: { name: '山田' } },
    ]);
  });

  it('of_withSeveralProblems_returnsAllIssuesAtOnce', () => {
    const issues = issuesOf(() => Roster.of([...names('山田', '山田'), ...numbered(100)], [absent('佐藤', 1)]));
    expect(issues.map((issue) => `${issue.field}:${issue.code}`)).toEqual(['members:DUPLICATE', 'members:TOO_LONG', 'absent:INVALID_FORMAT']);
  });

  it('of_withAbsentGivenOutOfOrder_sortsAbsentByMemberOrder', () => {
    const roster = Roster.of(names('山田', '佐藤', '田中'), [absent('田中', 4), absent('山田', 2)]);
    expect(roster.absent.map((entry) => entry.name.value)).toEqual(['山田', '田中']);
  });

  it('of_withAbsentOmitted_hasNoAbsentEntries', () => {
    expect(Roster.of(names('山田')).absent).toHaveLength(0);
  });
});

describe('Roster.MAX_MEMBERS / EMPTY', () => {
  it('maxMembers_always_is100', () => {
    expect(Roster.MAX_MEMBERS).toBe(100);
  });

  it('empty_always_hasNoMembersAndNoAbsent', () => {
    expect(Roster.EMPTY.members).toEqual([]);
    expect(Roster.EMPTY.absent).toEqual([]);
    expect(Roster.EMPTY.isEmpty()).toBe(true);
  });
});

describe('Roster.fromStoredTeams', () => {
  it('fromStoredTeams_withTwoTeams_putsTeamTwoAfterTeamOne', () => {
    const roster = Roster.fromStoredTeams(names('山田', '佐藤'), names('田中', '伊藤'));
    expect(roster.members.map((n) => n.value)).toEqual(['山田', '佐藤', '田中', '伊藤']);
  });

  it('fromStoredTeams_withSameNameInBothTeams_throwsDuplicateIssue', () => {
    expect(issuesOf(() => Roster.fromStoredTeams(names('山田'), names('山田'))).map((issue) => issue.code)).toEqual(['DUPLICATE']);
  });

  it('fromStoredTeams_withEmptyTeams_returnsEmptyRoster', () => {
    expect(Roster.fromStoredTeams([], []).isEmpty()).toBe(true);
  });

  it('fromStoredTeams_withAbsent_keepsAbsentEntries', () => {
    const roster = Roster.fromStoredTeams(names('山田'), names('田中'), [absent('田中', 3)]);
    expect(roster.absentFromRoundOf(PlayerName.of('田中'))?.value).toBe(3);
  });

  it('fromStoredTeams_withFiftyAndFiftyOne_throwsTooLargeIssue', () => {
    const all = numbered(101);
    expect(issuesOf(() => Roster.fromStoredTeams(all.slice(0, 50), all.slice(50))).map((issue) => issue.code)).toEqual(['TOO_LONG']);
  });
});

describe('Roster accessors', () => {
  const roster = Roster.of(names('山田', '佐藤', '田中'), [absent('佐藤', 3)]);

  it('allNames_withAbsentMember_returnsEveryoneInStoredOrder', () => {
    expect(roster.allNames().map((n) => n.value)).toEqual(['山田', '佐藤', '田中']);
  });

  it('contains_withMemberAndNonMember_returnsTrueAndFalse', () => {
    expect(roster.contains(PlayerName.of('田中'))).toBe(true);
    expect(roster.contains(PlayerName.of('鈴木'))).toBe(false);
  });

  it('contains_withAbsentMember_returnsTrue', () => {
    expect(roster.contains(PlayerName.of('佐藤'))).toBe(true);
  });

  it('isEmpty_withEmptyAndNonEmpty_returnsBooleans', () => {
    expect(Roster.EMPTY.isEmpty()).toBe(true);
    expect(roster.isEmpty()).toBe(false);
  });

  it('size_withMembers_countsAbsentToo', () => {
    expect(roster.size()).toBe(3);
    expect(Roster.EMPTY.size()).toBe(0);
  });
});

describe('Roster.activeAt / isAbsentAt / absentFromRoundOf', () => {
  const roster = Roster.of(names('山田', '佐藤', '田中'), [absent('佐藤', 3)]);
  const sato = PlayerName.of('佐藤');

  it('isAbsentAt_withRoundBeforeStart_returnsFalse', () => {
    expect(roster.isAbsentAt(sato, round(2))).toBe(false);
  });

  it('isAbsentAt_withStartRoundAndLater_returnsTrue', () => {
    expect(roster.isAbsentAt(sato, round(3))).toBe(true);
    expect(roster.isAbsentAt(sato, round(30))).toBe(true);
  });

  it('isAbsentAt_withPresentOrUnknownName_returnsFalse', () => {
    expect(roster.isAbsentAt(PlayerName.of('山田'), round(30))).toBe(false);
    expect(roster.isAbsentAt(PlayerName.of('鈴木'), round(30))).toBe(false);
  });

  it('activeAt_withRoundBeforeStart_includesAbsentMemberInRosterOrder', () => {
    expect(roster.activeAt(round(2)).map((n) => n.value)).toEqual(['山田', '佐藤', '田中']);
  });

  it('activeAt_withStartRound_excludesAbsentMember', () => {
    expect(roster.activeAt(round(3)).map((n) => n.value)).toEqual(['山田', '田中']);
  });

  it('activeAt_withNoAbsent_returnsAllMembers', () => {
    expect(Roster.of(names('山田', '田中')).activeAt(round(30)).map((n) => n.value)).toEqual(['山田', '田中']);
  });

  it('absentFromRoundOf_withAbsentAndPresentAndUnknown_returnsRoundOrNull', () => {
    expect(roster.absentFromRoundOf(sato)?.value).toBe(3);
    expect(roster.absentFromRoundOf(PlayerName.of('山田'))).toBeNull();
    expect(roster.absentFromRoundOf(PlayerName.of('鈴木'))).toBeNull();
  });
});
