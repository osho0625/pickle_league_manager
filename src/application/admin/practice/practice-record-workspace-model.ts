import type { SyncState } from '@/application/admin/ports/sync-state';
import type { PracticeProgress } from '@/application/admin/practice/practice-progress';
import type { PracticeError } from '@/domain/practice/practice-error';
import type { PracticeRecord } from '@/domain/practice/practice-record';
import type { PracticeOperation } from '@/application/admin/practice/practice-change-factory';

/** サーバーの状態の読み込みの状態。 */
export type PracticeLoadStatus = 'Idle' | 'Loading' | 'Ready' | 'Failed';

/** 練習の作業場の状態。 */
export interface PracticeRecordWorkspaceModel {
  /** 手元の記録（サーバーから復元し、操作ごとに更新する）。 */
  readonly record: PracticeRecord;
  /** 保存状態バーが示す同期の状態。 */
  readonly syncState: SyncState;
  readonly loadStatus: PracticeLoadStatus;
  /** 画面に渡す読み取り専用モデル（今日の記録と全期間の成績）。 */
  readonly progress: PracticeProgress;
}

/** 作業場の操作の結果。失敗は値で返す。 */
export type PracticeApplyResult = { readonly ok: true } | { readonly ok: false; readonly error: PracticeError };

/**
 * `apply` に渡す計算の結果。`operation` が null のときは、記録を更新するだけで送る変更を作らない
 * （取り込みで追加が 0 件のとき）。
 */
export interface PracticeComputed {
  readonly record: PracticeRecord;
  readonly operation: PracticeOperation | null;
}
