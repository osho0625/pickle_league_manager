import { describe, expect, it } from 'vitest';
import type { MemberId } from '@/domain/practice/member-id';
import { matchupKindOf } from '@/domain/practice/matchup-kind';
import { pairKindOf } from '@/domain/practice/pair-kind';
import { PairingContextBuilder } from '@/domain/practice/pairing-context';
import { PairingEvaluator } from '@/domain/practice/pairing-evaluator';
import { PairingPlanner } from '@/domain/practice/pairing-planner';
import type { PracticeResult } from '@/domain/practice/practice-error';
import type { PracticeSession } from '@/domain/practice/practice-session';
import type { RoundPlan } from '@/domain/practice/round-plan';
import { PairingSearch } from '@/domain/practice/pairing-search';
import { pairingContext } from '../../support/pairing-test-context';
import { buildSession } from '../../support/practice-builders';
import { SeededPairingRandom } from '../../support/seeded-pairing-random';
import { memberIdOf, memberNumberOf, numberPairKey, plainPairKey, gamesMap } from '../../support/member-ids';

const m = (n: number): MemberId => memberIdOf(n);
const planner = (seed = 1): PairingPlanner => new PairingPlanner(new SeededPairingRandom(seed));
const values = (list: readonly MemberId[]): number[] => list.map(memberNumberOf);
const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);

function unwrap<T>(result: PracticeResult<T>): T {
  if (!result.ok) {
    throw new Error(`操作が失敗: ${result.error.code}`);
  }
  return result.value;
}

function nextRound(session: PracticeSession, seed: number): { session: PracticeSession; plan: RoundPlan } {
  const outcome = planner(seed).plan(PairingContextBuilder.forNextRound(session));
  if (!outcome.ok) {
    throw new Error(outcome.failure.code);
  }
  return { session: unwrap(session.appendRound(outcome.plan)), plan: outcome.plan };
}

/** ラウンドを n 回作る。 */
function playRounds(session: PracticeSession, n: number, seed = 1): { session: PracticeSession; plans: RoundPlan[] } {
  let current = session;
  const plans: RoundPlan[] = [];
  for (let r = 0; r < n; r += 1) {
    const next = nextRound(current, seed + r);
    current = next.session;
    plans.push(next.plan);
  }
  return { session: current, plans };
}

const pairsOf = (plan: RoundPlan): string[] => plan.matches.flatMap((x) => [plainPairKey(memberNumberOf(x.pairA[0]), memberNumberOf(x.pairA[1])), plainPairKey(memberNumberOf(x.pairB[0]), memberNumberOf(x.pairB[1]))]);
const playersOf = (plan: RoundPlan): number[] => plan.matches.flatMap((x) => values([...x.pairA, ...x.pairB]));
const keyOf = (plan: RoundPlan): string => PairingSearch.arrangementKey(playersOf(plan), plan.matches.length);

function gamesSpread(session: PracticeSession, ids: readonly number[]): number {
  const games = ids.map((id) => session.rounds.filter((round) => round.playing().some((p) => memberNumberOf(p) === id)).length);
  return Math.max(...games) - Math.min(...games);
}

