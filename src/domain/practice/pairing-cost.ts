/**
 * 配置の費用。5つの整数の組を辞書順で比べる（左ほど強い）。
 * 1) 固定ペア 2) 人ごとの設定 3) 対戦の種類 4) 繰り返し 5) これまでの全試合数。
 */
export type PairingCost = readonly [
  fixedPair: number,
  memberSetting: number,
  matchupKind: number,
  repeat: number,
  totalGames: number,
];

/** 条件（先頭3つ: 固定ペア・人ごとの設定・対戦の種類）の個数。 */
const CONDITION_COUNT = 3;
/** 条件を満たし繰り返しもない（先頭4つが0）ことを判定する個数。 */
const PERFECT_COUNT = 4;

/** 先頭 `count` 個を辞書順で比べる。 */
function compareHead(a: PairingCost, b: PairingCost, count: number): number {
  for (let i = 0; i < count; i += 1) {
    const diff = (a[i] ?? 0) - (b[i] ?? 0);
    if (diff !== 0) {
      return diff;
    }
  }
  return 0;
}

/** 費用の比較・判定。型 `PairingCost` と同じ名前でまとめる。 */
export const PairingCost = {
  /** すべて0の費用。 */
  ZERO: [0, 0, 0, 0, 0] as PairingCost,

  /**
   * 5つすべてを辞書順で比べる。
   * @returns 負なら a が良い、0なら同じ、正なら b が良い
   */
  compare(a: PairingCost, b: PairingCost): number {
    return compareHead(a, b, a.length);
  },

  /**
   * 条件（先頭3つ）だけを比べる。作り直しで「条件の悪化がないか」を判定するために使う。
   * @returns 負なら a が良い、0なら同じ、正なら b が良い
   */
  compareConditions(a: PairingCost, b: PairingCost): number {
    return compareHead(a, b, CONDITION_COUNT);
  },

  /** 条件を満たし、繰り返しもない（先頭4つが0）か。山登りの早期終了に使う。 */
  isPerfect(cost: PairingCost): boolean {
    return cost.slice(0, PERFECT_COUNT).every((value) => value === 0);
  },
} as const;