import { describe, expect, it } from 'vitest';
import type { Gender } from '@/domain/practice/gender';
import type { MemberId } from '@/domain/practice/member-id';
import { PairingContextBuilder, pairKey } from '@/domain/practice/pairing-context';
import { PracticeDate } from '@/domain/practice/practice-date';
import type { PracticeResult } from '@/domain/practice/practice-error';
import { PracticeSession } from '@/domain/practice/practice-session';
import { PracticeSessionId } from '@/domain/practice/practice-session-id';
import { PracticeSessionName } from '@/domain/practice/practice-session-name';
import type { RoundPlan } from '@/domain/practice/round-plan';
import { memberIdOf, memberNumberOf, memberKey, numberPairKey } from '../../support/member-ids';

const m = (n: number): MemberId => memberIdOf(n);
const ids = (...ns: number[]): MemberId[] => ns.map(m);
const values = (list: readonly MemberId[]): number[] => list.map(memberNumberOf);

function unwrap<T>(result: PracticeResult<T>): T {
  if (!result.ok) {
    throw new Error(`操作が失敗: ${result.error.code}`);
  }
  return result.value;
}

/** 名簿に n 人（ID 1..n）を加え、全員を参加者にした練習会。 */
function sessionOf(n: number, genders: readonly Gender[] = []): PracticeSession {
  let s = PracticeSession.create({
    id: PracticeSessionId.of('11111111-1111-4111-8111-111111111111'),
    name: PracticeSessionName.of('練習'),
    date: PracticeDate.of('2026-12-05'),
  });
  for (let i = 1; i <= n; i += 1) {
    s = unwrap(s.addMember(`P${i}`, genders[i - 1] ?? 'UNSET'));
  }
  return unwrap(s.withParticipants(ids(...Array.from({ length: n }, (_, i) => i + 1))));
}

/** 1試合の計画（A1,A2 対 B1,B2）。 */
const game = (a1: number, a2: number, b1: number, b2: number): RoundPlan['matches'][number] => ({ pairA: [m(a1), m(a2)], pairB: [m(b1), m(b2)] });
const plan = (matches: RoundPlan['matches'], resting: number[] = []): RoundPlan => ({ matches, resting: ids(...resting) });
const append = (s: PracticeSession, p: RoundPlan): PracticeSession => unwrap(s.appendRound(p));

