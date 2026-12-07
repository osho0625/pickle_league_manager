import { effectiveGender } from '@/domain/practice/gender';
import type { Gender } from '@/domain/practice/gender';

/** ペアの種類。男男（MM）・女女（FF）・男女（MX）。 */
export type PairKind = 'MM' | 'FF' | 'MX';

/** ペアの種類の一覧（この順）。 */
export const PAIR_KINDS: readonly PairKind[] = ['MM', 'FF', 'MX'];

/**
 * 2人の性別からペアの種類を決める。未設定は男として扱う。
 * @param a 1人目の性別
 * @param b 2人目の性別
 * @returns ペアの種類
 */
export function pairKindOf(a: Gender, b: Gender): PairKind {
  const first = effectiveGender(a);
  const second = effectiveGender(b);
  if (first !== second) {
    return 'MX';
  }
  return first === 'MALE' ? 'MM' : 'FF';
}