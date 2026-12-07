import { DomainValidationError } from '@/domain/errors/domain-errors';
import type { MemberId } from '@/domain/practice/member-id';
import { PairingCost } from '@/domain/practice/pairing-cost';
import type { PairingContext } from '@/domain/practice/pairing-context';
import { PairingEvaluator } from '@/domain/practice/pairing-evaluator';
import { EXHAUSTIVE_LIMIT } from '@/domain/practice/pairing-limits';
import type { PairingRandom } from '@/domain/practice/pairing-random';
import { PairingSearch } from '@/domain/practice/pairing-search';
import type { SearchInput } from '@/domain/practice/pairing-search';
import type { RoundPlan } from '@/domain/practice/round-plan';

/** 1試合に出る人数。 */
const PLAYERS_PER_MATCH = 4;
/** 同じ試合数の途中参加者の並びを乱数で決めるときの、乱数の幅。 */
const TIE_BREAK_RANGE = 1_000_000;

/** ペア決めの失敗。ラウンドは作らない（AC-078）。 */
export interface PairingFailure {
  readonly code: 'NOT_ENOUGH_PARTICIPANTS';
  readonly participantCount: number;
}

/** ペア決めの結果。 */
export type PairingOutcome =
  | { readonly ok: true; readonly plan: RoundPlan; readonly usedCourts: number }
  | { readonly ok: false; readonly failure: PairingFailure };

/** 出場者の候補（①）を決めた結果。番号は参加者の並びの位置。 */
interface Candidates {
  readonly required: readonly number[];
  readonly pool: readonly number[];
  readonly pick: number;
}

/**
 * 自動ペア決め。①試合数をそろえる（出場者の候補を窓の試合数で絞る）→ ②条件 → ③重複の順に、費用が最小の配置を探して `RoundPlan` にする。
 * 乱数は注入される（`Math.random` を使わない）。
 */
export class PairingPlanner {
  constructor(private readonly random: PairingRandom) {}

  /**
   * 次のラウンドの組み合わせを作る。参加者が4人未満なら失敗（例外にしない）。
   * @param context ペア決めの入力
   */
  plan(context: PairingContext): PairingOutcome {
    return this.search(context, null).outcome;
  }

  /**
   * 最新ラウンドを作り直す。①②を満たす別の配置があれば直前と異なる組み合わせにし、候補が1つだけ・別の配置が条件を悪化させるときは同じ配置を返す（AC-036）。
   * `context.previous` が null なら `plan` と同じ。
   * @param context 作り直しの入力
   */
  redo(context: PairingContext): PairingOutcome {
    const previous = context.previous;
    if (previous === null) {
      return this.plan(context);
    }
    const evaluator = new PairingEvaluator(context);
    const forbidden = PairingSearch.arrangementKey(this.slotsOf(context, previous), previous.matches.length);
    const found = this.search(context, forbidden);
    if (!found.outcome.ok || found.cost === null) {
      return found.outcome;
    }
    const worse = PairingCost.compareConditions(found.cost, evaluator.costOfPlan(previous)) > 0;
    return worse ? { ok: true, plan: previous, usedCourts: previous.matches.length } : found.outcome;
  }

  /**
   * 計画の費用を評価する（試験用）。
   * @param context ペア決めの入力
   * @param plan 評価する計画
   */
  costOf(context: PairingContext, plan: RoundPlan): PairingCost {
    return new PairingEvaluator(context).costOfPlan(plan);
  }

  private search(context: PairingContext, forbiddenKey: string | null): { outcome: PairingOutcome; cost: PairingCost | null } {
    const count = context.participants.length;
    if (count < PLAYERS_PER_MATCH) {
      return { outcome: { ok: false, failure: { code: 'NOT_ENOUGH_PARTICIPANTS', participantCount: count } }, cost: null };
    }
    const matchCount = Math.min(context.courtCount, Math.floor(count / PLAYERS_PER_MATCH));
    const candidates = this.candidatesOf(context, matchCount * PLAYERS_PER_MATCH);
    const input: SearchInput = { ...candidates, matchCount, forbiddenKey };
    const searcher = new PairingSearch(new PairingEvaluator(context), this.random);
    const exhaustive = PairingSearch.countArrangements(candidates.pool.length, candidates.pick, matchCount) <= EXHAUSTIVE_LIMIT;
    const found = exhaustive ? searcher.searchExhaustive(input) : searcher.searchHillClimb(input);
    if (found === null) {
      throw new DomainValidationError([{ field: 'plan', code: 'INVALID_FORMAT' }]);
    }
    return { outcome: { ok: true, plan: this.toPlan(context, found.slots), usedCourts: matchCount }, cost: found.cost };
  }

