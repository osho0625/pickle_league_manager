import type { PracticeDate } from '@/domain/practice/practice-date';
import type { PracticeSessionId } from '@/domain/practice/practice-session-id';
import type { PracticeSessionName } from '@/domain/practice/practice-session-name';

/** 練習会の一覧に出す要約。`updatedAt` は保存・アップロードの時刻（まだ無ければ null）。 */
export interface PracticeSessionSummary {
  readonly id: PracticeSessionId;
  readonly name: PracticeSessionName;
  readonly date: PracticeDate;
  readonly memberCount: number;
  readonly roundCount: number;
  readonly scoredMatchCount: number;
  readonly updatedAt: Date | null;
}