describe('PairingContextBuilder.forNextRound', () => {
  it('forNextRound_withNoRounds_hasEmptyNewcomersAndZeroGames', () => {
    const context = PairingContextBuilder.forNextRound(sessionOf(5, ['MALE', 'FEMALE', 'UNSET']));
    expect(values(context.participants.map((p) => p.id))).toEqual([1, 2, 3, 4, 5]);
    expect(context.participants.map((p) => p.gender)).toEqual(['MALE', 'FEMALE', 'MALE', 'MALE', 'MALE']);
    expect(context.newcomers).toEqual([]);
    expect([...context.windowGames.values()]).toEqual([0, 0, 0, 0, 0]);
    expect([...context.totalGames.values()]).toEqual([0, 0, 0, 0, 0]);
    expect(context.previous).toBeNull();
    expect(context.courtCount).toBe(2);
    expect(context.pairCounts.size).toBe(0);
  });

  it('forNextRound_withTwoRoundsOfSameParticipants_countsGamesPairsAndOpponents', () => {
    let s = sessionOf(5);
    s = append(s, plan([game(1, 2, 3, 4)], [5]));
    s = append(s, plan([game(1, 3, 2, 5)], [4]));
    const context = PairingContextBuilder.forNextRound(s);
    expect(context.newcomers).toEqual([]);
    expect(context.windowGames.get(memberKey(1))).toBe(2);
    expect(context.windowGames.get(memberKey(4))).toBe(1);
    expect(context.windowGames.get(memberKey(5))).toBe(1);
    expect(context.totalGames.get(memberKey(2))).toBe(2);
    expect(context.pairCounts.get(numberPairKey(1, 2))).toBe(1);
    expect(context.pairCounts.get(numberPairKey(3, 4))).toBe(1);
    expect(context.pairCounts.get(numberPairKey(1, 3))).toBe(1);
    expect(context.opponentCounts.get(numberPairKey(1, 3))).toBe(1);
    expect(context.opponentCounts.get(numberPairKey(2, 3))).toBe(2);
    expect(context.opponentCounts.get(numberPairKey(2, 5))).toBeUndefined();
    expect(context.opponentCounts.get(numberPairKey(1, 5))).toBe(1);
  });

  it('forNextRound_whenParticipantAddedAfterRound_hasNewcomerAndFreshWindow', () => {
    let s = sessionOf(5);
    s = unwrap(s.removeParticipant(m(5)));
    s = append(s, plan([game(1, 2, 3, 4)]));
    s = unwrap(s.addParticipant(m(5)));
    const context = PairingContextBuilder.forNextRound(s);
    expect(values(context.newcomers)).toEqual([5]);
    expect([...context.windowGames.values()]).toEqual([0, 0, 0, 0, 0]);
    expect(context.totalGames.get(memberKey(1))).toBe(1);
    expect(context.totalGames.get(memberKey(5))).toBe(0);
  });

  it('forNextRound_afterNewcomerPlayedARound_windowStartsAtThatRound', () => {
    let s = sessionOf(5);
    s = unwrap(s.removeParticipant(m(5)));
    s = append(s, plan([game(1, 2, 3, 4)]));
    s = unwrap(s.addParticipant(m(5)));
    s = append(s, plan([game(1, 5, 2, 3)], [4]));
    const context = PairingContextBuilder.forNextRound(s);
    expect(context.newcomers).toEqual([]);
    expect(context.windowGames.get(memberKey(1))).toBe(1);
    expect(context.windowGames.get(memberKey(4))).toBe(0);
    expect(context.windowGames.get(memberKey(5))).toBe(1);
    expect(context.totalGames.get(memberKey(1))).toBe(2);
  });

  it('forNextRound_whenNewcomerLeavesAgain_keepsWindowFromTheRoundTheyJoined', () => {
    let s = sessionOf(5);
    s = unwrap(s.removeParticipant(m(5)));
    s = append(s, plan([game(1, 2, 3, 4)]));
    s = unwrap(s.addParticipant(m(5)));
    s = append(s, plan([game(1, 5, 2, 3)], [4]));
    s = unwrap(s.removeParticipant(m(5)));
    const context = PairingContextBuilder.forNextRound(s);
    expect(values(context.participants.map((p) => p.id))).toEqual([1, 2, 3, 4]);
    expect(context.newcomers).toEqual([]);
    expect(context.windowGames.get(memberKey(1))).toBe(1);
    expect(context.windowGames.has(memberKey(5))).toBe(false);
  });

  it('forNextRound_whenParticipantLeavesAndReturns_treatsThemAsNewcomer', () => {
    let s = sessionOf(5);
    s = append(s, plan([game(1, 2, 3, 4)], [5]));
    s = unwrap(s.removeParticipant(m(5)));
    s = append(s, plan([game(1, 2, 3, 4)]));
    s = unwrap(s.addParticipant(m(5)));
    expect(values(PairingContextBuilder.forNextRound(s).newcomers)).toEqual([5]);
  });

  it('forNextRound_withSettings_copiesThemAndDropsReferencesToNonParticipants', () => {
    let s = sessionOf(6);
    s = unwrap(s.withFixedPartner(m(1), m(2)));
    s = unwrap(s.withAvoidPair(m(1), m(3), true));
    s = unwrap(s.withAvoidOpponent(m(3), m(6), true));
    s = s.withPairKindAllowed(m(4), 'MM', false);
    s = unwrap(s.removeParticipant(m(6)));
    s = unwrap(s.removeParticipant(m(2)));
    const byId = new Map(PairingContextBuilder.forNextRound(s).participants.map((p) => [memberNumberOf(p.id), p]));
    expect(byId.get(1)?.fixedPartner).toBeNull();
    expect(values(byId.get(1)?.avoidPair ?? [])).toEqual([3]);
    expect(byId.get(3)?.avoidOpponent).toEqual([]);
    expect(byId.get(4)?.allowedPairKinds).toEqual(['FF', 'MX']);
    expect(byId.get(5)?.allowedPairKinds).toEqual(['MM', 'FF', 'MX']);
  });
});