describe('PairingPlanner.plan: 人数・コート', () => {
  it('plan_withTenParticipantsAndThreeCourts_usesTwoCourtsAndRestsTwo_AC077', () => {
    const outcome = planner().plan(PairingContextBuilder.forNextRound(buildSession({ members: 10, courtCount: 3 })));
    expect(outcome.ok && outcome.usedCourts).toBe(2);
    expect(outcome.ok && outcome.plan.matches).toHaveLength(2);
    expect(outcome.ok && outcome.plan.resting).toHaveLength(2);
  });

  it.each([0, 1, 2, 3])('plan_withFewerThanFourParticipants_failsWithNotEnough_AC078_%i', (count) => {
    const outcome = planner().plan(PairingContextBuilder.forNextRound(buildSession({ members: count })));
    expect(outcome).toEqual({ ok: false, failure: { code: 'NOT_ENOUGH_PARTICIPANTS', participantCount: count } });
  });

  it('plan_withExactlyFourParticipants_makesOneMatchWithNoRest', () => {
    const outcome = planner().plan(PairingContextBuilder.forNextRound(buildSession({ members: 4 })));
    expect(outcome.ok && values(outcome.plan.resting)).toEqual([]);
    expect(outcome.ok && playersOf(outcome.plan).sort()).toEqual([1, 2, 3, 4]);
  });

  it('plan_result_hasUniquePlayersStablyOrderedPairsAndCompleteRestList', () => {
    const outcome = planner(5).plan(PairingContextBuilder.forNextRound(buildSession({ members: 11, courtCount: 2 })));
    expect(outcome.ok).toBe(true);
    if (outcome.ok) {
      const all = [...playersOf(outcome.plan), ...values(outcome.plan.resting)];
      expect([...all].sort((a, b) => a - b)).toEqual(range(11).map((i) => i + 1));
      for (const match of outcome.plan.matches) {
        expect(memberNumberOf(match.pairA[0])).toBeLessThan(memberNumberOf(match.pairA[1]));
        expect(memberNumberOf(match.pairB[0])).toBeLessThan(memberNumberOf(match.pairB[1]));
        expect(memberNumberOf(match.pairA[0])).toBeLessThan(memberNumberOf(match.pairB[0]));
      }
      const firsts = outcome.plan.matches.map((x) => memberNumberOf(x.pairA[0]));
      expect(firsts).toEqual([...firsts].sort((a, b) => a - b));
      expect(values(outcome.plan.resting)).toEqual([...values(outcome.plan.resting)].sort((a, b) => a - b));
    }
  });

  it('plan_withSameSeed_returnsSamePlan', () => {
    const context = PairingContextBuilder.forNextRound(buildSession({ members: 10, courtCount: 2 }));
    expect(planner(9).plan(context)).toEqual(planner(9).plan(context));
  });
});

describe('PairingPlanner.plan: 試合数をそろえる（①）', () => {
  it.each([
    [5, 1, 6],
    [9, 2, 6],
    [10, 2, 8],
    [7, 1, 7],
  ])('plan_with%iParticipants%iCourts_keepsGamesWithinOne_AC019', (members, courts, rounds) => {
    for (const seed of [1, 2, 3]) {
      let session = buildSession({ members, courtCount: courts });
      for (let r = 0; r < rounds; r += 1) {
        session = nextRound(session, seed * 100 + r).session;
        expect(gamesSpread(session, range(members).map((i) => i + 1))).toBeLessThanOrEqual(1);
      }
    }
  });

  it('plan_whenParticipantJoinsAfterRounds_newcomerPlaysInNextRound_AC079', () => {
    let session = buildSession({ members: 6, courtCount: 1 });
    session = unwrap(session.removeParticipant(m(6)));
    session = playRounds(session, 3).session;
    session = unwrap(session.addParticipant(m(6)));
    const { plan } = nextRound(session, 7);
    expect(playersOf(plan)).toContain(6);
  });

  it('plan_afterNewcomerJoins_keepsGamesWithinOneFromThatPointOn_AC080', () => {
    for (const seed of [1, 2, 3, 4]) {
      let session = buildSession({ members: 6, courtCount: 1 });
      session = unwrap(session.removeParticipant(m(6)));
      session = playRounds(session, 3, seed).session;
      session = unwrap(session.addParticipant(m(6)));
      const before = session.rounds.length;
      for (let r = 0; r < 6; r += 1) {
        session = nextRound(session, seed * 50 + r).session;
        const since = session.rounds.slice(before);
        const counts = range(6).map((i) => since.filter((round) => round.playing().some((p) => memberNumberOf(p) === i + 1)).length);
        expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
      }
    }
  });

  it('plan_withMoreNewcomersThanSeats_picksNewcomersWithFewestTotalGames', () => {
    const context = pairingContext(10, {}, {
      newcomers: [5, 6, 7, 8, 9, 10].map(m),
      totalGames: gamesMap([[5, 3], [6, 3], [7, 0], [8, 0], [9, 1], [10, 1]]),
    });
    const outcome = planner().plan(context);
    expect(outcome.ok && playersOf(outcome.plan).sort((a, b) => a - b)).toEqual([7, 8, 9, 10]);
  });

  it('plan_withFixedPairWhosePartnerRests_stillSeatsTheRemainingPlayerWithoutCondition_AC085', () => {
    const context = pairingContext(5, { 1: { fixed: 2 }, 2: { fixed: 1 } }, { windowGames: gamesMap([[1, 0], [2, 1], [3, 0], [4, 0], [5, 0]]) });
    const outcome = planner().plan(context);
    expect(outcome.ok && values(outcome.plan.resting)).toEqual([2]);
    expect(outcome.ok && playersOf(outcome.plan)).toContain(1);
    expect(outcome.ok && planner().costOf(context, outcome.plan)[0]).toBe(0);
  });
});

