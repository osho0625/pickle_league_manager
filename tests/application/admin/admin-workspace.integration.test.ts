import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { AdminWorkspace } from '@/application/admin/admin-workspace';
import { EventId } from '@/domain/names/event-id';
import { createAdminStack } from '../../support/admin-integration';
import { createIntegrationContext, seedEvent } from '../../support/integration-fixture';
import { sleep, waitUntil } from '../../support/wait-until';
import { INTEGRATION_DEDICATED_TEAMS } from '../../support/integration-seed';
import { TeamId } from '@/domain/team/team-id';
/** 現在イベントの切替・再取得の有無を確かめるため、他の統合試験（並列）の操作が混ざらない専用チームを使う。 */
const TEAM = TeamId.create(INTEGRATION_DEDICATED_TEAMS.workspace);

/**
 * 編集対象の保持・他端末の変更の検知（実Realtime・実ポーリング）を、試験用 Supabase で確かめる
 * （`npm run test:integration` でのみ実行）。「他端末」は、別のゲートウェイ経由の実RPCで表す。
 * 事前条件: 試験用DBにマイグレーション6本が適用済みで、試験用PINが登録済み（testing/test-db-pin-registration.md）。
 */
const context = createIntegrationContext(TEAM.value);
const WAIT_MS = 20_000;
const SETTLE_MS = 3_000;
const SLOW_POLL = { pollIntervalMs: 600_000 };
let eventA = '';
let eventB = '';
const workspaces: AdminWorkspace[] = [];

/** 運営ページと同じく、チームを渡して start してから使う（start 前の openEvent は取得先のチームが無く、何も読まない）。 */
function newWorkspace(config: { pollIntervalMs: number }): AdminWorkspace {
  const stack = createAdminStack(context);
  const workspace = new AdminWorkspace(stack.repository, stack.notifier, stack.logger, config);
  workspaces.push(workspace);
  return workspace;
}

beforeAll(async () => {
  eventA = await seedEvent(context, '統合試験 編集対象A', true);
  eventB = await seedEvent(context, '統合試験 編集対象B', false);
  await context.seeder.setCurrentEvent(eventA);
}, 60_000);

afterEach(() => {
  workspaces.splice(0).forEach((workspace) => workspace.stop());
});

describe('AdminWorkspace（試験用Supabase）', () => {
  it('start_withCurrentEvent_loadsSnapshotAndSummaries', async () => {
    const workspace = newWorkspace(SLOW_POLL);
    workspace.start(TEAM);
    await waitUntil(() => workspace.model().status === 'Ready', 'Ready への遷移', WAIT_MS);
    const model = workspace.model();
    expect(model.snapshot?.event.id.value).toBe(eventA);
    expect(model.targetEventId).toBeNull();
    expect(model.currentEventId?.value).toBe(eventA);
    expect(model.summaries.map((summary) => summary.id.value)).toEqual(expect.arrayContaining([eventA, eventB]));
    expect(model.lastFetchedAt).not.toBeNull();
    expect(model.error).toBeNull();
  });

  it('openEvent_withOtherEvent_switchesTargetAndKeepsCurrentEventId', async () => {
    const workspace = newWorkspace(SLOW_POLL);
    workspace.start(TEAM);
    await waitUntil(() => workspace.model().status === 'Ready', '初回 Ready', WAIT_MS);
    await workspace.openEvent(EventId.of(eventB));
    const model = workspace.model();
    expect(model.status).toBe('Ready');
    expect(model.snapshot?.event.id.value).toBe(eventB);
    expect(model.snapshot?.matchTable).toBeNull();
    expect(model.currentEventId?.value).toBe(eventA);
  });

  it('openEvent_withUnknownEvent_becomesErrorNoEvent', async () => {
    const workspace = newWorkspace(SLOW_POLL);
    workspace.start(TEAM);
    await workspace.openEvent(EventId.of(crypto.randomUUID()));
    expect(workspace.model()).toMatchObject({ status: 'Error', error: 'NoEvent', snapshot: null });
  });

  it('openEvent_withNull_returnsToCurrentEvent', async () => {
    const workspace = newWorkspace(SLOW_POLL);
    workspace.start(TEAM);
    await workspace.openEvent(EventId.of(eventB));
    await workspace.openEvent(null);
    expect(workspace.model().snapshot?.event.id.value).toBe(eventA);
  });

  it('reload_afterOwnOperation_showsNewValueImmediately', async () => {
    const workspace = newWorkspace(SLOW_POLL);
    workspace.start(TEAM);
    await workspace.openEvent(EventId.of(eventA));
    await context.seeder.setCurrentRound(eventA, 3);
    await workspace.reload();
    expect(workspace.model().snapshot?.event.currentRound.toInt()).toBe(3);
  });

  it('start_whenOtherTerminalChangesRound_pushesNewSnapshotViaRealtime', async () => {
    const workspace = newWorkspace(SLOW_POLL);
    workspace.start(TEAM);
    await waitUntil(() => workspace.model().status === 'Ready' && workspace.model().connection === 'Connected', 'Ready かつ Connected', WAIT_MS);
    const before = workspace.model().snapshot!.event.revision;
    await context.seeder.setCurrentRound(eventA, 1);
    await waitUntil(() => (workspace.model().snapshot?.event.revision ?? before) > before, '他端末の変更の反映', WAIT_MS);
    expect(workspace.model().snapshot?.event.currentRound.toInt()).toBe(1);
  });

  it('start_whenOtherTerminalSwitchesCurrentEvent_updatesCurrentEventId', async () => {
    const workspace = newWorkspace(SLOW_POLL);
    workspace.start(TEAM);
    await waitUntil(() => workspace.model().status === 'Ready' && workspace.model().connection === 'Connected', 'Ready かつ Connected', WAIT_MS);
    await context.seeder.setCurrentEvent(eventB);
    await waitUntil(() => workspace.model().currentEventId?.value === eventB, '現在イベント変更の反映', WAIT_MS);
    await context.seeder.setCurrentEvent(eventA);
  });

  it('start_whenOtherEventIsUpdated_doesNotRefetchSnapshotOfShownEvent', async () => {
    const workspace = newWorkspace(SLOW_POLL);
    workspace.start(TEAM);
    await waitUntil(() => workspace.model().connection === 'Connected', 'Connected', WAIT_MS);
    await workspace.openEvent(EventId.of(eventA));
    await waitUntil(() => workspace.model().snapshot?.event.id.value === eventA, '表示イベントの取得', WAIT_MS);
    // 開始直後の通知（購読の確立・直前の書き込みの遅れ）が落ち着いてから基準時刻を取る
    await sleep(SETTLE_MS);
    const fetchedAt = workspace.model().lastFetchedAt;
    await context.seeder.setCurrentRound(eventB, 0);
    await sleep(SETTLE_MS);
    expect(workspace.model().lastFetchedAt).toEqual(fetchedAt);
  });

  it('stop_afterStart_stopsFollowingOtherTerminal', async () => {
    const workspace = newWorkspace(SLOW_POLL);
    workspace.start(TEAM);
    await waitUntil(() => workspace.model().status === 'Ready', 'Ready', WAIT_MS);
    workspace.stop();
    const frozen = workspace.model().snapshot!.event.revision;
    await context.seeder.setCurrentRound(eventA, 2);
    await sleep(SETTLE_MS);
    expect(workspace.model().snapshot!.event.revision).toBe(frozen);
  });
});
