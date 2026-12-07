import type { Gender } from '@/domain/practice/gender';
import type { MemberId } from '@/domain/practice/member-id';
import { PlayDate } from '@/domain/practice/play-date';
import { PracticeRecord } from '@/domain/practice/practice-record';
import type { RoundPlan } from '@/domain/practice/round-plan';
import { memberIdOf } from './member-ids';
/** 試験用の「今日」（JST の練習日）。 */
export const BUILDER_TODAY = PlayDate.of('2026-12-05');
/** 試験用の既定のコート数。 */
export const BUILDER_COURT_COUNT = 2;
/** 試験用: 連番から決まった形の試合 ID（uuid 形式）を作る。 */
export function matchIdOf(n: number): string {
  return `22222222-2222-4222-8222-${n.toString(16).padStart(12, '0')}`;
}
/** `buildRecord` の指定。 */
export interface BuildRecordOptions {
  /** 名簿の人数（ID は 1 から。全員を参加にする。既定 8）。 */
  readonly members?: number;
  /** 人ごとの性別（足りない分は未設定）。 */
  readonly genders?: readonly Gender[];
  /** 作成済みのラウンド数（既定 0）。参加者を1人ずつずらして並べる。 */
  readonly rounds?: number;
  readonly courtCount?: number;
  readonly today?: PlayDate;
  /** 真のとき、作成した全試合の結果を入れる（ペアAが11点・ペアBが 7 点）。 */
  readonly scored?: boolean;
}
/**
 * 人数・ラウンド数を指定して、練習の記録を組み立てる（ドメインの実クラスだけを使う）。
 * 名前は `P1`・`P2`…、人は全員が参加。ラウンドは `buildRound` が作る単純な並び（ペア決めのロジックには依存しない）。
 * @param options 組み立ての指定
 * @throws {Error} ドメインの操作が失敗したとき（指定が上限を超えるなど）
 */
export function buildRecord(options: BuildRecordOptions = {}): PracticeRecord {
  const memberCount = options.members ?? 8;
  const courtCount = options.courtCount ?? BUILDER_COURT_COUNT;
  const today = options.today ?? BUILDER_TODAY;
  let record = PracticeRecord.empty();
  for (let i = 1; i <= memberCount; i += 1) {
    record = expectOk(record.addMember(`P${i}`, options.genders?.[i - 1] ?? 'UNSET', memberIdOf(i)));
  }
  record = record.setAllParticipation(true);
  const ids = Array.from({ length: memberCount }, (_, i) => memberIdOf(i + 1));
  let matchNumber = 1;
  for (let r = 0; r < (options.rounds ?? 0); r += 1) {
    const plan = buildRound(ids, courtCount, r);
    const matchIds = plan.matches.map(() => matchIdOf(matchNumber++));
    record = expectOk(record.appendRound(plan, today, courtCount, matchIds));
    if (options.scored === true) {
      for (const matchId of matchIds) {
        record = expectOk(record.recordResult(matchId, 11, 7));
      }
    }
  }
  return record;
}
/**
 * 単純な並びで1ラウンド分の計画を作る。参加者を `shift` 人ぶんずらし、先頭から4人ずつを1試合にする。
 * @param participants 参加者（並びの基準）
 * @param courtCount コート数（実際の試合数は人数÷4 を超えない）
 * @param shift ずらす人数
 */
export function buildRound(participants: readonly MemberId[], courtCount: number, shift = 0): RoundPlan {
  const offset = participants.length === 0 ? 0 : shift % participants.length;
  const order = [...participants.slice(offset), ...participants.slice(0, offset)];
  const matchCount = Math.min(courtCount, Math.floor(order.length / 4));
  const matches = Array.from({ length: matchCount }, (_, i) => {
    const [a1, a2, b1, b2] = order.slice(i * 4, i * 4 + 4) as [MemberId, MemberId, MemberId, MemberId];
    return { pairA: [a1, a2] as const, pairB: [b1, b2] as const };
  });
  return { matches, resting: order.slice(matchCount * 4) };
}
function expectOk<T>(result: { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: { readonly code: string } }): T {
  if (!result.ok) {
    throw new Error(`練習の記録の組み立てに失敗しました: ${result.error.code}`);
  }
  return result.value;
}