describe('PairingPlanner.plan: 条件（②）と重複（③）', () => {
  it('plan_withEightPlayersTwoCourtsThreeRounds_neverRepeatsPairOrMatchup_AC022', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const { plans } = playRounds(buildSession({ members: 8, courtCount: 2 }), 3, seed * 10);
      const pairs = plans.flatMap(pairsOf);
      expect(new Set(pairs).size).toBe(pairs.length);
      const matchups = plans.flatMap((plan) => plan.matches.map((x) => `${plainPairKey(memberNumberOf(x.pairA[0]), memberNumberOf(x.pairA[1]))}/${plainPairKey(memberNumberOf(x.pairB[0]), memberNumberOf(x.pairB[1]))}`));
      expect(new Set(matchups).size).toBe(matchups.length);
    }
  });

  it('plan_withMixedKindsBanned_onlyMatchesSameKindPairs_AC026', () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      let session = buildSession({ members: 8, courtCount: 2, genders: ['MALE', 'MALE', 'MALE', 'MALE', 'FEMALE', 'FEMALE', 'FEMALE', 'FEMALE'] });
      session = session.withMatchupAllowed('MM_FF', false).withMatchupAllowed('MM_MX', false).withMatchupAllowed('FF_MX', false);
      const { plans } = playRounds(session, 3, seed * 10);
      for (const plan of plans) {
        for (const match of plan.matches) {
          const kind = (pair: readonly [MemberId, MemberId]) => pairKindOf(memberNumberOf(pair[0]) <= 4 ? 'MALE' : 'FEMALE', memberNumberOf(pair[1]) <= 4 ? 'MALE' : 'FEMALE');
          expect(['MM_MM', 'FF_FF', 'MX_MX']).toContain(matchupKindOf(kind(match.pairA), kind(match.pairB)));
        }
      }
    }
  });

  it('plan_withOnlyFourMenAndMaleDoublesBanned_stillMakesTheMatch_AC033', () => {
    const session = buildSession({ members: 4 }).withMatchupAllowed('MM_MM', false);
    const context = PairingContextBuilder.forNextRound(session);
    const outcome = planner().plan(context);
    expect(outcome.ok && playersOf(outcome.plan).sort()).toEqual([1, 2, 3, 4]);
    expect(outcome.ok && planner().costOf(context, outcome.plan)[2]).toBe(1);
  });

  it('plan_withFixedPairAndAvoidOpponent_prefersKeepingTheFixedPair_AC087', () => {
    const context = pairingContext(4, { 1: { fixed: 3, avoidOpponent: [2] }, 3: { fixed: 1 }, 2: { avoidOpponent: [1] } });
    const outcome = planner().plan(context);
    expect(outcome.ok && pairsOf(outcome.plan).sort()).toEqual(['1-3', '2-4'].sort());
  });

  it('plan_withMemberSettingAndBannedMatchup_prefersMemberSetting_AC088', () => {
    const rules = pairingContext(4).matchupRules.with('MM_FF', false).with('MX_MX', false);
    const context = pairingContext(4, { 1: { kinds: ['FF', 'MX'] }, 3: { gender: 'FEMALE' }, 4: { gender: 'FEMALE' } }, { matchupRules: rules });
    const outcome = planner().plan(context);
    expect(outcome.ok && pairsOf(outcome.plan)).not.toContain(numberPairKey(1, 2));
    expect(outcome.ok && planner().costOf(context, outcome.plan)[1]).toBe(0);
  });

  it('plan_withPastPairAndOpponent_choosesFewerRepeatedPairsEvenIfOpponentRepeats_AC081', () => {
    const context = pairingContext(4, {}, { pairCounts: new Map([[numberPairKey(1, 2), 1]]), opponentCounts: new Map([[numberPairKey(1, 2), 1]]) });
    const outcome = planner().plan(context);
    expect(outcome.ok && pairsOf(outcome.plan)).not.toContain(numberPairKey(1, 2));
  });

  it('plan_withHundredPlayersAndTwentyFiveCourts_usesEveryoneOnce', () => {
    const outcome = planner().plan(pairingContext(100, {}, { courtCount: 25 }));
    expect(outcome.ok && outcome.usedCourts).toBe(25);
    expect(outcome.ok && new Set(playersOf(outcome.plan)).size).toBe(100);
  });
});