describe('PairingContextBuilder.forRedo', () => {
  it('forRedo_withNoRounds_returnsNull', () => {
    expect(PairingContextBuilder.forRedo(sessionOf(5))).toBeNull();
  });

  it('forRedo_withRounds_usesLatestParticipantsAndExcludesLatestFromHistory', () => {
    let s = sessionOf(5);
    s = append(s, plan([game(1, 2, 3, 4)], [5]));
    s = append(s, plan([game(1, 3, 2, 5)], [4]));
    const context = PairingContextBuilder.forRedo(s);
    expect(context).not.toBeNull();
    expect(context?.totalGames.get(memberKey(1))).toBe(1);
    expect(context?.totalGames.get(memberKey(5))).toBe(0);
    expect(context?.pairCounts.get(numberPairKey(1, 3))).toBeUndefined();
    expect(context?.pairCounts.get(numberPairKey(1, 2))).toBe(1);
    expect(context?.newcomers).toEqual([]);
    expect(context?.windowGames.get(memberKey(1))).toBe(1);
    expect(context?.previous?.matches[0]?.pairA.map(memberNumberOf)).toEqual([1, 3]);
    expect(values(context?.previous?.resting ?? [])).toEqual([4]);
  });

  it('forRedo_withFirstRound_hasEmptyHistoryAndNoNewcomers', () => {
    const context = PairingContextBuilder.forRedo(append(sessionOf(5), plan([game(1, 2, 3, 4)], [5])));
    expect(context?.newcomers).toEqual([]);
    expect(context?.pairCounts.size).toBe(0);
    expect([...(context?.windowGames.values() ?? [])]).toEqual([0, 0, 0, 0, 0]);
  });

  it('forRedo_withNewcomerInLatestRound_listsNewcomerAndZeroWindow', () => {
    let s = sessionOf(5);
    s = unwrap(s.removeParticipant(m(5)));
    s = append(s, plan([game(1, 2, 3, 4)]));
    s = unwrap(s.addParticipant(m(5)));
    s = append(s, plan([game(1, 5, 2, 3)], [4]));
    const context = PairingContextBuilder.forRedo(s);
    expect(values(context?.newcomers ?? [])).toEqual([5]);
    expect([...(context?.windowGames.values() ?? [])]).toEqual([0, 0, 0, 0, 0]);
  });

  it('forRedo_withMemberRemovedFromRoster_keepsThemWithRecordedGenderAndDefaultSettings', () => {
    let s = sessionOf(5, ['MALE', 'MALE', 'MALE', 'MALE', 'FEMALE']);
    s = unwrap(s.withFixedPartner(m(5), m(1)));
    s = append(s, plan([game(1, 5, 2, 3)], [4]));
    s = unwrap(s.removeMember(m(5)));
    const context = PairingContextBuilder.forRedo(s);
    const removed = context?.participants.find((p) => memberNumberOf(p.id) === 5);
    expect(removed?.gender).toBe('FEMALE');
    expect(removed?.fixedPartner).toBeNull();
    expect(removed?.allowedPairKinds).toEqual(['MM', 'FF', 'MX']);
    expect(values(context?.participants.map((p) => p.id) ?? [])).toEqual([1, 2, 3, 4, 5]);
  });
});

describe('pairKey', () => {
  it('pairKey_withEitherOrder_returnsSameKeyWithSmallerIdFirst', () => {
    expect(pairKey(memberKey(7), memberKey(3))).toBe(`${memberKey(3)}-${memberKey(7)}`);
    expect(pairKey(memberKey(3), memberKey(7))).toBe(`${memberKey(3)}-${memberKey(7)}`);
  });
});
