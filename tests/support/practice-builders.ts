import type { Gender } from '@/domain/practice/gender';
import type { MemberId } from '@/domain/practice/member-id';
import { PracticeDate } from '@/domain/practice/practice-date';
import { PracticeSession } from '@/domain/practice/practice-session';
import { PracticeSessionId } from '@/domain/practice/practice-session-id';
import { PracticeSessionName } from '@/domain/practice/practice-session-name';
import type { RoundPlan } from '@/domain/practice/round-plan';
import { memberIdOf } from './member-ids';

/** 試験用の練習会の既定の ID（UUID v4 の形）。 */
export const PRACTICE_SESSION_ID = '11111111-1111-4111-8111-111111111111';

/** `buildSession` の指定。 */
export interface BuildSessionOptions {
  /** 名簿・参加者の人数（ID は 1 から。既定 8）。 */
  readonly members?: number;
  /** 人ごとの性別（足りない分は未設定）。 */
  readonly genders?: readonly Gender[];
  /** 作成済みのラウンド数（既定 0）。参加者を1人ずつずらして並べる。 */
  readonly rounds?: number;
  readonly courtCount?: number;
  readonly id?: string;
  readonly name?: string;
  readonly date?: string;
  /** 真のとき、作成した全試合の点数を入れる（ペアAが11点・ペアBが 7 点）。 */
  readonly scored?: boolean;
}

/**
 * 人数・ラウンド数を指定して、練習会を組み立てる（ドメインの実クラスだけを使う）。
 * 名前は `P1`・`P2`…、ラウンドは `buildRound` が作る単純な並び（ペア決めのロジックには依存しない）。
 * @param options 組み立ての指定
 * @throws {Error} ドメインの操作が失敗したとき（指定が上限を超えるなど）
 */
export function buildSession(options: BuildSessionOptions = {}): PracticeSession {
  const memberCount = options.members ?? 8;
  let session = PracticeSession.create({
    id: PracticeSessionId.of(options.id ?? PRACTICE_SESSION_ID),
    name: PracticeSessionName.of(options.name ?? '練習'),
    date: PracticeDate.of(options.date ?? '2026-12-05'),
  });
  for (let i = 1; i <= memberCount; i += 1) {
    session = expectOk(session.addMember(`P${i}`, options.genders?.[i - 1] ?? 'UNSET'));
  }
  const ids = Array.from({ length: memberCount }, (_, i) => memberIdOf(i + 1));
  session = expectOk(session.withParticipants(ids));
  session = expectOk(session.withCourtCount(options.courtCount ?? PracticeSession.DEFAULT_COURT_COUNT));
  for (let r = 0; r < (options.rounds ?? 0); r += 1) {
    session = expectOk(session.appendRound(buildRound(ids, session.courtCount, r)));
    if (options.scored === true) {
      session = scoreAllMatches(session, r + 1);
    }
  }
  return session;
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

function scoreAllMatches(session: PracticeSession, roundNumber: number): PracticeSession {
  let next = session;
  for (const match of session.rounds[roundNumber - 1]?.matches ?? []) {
    next = expectOk(next.recordScore(roundNumber, match.courtNumber, 'A', 11));
    next = expectOk(next.recordScore(roundNumber, match.courtNumber, 'B', 7));
  }
  return next;
}

function expectOk<T>(result: { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: { readonly code: string } }): T {
  if (!result.ok) {
    throw new Error(`練習会の組み立てに失敗しました: ${result.error.code}`);
  }
  return result.value;
}