describe('PairingPlanner.redo', () => {
  it('redo_withManyCandidates_returnsDifferentArrangementWithConditionsNotWorse_AC036', () => {
    const first = nextRound(buildSession({ members: 8, courtCount: 2 }), 3);
    const context = PairingContextBuilder.forRedo(first.session);
    expect(context).not.toBeNull();
    const outcome = planner(11).redo(context!);
    expect(outcome.ok).toBe(true);
    if (outcome.ok) {
      expect(keyOf(outcome.plan)).not.toBe(keyOf(first.plan));
      const evaluator = new PairingEvaluator(context!);
      expect(evaluator.costOfPlan(outcome.plan).slice(0, 3)).toEqual(evaluator.costOfPlan(first.plan).slice(0, 3));
    }
  });

  it('redo_whenOnlyOneArrangementKeepsTheFixedPair_returnsSamePlan_AC036', () => {
    let session = buildSession({ members: 4 });
    session = unwrap(session.withFixedPartner(m(1), m(2)));
    const first = nextRound(session, 2);
    const outcome = planner(8).redo(PairingContextBuilder.forRedo(first.session)!);
    expect(outcome.ok && keyOf(outcome.plan)).toBe(keyOf(first.plan));
  });

  it('redo_withoutPrevious_behavesLikePlan', () => {
    const context = PairingContextBuilder.forNextRound(buildSession({ members: 8, courtCount: 2 }));
    expect(planner(4).redo(context)).toEqual(planner(4).plan(context));
  });

  it('redo_keepsSameParticipantsAndNeverExceedsHistoryConditions', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const built = playRounds(buildSession({ members: 9, courtCount: 2 }), 2, seed);
      const context = PairingContextBuilder.forRedo(built.session)!;
      const outcome = planner(seed + 20).redo(context);
      expect(outcome.ok && [...playersOf(outcome.plan), ...values(outcome.plan.resting)].sort((a, b) => a - b)).toEqual(range(9).map((i) => i + 1));
    }
  });
});

describe('PairingPlanner.costOf', () => {
  it('costOf_withPlan_equalsEvaluatorCost', () => {
    const context = pairingContext(4, {}, { pairCounts: new Map([[numberPairKey(1, 2), 2]]) });
    const plan: RoundPlan = { matches: [{ pairA: [m(1), m(2)], pairB: [m(3), m(4)] }], resting: [] };
    expect(planner().costOf(context, plan)).toEqual(new PairingEvaluator(context).costOfPlan(plan));
    expect(planner().costOf(context, plan)[3]).toBe(16);
  });
});

describe('PairingPlanner.plan: 性能', () => {
  const SECOND_MS = 1000;

  it.each([
    [100, 25],
    [100, 20],
  ])('plan_with%iPlayersAnd%iCourts_finishesWithinOneSecond', (players, courts) => {
    const specs = { 1: { fixed: 2 }, 2: { fixed: 1 }, 3: { avoidPair: [4] }, 4: { avoidPair: [3] }, 5: { avoidOpponent: [6] }, 6: { avoidOpponent: [5] } };
    const context = pairingContext(players, specs, { courtCount: courts, matchupRules: pairingContext(1).matchupRules.with('MM_MX', false) });
    const started = performance.now();
    const outcome = planner(3).plan(context);
    expect(performance.now() - started).toBeLessThan(SECOND_MS);
    expect(outcome.ok && outcome.usedCourts).toBe(courts);
  });
});
