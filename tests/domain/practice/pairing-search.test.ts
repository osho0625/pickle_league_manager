import { describe, expect, it } from 'vitest';
import { PairingCost } from '@/domain/practice/pairing-cost';
import { PairingEvaluator } from '@/domain/practice/pairing-evaluator';
import { EXHAUSTIVE_LIMIT, HILL_CLIMB_RESTARTS, HILL_CLIMB_STEPS } from '@/domain/practice/pairing-limits';
import { PairingSearch } from '@/domain/practice/pairing-search';
import type { SearchInput } from '@/domain/practice/pairing-search';
import type { PairingContext } from '@/domain/practice/pairing-context';
import { pairingContext } from '../../support/pairing-test-context';
import { SeededPairingRandom } from '../../support/seeded-pairing-random';
import { numberPairKey, gamesMap } from '../../support/member-ids';

const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);
const searchOf = (context: PairingContext, seed = 1): PairingSearch => new PairingSearch(new PairingEvaluator(context), new SeededPairingRandom(seed));
const everyone = (n: number, matchCount: number): SearchInput => ({ required: [], pool: range(n), pick: matchCount * 4, matchCount, forbiddenKey: null });

describe('PairingSearch.countArrangements', () => {
  it.each([
    [4, 4, 1, 3],
    [8, 8, 2, 315],
    [12, 12, 3, 155_925],
    [5, 4, 1, 15],
    [6, 4, 1, 45],
  ])('countArrangements_pool%i_pick%i_courts%i_returns%i', (pool, pick, courts, expected) => {
    expect(PairingSearch.countArrangements(pool, pick, courts)).toBe(expected);
  });

  it('countArrangements_overTheLimit_returnsLimitPlusOne', () => {
    expect(PairingSearch.countArrangements(20, 8, 2)).toBe(EXHAUSTIVE_LIMIT + 1);
    expect(PairingSearch.countArrangements(100, 100, 25)).toBe(EXHAUSTIVE_LIMIT + 1);
  });

  it('countArrangements_withPoolLargerThanPick_multipliesChoicesAndPartitions', () => {
    expect(PairingSearch.countArrangements(9, 8, 2)).toBe(9 * 315);
  });

  it('countArrangements_whenPartitionsAloneExceedTheLimit_returnsLimitPlusOne', () => {
    expect(PairingSearch.countArrangements(16, 16, 4)).toBe(EXHAUSTIVE_LIMIT + 1);
    expect(PairingSearch.countArrangements(13, 12, 3)).toBe(EXHAUSTIVE_LIMIT + 1);
  });
});

describe('PairingSearch.arrangementKey', () => {
  it('arrangementKey_withDifferentOrderInsidePairsAndSides_returnsSameKey', () => {
    const a = PairingSearch.arrangementKey([1, 2, 3, 4], 1);
    expect(PairingSearch.arrangementKey([4, 3, 2, 1], 1)).toBe(a);
    expect(PairingSearch.arrangementKey([2, 1, 4, 3], 1)).toBe(a);
    expect(PairingSearch.arrangementKey([3, 4, 1, 2], 1)).toBe(a);
  });

  it('arrangementKey_withDifferentPairing_returnsDifferentKey', () => {
    expect(PairingSearch.arrangementKey([1, 3, 2, 4], 1)).not.toBe(PairingSearch.arrangementKey([1, 2, 3, 4], 1));
  });

  it('arrangementKey_withMatchesInDifferentCourtOrder_returnsSameKey', () => {
    expect(PairingSearch.arrangementKey([5, 6, 7, 8, 1, 2, 3, 4], 2)).toBe(PairingSearch.arrangementKey([1, 2, 3, 4, 5, 6, 7, 8], 2));
  });

  it('arrangementKey_withNumbersOverNine_sortsNumericallyNotAlphabetically', () => {
    expect(PairingSearch.arrangementKey([10, 11, 2, 3, 4, 5, 6, 7], 2)).toBe('2,3,10,11;4,5,6,7');
  });
});

