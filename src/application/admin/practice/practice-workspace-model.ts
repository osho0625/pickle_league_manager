import type { StoreFailureReason } from '@/application/admin/ports/practice-session-store';
import type { PracticeError } from '@/domain/practice/practice-error';
import type { PracticeSession } from '@/domain/practice/practice-session';
import type { PracticeSessionSummary } from '@/domain/practice/practice-session-summary';

/** 端末への保存の状態。保存済み／まだ保存していない／保存できなかった。 */
export type PracticeSaveStatus = 'Saved' | 'Unsaved' | 'Failed';

/** 練習会の作業場の状態。 */
export interface PracticeWorkspaceModel {
  /** 開いている練習会（起動前は null）。 */
  readonly session: PracticeSession | null;
  /** 端末内の練習会の一覧。 */
  readonly localSessions: readonly PracticeSessionSummary[];
  readonly saveStatus: PracticeSaveStatus;
  /** `saveStatus` が `Failed` のときの理由。 */
  readonly saveFailure: StoreFailureReason | null;
  /** 端末内の保存領域が使えるか（使えないときは常に警告を出す）。 */
  readonly storageAvailable: boolean;
  /** 最後に開いた練習会が壊れていて開けなかった。 */
  readonly restoreIssue: 'CORRUPT' | null;
}

/** 作業場の操作の結果。失敗は値で返す。 */
export type PracticeOpResult = { readonly ok: true } | { readonly ok: false; readonly error: PracticeError };