  /** 出場者の候補を決める。新しく来た人を優先し、窓の試合数が少ない人から出す（AC-019・079・080）。 */
  private candidatesOf(context: PairingContext, playerCount: number): Candidates {
    const indexOf = new Map(context.participants.map((p, i) => [p.id.value, i]));
    const isNewcomer = new Set(context.newcomers.map((id) => indexOf.get(id.value)));
    const newcomers = context.participants.map((_, i) => i).filter((i) => isNewcomer.has(i));
    const total = (i: number): number => context.totalGames.get((context.participants[i] as { id: MemberId }).id.value) ?? 0;
    const ranked = newcomers
      .map((i) => ({ i, games: total(i), tie: this.random.nextInt(TIE_BREAK_RANGE) }))
      .sort((a, b) => a.games - b.games || a.tie - b.tie)
      .map((entry) => entry.i);
    const required = ranked.slice(0, playerCount);
    const forcedRest = new Set(ranked.slice(playerCount));
    const candidates = context.participants.map((_, i) => i).filter((i) => !forcedRest.has(i));
    const window = (i: number): number => context.windowGames.get((context.participants[i] as { id: MemberId }).id.value) ?? 0;
    const fewest = Math.min(...candidates.map(window));
    const low = candidates.filter((i) => window(i) === fewest);
    const high = candidates.filter((i) => window(i) !== fewest);
    const optional = low.filter((i) => !required.includes(i));
    if (low.length >= playerCount) {
      return { required, pool: optional, pick: playerCount - required.length };
    }
    const mustPlay = [...required, ...optional];
    return { required: mustPlay, pool: high.filter((i) => !mustPlay.includes(i)), pick: playerCount - mustPlay.length };
  }

  /** 計画の人（メンバーID）を参加者の並びの位置に直す。 */
  private slotsOf(context: PairingContext, plan: RoundPlan): number[] {
    const indexOf = new Map(context.participants.map((p, i) => [p.id.value, i]));
    return plan.matches.flatMap((match) => [match.pairA[0], match.pairA[1], match.pairB[0], match.pairB[1]]).map((id) => {
      const index = indexOf.get(id.value);
      if (index === undefined) {
        throw new DomainValidationError([{ field: 'plan', code: 'INVALID_FORMAT' }]);
      }
      return index;
    });
  }

  /** 配置から `RoundPlan` を作る。ペア内は名簿順、最小の人を含む方を A、試合は最小の人の順（見た目が毎回安定する）。 */
  private toPlan(context: PairingContext, slots: readonly number[]): RoundPlan {
    const id = (i: number): MemberId => (context.participants[i] as { id: MemberId }).id;
    const matches = Array.from({ length: slots.length / PLAYERS_PER_MATCH }, (_, m) => {
      const [a1, a2, b1, b2] = slots.slice(m * PLAYERS_PER_MATCH, (m + 1) * PLAYERS_PER_MATCH) as [number, number, number, number];
      const first = [a1, a2].sort((x, y) => x - y) as [number, number];
      const second = [b1, b2].sort((x, y) => x - y) as [number, number];
      return first[0] < second[0] ? [first, second] : [second, first];
    });
    matches.sort((x, y) => x[0][0] - y[0][0]);
    const playing = new Set(slots);
    return {
      matches: matches.map(([a, b]) => ({ pairA: [id(a[0]), id(a[1])] as const, pairB: [id(b[0]), id(b[1])] as const })),
      resting: context.participants.map((_, i) => i).filter((i) => !playing.has(i)).map(id),
    };
  }
}
