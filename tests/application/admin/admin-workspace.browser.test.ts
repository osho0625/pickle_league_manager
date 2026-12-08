import { afterEach, describe, expect, it } from 'vitest';
import { AdminWorkspace } from '@/application/admin/admin-workspace';
import { DEFAULT_WORKSPACE_CONFIG, type WorkspaceConfig, type WorkspaceModel } from '@/application/admin/admin-workspace-model';
import { EventId } from '@/domain/names/event-id';
import { createUnreachableKit, type UnreachableKit } from '../../support/admin-unreachable';
import { sleep, waitUntil } from '../../support/wait-until';
import { TeamId } from '@/domain/team/team-id';
const TEAM = TeamId.create('integration-test');

/**
 * 編集対象の保持・購読・再取得の、サーバーに届かないときの振る舞い（取得失敗・直列化・停止・ポーリング）を、
 * 実ブラウザ・実の通信失敗（接続を受け付けないホスト）で確かめる。Supabase には接続しない。
 * 取得成功・他端末の変更の検知（Realtime）は admin-workspace.integration.test.ts（試験用Supabase）で確かめる。
 */
const NEVER_POLL: Partial<WorkspaceConfig> = { pollIntervalMs: 600_000 };
const kits: UnreachableKit[] = [];
const workspaces: AdminWorkspace[] = [];

function newWorkspace(config: Partial<WorkspaceConfig>): { workspace: AdminWorkspace; kit: UnreachableKit } {
  const kit = createUnreachableKit('test/admin-workspace');
  kits.push(kit);
  const workspace = new AdminWorkspace(kit.repository, kit.notifier, kit.logger, config);
  workspaces.push(workspace);
  return { workspace, kit };
}

/** 取得失敗として記録された行数（取得1回につき1行）。 */
function failureCount(kit: UnreachableKit): number {
  return kit.sink.lines.filter((line) => line.includes('編集対象の取得に失敗しました')).length;
}

/** チームを渡して開始してから止めた状態にする（開始しない `reload` / `openEvent` の試験用。チームは停止後も保持される）。 */
function newPrimedWorkspace(config: Partial<WorkspaceConfig>): { workspace: AdminWorkspace; kit: UnreachableKit } {
  const made = newWorkspace(config);
  made.workspace.start(TEAM);
  made.workspace.stop();
  return made;
}
function record(workspace: AdminWorkspace): WorkspaceModel[] {
  const models: WorkspaceModel[] = [];
  workspace.subscribe((model) => models.push(model));
  return models;
}

afterEach(async () => {
  workspaces.splice(0).forEach((workspace) => workspace.stop());
  await Promise.all(kits.splice(0).map((kit) => kit.client.removeAllChannels()));
});

describe('AdminWorkspace の初期状態・設定', () => {
  it('model_beforeStart_isIdleAndEmpty', () => {
    const { workspace } = newWorkspace(NEVER_POLL);
    expect(workspace.model()).toMatchObject({
      status: 'Idle',
      targetEventId: null,
      snapshot: null,
      summaries: [],
      currentEventId: null,
      lastFetchedAt: null,
      error: null,
    });
  });

  it('defaultConfig_hasThirtySecondPollInterval', () => {
    expect(DEFAULT_WORKSPACE_CONFIG.pollIntervalMs).toBe(30_000);
  });
});

describe('AdminWorkspace.start（接続できないとき）', () => {
  it('start_whenFirstFetchFails_movesFromLoadingToErrorWithCommunication', async () => {
    const { workspace } = newWorkspace(NEVER_POLL);
    const models = record(workspace);
    workspace.start(TEAM);
    expect(workspace.model().status).toBe('Loading');
    await waitUntil(() => workspace.model().status === 'Error', 'Error への遷移');
    expect(workspace.model()).toMatchObject({ error: 'Communication', snapshot: null, lastFetchedAt: null });
    expect(models.map((model) => model.status)).toEqual(expect.arrayContaining(['Idle', 'Loading', 'Error']));
  });

  it('start_whenFirstFetchFails_logsErrorOnceWithoutThrowing', async () => {
    const { workspace, kit } = newWorkspace(NEVER_POLL);
    workspace.start(TEAM);
    await waitUntil(() => workspace.model().status === 'Error', 'Error への遷移');
    expect(failureCount(kit)).toBe(1);
  });

  it('start_calledTwice_restartsFromLoading', async () => {
    const { workspace } = newWorkspace(NEVER_POLL);
    workspace.start(TEAM);
    await waitUntil(() => workspace.model().status === 'Error', '1回目の Error');
    workspace.start(TEAM);
    expect(workspace.model()).toMatchObject({ status: 'Loading', error: null });
    await waitUntil(() => workspace.model().status === 'Error', '2回目の Error');
  });

  it('start_whenNotifierNeverConnects_keepsPollingAtConfiguredInterval', async () => {
    const { workspace, kit } = newWorkspace({ pollIntervalMs: 30 });
    workspace.start(TEAM);
    await waitUntil(() => failureCount(kit) >= 3, '3回以上の再取得（ポーリング）');
    expect(workspace.model().connection).not.toBe('Connected');
  });
});

