import { describe, expect, it } from 'vitest';
import { MAX_COURT_COUNT } from '@/domain/practice/pairing-limits';
import type { Gender } from '@/domain/practice/gender';
import type { MemberId } from '@/domain/practice/member-id';
import type { PracticeResult } from '@/domain/practice/practice-error';
import { PracticeDate } from '@/domain/practice/practice-date';
import { PracticeSession } from '@/domain/practice/practice-session';
import { PracticeSessionId } from '@/domain/practice/practice-session-id';
import { PracticeSessionName } from '@/domain/practice/practice-session-name';
import type { RoundPlan } from '@/domain/practice/round-plan';
import { memberIdOf, memberNumberOf } from '../../support/member-ids';

const id = (n: number) => memberIdOf(n);
const ids = (...n: number[]) => n.map(id);
const values = (list: readonly MemberId[]) => list.map(memberNumberOf);

const SESSION_ID = '3f2b8c1e-4d5a-4b6c-8d7e-9f0a1b2c3d4e';
const OTHER_ID = '00000000-0000-4000-8000-000000000001';
const input = (uuid = SESSION_ID) => ({
  id: PracticeSessionId.of(uuid),
  name: PracticeSessionName.of('土曜練習'),
  date: PracticeDate.of('2026-12-05'),
});

/** 成功した結果の値を取り出す（失敗ならテストを止める）。 */
function ok<T>(result: PracticeResult<T>): T {
  if (!result.ok) {
    throw new Error(`失敗: ${result.error.code}`);
  }
  return result.value;
}

/** n 人（名前 P1..Pn・男）を名簿に入れ、全員を参加者にした練習会。 */
function sessionWith(n: number, genders: readonly Gender[] = []): PracticeSession {
  let session = PracticeSession.create(input());
  for (let i = 1; i <= n; i += 1) {
    session = ok(session.addMember(`P${i}`, genders[i - 1] ?? 'MALE'));
  }
  return ok(session.withParticipants(ids(...Array.from({ length: n }, (_, i) => i + 1))));
}

/** 1ラウンド目: 1・2 対 3・4（コート1）、5・6 対 7・8（コート2）、9 は休み。 */
const PLAN_8: RoundPlan = {
  matches: [
    { pairA: [id(1), id(2)], pairB: [id(3), id(4)] },
    { pairA: [id(5), id(6)], pairB: [id(7), id(8)] },
  ],
  resting: ids(9),
};

const withRound = () => ok(sessionWith(9).appendRound(PLAN_8));

describe('PracticeSession.create / 定数', () => {
  it('create_setsInitialState', () => {
    const session = PracticeSession.create(input());
    expect(session.id.value).toBe(SESSION_ID);
    expect(session.name.value).toBe('土曜練習');
    expect(session.date.value).toBe('2026-12-05');
    expect(session.roster.members).toHaveLength(0);
    expect(session.participants).toEqual([]);
    expect(session.courtCount).toBe(2);
    expect(session.rounds).toEqual([]);
    expect(session.matchupRules.isAllowed('MM_FF')).toBe(true);
    expect(session.settings.entries()).toEqual([]);
  });

  it('maxCourtCount_equalsPairingLimit', () => {
    expect(PracticeSession.MAX_COURT_COUNT).toBe(MAX_COURT_COUNT);
  });
});

describe('PracticeSession.restore', () => {
  it('restore_keepsGivenParts', () => {
    const base = withRound();
    const restored = PracticeSession.restore({
      id: base.id,
      name: base.name,
      date: base.date,
      roster: base.roster,
      participants: base.participants,
      courtCount: 3,
      matchupRules: base.matchupRules,
      settings: base.settings,
      rounds: base.rounds,
    });
    expect(restored.courtCount).toBe(3);
    expect(restored.rounds).toHaveLength(1);
    expect(values(restored.participants)).toEqual(values(base.participants));
  });
});

