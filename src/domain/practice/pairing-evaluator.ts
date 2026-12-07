import { DomainValidationError } from '@/domain/errors/domain-errors';
import { matchupKindOf } from '@/domain/practice/matchup-kind';
import { PAIR_KINDS } from '@/domain/practice/pair-kind';
import type { PairKind } from '@/domain/practice/pair-kind';
import type { PairingCost } from '@/domain/practice/pairing-cost';
import { OPPONENT_REPEAT_WEIGHT, PAIR_REPEAT_WEIGHT } from '@/domain/practice/pairing-limits';
import { pairKey } from '@/domain/practice/pairing-context';
import type { PairingContext } from '@/domain/practice/pairing-context';
import type { RoundPlan } from '@/domain/practice/round-plan';

/** ペアの種類の番号（男男=0・女女=1・ミックス=2）と、許可を表すビット。 */
const KIND_INDEX: Readonly<Record<PairKind, number>> = { MM: 0, FF: 1, MX: 2 };
const KIND_COUNT = PAIR_KINDS.length;

/** 配置1つの費用を、人を 0〜n-1 の番号に置き換えた型付き配列の表で素早く計算する。 */
export class PairingEvaluator {
  private readonly n: number;
  private readonly indexOf: ReadonlyMap<string, number>;
  private readonly female: Uint8Array;
  private readonly allowedKinds: Uint8Array;
  private readonly avoidPair: Uint8Array;
  private readonly avoidOpponent: Uint8Array;
  private readonly fixedPartner: Int32Array;
  private readonly pairCount: Int32Array;
  private readonly opponentCount: Int32Array;
  private readonly totalGames: Int32Array;
  /** 対戦種類が禁止か（ペアの種類 a×3+b）。 */
  private readonly banned: Uint8Array;
  private readonly seenStamp: Int32Array;
  private readonly partnerOf: Int32Array;
  private stamp = 0;

  /** @param context ペア決めの入力 */
  constructor(context: PairingContext) {
    const people = context.participants;
    this.n = people.length;
    this.indexOf = new Map(people.map((p, i) => [p.id.value, i]));
    const size = this.n * this.n;
    this.female = Uint8Array.from(people, (p) => (p.gender === 'FEMALE' ? 1 : 0));
    this.allowedKinds = Uint8Array.from(people, (p) => p.allowedPairKinds.reduce((bits, kind) => bits | (1 << KIND_INDEX[kind]), 0));
    this.avoidPair = new Uint8Array(size);
    this.avoidOpponent = new Uint8Array(size);
    this.fixedPartner = new Int32Array(this.n).fill(-1);
    this.pairCount = new Int32Array(size);
    this.opponentCount = new Int32Array(size);
    this.totalGames = Int32Array.from(people, (p) => context.totalGames.get(p.id.value) ?? 0);
    this.seenStamp = new Int32Array(this.n);
    this.partnerOf = new Int32Array(this.n);
    this.banned = new Uint8Array(KIND_COUNT * KIND_COUNT);
    for (const a of PAIR_KINDS) {
      for (const b of PAIR_KINDS) {
        this.banned[KIND_INDEX[a] * KIND_COUNT + KIND_INDEX[b]] = context.matchupRules.isAllowed(matchupKindOf(a, b)) ? 0 : 1;
      }
    }
    people.forEach((person, i) => {
      for (const other of person.avoidPair) {
        this.mark(this.avoidPair, i, other.value);
      }
      for (const other of person.avoidOpponent) {
        this.mark(this.avoidOpponent, i, other.value);
      }
      this.fixedPartner[i] = person.fixedPartner === null ? -1 : (this.indexOf.get(person.fixedPartner.value) ?? -1);
    });
    this.fillCounts(context.pairCounts, this.pairCount);
    this.fillCounts(context.opponentCounts, this.opponentCount);
  }

