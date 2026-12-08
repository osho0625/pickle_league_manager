import { MatchupRules } from '@/domain/practice/matchup-rules';
import { PAIR_KINDS } from '@/domain/practice/pair-kind';
import type { PairKind } from '@/domain/practice/pair-kind';
import type { PairingContext, PairingParticipant } from '@/domain/practice/pairing-context';
import { memberIdOf } from './member-ids';

/** 1人分の指定（書かなければ男・設定なし）。 */
export interface PersonSpec {
  readonly gender?: 'MALE' | 'FEMALE';
  readonly kinds?: readonly PairKind[];
  readonly avoidPair?: readonly number[];
  readonly avoidOpponent?: readonly number[];
  readonly fixed?: number | null;
}

/**
 * ID 1..n の `PairingContext` を作る（ペア決めのドメインサービスの試験用。ドメインの実型だけを使う）。
 * @param n 参加者の人数
 * @param specs ID ごとの指定
 * @param extra 入力の上書き
 */
export function pairingContext(
  n: number,
  specs: Readonly<Record<number, PersonSpec>> = {},
  extra: Partial<PairingContext> = {},
): PairingContext {
  const participants: PairingParticipant[] = Array.from({ length: n }, (_, i) => {
    const spec = specs[i + 1] ?? {};
    return {
      id: memberIdOf(i + 1),
      gender: spec.gender ?? 'MALE',
      allowedPairKinds: spec.kinds ?? PAIR_KINDS,
      avoidPair: (spec.avoidPair ?? []).map((id) => memberIdOf(id)),
      avoidOpponent: (spec.avoidOpponent ?? []).map((id) => memberIdOf(id)),
      fixedPartner: spec.fixed === undefined || spec.fixed === null ? null : memberIdOf(spec.fixed),
    };
  });
  return {
    participants,
    courtCount: 1,
    matchupRules: MatchupRules.allAllowed(),
    windowGames: new Map(),
    totalGames: new Map(),
    newcomers: [],
    pairCounts: new Map(),
    opponentCounts: new Map(),
    previous: null,
    ...extra,
  };
}
