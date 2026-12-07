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
import { pairingContext } from '../../support/pairing-test-context';
import { buildSession } from '../../support/practice-builders';
import { SeededPairingRandom } from '../../support/seeded-pairing-random';
import { memberIdOf, memberNumberOf, numberPairKey, plainPairKey, gamesMap } from '../../support/member-ids';
/** 乱数の種を変える回数（種によって保証が崩れないことを確かめる）。 */
const SEED_COUNT = 100;
const seeds = Array.from({ length: SEED_COUNT }, (_, i) => i + 1);
/** 全探索が大きい12人の組は1種あたり約0.5秒かかるため、種の数を絞る（DS-18）。 */
const HEAVY_SEED_COUNT = 20;
/** 重い組（12人）の試験の制限時間（ms）。 */
const HEAVY_TIMEOUT_MS = 60_000;
const m = (n: number): MemberId => memberIdOf(n);
const planner = (seed: number): PairingPlanner => new PairingPlanner(new SeededPairingRandom(seed));
const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i + 1);
function unwrap<T>(result: PracticeResult<T>): T {
  if (!result.ok) {
    throw new Error(`操作が失敗: ${result.error.code}`);
  }
  return result.value;
}
/** 次のラウンドを作って追加する。 */
function nextRound(session: PracticeSession, seed: number): { session: PracticeSession; plan: RoundPlan } {
  const outcome = planner(seed).plan(PairingContextBuilder.forNextRound(session));
  if (!outcome.ok) {
    throw new Error(outcome.failure.code);
  }
  return { session: unwrap(session.appendRound(outcome.plan)), plan: outcome.plan };
}
function playRounds(session: PracticeSession, rounds: number, seed: number): { session: PracticeSession; plans: RoundPlan[] } {
  let current = session;
  const plans: RoundPlan[] = [];
  for (let r = 0; r < rounds; r += 1) {
    const next = nextRound(current, seed * 1000 + r);
    current = next.session;
    plans.push(next.plan);
  }
  return { session: current, plans };
}
const pairsOf = (plan: RoundPlan): string[] => plan.matches.flatMap((x) => [plainPairKey(memberNumberOf(x.pairA[0]), memberNumberOf(x.pairA[1])), plainPairKey(memberNumberOf(x.pairB[0]), memberNumberOf(x.pairB[1]))]);
const playersOf = (plan: RoundPlan): number[] => plan.matches.flatMap((x) => [...x.pairA, ...x.pairB].map(memberNumberOf));
const matchupsOf = (plan: RoundPlan): string[] =>
  plan.matches.map((x) => `${plainPairKey(memberNumberOf(x.pairA[0]), memberNumberOf(x.pairA[1]))}/${plainPairKey(memberNumberOf(x.pairB[0]), memberNumberOf(x.pairB[1]))}`);