describe('PracticeSession.carryRosterTo', () => {
  it('carryRosterTo_keepsActiveNamesAndGendersWithNewIdsAndDropsRest', () => {
    let session = sessionWith(4, ['MALE', 'FEMALE', 'MALE', 'FEMALE']);
    session = ok(session.removeMember(id(2)));
    session = ok(session.withFixedPartner(id(1), id(3)));
    const carried = session.carryRosterTo({ ...input(OTHER_ID), name: PracticeSessionName.of('次回') });
    expect(carried.id.value).toBe(OTHER_ID);
    expect(carried.name.value).toBe('次回');
    expect(carried.roster.members.map((m) => [memberNumberOf(m.id), m.name.value, m.gender])).toEqual([
      [1, 'P1', 'MALE'],
      [2, 'P3', 'MALE'],
      [3, 'P4', 'FEMALE'],
    ]);
    expect(carried.roster.nextId).toBe(4);
    expect(carried.participants).toEqual([]);
    expect(carried.rounds).toEqual([]);
    expect(carried.settings.entries()).toEqual([]);
    expect(carried.courtCount).toBe(2);
  });
});

describe('PracticeSession.withName / withDate', () => {
  it('withName_changesNameKeepingIdAndOriginal', () => {
    const original = PracticeSession.create(input());
    const next = original.withName(PracticeSessionName.of('日曜'));
    expect(next.name.value).toBe('日曜');
    expect(next.id.equals(original.id)).toBe(true);
    expect(original.name.value).toBe('土曜練習');
  });

  it('withDate_changesDateKeepingId', () => {
    const next = PracticeSession.create(input()).withDate(PracticeDate.of('2027-01-02'));
    expect(next.date.value).toBe('2027-01-02');
    expect(next.id.value).toBe(SESSION_ID);
  });
});

describe('PracticeSession 名簿（addMember・addMembers・renameMember・changeGender・removeMember）', () => {
  it('addMember_addsToRosterButNotToParticipants', () => {
    const session = ok(PracticeSession.create(input()).addMember('山口', 'MALE'));
    expect(session.roster.activeCount()).toBe(1);
    expect(session.participants).toEqual([]);
  });

  it('addMember_withDuplicateName_returnsNameDuplicate', () => {
    const session = ok(PracticeSession.create(input()).addMember('山口', 'MALE'));
    expect(session.addMember('山口', 'FEMALE')).toEqual({ ok: false, error: { code: 'NAME_DUPLICATE' } });
  });

  it('addMember_atHundredActive_returnsRosterFull', () => {
    let session = PracticeSession.create(input());
    for (let i = 1; i <= 100; i += 1) {
      session = ok(session.addMember(`選手${i}`, 'MALE'));
    }
    expect(session.addMember('選手101', 'MALE')).toEqual({ ok: false, error: { code: 'ROSTER_FULL' } });
  });

  it('addMembers_addsValidOnesAndCountsSkippedWithoutStopping', () => {
    const base = ok(PracticeSession.create(input()).addMember('山口', 'MALE'));
    const result = base.addMembers([
      { name: '田中', gender: 'FEMALE' },
      { name: '山口', gender: 'MALE' },
      { name: '', gender: 'MALE' },
      { name: '鈴木', gender: 'UNSET' },
    ]);
    expect(result.added).toBe(2);
    expect(result.skipped).toBe(2);
    expect(result.session.roster.active().map((m) => m.name.value)).toEqual(['山口', '田中', '鈴木']);
    expect(base.roster.activeCount()).toBe(1);
  });

  it('addMembers_withEmptyList_changesNothing', () => {
    const result = PracticeSession.create(input()).addMembers([]);
    expect(result).toMatchObject({ added: 0, skipped: 0 });
  });

  it('renameMember_changesNameInRosterAndInScoredRecords', () => {
    const scored = ok(withRound().recordScore(1, 1, 'A', 11));
    const both = ok(scored.recordScore(1, 1, 'B', 5));
    const renamed = ok(both.renameMember(id(1), '新名前'));
    expect(renamed.scoredRecords()[0]?.names[0]).toBe('新名前');
  });

  it('renameMember_withDuplicateName_returnsNameDuplicate', () => {
    expect(sessionWith(2).renameMember(id(1), 'P2')).toEqual({ ok: false, error: { code: 'NAME_DUPLICATE' } });
  });

  it('changeGender_updatesRoster', () => {
    const session = ok(sessionWith(2).changeGender(id(1), 'FEMALE'));
    expect(session.roster.find(id(1))?.gender).toBe('FEMALE');
  });

  it('changeGender_withUnknownMember_returnsMemberNotFound', () => {
    expect(sessionWith(1).changeGender(id(9), 'FEMALE')).toEqual({ ok: false, error: { code: 'MEMBER_NOT_FOUND' } });
  });

  it('removeMember_removesFromParticipantsAndSettingsButKeepsRoundsAC076', () => {
    let session = ok(withRound().withAvoidPair(id(1), id(9), true));
    session = ok(session.removeMember(id(1)));
    expect(session.roster.activeCount()).toBe(8);
    expect(session.isParticipant(id(1))).toBe(false);
    expect(session.settings.get(id(9)).avoidPair).toEqual([]);
    expect(session.rounds).toHaveLength(1);
    expect(values(session.rounds[0]?.matches[0]?.members() ?? [])).toEqual([1, 2, 3, 4]);
    expect(session.roster.nameOf(id(1))).toBe('P1');
  });

  it('removeMember_withUnknownOrRemoved_returnsMemberNotFound', () => {
    const session = ok(sessionWith(2).removeMember(id(1)));
    expect(session.removeMember(id(1))).toEqual({ ok: false, error: { code: 'MEMBER_NOT_FOUND' } });
  });
});

