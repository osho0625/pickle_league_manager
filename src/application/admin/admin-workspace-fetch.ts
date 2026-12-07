import type { WorkspaceModel } from '@/application/admin/admin-workspace-model';
import type { EventSnapshot } from '@/domain/event/event-snapshot';
import type { EventSummary } from '@/domain/event/event-summary';
import type { EventId } from '@/domain/names/event-id';
import type { EventRepository } from '@/domain/ports/event-repository';
import type { TeamId } from '@/domain/team/team-id';

/** 取得できた結果。対象イベントがあれば `loaded`、なければ `noEvent`（一覧は取得できている）。 */
export type FetchOutcome =
  | { readonly kind: 'loaded'; readonly snapshot: EventSnapshot; readonly summaries: readonly EventSummary[] }
  | { readonly kind: 'noEvent'; readonly summaries: readonly EventSummary[] };

/**
 * 編集対象イベントとイベント一覧を並行して取得する。
 * @param repository イベントのリポジトリ
 * @param team 対象のチーム
 * @param target 編集対象。null なら現在イベント
 * @throws {DataAccessError} どちらかの取得に失敗したとき
 */
export async function fetchWorkspaceData(repository: EventRepository, team: TeamId, target: EventId | null): Promise<FetchOutcome> {
  const [snapshot, summaries] = await Promise.all([
    target === null ? repository.loadCurrent(team) : repository.loadById(team, target),
    repository.listSummaries(team),
  ]);
  return snapshot === null ? { kind: 'noEvent', summaries } : { kind: 'loaded', snapshot, summaries };
}

/**
 * 取得結果を、モデルへ反映する変更にする（純粋）。
 * @param outcome 取得結果
 * @param fetchedAt 取得できた時刻
 */
export function modelChangeOf(outcome: FetchOutcome, fetchedAt: Date): Partial<WorkspaceModel> {
  const common = {
    summaries: outcome.summaries,
    currentEventId: outcome.summaries.find((summary) => summary.isCurrent)?.id ?? null,
    lastFetchedAt: fetchedAt,
  };
  if (outcome.kind === 'noEvent') {
    return { ...common, status: 'Error', error: 'NoEvent', snapshot: null };
  }
  return { ...common, status: 'Ready', error: null, snapshot: outcome.snapshot };
}