describe('PairingSearch.searchExhaustive', () => {
  it('searchExhaustive_withFixedPair_returnsArrangementThatKeepsThePair', () => {
    const search = searchOf(pairingContext(4, { 1: { fixed: 2 }, 2: { fixed: 1 } }));
    const outcome = search.searchExhaustive(everyone(4, 1));
    expect(outcome?.cost).toEqual([0, 0, 0, 0, 0]);
    expect(PairingSearch.arrangementKey(outcome?.slots ?? [], 1)).toBe('0,1,2,3');
    expect(search.evaluationCount).toBe(3);
  });

  it('searchExhaustive_withPool_evaluatesEveryChoiceAndLeavesOutPlayersWithManyGames', () => {
    const search = searchOf(pairingContext(6, {}, { totalGames: gamesMap([[5, 9], [6, 9]]) }));
    const outcome = search.searchExhaustive(everyone(6, 1));
    expect(search.evaluationCount).toBe(45);
    expect([...(outcome?.slots ?? [])].sort()).toEqual([0, 1, 2, 3]);
  });

  it('searchExhaustive_withRequiredPlayers_alwaysKeepsThem', () => {
    const context = pairingContext(6, {}, { totalGames: gamesMap([[1, 9], [2, 9]]) });
    const outcome = searchOf(context).searchExhaustive({ required: [0, 1], pool: [2, 3, 4, 5], pick: 2, matchCount: 1, forbiddenKey: null });
    expect(outcome?.slots).toEqual(expect.arrayContaining([0, 1]));
    expect(outcome?.slots).toHaveLength(4);
  });

  it('searchExhaustive_withEqualCosts_picksDifferentArrangementsForDifferentSeeds', () => {
    const keys = new Set(
      range(30).map((seed) => PairingSearch.arrangementKey(searchOf(pairingContext(4), seed + 1).searchExhaustive(everyone(4, 1))?.slots ?? [], 1)),
    );
    expect(keys.size).toBe(3);
  });

  it('searchExhaustive_withSameSeed_returnsSameArrangement', () => {
    const first = searchOf(pairingContext(8), 7).searchExhaustive(everyone(8, 2));
    const second = searchOf(pairingContext(8), 7).searchExhaustive(everyone(8, 2));
    expect(first).toEqual(second);
  });

  it('searchExhaustive_withForbiddenKey_neverReturnsThatArrangement', () => {
    const forbiddenKey = PairingSearch.arrangementKey([0, 1, 2, 3], 1);
    for (const seed of range(10)) {
      const outcome = searchOf(pairingContext(4, { 1: { fixed: 2 }, 2: { fixed: 1 } }), seed + 1).searchExhaustive({ ...everyone(4, 1), forbiddenKey });
      expect(PairingSearch.arrangementKey(outcome?.slots ?? [], 1)).not.toBe(forbiddenKey);
    }
  });

  it('searchExhaustive_whenForbiddenKeyIsTheOnlyArrangement_returnsNull', () => {
    const input: SearchInput = { required: [], pool: [], pick: 0, matchCount: 0, forbiddenKey: '' };
    expect(searchOf(pairingContext(4)).searchExhaustive(input)).toBeNull();
  });
});

describe('PairingSearch.searchHillClimb', () => {
  it('searchHillClimb_withNoConditions_stopsEarlyWithPerfectCost', () => {
    const search = searchOf(pairingContext(16));
    const outcome = search.searchHillClimb(everyone(16, 4));
    expect(PairingCost.isPerfect(outcome?.cost ?? [1, 0, 0, 0, 0])).toBe(true);
    expect(search.evaluationCount).toBeLessThan(200);
  });

  it('searchHillClimb_withUnsatisfiableConditions_neverExceedsTheEvaluationLimit', () => {
    const all = new Map<string, number>();
    for (const a of range(16)) {
      for (const b of range(16)) {
        if (a < b) {
          all.set(numberPairKey(a + 1, b + 1), 1);
        }
      }
    }
    const search = searchOf(pairingContext(16, {}, { pairCounts: all, opponentCounts: all }));
    expect(search.searchHillClimb(everyone(16, 4))).not.toBeNull();
    expect(search.evaluationCount).toBeLessThanOrEqual(HILL_CLIMB_RESTARTS * HILL_CLIMB_STEPS);
    expect(search.evaluationCount).toBeGreaterThan(20_000);
  });

  it('searchHillClimb_withFixedPairs_keepsThemTogether', () => {
    const specs = { 1: { fixed: 2 }, 2: { fixed: 1 }, 3: { fixed: 4 }, 4: { fixed: 3 }, 5: { fixed: 6 }, 6: { fixed: 5 } };
    for (const seed of range(5)) {
      const outcome = searchOf(pairingContext(12, specs), seed + 1).searchHillClimb(everyone(12, 3));
      expect(outcome?.cost[0]).toBe(0);
    }
  });

  it('searchHillClimb_withPoolLargerThanPick_usesEachPlayerOnceAndKeepsRequired', () => {
    const outcome = searchOf(pairingContext(14)).searchHillClimb({ required: [0, 1], pool: range(14).slice(2), pick: 6, matchCount: 2, forbiddenKey: null });
    const slots = outcome?.slots ?? [];
    expect(slots).toHaveLength(8);
    expect(new Set(slots).size).toBe(8);
    expect(slots).toEqual(expect.arrayContaining([0, 1]));
  });

  it('searchHillClimb_withForbiddenKey_neverReturnsThatArrangement', () => {
    const forbiddenKey = PairingSearch.arrangementKey([0, 1, 2, 3], 1);
    for (const seed of range(10)) {
      const outcome = searchOf(pairingContext(4, { 1: { fixed: 2 }, 2: { fixed: 1 } }), seed + 1).searchHillClimb({ ...everyone(4, 1), forbiddenKey });
      expect(outcome === null || PairingSearch.arrangementKey(outcome.slots, 1) !== forbiddenKey).toBe(true);
    }
  });

  it('searchHillClimb_withSameSeed_returnsSameResult', () => {
    const context = pairingContext(12, { 1: { fixed: 2 }, 2: { fixed: 1 } });
    expect(searchOf(context, 3).searchHillClimb(everyone(12, 3))).toEqual(searchOf(context, 3).searchHillClimb(everyone(12, 3)));
  });
});
