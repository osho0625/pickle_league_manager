import type { MemberId } from '@/domain/practice/member-id';

/**
 * ペア決めの結果。`PairingPlanner` が作り、`PracticeSession.appendRound`・`replaceLatestRound` が受け取る。
 * コート番号は試合の並び順（1から順）で付ける。
 */
export interface RoundPlan {
  readonly matches: ReadonlyArray<{
    readonly pairA: readonly [MemberId, MemberId];
    readonly pairB: readonly [MemberId, MemberId];
  }>;
  readonly resting: readonly MemberId[];
}