describe('PracticeSession 参加者（withParticipants・addParticipant・removeParticipant）', () => {
  it('withParticipants_ordersByRosterAndRemovesDuplicates', () => {
    const base = ok(sessionWith(5).withParticipants([]));
    const session = ok(base.withParticipants(ids(4, 2, 4, 1)));
    expect(values(session.participants)).toEqual([1, 2, 4]);
  });

  it('withParticipants_withNonActiveMember_returnsMemberNotFound', () => {
    const removed = ok(sessionWith(3).removeMember(id(3)));
    expect(removed.withParticipants(ids(1, 3))).toEqual({ ok: false, error: { code: 'MEMBER_NOT_FOUND' } });
    expect(sessionWith(3).withParticipants(ids(1, 9))).toEqual({ ok: false, error: { code: 'MEMBER_NOT_FOUND' } });
  });

  it('addParticipant_insertsInRosterOrder', () => {
    const base = ok(sessionWith(4).withParticipants(ids(1, 4)));
    const session = ok(base.addParticipant(id(2)));
    expect(values(session.participants)).toEqual([1, 2, 4]);
  });

  it('addParticipant_withExistingOrUnknown_returnsErrors', () => {
    expect(sessionWith(2).addParticipant(id(1))).toEqual({ ok: false, error: { code: 'ALREADY_PARTICIPANT' } });
    expect(sessionWith(2).addParticipant(id(7))).toEqual({ ok: false, error: { code: 'MEMBER_NOT_FOUND' } });
  });

  it('removeParticipant_removesAndRejectsNonParticipant', () => {
    const session = ok(sessionWith(3).removeParticipant(id(2)));
    expect(values(session.participants)).toEqual([1, 3]);
    expect(session.removeParticipant(id(2))).toEqual({ ok: false, error: { code: 'NOT_PARTICIPANT' } });
  });

  it('addAndRemoveParticipant_keepRoundsAndScoresAC016to018', () => {
    const scored = ok(ok(withRound().recordScore(1, 1, 'A', 11)).recordScore(1, 1, 'B', 6));
    const removed = ok(scored.removeParticipant(id(1)));
    const added = ok(removed.addParticipant(id(1)));
    for (const session of [removed, added]) {
      expect(session.rounds).toBe(scored.rounds);
      expect(session.scoredRecords()).toHaveLength(1);
    }
  });
});

describe('PracticeSession.withCourtCount', () => {
  it.each([1, 2, 25])('withCourtCount_with%s_succeeds', (n) => {
    expect(ok(PracticeSession.create(input()).withCourtCount(n)).courtCount).toBe(n);
  });

  it.each([0, 26, -1, 1.5, Number.NaN])('withCourtCount_with%s_returnsCourtCountInvalid', (n) => {
    expect(PracticeSession.create(input()).withCourtCount(n)).toEqual({ ok: false, error: { code: 'COURT_COUNT_INVALID' } });
  });
});

