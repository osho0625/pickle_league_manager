import { describe, expect, it } from 'vitest';
import type { MemberId } from '@/domain/practice/member-id';
import { PracticeSessionJson } from '@/domain/practice/practice-session-json';
import { PRACTICE_SESSION_ID, buildRound, buildSession } from './practice-builders';
import { memberIdOf, memberNumberOf } from './member-ids';

const ids = (n: number): MemberId[] => Array.from({ length: n }, (_, i) => memberIdOf(i + 1));

describe('buildSession', () => {
  it('buildSession_withDefaults_hasEightParticipantsAndNoRounds', () => {
    const session = buildSession();
    expect(session.id.value).toBe(PRACTICE_SESSION_ID);
    expect(session.participants).toHaveLength(8);
    expect(session.roster.activeCount()).toBe(8);
    expect(session.rounds).toHaveLength(0);
    expect(session.roster.nameOf(memberIdOf(3))).toBe('P3');
  });

  it('buildSession_withMembersAndRounds_buildsThatManyRoundsWithRealDomainObjects', () => {
    const session = buildSession({ members: 10, rounds: 3, courtCount: 2, genders: ['MALE', 'FEMALE'] });
    expect(session.rounds.map((r) => r.number)).toEqual([1, 2, 3]);
    expect(session.rounds[0]?.matches).toHaveLength(2);
    expect(session.rounds[0]?.resting).toHaveLength(2);
    expect(session.roster.members[1]?.gender).toBe('FEMALE');
    expect(session.roster.members[2]?.gender).toBe('UNSET');
  });

  it('buildSession_withScored_recordsEveryMatchScore', () => {
    const session = buildSession({ members: 8, rounds: 2, scored: true });
    expect(session.scoredRecords()).toHaveLength(4);
    expect(session.scoredRecords()[0]).toMatchObject({ scoreA: 11, scoreB: 7 });
  });

  it('buildSession_whenSerializedAndRestored_isEquivalent', () => {
    const original = buildSession({ members: 9, rounds: 2, scored: true, courtCount: 2 });
    const restored = PracticeSessionJson.parseText(PracticeSessionJson.toText(original));
    expect(restored.ok && PracticeSessionJson.toText(restored.value)).toBe(PracticeSessionJson.toText(original));
  });

  it('buildSession_withTooManyRounds_throwsWithErrorCode', () => {
    expect(() => buildSession({ members: 4, rounds: 101 })).toThrow('ROUND_LIMIT');
  });
});

describe('buildRound', () => {
  it('buildRound_withTenParticipantsAndTwoCourts_makesTwoMatchesAndRestsTwo', () => {
    const plan = buildRound(ids(10), 2);
    expect(plan.matches.map((m) => [...m.pairA, ...m.pairB].map(memberNumberOf))).toEqual([[1, 2, 3, 4], [5, 6, 7, 8]]);
    expect(plan.resting.map(memberNumberOf)).toEqual([9, 10]);
  });

  it('buildRound_withShift_rotatesParticipants', () => {
    const plan = buildRound(ids(5), 1, 2);
    expect(plan.matches[0]?.pairA.map(memberNumberOf)).toEqual([3, 4]);
    expect(plan.resting.map(memberNumberOf)).toEqual([2]);
  });

  it('buildRound_withMoreCourtsThanPeopleAllow_usesOnlyPossibleMatches', () => {
    expect(buildRound(ids(6), 5).matches).toHaveLength(1);
  });

  it('buildRound_withNoParticipants_returnsEmptyPlan', () => {
    expect(buildRound([], 3)).toEqual({ matches: [], resting: [] });
  });
});
