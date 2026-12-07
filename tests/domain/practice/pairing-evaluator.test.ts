import { describe, expect, it } from 'vitest';
import { MatchupRules } from '@/domain/practice/matchup-rules';
import type { MemberId } from '@/domain/practice/member-id';
import { PairingCost } from '@/domain/practice/pairing-cost';
import { PairingEvaluator } from '@/domain/practice/pairing-evaluator';
import type { RoundPlan } from '@/domain/practice/round-plan';
import { pairingContext as context } from '../../support/pairing-test-context';
import { memberIdOf, numberPairKey, gamesMap } from '../../support/member-ids';

const m = (n: number): MemberId => memberIdOf(n);

/** 番号は ID-1。1試合 [A1,A2,B1,B2] を ID で書く。 */
const slotsOf = (...ids: number[]): number[] => ids.map((id) => id - 1);
const better = (a: PairingCost, b: PairingCost): boolean => PairingCost.compare(a, b) < 0;

describe('PairingEvaluator.evaluate', () => {
  it('evaluate_withNoConditions_returnsPerfectCostWithTotalGamesOnly', () => {
    const ev = new PairingEvaluator(context(4, {}, { totalGames: gamesMap([[1, 2], [2, 0], [3, 1], [4, 1]]) }));
    expect(ev.evaluate(slotsOf(1, 2, 3, 4), 1)).toEqual([0, 0, 0, 0, 4]);
    expect(PairingCost.isPerfect(ev.evaluate(slotsOf(1, 2, 3, 4), 1))).toBe(true);
  });

  it('evaluate_withFixedPairBrokenAndAvoidOpponent_rankFixedPairAboveAvoidOpponent_AC087', () => {
    const ev = new PairingEvaluator(context(4, { 1: { fixed: 3, avoidOpponent: [2] }, 3: { fixed: 1 }, 2: { avoidOpponent: [1] } }));
    const keepsFixed = ev.evaluate(slotsOf(1, 3, 2, 4), 1);
    const breaksFixed = ev.evaluate(slotsOf(1, 2, 3, 4), 1);
    expect(keepsFixed.slice(0, 2)).toEqual([0, 1]);
    expect(breaksFixed.slice(0, 2)).toEqual([1, 0]);
    expect(better(keepsFixed, breaksFixed)).toBe(true);
  });

  it('evaluate_withFixedPairWhosePartnerRests_doesNotCountViolation_AC085', () => {
    const ev = new PairingEvaluator(context(5, { 1: { fixed: 2 }, 2: { fixed: 1 } }));
    expect(ev.evaluate(slotsOf(1, 3, 4, 5), 1)[0]).toBe(0);
    expect(ev.evaluate(slotsOf(1, 3, 2, 4), 1)[0]).toBe(1);
    expect(ev.evaluate(slotsOf(1, 2, 3, 4), 1)[0]).toBe(0);
  });

  it('evaluate_withDisallowedPairKindAndBannedMatchup_rankMemberSettingAboveMatchupKind_AC088', () => {
    const rules = MatchupRules.allAllowed().with('MM_FF', false).with('MX_MX', false);
    const ev = new PairingEvaluator(
      context(4, { 1: { kinds: ['FF', 'MX'] }, 2: {}, 3: { gender: 'FEMALE' }, 4: { gender: 'FEMALE' } }, { matchupRules: rules }),
    );
    const maleDoubles = ev.evaluate(slotsOf(1, 2, 3, 4), 1);
    const mixed = ev.evaluate(slotsOf(1, 3, 2, 4), 1);
    expect(maleDoubles.slice(1, 3)).toEqual([1, 1]);
    expect(mixed.slice(1, 3)).toEqual([0, 1]);
    expect(better(mixed, maleDoubles)).toBe(true);
  });

  it('evaluate_withAvoidPairAndAvoidOpponent_countsEachViolatingPairOnce', () => {
    const ev = new PairingEvaluator(context(4, { 1: { avoidPair: [2] }, 2: { avoidPair: [1] }, 3: { avoidOpponent: [1, 2] } }));
    // 1-2 が同じペア（1件）＋ 3 と 1・3 と 2 が敵側（2件）
    expect(ev.evaluate(slotsOf(1, 2, 3, 4), 1)[1]).toBe(3);
    // 1 と 3 は同じペアで、3 と 2 だけが敵側（1件）
    expect(ev.evaluate(slotsOf(1, 3, 2, 4), 1)[1]).toBe(1);
  });

  it('evaluate_withRepeatedPairAndOpponent_weightsPairEightAndOpponentOne_AC081', () => {
    const ev = new PairingEvaluator(context(4, {}, { pairCounts: new Map([[numberPairKey(1, 2), 1]]), opponentCounts: new Map([[numberPairKey(1, 2), 1]]) }));
    const repeatsPair = ev.evaluate(slotsOf(1, 2, 3, 4), 1);
    const repeatsOpponent = ev.evaluate(slotsOf(1, 3, 2, 4), 1);
    expect(repeatsPair[3]).toBe(8);
    expect(repeatsOpponent[3]).toBe(1);
    expect(better(repeatsOpponent, repeatsPair)).toBe(true);
  });

  it('evaluate_withTwoMatches_sumsCostsOfEveryMatch', () => {
    const ev = new PairingEvaluator(context(8, {}, { pairCounts: new Map([[numberPairKey(1, 2), 2], [numberPairKey(5, 6), 1]]), totalGames: gamesMap([[1, 1], [8, 3]]) }));
    expect(ev.evaluate(slotsOf(1, 2, 3, 4, 5, 6, 7, 8), 2)).toEqual([0, 0, 0, 24, 4]);
  });

  it('evaluate_calledTwiceWithDifferentSlots_doesNotCarryOverState', () => {
    const ev = new PairingEvaluator(context(5, { 1: { fixed: 2 }, 2: { fixed: 1 } }));
    expect(ev.evaluate(slotsOf(1, 3, 2, 4), 1)[0]).toBe(1);
    expect(ev.evaluate(slotsOf(1, 3, 4, 5), 1)[0]).toBe(0);
  });

  it('evaluate_withZeroMatches_returnsZeroCost', () => {
    expect(new PairingEvaluator(context(4)).evaluate([], 0)).toEqual([0, 0, 0, 0, 0]);
  });

  it('constructor_withSettingReferencingNonParticipant_ignoresIt', () => {
    const ev = new PairingEvaluator(context(4, { 1: { avoidPair: [99], avoidOpponent: [99] } }));
    expect(ev.evaluate(slotsOf(1, 2, 3, 4), 1)).toEqual([0, 0, 0, 0, 0]);
  });
});

describe('PairingEvaluator.costOfPlan', () => {
  it('costOfPlan_withPlan_equalsEvaluateOfSameSlots', () => {
    const ctx = context(6, { 1: { fixed: 2 }, 2: { fixed: 1 }, 3: { avoidOpponent: [5] } }, { pairCounts: new Map([[numberPairKey(3, 4), 1]]) });
    const ev = new PairingEvaluator(ctx);
    const plan: RoundPlan = { matches: [{ pairA: [m(1), m(3)], pairB: [m(4), m(5)] }], resting: [m(2), m(6)] };
    expect(ev.costOfPlan(plan)).toEqual(ev.evaluate(slotsOf(1, 3, 4, 5), 1));
  });

  it('costOfPlan_withUnknownMember_throwsDomainValidationError', () => {
    const plan: RoundPlan = { matches: [{ pairA: [m(1), m(2)], pairB: [m(3), m(99)] }], resting: [] };
    expect(() => new PairingEvaluator(context(4)).costOfPlan(plan)).toThrow(expect.objectContaining({ issues: [{ field: 'plan', code: 'INVALID_FORMAT' }] }));
  });
});
