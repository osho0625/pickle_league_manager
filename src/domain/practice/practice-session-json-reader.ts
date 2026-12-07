import { DomainValidationError } from '@/domain/errors/domain-errors';
import type { Result } from '@/domain/common/result';
import { MatchResult } from '@/domain/practice/match-result';
import { legacyMemberId } from '@/domain/practice/legacy-member-id';
import type { MemberId } from '@/domain/practice/member-id';
import { PracticeMatch } from '@/domain/practice/practice-match';
import { PracticeRound } from '@/domain/practice/practice-round';
import { PracticeSession } from '@/domain/practice/practice-session';

/** 1ラウンドの試合数の上限（DB の検査と同じ値）。 */
const MAX_MATCHES_PER_ROUND = 25;
const MAX_SCORE = 30;

/** 読み込みの失敗。値は含めず、場所（パス）と種類だけを持つ（ログに名前が出ないように）。 */
export interface PracticeJsonIssue {
  readonly path: string;
  readonly code: 'FORMAT' | 'VERSION' | 'REFERENCE' | 'RANGE' | 'DUPLICATE';
}

/** 内部用: 読み取りの失敗を `fromJson` の入口まで運ぶ例外。 */
export class JsonFailure extends Error {
  constructor(readonly issue: PracticeJsonIssue) {
    super(`${issue.code}@${issue.path}`);
  }
}

export function bad(path: string, code: PracticeJsonIssue['code'] = 'FORMAT'): never {
  throw new JsonFailure({ path, code });
}

export function asObject(value: unknown, path: string): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : bad(path);
}

export function asList(value: unknown, path: string, max: number): readonly unknown[] {
  if (!Array.isArray(value)) {
    return bad(path);
  }
  return value.length > max ? bad(path, 'RANGE') : value;
}

export function asInt(value: unknown, path: string, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    return bad(path);
  }
  return value < min || value > max ? bad(path, 'RANGE') : value;
}

/** 名前の検証の失敗を、長さの超過だけ `RANGE`、ほかは `FORMAT` にする。 */
export function unwrapName<T>(result: Result<T, { readonly code: string }>, path: string): T {
  if (result.ok) {
    return result.value;
  }
  return bad(path, result.error.code === 'TOO_LONG' ? 'RANGE' : 'FORMAT');
}

/** 試合・ラウンドの組み立てで出る整合違反を読み込みの失敗に変える。 */
export function guarded<T>(path: string, build: () => T): T {
  try {
    return build();
  } catch (error) {
    if (error instanceof DomainValidationError) {
      return bad(path, error.issues.some((issue) => issue.code === 'DUPLICATE') ? 'DUPLICATE' : 'FORMAT');
    }
    throw error;
  }
}

export type KnownIds = ReadonlySet<string>;

export function memberRef(value: unknown, path: string, known: KnownIds): MemberId {
  const n = asInt(value, path, 1, Number.MAX_SAFE_INTEGER);
  const id = legacyMemberId(n);
  return known.has(id.value) ? id : bad(path, 'REFERENCE');
}

export function idList(value: unknown, path: string, known: KnownIds, max: number): MemberId[] {
  const ids = asList(value, path, max).map((item, i) => memberRef(item, `${path}[${i}]`, known));
  return new Set(ids.map((id) => id.value)).size === ids.length ? ids : bad(path, 'DUPLICATE');
}

function readPair(value: unknown, path: string, known: KnownIds): readonly [MemberId, MemberId] {
  const ids = asList(value, path, 2).map((item, i) => memberRef(item, `${path}[${i}]`, known));
  return ids.length === 2 ? [ids[0] as MemberId, ids[1] as MemberId] : bad(path);
}

function readScore(value: unknown, path: string): number | null {
  return value === null ? null : asInt(value, path, 0, MAX_SCORE);
}

/** 旧保存形式の片側だけの点数は、入っていない側を 0 として結果ありにする（半入力は持たない）。 */
function readResult(match: Record<string, unknown>, matchPath: string): MatchResult {
  const first = readScore(match.scoreA, `${matchPath}.scoreA`);
  const second = readScore(match.scoreB, `${matchPath}.scoreB`);
  const result = MatchResult.fromDrum(first, second);
  return result.ok ? result.value : bad(matchPath, 'RANGE');
}

export function readRound(value: unknown, index: number, known: KnownIds): PracticeRound {
  const path = `rounds[${index}]`;
  const raw = asObject(value, path);
  if (asInt(raw.number, `${path}.number`, 1, PracticeSession.MAX_ROUNDS) !== index + 1) {
    return bad(`${path}.number`, 'RANGE');
  }
  const participants = idList(raw.participants, `${path}.participants`, known, known.size);
  const resting = idList(raw.resting, `${path}.resting`, known, known.size);
  const matches = asList(raw.matches, `${path}.matches`, MAX_MATCHES_PER_ROUND).map((item, i) => {
    const matchPath = `${path}.matches[${i}]`;
    const match = asObject(item, matchPath);
    const result = readResult(match, matchPath);
    const court = asInt(match.court, `${matchPath}.court`, 1, PracticeSession.MAX_COURT_COUNT);
    return guarded(matchPath, () => PracticeMatch.of(court, readPair(match.a, `${matchPath}.a`, known), readPair(match.b, `${matchPath}.b`, known), result));
  });
  return guarded(path, () => PracticeRound.of(index + 1, participants, matches, resting));
}

