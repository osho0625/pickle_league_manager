import type { EventSnapshot } from '@/domain/event/event-snapshot';
import type { EventSummary } from '@/domain/event/event-summary';
import type { EventId } from '@/domain/names/event-id';
import type { ConnectionState } from '@/domain/ports/event-change-notifier';

/** 編集対象の読み込み状態。 */
export type WorkspaceStatus = 'Idle' | 'Loading' | 'Ready' | 'Error';

/** `Error` のときの原因。 */
export type WorkspaceError = 'Communication' | 'NoEvent';

/** 画面が編集対象の表示を決めるために必要な値（読み取り専用）。 */
export interface WorkspaceModel {
  readonly status: WorkspaceStatus;
  /** 編集対象イベント。null は「現在イベント」を表す。 */
  readonly targetEventId: EventId | null;
  /** 取得済みの最新。取得に失敗しても、直前の値を保持する。 */
  readonly snapshot: EventSnapshot | null;
  readonly summaries: readonly EventSummary[];
  readonly currentEventId: EventId | null;
  /** 最後にサーバーから取得できた時刻。 */
  readonly lastFetchedAt: Date | null;
  readonly connection: ConnectionState;
  readonly error: WorkspaceError | null;
}

/** 設定値。 */
export interface WorkspaceConfig {
  /** 変更通知が使えない（接続前・切断）間のポーリング間隔（ミリ秒）。 */
  readonly pollIntervalMs: number;
}

/** 既定の設定。 */
export const DEFAULT_WORKSPACE_CONFIG: WorkspaceConfig = { pollIntervalMs: 30_000 };

/** 状態の購読者。 */
export type WorkspaceListener = (model: WorkspaceModel) => void;

/**
 * 何も読み込んでいない初期状態。
 * @param connection 変更通知の現在の接続状態
 */
export function idleWorkspaceModel(connection: ConnectionState): WorkspaceModel {
  return {
    status: 'Idle',
    targetEventId: null,
    snapshot: null,
    summaries: [],
    currentEventId: null,
    lastFetchedAt: null,
    connection,
    error: null,
  };
}