describe('AdminWorkspace.stop', () => {
  it('stop_afterStart_stopsPollingAndFurtherNotifications', async () => {
    const { workspace, kit } = newWorkspace({ pollIntervalMs: 30 });
    workspace.start(TEAM);
    await waitUntil(() => failureCount(kit) >= 2, '2回の取得');
    workspace.stop();
    await sleep(100);
    const countAtStop = failureCount(kit);
    const models = record(workspace);
    await sleep(200);
    expect(failureCount(kit)).toBe(countAtStop);
    expect(models).toHaveLength(1);
  });

  it('stop_whileFirstFetchIsInFlight_discardsItsResult', async () => {
    const { workspace } = newWorkspace(NEVER_POLL);
    workspace.start(TEAM);
    workspace.stop();
    await sleep(300);
    expect(workspace.model().status).toBe('Loading');
  });

  it('stop_withoutStart_isHarmless', () => {
    const { workspace } = newWorkspace(NEVER_POLL);
    expect(() => workspace.stop()).not.toThrow();
  });
});

describe('AdminWorkspace.openEvent / reload', () => {
  it('openEvent_withId_setsTargetAndLoadingImmediatelyThenFailsWithCommunication', async () => {
    const { workspace } = newPrimedWorkspace(NEVER_POLL);
    const id = EventId.of(crypto.randomUUID());
    const pending = workspace.openEvent(id);
    expect(workspace.model()).toMatchObject({ status: 'Loading', snapshot: null, error: null });
    expect(workspace.model().targetEventId?.equals(id)).toBe(true);
    await pending;
    expect(workspace.model()).toMatchObject({ status: 'Error', error: 'Communication' });
  });

  it('openEvent_withNull_targetsCurrentEvent', async () => {
    const { workspace } = newWorkspace(NEVER_POLL);
    await workspace.openEvent(EventId.of(crypto.randomUUID()));
    await workspace.openEvent(null);
    expect(workspace.model().targetEventId).toBeNull();
  });

  it('openEvent_neverThrowsEvenWhenFetchFails', async () => {
    const { workspace } = newWorkspace(NEVER_POLL);
    await expect(workspace.openEvent(null)).resolves.toBeUndefined();
  });

  it('reload_calledManyTimesConcurrently_coalescesIntoAtMostTwoFetches', async () => {
    const { workspace, kit } = newPrimedWorkspace(NEVER_POLL);
    await Promise.all(Array.from({ length: 6 }, () => workspace.reload()));
    expect(failureCount(kit)).toBeGreaterThanOrEqual(1);
    expect(failureCount(kit)).toBeLessThanOrEqual(2);
  });

  it('reload_afterFailure_canBeCalledAgain', async () => {
    const { workspace, kit } = newPrimedWorkspace(NEVER_POLL);
    await workspace.reload();
    await workspace.reload();
    expect(failureCount(kit)).toBe(2);
  });
});

describe('AdminWorkspace.subscribe', () => {
  it('subscribe_onRegister_notifiesCurrentModelOnce', () => {
    const { workspace } = newWorkspace(NEVER_POLL);
    const models = record(workspace);
    expect(models).toHaveLength(1);
    expect(models[0]).toBe(workspace.model());
  });

  it('subscribe_afterUnsubscribe_receivesNoMoreNotifications', async () => {
    const { workspace } = newWorkspace(NEVER_POLL);
    const models: WorkspaceModel[] = [];
    const unsubscribe = workspace.subscribe((model) => models.push(model));
    unsubscribe();
    await workspace.reload();
    expect(models).toHaveLength(1);
  });

  it('subscribe_whenListenerThrows_otherListenersStillReceiveAndErrorIsLogged', async () => {
    const { workspace, kit } = newPrimedWorkspace(NEVER_POLL);
    workspace.subscribe((model) => {
      if (model.status === 'Error') {
        throw new Error('購読者の失敗');
      }
    });
    const models = record(workspace);
    await workspace.reload();
    expect(models.map((model) => model.status)).toContain('Error');
    expect(kit.sink.includes('編集対象の購読者の処理で例外が発生しました')).toBe(true);
  });
});
