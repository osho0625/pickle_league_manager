import { describe, expect, it } from 'vitest';
import type { Gender } from '@/domain/practice/gender';
import type { MemberId } from '@/domain/practice/member-id';
import { RecordPairingContextBuilder, pairKey } from '@/domain/practice/pairing-context';
import type { PracticeResult } from '@/domain/practice/practice-error';
import type { RoundPlan } from '@/domain/practice/round-plan';
import { PairingScenario } from '../../support/pairing-scenario';
import { BUILDER_TODAY } from '../../support/practice-builders';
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

/** 名簿に n 人（ID 1..n）を加え、全員を参加者にした練習の記録（コート数 2）。 */
function sessionOf(n: number, genders: readonly Gender[] = []): PairingScenario {
  return PairingScenario.of({ members: n, genders, courtCount: 2 });
}

/** 1試合の計画（A1,A2 対 B1,B2）。 */
const game = (a1: number, a2: number, b1: number, b2: number): RoundPlan['matches'][number] => ({ pairA: [m(a1), m(a2)], pairB: [m(b1), m(b2)] });
const plan = (matches: RoundPlan['matches'], resting: number[] = []): RoundPlan => ({ matches, resting: ids(...resting) });
const append = (s: PairingScenario, p: RoundPlan): PairingScenario => unwrap(s.appendRound(p));

describe('RecordPairingContextBuilder.forNextRound', () => {
  it('forNextRound_withNoRounds_hasEmptyNewcomersAndZeroGames', () => {
    const context = sessionOf(5, ['MALE', 'FEMALE', 'UNSET']).nextContext();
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
    const context = s.nextContext();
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
    const context = s.nextContext();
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
    const context = s.nextContext();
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
    const context = s.nextContext();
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
    expect(values(s.nextContext().newcomers)).toEqual([5]);
  });

  it('forNextRound_withSettings_copiesThemAndDropsReferencesToNonParticipants', () => {
    let record = sessionOf(6).record;
    const set = (n: number, patch: Partial<ReturnType<typeof record.settings.get>>): void => {
      record = unwrap(record.setMemberSetting(m(n), { ...record.settings.get(m(n)), ...patch }));
    };
    set(1, { fixedPartner: m(2) });
    set(1, { avoidPair: [m(3)] });
    set(3, { avoidOpponent: [m(6)] });
    set(4, { allowedPairKinds: ['FF', 'MX'] });
    record = unwrap(record.setParticipation(m(6), false));
    record = unwrap(record.setParticipation(m(2), false));
    const byId = new Map(
      RecordPairingContextBuilder.forNextRound(record, BUILDER_TODAY, 2).participants.map((p) => [memberNumberOf(p.id), p]),
    );
    expect(byId.get(1)?.fixedPartner).toBeNull();
    expect(values(byId.get(1)?.avoidPair ?? [])).toEqual([3]);
    expect(byId.get(3)?.avoidOpponent).toEqual([]);
    expect(byId.get(4)?.allowedPairKinds).toEqual(['FF', 'MX']);
    expect(byId.get(5)?.allowedPairKinds).toEqual(['MM', 'FF', 'MX']);
  });
});

describe('RecordPairingContextBuilder.forRedo', () => {
  it('forRedo_withNoRounds_returnsNull', () => {
    expect(sessionOf(5).redoContext()).toBeNull();
  });

  it('forRedo_withRounds_usesLatestParticipantsAndExcludesLatestFromHistory', () => {
    let s = sessionOf(5);
    s = append(s, plan([game(1, 2, 3, 4)], [5]));
    s = append(s, plan([game(1, 3, 2, 5)], [4]));
    const context = s.redoContext();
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
    const context = append(sessionOf(5), plan([game(1, 2, 3, 4)], [5])).redoContext();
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
    const context = s.redoContext();
    expect(values(context?.newcomers ?? [])).toEqual([5]);
    expect([...(context?.windowGames.values() ?? [])]).toEqual([0, 0, 0, 0, 0]);
  });
});

describe('pairKey', () => {
  it('pairKey_withEitherOrder_returnsSameKeyWithSmallerIdFirst', () => {
    expect(pairKey(memberKey(7), memberKey(3))).toBe(`${memberKey(3)}-${memberKey(7)}`);
    expect(pairKey(memberKey(3), memberKey(7))).toBe(`${memberKey(3)}-${memberKey(7)}`);
  });
});
