import { PairingCost } from '@/domain/practice/pairing-cost';
import { combinations } from '@/domain/practice/pairing-combinations';
import type { PairingEvaluator } from '@/domain/practice/pairing-evaluator';
import { EXHAUSTIVE_LIMIT, HILL_CLIMB_RESTARTS, HILL_CLIMB_STEPS } from '@/domain/practice/pairing-limits';
import type { PairingRandom } from '@/domain/practice/pairing-random';

/** 探索の入力。番号は `PairingEvaluator` の人の番号。 */
export interface SearchInput {
  /** 必ず出場する人。 */
  readonly required: readonly number[];
  /** 出場者を選ぶ元の人（`required` を含まない）。 */
  readonly pool: readonly number[];
  /** `pool` から選ぶ人数（`required.length + pick = 4×matchCount`）。 */
  readonly pick: number;
  readonly matchCount: number;
  /** この配置は選ばない（作り直しで直前と同じものを避ける）。 */
  readonly forbiddenKey: string | null;
}

/** 探索の結果。`forbiddenKey` を避けると配置が残らないときは null。 */
export type SearchOutcome = { readonly slots: readonly number[]; readonly cost: PairingCost } | null;

/** 山登りで「出場者2人の位置の入れ替え」を選ぶ割合（10のうち8）。 */
const SWAP_MOVES_OF_TEN = 8;
/** 1回の山登りの試行回数（最初の評価を含めて `HILL_CLIMB_STEPS` 回）。 */
const CLIMB_MOVES = HILL_CLIMB_STEPS - 1;
/** 「相手の組」の選び方の数（4人のうち最小番号の人の相棒の選び方）。 */
const PARTNER_CHOICES = 3;

/** 全探索と山登り（回数上限つき）で、費用が最小の配置を探す。乱数は注入される。 */
export class PairingSearch {
  private evaluations = 0;

  constructor(
    private readonly evaluator: PairingEvaluator,
    private readonly random: PairingRandom,
  ) {}

  /** 直前の探索で評価した配置の数（上限の検査用）。 */
  get evaluationCount(): number {
    return this.evaluations;
  }

  /**
   * 配置の総数（出場者の選び方×ペア・コートの割り付け）。`EXHAUSTIVE_LIMIT` を超えたら打ち切って `EXHAUSTIVE_LIMIT + 1` を返す。
   * @param poolSize 選ぶ元の人数
   * @param pick 選ぶ人数
   * @param courts 使うコート数（試合数）
   */
  static countArrangements(poolSize: number, pick: number, courts: number): number {
    const cap = EXHAUSTIVE_LIMIT + 1;
    let total = 1;
    const k = Math.min(pick, poolSize - pick);
    for (let i = 0; i < k; i += 1) {
      total = (total * (poolSize - i)) / (i + 1);
      if (total > cap) {
        return cap;
      }
    }
    for (let remaining = 4 * courts; remaining >= 4; remaining -= 4) {
      total *= PairingSearch.choose3Of(remaining - 1) * PARTNER_CHOICES;
      if (total > cap) {
        return cap;
      }
    }
    return total;
  }

  /**
   * 同じ配置は同じ鍵になる文字列（コート順・ペアの左右・ペア内の順によらない）。
   * @param slots 4つずつが1試合 `[A1,A2,B1,B2]`
   * @param matchCount 試合数
   */
  static arrangementKey(slots: ArrayLike<number>, matchCount: number): string {
    const matches: number[][] = [];
    for (let m = 0; m < matchCount; m += 1) {
      const a = [slots[4 * m] as number, slots[4 * m + 1] as number].sort((x, y) => x - y);
      const b = [slots[4 * m + 2] as number, slots[4 * m + 3] as number].sort((x, y) => x - y);
      matches.push((a[0] as number) < (b[0] as number) ? [...a, ...b] : [...b, ...a]);
    }
    matches.sort((x, y) => (x[0] as number) - (y[0] as number));
    return matches.map((match) => match.join(',')).join(';');
  }

