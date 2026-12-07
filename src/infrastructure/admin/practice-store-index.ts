import { DomainValidationError } from '@/domain/errors/domain-errors';
import { PracticeDate } from '@/domain/practice/practice-date';
import { PracticeSessionId } from '@/domain/practice/practice-session-id';
import { PracticeSessionName } from '@/domain/practice/practice-session-name';
import type { PracticeSessionSummary } from '@/domain/practice/practice-session-summary';
/** 一覧の保存形式の版数。 */
const SCHEMA_VERSION = 1;
/** 一覧の1項目（保存の形）。 */
export interface IndexEntry {
  readonly id: string;
  readonly name: string;
  readonly date: string;
  readonly memberCount: number;
  readonly roundCount: number;
  readonly scoredMatchCount: number;
  readonly savedAt: string | null;
}
/** 一覧と最後に開いた練習会（保存の形）。 */
export interface IndexData {
  readonly lastOpenedId: string | null;
  readonly entries: readonly IndexEntry[];
}
/** 何も保存されていないときの一覧。 */
export const EMPTY_INDEX: IndexData = { lastOpenedId: null, entries: [] };
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
/** 保存の形の1項目を検査して読む。形が違うものは null。 */
function entryOf(value: unknown): IndexEntry | null {
  if (!isRecord(value)) {
    return null;
  }
  const { id, name, date, memberCount, roundCount, scoredMatchCount, savedAt } = value;
  if (typeof id !== 'string' || typeof name !== 'string' || typeof date !== 'string') {
    return null;
  }
  if (!Number.isInteger(memberCount) || !Number.isInteger(roundCount) || !Number.isInteger(scoredMatchCount)) {
    return null;
  }
  if (savedAt !== null && typeof savedAt !== 'string') {
    return null;
  }
  return { id, name, date, memberCount: memberCount as number, roundCount: roundCount as number, scoredMatchCount: scoredMatchCount as number, savedAt };
}
/**
 * 一覧の保存の形（JSON の文字列）を検査して読む。項目の形が違うものは捨てる。
 * @param text 保存されていた文字列
 * @returns 一覧。JSON として読めない・全体の形が違うときは null
 */
export function parseIndexText(text: string): IndexData | null {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isRecord(value) || value['schemaVersion'] !== SCHEMA_VERSION || !Array.isArray(value['entries'])) {
    return null;
  }
  const lastOpenedId = typeof value['lastOpenedId'] === 'string' ? value['lastOpenedId'] : null;
  return { lastOpenedId, entries: value['entries'].map(entryOf).filter((entry): entry is IndexEntry => entry !== null) };
}
/**
 * 一覧を保存の形（JSON の文字列）にする。
 * @param index 一覧
 */
export function serializeIndex(index: IndexData): string {
  return JSON.stringify({ schemaVersion: SCHEMA_VERSION, lastOpenedId: index.lastOpenedId, entries: index.entries });
}
/**
 * 保存の形の1項目を、一覧の表示用の値にする。
 * @returns ID・名前・日付が規則に合わないときは null
 */
export function summaryOfEntry(entry: IndexEntry): PracticeSessionSummary | null {
  const name = PracticeSessionName.parse(entry.name);
  const date = PracticeDate.parse(entry.date);
  if (!name.ok || !date.ok) {
    return null;
  }
  try {
    const savedAt = entry.savedAt === null ? null : new Date(entry.savedAt);
    const updatedAt = savedAt === null || Number.isNaN(savedAt.getTime()) ? null : savedAt;
    return {
      id: PracticeSessionId.of(entry.id),
      name: name.value,
      date: date.value,
      memberCount: entry.memberCount,
      roundCount: entry.roundCount,
      scoredMatchCount: entry.scoredMatchCount,
      updatedAt,
    };
  } catch (error) {
    if (error instanceof DomainValidationError) {
      return null;
    }
    throw error;
  }
}
/** 練習会の要約を保存の形の1項目にする。 */
export function entryOfSummary(summary: PracticeSessionSummary): IndexEntry {
  return {
    id: summary.id.value,
    name: summary.name.value,
    date: summary.date.value,
    memberCount: summary.memberCount,
    roundCount: summary.roundCount,
    scoredMatchCount: summary.scoredMatchCount,
    savedAt: summary.updatedAt === null ? null : summary.updatedAt.toISOString(),
  };
}
