import type { PairKind } from '@/domain/practice/pair-kind';

/** 対戦の種類（ペアの種類の組み合わせ）。 */
export type MatchupKind = 'MM_MM' | 'FF_FF' | 'MX_MX' | 'MM_FF' | 'MM_MX' | 'FF_MX';

/** 対戦の種類の一覧（この順）。 */
export const MATCHUP_KINDS: readonly MatchupKind[] = ['MM_MM', 'FF_FF', 'MX_MX', 'MM_FF', 'MM_MX', 'FF_MX'];

/** 同じ種類どうしの対戦。 */
const SAME_KIND: Readonly<Record<PairKind, MatchupKind>> = { MM: 'MM_MM', FF: 'FF_FF', MX: 'MX_MX' };

/**
 * 2つのペアの種類から対戦の種類を決める。ペアの順によらない（例: `FF`・`MM` → `MM_FF`）。
 * @param a ペアAの種類
 * @param b ペアBの種類
 * @returns 対戦の種類
 */
export function matchupKindOf(a: PairKind, b: PairKind): MatchupKind {
  if (a === b) {
    return SAME_KIND[a];
  }
  const kinds = new Set<PairKind>([a, b]);
  if (kinds.has('MX')) {
    return kinds.has('MM') ? 'MM_MX' : 'FF_MX';
  }
  return 'MM_FF';
}