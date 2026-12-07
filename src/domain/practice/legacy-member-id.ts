import { MemberId } from '@/domain/practice/member-id';

/**
 * 旧練習会（`PracticeSession`）が使う連番の人 ID と `MemberId`（uuid）の橋渡し。
 * 旧練習会の撤去（T-138）とともに削除する。
 */

/** 連番（1以上の整数）から、決まった形の uuid の `MemberId` を作る。 */
export function legacyMemberId(n: number): MemberId {
  return MemberId.of(`00000000-0000-4000-8000-${n.toString(16).padStart(12, '0')}`);
}

/** `legacyMemberId` で作った `MemberId` から連番を取り出す。その形でなければ null。 */
export function legacyMemberNumber(id: MemberId): number | null {
  const match = /^00000000-0000-4000-8000-([0-9a-f]{12})$/.exec(id.value);
  return match === null ? null : Number.parseInt(match[1] as string, 16);
}