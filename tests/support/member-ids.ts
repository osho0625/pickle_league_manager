import { MemberId } from '@/domain/practice/member-id';
import { pairKey } from '@/domain/practice/pairing-context';

/** 試験用: 連番（1以上）から決まった形の uuid の `MemberId` を作る（例: 1 → 00000000-0000-4000-8000-000000000001）。 */
export function memberIdOf(n: number): MemberId {
  return MemberId.of(`00000000-0000-4000-8000-${n.toString(16).padStart(12, '0')}`);
}

/** 試験用: `memberIdOf` で作った `MemberId` から連番を取り出す。 */
export function memberNumberOf(id: MemberId): number {
  return Number.parseInt(id.value.slice(-12), 16);
}
/** 試験用: 連番の人の `MemberId.value`（uuid 文字列）。 */
export function memberKey(n: number): string {
  return memberIdOf(n).value;
}

/** 試験用: 連番2人の `pairKey`（uuid 同士の鍵）。 */
export function numberPairKey(a: number, b: number): string {
  return pairKey(memberKey(a), memberKey(b));
}

/** 試験用: 連番どうしの読みやすい鍵（「小さい番号-大きい番号」）。期待値との比較に使う。 */
export function plainPairKey(a: number, b: number): string {
  return a < b ? `${a}-${b}` : `${b}-${a}`;
}

/** 試験用: 連番 → 回数 の組から、`PairingContext` の回数表（uuid 鍵）を作る。 */
export function gamesMap(entries: ReadonlyArray<readonly [number, number]> = []): Map<string, number> {
  return new Map(entries.map(([n, count]) => [memberKey(n), count]));
}