  /** すべての出場者の選び方×配置を評価し、費用が最小のものを返す。同費用は乱数で1つ選ぶ（リザーバー抽出）。 */
  searchExhaustive(input: SearchInput): SearchOutcome {
    this.evaluations = 0;
    const slots = new Array<number>(input.matchCount * 4).fill(0);
    let best: SearchOutcome = null;
    let ties = 0;
    const consider = (): void => {
      if (input.forbiddenKey !== null && PairingSearch.arrangementKey(slots, input.matchCount) === input.forbiddenKey) {
        return;
      }
      this.evaluations += 1;
      const cost = this.evaluator.evaluate(slots, input.matchCount);
      const order = best === null ? -1 : PairingCost.compare(cost, best.cost);
      if (order < 0) {
        best = { slots: [...slots], cost };
        ties = 1;
      } else if (order === 0) {
        ties += 1;
        if (this.random.nextInt(ties) === 0) {
          best = { slots: [...slots], cost };
        }
      }
    };
    const assign = (rest: readonly number[], match: number): void => {
      if (rest.length === 0) {
        consider();
        return;
      }
      const [first, ...others] = rest as [number, ...number[]];
      for (const three of combinations(others, PARTNER_CHOICES)) {
        const remaining = others.filter((x) => !three.includes(x));
        for (let partner = 0; partner < PARTNER_CHOICES; partner += 1) {
          const [b1, b2] = three.filter((_, i) => i !== partner) as [number, number];
          slots.splice(4 * match, 4, first, three[partner] as number, b1, b2);
          assign(remaining, match + 1);
        }
      }
    };
    const required = [...input.required];
    for (const chosen of combinations(input.pool, input.pick)) {
      assign([...required, ...chosen].sort((a, b) => a - b), 0);
    }
    return best;
  }

  /** 乱数で選んだ初期配置から、入れ替えで改善する（回数上限つき）。完全な費用になったら早期に終える。 */
  searchHillClimb(input: SearchInput): SearchOutcome {
    this.evaluations = 0;
    let best: SearchOutcome = null;
    const size = input.matchCount * 4;
    const requiredSet = new Set(input.required);
    for (let restart = 0; restart < HILL_CLIMB_RESTARTS && !(best !== null && PairingCost.isPerfect(best.cost)); restart += 1) {
      const slots = this.shuffled([...input.required, ...this.sample(input.pool, input.pick)]);
      let cost = this.score(slots, input);
      for (let move = 0; move < CLIMB_MOVES && cost !== null && !PairingCost.isPerfect(cost); move += 1) {
        const previous = slots.slice();
        this.propose(slots, input, requiredSet, size);
        const next = this.score(slots, input);
        if (next !== null && PairingCost.compare(next, cost) <= 0) {
          cost = next;
        } else {
          slots.splice(0, size, ...previous);
        }
      }
      if (cost !== null && (best === null || PairingCost.compare(cost, best.cost) < 0)) {
        best = { slots: slots.slice(), cost };
      }
    }
    return best;
  }

  /** 配置を評価する。禁止の配置は評価せず null。 */
  private score(slots: readonly number[], input: SearchInput): PairingCost | null {
    if (input.forbiddenKey !== null && PairingSearch.arrangementKey(slots, input.matchCount) === input.forbiddenKey) {
      return null;
    }
    this.evaluations += 1;
    return this.evaluator.evaluate(slots, input.matchCount);
  }

  /** 位置の入れ替え（8割）または出場者と休みの人の交代（2割。休みの人がいるとき）を1つ試す。 */
  private propose(slots: number[], input: SearchInput, required: ReadonlySet<number>, size: number): void {
    if (input.pool.length > input.pick && this.random.nextInt(10) >= SWAP_MOVES_OF_TEN) {
      const resting = input.pool.filter((p) => !slots.includes(p));
      const position = this.random.nextInt(size);
      if (!required.has(slots[position] as number)) {
        slots[position] = resting[this.random.nextInt(resting.length)] as number;
      }
      return;
    }
    const i = this.random.nextInt(size);
    const j = (i + 1 + this.random.nextInt(Math.max(1, size - 1))) % size;
    [slots[i], slots[j]] = [slots[j] as number, slots[i] as number];
  }

  private shuffled(values: number[]): number[] {
    for (let i = values.length - 1; i > 0; i -= 1) {
      const j = this.random.nextInt(i + 1);
      [values[i], values[j]] = [values[j] as number, values[i] as number];
    }
    return values;
  }

  private sample(pool: readonly number[], count: number): number[] {
    return this.shuffled([...pool]).slice(0, count);
  }

  /** C(m, 3)。 */
  private static choose3Of(m: number): number {
    return (m * (m - 1) * (m - 2)) / 6;
  }
}