describe('PracticeSession 設定', () => {
  it('withMatchupAllowed_changesRulesOnly', () => {
    const base = PracticeSession.create(input());
    const next = base.withMatchupAllowed('MM_FF', false);
    expect(next.matchupRules.isAllowed('MM_FF')).toBe(false);
    expect(base.matchupRules.isAllowed('MM_FF')).toBe(true);
  });

  it('withPairKindAllowed_updatesActiveMemberAndIgnoresUnknown', () => {
    const session = sessionWith(2).withPairKindAllowed(id(1), 'MM', false);
    expect(session.settings.get(id(1)).allowedPairKinds).toEqual(['FF', 'MX']);
    expect(sessionWith(2).withPairKindAllowed(id(9), 'MM', false).settings.entries()).toEqual([]);
  });

  it('withAvoidPair_isMutualAC084', () => {
    const session = ok(sessionWith(3).withAvoidPair(id(1), id(2), true));
    expect(values(session.settings.get(id(2)).avoidPair)).toEqual([1]);
  });

  it('withAvoidPair_withUnknownMember_returnsMemberNotFound', () => {
    expect(sessionWith(2).withAvoidPair(id(1), id(5), true)).toEqual({ ok: false, error: { code: 'MEMBER_NOT_FOUND' } });
  });

  it('withAvoidOpponent_isMutualAndSelfRejected', () => {
    const session = ok(sessionWith(3).withAvoidOpponent(id(1), id(2), true));
    expect(values(session.settings.get(id(2)).avoidOpponent)).toEqual([1]);
    expect(sessionWith(3).withAvoidOpponent(id(1), id(1), true)).toEqual({ ok: false, error: { code: 'SELF_REFERENCE' } });
  });

  it('withFixedPartner_andAvoidPairContradictionIsRejectedAC086', () => {
    const fixed = ok(sessionWith(3).withFixedPartner(id(1), id(2)));
    expect(fixed.withAvoidPair(id(1), id(2), true)).toEqual({ ok: false, error: { code: 'FIXED_AND_AVOID_PAIR' } });
    const avoid = ok(sessionWith(3).withAvoidPair(id(1), id(2), true));
    expect(avoid.withFixedPartner(id(2), id(1))).toEqual({ ok: false, error: { code: 'FIXED_AND_AVOID_PAIR' } });
  });

  it('withFixedPartner_null_releasesAndUnknownIsRejected', () => {
    const fixed = ok(sessionWith(3).withFixedPartner(id(1), id(2)));
    const released = ok(fixed.withFixedPartner(id(1), null));
    expect(released.settings.entries()).toEqual([]);
    expect(sessionWith(3).withFixedPartner(id(1), id(8))).toEqual({ ok: false, error: { code: 'MEMBER_NOT_FOUND' } });
    expect(sessionWith(3).withFixedPartner(id(8), null)).toEqual({ ok: false, error: { code: 'MEMBER_NOT_FOUND' } });
  });

  it('withFixedPartner_thirdPerson_returnsFixedPartnerTaken', () => {
    const fixed = ok(sessionWith(3).withFixedPartner(id(1), id(2)));
    expect(fixed.withFixedPartner(id(1), id(3))).toEqual({ ok: false, error: { code: 'FIXED_PARTNER_TAKEN' } });
  });
});