  /**
   * 配置の費用を計算する。
   * @param slots 長さ 4×matchCount の人の番号（4つずつが1試合 `[A1,A2,B1,B2]`）
   * @param matchCount 試合数
   */
  evaluate(slots: ArrayLike<number>, matchCount: number): PairingCost {
    const n = this.n;
    this.stamp += 1;
    let memberSetting = 0;
    let matchupKind = 0;
    let repeat = 0;
    let totalGames = 0;
    for (let m = 0; m < matchCount; m += 1) {
      const a1 = slots[4 * m] as number;
      const a2 = slots[4 * m + 1] as number;
      const b1 = slots[4 * m + 2] as number;
      const b2 = slots[4 * m + 3] as number;
      this.seenStamp[a1] = this.stamp;
      this.seenStamp[a2] = this.stamp;
      this.seenStamp[b1] = this.stamp;
      this.seenStamp[b2] = this.stamp;
      this.partnerOf[a1] = a2;
      this.partnerOf[a2] = a1;
      this.partnerOf[b1] = b2;
      this.partnerOf[b2] = b1;
      const kindA = this.kindOf(a1, a2);
      const kindB = this.kindOf(b1, b2);
      memberSetting += this.disallowed(a1, kindA) + this.disallowed(a2, kindA) + this.disallowed(b1, kindB) + this.disallowed(b2, kindB);
      memberSetting += this.avoidPair[a1 * n + a2]! + this.avoidPair[b1 * n + b2]!;
      memberSetting += this.avoidOpponent[a1 * n + b1]! + this.avoidOpponent[a1 * n + b2]! + this.avoidOpponent[a2 * n + b1]! + this.avoidOpponent[a2 * n + b2]!;
      matchupKind += this.banned[kindA * KIND_COUNT + kindB]!;
      repeat += PAIR_REPEAT_WEIGHT * (this.pairCount[a1 * n + a2]! + this.pairCount[b1 * n + b2]!);
      repeat += OPPONENT_REPEAT_WEIGHT * (this.opponentCount[a1 * n + b1]! + this.opponentCount[a1 * n + b2]! + this.opponentCount[a2 * n + b1]! + this.opponentCount[a2 * n + b2]!);
      totalGames += this.totalGames[a1]! + this.totalGames[a2]! + this.totalGames[b1]! + this.totalGames[b2]!;
    }
    return [this.fixedPairViolations(), memberSetting, matchupKind, repeat, totalGames];
  }

  /**
   * `RoundPlan`（メンバーID）の費用を、番号に直して評価する（試験・作り直しの比較用）。
   * @param plan 評価する計画（人は `participants` に含まれること）
   * @throws {DomainValidationError} 参加者にいない人が含まれるとき
   */
  costOfPlan(plan: RoundPlan): PairingCost {
    const slots = plan.matches.flatMap((match) => [match.pairA[0], match.pairA[1], match.pairB[0], match.pairB[1]]).map((id) => {
      const index = this.indexOf.get(id.value);
      if (index === undefined) {
        throw new DomainValidationError([{ field: 'plan', code: 'INVALID_FORMAT' }]);
      }
      return index;
    });
    return this.evaluate(slots, plan.matches.length);
  }

  /** 固定ペアの2人がともに出場するのに同じペアでない組の数（片方が休みなら数えない。AC-085）。 */
  private fixedPairViolations(): number {
    let violations = 0;
    for (let i = 0; i < this.n; i += 1) {
      const partner = this.fixedPartner[i]!;
      if (partner > i && this.seenStamp[i] === this.stamp && this.seenStamp[partner] === this.stamp && this.partnerOf[i] !== partner) {
        violations += 1;
      }
    }
    return violations;
  }

  /** 2人のペアの種類の番号。 */
  private kindOf(x: number, y: number): number {
    const women = this.female[x]! + this.female[y]!;
    if (women === 0) {
      return KIND_INDEX.MM;
    }
    return women === 2 ? KIND_INDEX.FF : KIND_INDEX.MX;
  }

  /** その人が入ってはいけない種類のペアなら1。 */
  private disallowed(person: number, kind: number): number {
    return (this.allowedKinds[person]! >> kind) & 1 ? 0 : 1;
  }

  /** 人 `a`（番号）と人 `other`（メンバーID.value）の組に印を付ける（お互いに）。参加者にいない人は無視する。 */
  private mark(table: Uint8Array, a: number, other: string): void {
    const b = this.indexOf.get(other);
    if (b !== undefined) {
      table[a * this.n + b] = 1;
      table[b * this.n + a] = 1;
    }
  }

  /** 「小さいID-大きいID」の鍵の回数表を、番号の表（対称）に写す。 */
  private fillCounts(source: ReadonlyMap<string, number>, table: Int32Array): void {
    const ids = [...this.indexOf.keys()];
    for (const a of ids) {
      for (const b of ids) {
        const count = a < b ? (source.get(pairKey(a, b)) ?? 0) : 0;
        if (count > 0) {
          table[this.indexOf.get(a)! * this.n + this.indexOf.get(b)!] = count;
          table[this.indexOf.get(b)! * this.n + this.indexOf.get(a)!] = count;
        }
      }
    }
  }
}