function spread(session: PracticeSession, ids: readonly number[], fromRound = 0): number {
  const games = ids.map((id) => session.rounds.slice(fromRound).filter((round) => round.playing().some((p) => memberNumberOf(p) === id)).length);
  return Math.max(...games) - Math.min(...games);
}
describe('PairingPlanner の保証（乱数の種を100通り変えても崩れない）', () => {
  it.each([
    [5, 1, 5, SEED_COUNT],
    [7, 1, 7, SEED_COUNT],
    [8, 2, 5, SEED_COUNT],
    [9, 2, 5, SEED_COUNT],
    [10, 3, 5, SEED_COUNT],
    [12, 3, 4, HEAVY_SEED_COUNT],
  ])('plan_with%iPlayers%iCourts_keepsWindowGamesWithinOneForEverySeed_AC019', (members, courts, rounds, seedCount) => {
    for (const seed of seeds.slice(0, seedCount)) {
      let session = buildSession({ members, courtCount: courts });
      for (let r = 0; r < rounds; r += 1) {
        session = nextRound(session, seed * 1000 + r).session;
        expect(spread(session, range(members)), `種${seed}・ラウンド${r + 1}`).toBeLessThanOrEqual(1);
      }
    }
  }, HEAVY_TIMEOUT_MS);
  it('plan_withEightPlayersTwoCourtsThreeRounds_neverRepeatsPairOrMatchupForEverySeed_AC022', () => {
    for (const seed of seeds) {
      const { plans } = playRounds(buildSession({ members: 8, courtCount: 2 }), 3, seed);
      const pairs = plans.flatMap(pairsOf);
      expect(new Set(pairs).size, `種${seed}: ペア`).toBe(pairs.length);
      const matchups = plans.flatMap(matchupsOf);
      expect(new Set(matchups).size, `種${seed}: 対戦`).toBe(matchups.length);
    }
  });
  it('plan_withMixedKindsBanned_onlyMatchesSameKindPairsForEverySeed_AC026', () => {
    const genders = ['MALE', 'MALE', 'MALE', 'MALE', 'FEMALE', 'FEMALE', 'FEMALE', 'FEMALE'] as const;
    for (const seed of seeds) {
      const session = buildSession({ members: 8, courtCount: 2, genders: [...genders] })
        .withMatchupAllowed('MM_FF', false)
        .withMatchupAllowed('MM_MX', false)
        .withMatchupAllowed('FF_MX', false);
      const { plans } = playRounds(session, 3, seed);
      const genderOf = (id: MemberId): 'MALE' | 'FEMALE' => (memberNumberOf(id) <= 4 ? 'MALE' : 'FEMALE');
      for (const plan of plans) {
        for (const match of plan.matches) {
          const kindA = pairKindOf(genderOf(match.pairA[0]), genderOf(match.pairA[1]));
          const kindB = pairKindOf(genderOf(match.pairB[0]), genderOf(match.pairB[1]));
          expect(['MM_MM', 'FF_FF', 'MX_MX'], `種${seed}`).toContain(matchupKindOf(kindA, kindB));
        }
      }
    }
  });
  it('plan_withOnlyFourMenAndMaleDoublesBanned_stillMakesTheMatchForEverySeed_AC033', () => {
    for (const seed of seeds) {
      const context = PairingContextBuilder.forNextRound(buildSession({ members: 4 }).withMatchupAllowed('MM_MM', false));
      const outcome = planner(seed).plan(context);
      expect(outcome.ok && playersOf(outcome.plan).sort()).toEqual([1, 2, 3, 4]);
      expect(outcome.ok && planner(seed).costOf(context, outcome.plan)[2]).toBe(1);
    }
  });
  it('plan_withTenPlayersThreeCourts_usesTwoCourtsAndRestsTwoForEverySeed_AC077', () => {
    for (const seed of seeds) {
      const outcome = planner(seed).plan(PairingContextBuilder.forNextRound(buildSession({ members: 10, courtCount: 3 })));
      expect(outcome.ok && outcome.usedCourts, `種${seed}`).toBe(2);
      expect(outcome.ok && outcome.plan.resting.length).toBe(2);
    }
  });
  it('plan_whenParticipantJoinsAfterRounds_newcomerPlaysNextAndWindowStaysWithinOneForEverySeed_AC079_AC080', () => {
    for (const seed of seeds) {
      let session = unwrap(buildSession({ members: 6, courtCount: 1 }).removeParticipant(m(6)));
      session = playRounds(session, 3, seed).session;
      session = unwrap(session.addParticipant(m(6)));
      const before = session.rounds.length;
      const first = nextRound(session, seed * 1000 + 50);
      expect(playersOf(first.plan), `種${seed}: 新しく入った人が最初のラウンドで出場`).toContain(6);
      session = first.session;
      for (let r = 1; r < 6; r += 1) {
        session = nextRound(session, seed * 1000 + 50 + r).session;
        expect(spread(session, range(6), before), `種${seed}・追加後${r + 1}ラウンド目`).toBeLessThanOrEqual(1);
      }
    }
  });
  it('plan_withFixedPairAndAvoidOpponent_keepsTheFixedPairForEverySeed_AC087', () => {
    for (const seed of seeds) {
      const context = pairingContext(4, { 1: { fixed: 3, avoidOpponent: [2] }, 3: { fixed: 1 }, 2: { avoidOpponent: [1] } });
      const outcome = planner(seed).plan(context);
      expect(outcome.ok && pairsOf(outcome.plan).sort(), `種${seed}`).toEqual(['1-3', '2-4'].sort());
    }
  });
  it('plan_withMemberSettingAndBannedMatchup_prefersMemberSettingForEverySeed_AC088', () => {
    for (const seed of seeds) {
      const rules = pairingContext(4).matchupRules.with('MM_FF', false).with('MX_MX', false);
      const context = pairingContext(4, { 1: { kinds: ['FF', 'MX'] }, 3: { gender: 'FEMALE' }, 4: { gender: 'FEMALE' } }, { matchupRules: rules });
      const outcome = planner(seed).plan(context);
      expect(outcome.ok && pairsOf(outcome.plan), `種${seed}`).not.toContain(numberPairKey(1, 2));
      expect(outcome.ok && planner(seed).costOf(context, outcome.plan)[1]).toBe(0);
    }
  });
  it('plan_withPastPairAndOpponent_choosesFewerRepeatedPairsForEverySeed_AC081', () => {
    for (const seed of seeds) {
      const context = pairingContext(4, {}, { pairCounts: new Map([[numberPairKey(1, 2), 1]]), opponentCounts: new Map([[numberPairKey(1, 2), 1]]) });
      const outcome = planner(seed).plan(context);
      expect(outcome.ok && pairsOf(outcome.plan), `種${seed}`).not.toContain(numberPairKey(1, 2));
    }
  });
  it('plan_withFixedPairWhosePartnerRests_seatsTheRemainingPlayerWithoutConditionForEverySeed_AC085', () => {
    for (const seed of seeds) {
      const context = pairingContext(5, { 1: { fixed: 2 }, 2: { fixed: 1 } }, { windowGames: gamesMap([[1, 0], [2, 1], [3, 0], [4, 0], [5, 0]]) });
      const outcome = planner(seed).plan(context);
      expect(outcome.ok && outcome.plan.resting.map(memberNumberOf), `種${seed}`).toEqual([2]);
      expect(outcome.ok && planner(seed).costOf(context, outcome.plan)[0]).toBe(0);
    }
  });
  it('redo_withManyCandidates_neverWorsensConditionsAndKeepsParticipantsForEverySeed_AC036', () => {
    for (const seed of seeds) {
      const built = nextRound(buildSession({ members: 8, courtCount: 2 }), seed);
      const context = PairingContextBuilder.forRedo(built.session);
      expect(context).not.toBeNull();
      const outcome = planner(seed + 500).redo(context!);
      expect(outcome.ok, `種${seed}`).toBe(true);
      if (outcome.ok) {
        const evaluator = new PairingEvaluator(context!);
        const redone = evaluator.costOfPlan(outcome.plan);
        const original = evaluator.costOfPlan(built.plan);
        expect(redone.slice(0, 3), `種${seed}`).toEqual(original.slice(0, 3));
        expect([...playersOf(outcome.plan), ...outcome.plan.resting.map(memberNumberOf)].sort((a, b) => a - b)).toEqual(range(8));
      }
    }
  });
});