describe('PracticeSession.appendRound', () => {
  it('appendRound_addsRoundWithSequentialNumberAndCourts', () => {
    const session = withRound();
    const round = session.rounds[0];
    expect(round?.number).toBe(1);
    expect(round?.matches.map((m) => m.courtNumber)).toEqual([1, 2]);
    expect(values(round?.participants ?? [])).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(values(round?.resting ?? [])).toEqual([9]);
    expect(session.latestRound()).toBe(round);
  });

  it('appendRound_secondTimeNumbersTwoWithCurrentParticipants', () => {
    const second = ok(ok(withRound().removeParticipant(id(9))).appendRound({
      matches: [{ pairA: [id(1), id(3)], pairB: [id(2), id(4)] }],
      resting: ids(5, 6, 7, 8),
    }));
    expect(second.rounds.map((r) => r.number)).toEqual([1, 2]);
    expect(values(second.rounds[1]?.participants ?? [])).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it('appendRound_withNonParticipant_returnsMemberNotFound', () => {
    const plan: RoundPlan = { matches: [{ pairA: [id(1), id(2)], pairB: [id(3), id(20)] }], resting: [] };
    expect(sessionWith(4).appendRound(plan)).toEqual({ ok: false, error: { code: 'MEMBER_NOT_FOUND' } });
  });

  it('appendRound_withDuplicatePlayerOrMissingResting_returnsMemberNotFound', () => {
    const duplicate: RoundPlan = { matches: [{ pairA: [id(1), id(2)], pairB: [id(3), id(3)] }], resting: [] };
    expect(sessionWith(4).appendRound(duplicate)).toEqual({ ok: false, error: { code: 'MEMBER_NOT_FOUND' } });
    const missing: RoundPlan = { matches: [{ pairA: [id(1), id(2)], pairB: [id(3), id(4)] }], resting: [] };
    expect(sessionWith(5).appendRound(missing)).toEqual({ ok: false, error: { code: 'MEMBER_NOT_FOUND' } });
  });

  it('appendRound_atHundredRounds_returnsRoundLimit', () => {
    const plan: RoundPlan = { matches: [{ pairA: [id(1), id(2)], pairB: [id(3), id(4)] }], resting: [] };
    let session = sessionWith(4);
    for (let i = 1; i <= 100; i += 1) {
      session = ok(session.appendRound(plan));
    }
    expect(session.rounds).toHaveLength(100);
    expect(session.appendRound(plan)).toEqual({ ok: false, error: { code: 'ROUND_LIMIT' } });
  });

  it('appendRound_doesNotChangeOriginal', () => {
    const base = sessionWith(9);
    ok(base.appendRound(PLAN_8));
    expect(base.rounds).toHaveLength(0);
  });
});

describe('PracticeSession.replaceLatestRound', () => {
  const plan2: RoundPlan = {
    matches: [
      { pairA: [id(1), id(3)], pairB: [id(2), id(4)] },
      { pairA: [id(5), id(7)], pairB: [id(6), id(9)] },
    ],
    resting: ids(8),
  };

  it('replaceLatestRound_replacesMatchesAndClearsAllScoresAC092', () => {
    const scored = ok(ok(ok(withRound().recordScore(1, 1, 'A', 11)).recordScore(1, 1, 'B', 3)).recordScore(1, 2, 'A', 1));
    const next = ok(scored.replaceLatestRound(plan2));
    expect(next.rounds).toHaveLength(1);
    expect(next.rounds[0]?.number).toBe(1);
    expect(values(next.rounds[0]?.resting ?? [])).toEqual([8]);
    expect(next.rounds[0]?.matches.every((m) => !m.result.isScored())).toBe(true);
  });

  it('replaceLatestRound_keepsParticipantsAndPastRoundsScores', () => {
    const first = ok(ok(withRound().recordScore(1, 1, 'A', 11)).recordScore(1, 1, 'B', 3));
    const second = ok(first.appendRound({ matches: [{ pairA: [id(1), id(3)], pairB: [id(2), id(4)] }], resting: ids(5, 6, 7, 8, 9) }));
    expect(second.rounds).toHaveLength(2);
    const replaced = ok(second.replaceLatestRound({ matches: [{ pairA: [id(1), id(5)], pairB: [id(3), id(4)] }], resting: ids(2, 6, 7, 8, 9) }));
    expect(replaced.rounds[0]?.matches[0]?.result.isScored()).toBe(true);
    expect(values(replaced.rounds[1]?.participants ?? [])).toEqual(values(second.rounds[1]?.participants ?? []));
  });

  it('replaceLatestRound_withoutRound_returnsNoRound', () => {
    expect(sessionWith(4).replaceLatestRound(PLAN_8)).toEqual({ ok: false, error: { code: 'NO_ROUND' } });
  });

  it('replaceLatestRound_withPlayerOutsideRound_returnsMemberNotFound', () => {
    const bad: RoundPlan = { matches: [{ pairA: [id(1), id(2)], pairB: [id(3), id(30)] }], resting: [] };
    expect(withRound().replaceLatestRound(bad)).toEqual({ ok: false, error: { code: 'MEMBER_NOT_FOUND' } });
  });
});

describe('PracticeSession.swapInLatestRound', () => {
  it('swapInLatestRound_betweenTwoMatches_swapsAndClearsBothScoresAC091', () => {
    let session = withRound();
    for (const [court, side, delta] of [[1, 'A', 5], [1, 'B', 4], [2, 'A', 7], [2, 'B', 8]] as const) {
      session = ok(session.recordScore(1, court, side, delta));
    }
    const next = ok(session.swapInLatestRound(id(1), id(5)));
    expect(values(next.rounds[0]?.matches[0]?.members() ?? [])).toEqual([5, 2, 3, 4]);
    expect(values(next.rounds[0]?.matches[1]?.members() ?? [])).toEqual([1, 6, 7, 8]);
    expect(next.rounds[0]?.matches.every((m) => !m.result.isScored())).toBe(true);
  });

  it('swapInLatestRound_withinSamePair_keepsScoreBecauseLineupUnchanged', () => {
    const scored = ok(ok(withRound().recordScore(1, 1, 'A', 5)).recordScore(1, 1, 'B', 4));
    const next = ok(scored.swapInLatestRound(id(1), id(2)));
    expect(values(next.rounds[0]?.matches[0]?.members() ?? [])).toEqual([2, 1, 3, 4]);
    expect(next.rounds[0]?.matches[0]?.result.isScored()).toBe(true);
  });

  it('swapInLatestRound_acrossPairsOfSameMatch_clearsScore', () => {
    const scored = ok(ok(withRound().recordScore(1, 1, 'A', 5)).recordScore(1, 1, 'B', 4));
    const next = ok(scored.swapInLatestRound(id(2), id(3)));
    expect(values(next.rounds[0]?.matches[0]?.members() ?? [])).toEqual([1, 3, 2, 4]);
    expect(next.rounds[0]?.matches[0]?.result.isScored()).toBe(false);
  });

  it('swapInLatestRound_withRestingPlayer_putsRestingIntoMatchAndKeepsOtherMatchScore', () => {
    let session = withRound();
    for (const [court, side, delta] of [[1, 'A', 5], [1, 'B', 4], [2, 'A', 7], [2, 'B', 8]] as const) {
      session = ok(session.recordScore(1, court, side, delta));
    }
    const next = ok(session.swapInLatestRound(id(9), id(3)));
    expect(values(next.rounds[0]?.matches[0]?.members() ?? [])).toEqual([1, 2, 9, 4]);
    expect(values(next.rounds[0]?.resting ?? [])).toEqual([3]);
    expect(next.rounds[0]?.matches[0]?.result.isScored()).toBe(false);
    expect(next.rounds[0]?.matches[1]?.result.isScored()).toBe(true);
  });

  it('swapInLatestRound_doesNotTouchPastRoundScores', () => {
    const scored = ok(ok(withRound().recordScore(1, 1, 'A', 5)).recordScore(1, 1, 'B', 4));
    const twoRounds = ok(scored.appendRound(PLAN_8));
    const next = ok(twoRounds.swapInLatestRound(id(1), id(5)));
    expect(next.rounds[0]).toBe(twoRounds.rounds[0]);
  });

  it('swapInLatestRound_withInvalidRequests_returnsSwapInvalid', () => {
    const session = withRound();
    expect(session.swapInLatestRound(id(1), id(1))).toEqual({ ok: false, error: { code: 'SWAP_INVALID' } });
    expect(session.swapInLatestRound(id(1), id(40))).toEqual({ ok: false, error: { code: 'SWAP_INVALID' } });
    const twoResting = ok(sessionWith(10).appendRound({ ...PLAN_8, resting: ids(9, 10) }));
    expect(twoResting.swapInLatestRound(id(9), id(10))).toEqual({ ok: false, error: { code: 'SWAP_INVALID' } });
  });

  it('swapInLatestRound_withoutRound_returnsNoRound', () => {
    expect(sessionWith(4).swapInLatestRound(id(1), id(2))).toEqual({ ok: false, error: { code: 'NO_ROUND' } });
  });

  it('swapInLatestRound_acceptsMovesThatBreakSettingsAC090', () => {
    const avoiding = ok(withRound().withAvoidPair(id(1), id(5), true));
    expect(avoiding.swapInLatestRound(id(2), id(5)).ok).toBe(true);
  });
});

describe('PracticeSession.recordScore', () => {
  it('recordScore_stepsOneSideFromZeroAndSetsOtherSideToZero_noHalfInput', () => {
    const next = ok(withRound().recordScore(1, 1, 'A', 5));
    expect(next.rounds[0]?.matches[0]?.result.a).toBe(5);
    expect(next.rounds[0]?.matches[0]?.result.b).toBe(0);
    expect(next.rounds[0]?.matches[0]?.result.isScored()).toBe(true);
  });

  it('recordScore_clampsAtEnds', () => {
    const high = ok(ok(withRound().recordScore(1, 1, 'A', 28)).recordScore(1, 1, 'A', 5));
    expect(high.rounds[0]?.matches[0]?.result.a).toBe(30);
    const low = ok(withRound().recordScore(1, 1, 'B', -1));
    expect(low.rounds[0]?.matches[0]?.result.b).toBe(0);
  });

  it('recordScore_inPastRound_isAllowed', () => {
    const twoRounds = ok(withRound().appendRound(PLAN_8));
    const next = ok(twoRounds.recordScore(1, 2, 'A', 3));
    expect(next.rounds[0]?.matches[1]?.result.a).toBe(3);
    expect(next.rounds[1]?.matches[1]?.result.isScored()).toBe(false);
  });

  it('recordScore_withMissingRoundOrCourt_returnsMatchNotFound', () => {
    expect(withRound().recordScore(2, 1, 'A', 1)).toEqual({ ok: false, error: { code: 'MATCH_NOT_FOUND' } });
    expect(withRound().recordScore(1, 3, 'A', 1)).toEqual({ ok: false, error: { code: 'MATCH_NOT_FOUND' } });
  });

  it('recordScore_doesNotChangeOriginal', () => {
    const base = withRound();
    ok(base.recordScore(1, 1, 'A', 5));
    expect(base.rounds[0]?.matches[0]?.result.isScored()).toBe(false);
  });
});

describe('PracticeSession.latestRound / isParticipant', () => {
  it('latestRound_withoutRounds_returnsUndefined', () => {
    expect(PracticeSession.create(input()).latestRound()).toBeUndefined();
  });

  it('isParticipant_distinguishesParticipantsFromOthers', () => {
    const session = ok(sessionWith(3).removeParticipant(id(2)));
    expect(session.isParticipant(id(1))).toBe(true);
    expect(session.isParticipant(id(2))).toBe(false);
  });
});

describe('PracticeSession.scoredRecords / summarize', () => {
  it('scoredRecords_listsScoredMatchesInRoundAndCourtOrder_oneSideEntryCountsAsZeroForOther', () => {
    let session = ok(withRound().appendRound(PLAN_8));
    session = ok(session.recordScore(2, 2, 'A', 11));
    session = ok(session.recordScore(2, 2, 'B', 4));
    session = ok(session.recordScore(1, 1, 'A', 8));
    session = ok(session.recordScore(1, 1, 'B', 8));
    session = ok(session.recordScore(1, 2, 'A', 3));
    expect(session.scoredRecords()).toEqual([
      { names: ['P1', 'P2', 'P3', 'P4'], scoreA: 8, scoreB: 8 },
      { names: ['P5', 'P6', 'P7', 'P8'], scoreA: 3, scoreB: 0 },
      { names: ['P5', 'P6', 'P7', 'P8'], scoreA: 11, scoreB: 4 },
    ]);
  });

  it('scoredRecords_includesNamesOfRemovedMembers', () => {
    const scored = ok(ok(withRound().recordScore(1, 1, 'A', 1)).recordScore(1, 1, 'B', 2));
    const removed = ok(scored.removeMember(id(1)));
    expect(removed.scoredRecords()[0]?.names[0]).toBe('P1');
  });

  it('summarize_countsMembersRoundsAndScoredMatches', () => {
    const scored = ok(ok(withRound().recordScore(1, 1, 'A', 1)).recordScore(1, 1, 'B', 2));
    const removed = ok(scored.removeMember(id(9)));
    const updatedAt = new Date('2026-12-05T10:00:00Z');
    const summary = removed.summarize(updatedAt);
    expect(summary).toMatchObject({ memberCount: 8, roundCount: 1, scoredMatchCount: 1 });
    expect(summary.updatedAt).toBe(updatedAt);
    expect(summary.id.value).toBe(SESSION_ID);
    expect(summary.name.value).toBe('土曜練習');
    expect(summary.date.value).toBe('2026-12-05');
  });

  it('summarize_withNullUpdatedAt_keepsNull', () => {
    expect(PracticeSession.create(input()).summarize(null).updatedAt).toBeNull();
  });
});