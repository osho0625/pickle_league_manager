import type { PlayerStanding } from '@/domain/practice/practice-standings';
import type { PracticeSession } from '@/domain/practice/practice-session';
import type { PracticeSessionSummary } from '@/domain/practice/practice-session-summary';

/** 「練習」タブの読み込み状態。 */
export type PracticeViewerStatus = 'Idle' | 'Loading' | 'Loaded' | 'Failed';

/** 練習日を選んだときの本体の表示状態。 */
export type PracticeDetailModel =
  | { readonly kind: 'None' }
  | { readonly kind: 'Loading'; readonly id: string }
  | { readonly kind: 'Loaded'; readonly session: PracticeSession; readonly standings: readonly PlayerStanding[] }
  | { readonly kind: 'Failed'; readonly id: string; readonly reason: 'NotFound' | 'Communication' | 'Unexpected' };

/** 「練習」タブの表示データ。交流戦の同期状態とは独立している。 */
export interface PracticeViewerModel {
  readonly status: PracticeViewerStatus;
  /** 練習日の一覧（日付の新しい順。同じ日は更新の新しい順）。 */
  readonly sessions: readonly PracticeSessionSummary[];
  /** 通算成績（全練習会を合算）。 */
  readonly standings: readonly PlayerStanding[];
  /** 最後に読み込めた時刻。 */
  readonly loadedAt: Date | null;
  readonly failure: 'Communication' | 'Unexpected' | null;
  readonly detail: PracticeDetailModel;
}
