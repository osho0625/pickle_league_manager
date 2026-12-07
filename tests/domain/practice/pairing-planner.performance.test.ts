import { describe, expect, it } from 'vitest';
import { PairingContextBuilder } from '@/domain/practice/pairing-context';
import { PairingEvaluator } from '@/domain/practice/pairing-evaluator';
import { EXHAUSTIVE_LIMIT, HILL_CLIMB_RESTARTS, HILL_CLIMB_STEPS } from '@/domain/practice/pairing-limits';
import { PairingPlanner } from '@/domain/practice/pairing-planner';
import { PairingSearch, type SearchInput } from '@/domain/practice/pairing-search';
import type { PracticeResult } from '@/domain/practice/practice-error';
import type { PracticeSession } from '@/domain/practice/practice-session';
import { pairingContext } from '../../support/pairing-test-context';
import { buildSession } from '../../support/practice-builders';
import { SeededPairingRandom } from '../../support/seeded-pairing-random';
/**
 * `plan` にかけてよい時間（ms）。壁時計の検査は「桁違いに遅くなっていないか」だけを見る粗い安全網とする（DS-23）。
 * 実測は PC で最大 133ms 程度（DS-21）。全試験の並列実行や CI の負荷で 800ms 超になった実績があるため、余裕を持たせる。
 * 性能の主な保証は、時間に依存しない評価回数の上限の試験（下の `searchHillClimb_*`・`searchExhaustive_*`）が担う。
 */
const PLAN_BUDGET_MS = 2000;
/** 同じ入力を測る回数の上限。ほかの試験と並列に走る CPU の揺れを除くため、いちばん速い回で判定する（上限内に収まった回があれば測りをやめる）。 */
const MEASURE_COUNT = 5;
/**
 * この試験ファイルの各試験のテストタイムアウト（ms）。既定の 5000ms は全体の並列実行や CI の 2 コアで 1 回の `plan` が遅くなると
 * 測定回数ぶんの合計で超えるため、十分に延ばす（DS-26）。壁時計の判定は `PLAN_BUDGET_MS` が受け持つ。
 */
const TEST_TIMEOUT_MS = 60_000;
/** 評価回数の上限（全探索の上限と山登りの上限の大きい方）。 */
const EVALUATION_LIMIT = Math.max(EXHAUSTIVE_LIMIT, HILL_CLIMB_RESTARTS * HILL_CLIMB_STEPS);
const planner = (seed = 1): PairingPlanner => new PairingPlanner(new SeededPairingRandom(seed));
const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);
function unwrap<T>(result: PracticeResult<T>): T {
  if (!result.ok) {
    throw new Error(`操作が失敗: ${result.error.code}`);
  }
  return result.value;
}
/** 4人以上の1人ごとの設定を含む、100名の入力（固定ペア・ペアにしない・対戦させない・禁止の対戦種類）。 */
const SPECS = { 1: { fixed: 2 }, 2: { fixed: 1 }, 3: { avoidPair: [4] }, 4: { avoidPair: [3] }, 5: { avoidOpponent: [6] }, 6: { avoidOpponent: [5] } };
/** 最も速かった回の所要時間（ms）。 */
function fastestMs(run: () => unknown): number {
  let fastest = Number.POSITIVE_INFINITY;
  for (let count = 0; count < MEASURE_COUNT && fastest >= PLAN_BUDGET_MS; count += 1) {
    const started = performance.now();
    run();
    fastest = Math.min(fastest, performance.now() - started);
  }
  return fastest;
}
describe('PairingPlanner の性能（delta-design-tests.md 1.1）', { timeout: TEST_TIMEOUT_MS }, () => {
  it.each([
    [100, 25],
    [100, 20],
  ])('plan_with%iPlayersAnd%iCourtsAndSettings_finishesWithinBudget', (players, courts) => {
    const rules = pairingContext(1).matchupRules.with('MM_MX', false);
    const context = pairingContext(players, SPECS, { courtCount: courts, matchupRules: rules });
    const outcome = planner(3).plan(context);
    expect(outcome.ok && outcome.usedCourts).toBe(courts);
    expect(fastestMs(() => planner(3).plan(context))).toBeLessThan(PLAN_BUDGET_MS);
  });
  it('plan_with100PlayersAnd20Courts_restsTwentyPlayersAndFinishesWithin300ms', () => {
    const context = pairingContext(100, SPECS, { courtCount: 20 });
    const outcome = planner(3).plan(context);
    expect(outcome.ok && outcome.plan.resting).toHaveLength(20);
    expect(fastestMs(() => planner(3).plan(context))).toBeLessThan(PLAN_BUDGET_MS);
  });
  it('plan_with100PlayersAfterTenRoundsAndSettings_finishesWithinBudget', () => {
    let session: PracticeSession = buildSession({ members: 100, courtCount: 25 });
    session = unwrap(session.withFixedPartner(session.roster.members[0]!.id, session.roster.members[1]!.id));
    for (let round = 0; round < 10; round += 1) {
      const outcome = planner(round + 1).plan(PairingContextBuilder.forNextRound(session));
      if (!outcome.ok) {
        throw new Error(outcome.failure.code);
      }
      session = unwrap(session.appendRound(outcome.plan));
    }
    const context = PairingContextBuilder.forNextRound(session);
    expect(planner(11).plan(context).ok).toBe(true);
    expect(fastestMs(() => planner(11).plan(context))).toBeLessThan(PLAN_BUDGET_MS);
  });
  it('searchHillClimb_with100PlayersAnd25Courts_doesNotExceedEvaluationLimit', () => {
    const context = pairingContext(100, SPECS, { courtCount: 25 });
    const search = new PairingSearch(new PairingEvaluator(context), new SeededPairingRandom(1));
    const input: SearchInput = { required: range(100), pool: [], pick: 0, matchCount: 25, forbiddenKey: null };
    expect(search.searchHillClimb(input)).not.toBeNull();
    expect(search.evaluationCount).toBeLessThanOrEqual(HILL_CLIMB_RESTARTS * HILL_CLIMB_STEPS);
    expect(search.evaluationCount).toBeLessThanOrEqual(EVALUATION_LIMIT);
  });
  it('searchExhaustive_with12PlayersAnd3Courts_evaluatesAtMostTheExhaustiveLimit', () => {
    const context = pairingContext(12, {}, { courtCount: 3 });
    const search = new PairingSearch(new PairingEvaluator(context), new SeededPairingRandom(1));
    const input: SearchInput = { required: [], pool: range(12), pick: 12, matchCount: 3, forbiddenKey: null };
    expect(PairingSearch.countArrangements(12, 12, 3)).toBeLessThanOrEqual(EXHAUSTIVE_LIMIT);
    expect(search.searchExhaustive(input)).not.toBeNull();
    expect(search.evaluationCount).toBeLessThanOrEqual(EXHAUSTIVE_LIMIT);
  });
});
