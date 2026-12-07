import type { SupabaseClient } from '@supabase/supabase-js';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { ViewerSyncService, type SyncConfig } from '@/application/viewer/viewer-sync-service';
import { BrowserVisibilityNotifier } from '@/infrastructure/viewer/browser-visibility-notifier';
import { SnapshotMapper } from '@/infrastructure/supabase/snapshot-mapper';
import { SupabaseClientFactory } from '@/infrastructure/supabase/supabase-client-factory';
import { SupabaseErrorTranslator } from '@/infrastructure/supabase/supabase-error-translator';
import { SupabaseEventChangeNotifier } from '@/infrastructure/supabase/supabase-event-change-notifier';
import { SupabaseEventRepository } from '@/infrastructure/supabase/supabase-event-repository';
import { createLogger } from '@/shared/logger';
import { readBrowserIntegrationEnvironment } from '../../support/integration-environment-browser';
import { INTEGRATION_DEDICATED_TEAMS, createContext, seedEvent } from '../../support/integration-seed';
import { sleep, waitUntil } from '../../support/wait-until';
import { TeamId } from '@/domain/team/team-id';
import { FailingPracticeViewReader, FixedModeTeamReader, MemoryTeamStore } from '../../support/viewer-sync-fakes';

/**
 * 同期サービスを、試験用 Supabase（実サービス）の実Realtime・実ポーリングで確かめる統合試験
 * （`npm run test:integration` でのみ実行。実ブラウザで動かす: 画面復帰の通知にブラウザの `document` が必要なため）。
 * 事前条件: 試験用DBにマイグレーション6本が適用済みで、試験用PINが登録済み（.env.test.local）。
 * 失敗系（接続できない・サービス停止の疑い）は viewer-sync-service.browser.test.ts で確かめる。
 */
const environment = readBrowserIntegrationEnvironment();
/** 現在イベントを切り替える試験なので、他のファイルと共有しない専用チームを使う。 */
const TEAM = TeamId.create(INTEGRATION_DEDICATED_TEAMS.viewerSync);
const context = createContext(environment, TEAM.value);
const WAIT_MS = 20_000;
const SLOW_POLL: Partial<SyncConfig> = { pollIntervalMs: 600_000 };
const FAST_POLL: Partial<SyncConfig> = { pollIntervalMs: 500, maxBackoffMs: 2_000 };
const SETTLE_MS = 3_000;
const logger = createLogger('test/viewer-sync-service-integration', { level: 'ERROR' });

let currentEventId = '';
const services: ViewerSyncService[] = [];
const extraClients: SupabaseClient[] = [];

/** 試験用 Supabase に接続する同期サービスを作る。`client` を省略すると共有のクライアントを使う。 */
function createService(config: Partial<SyncConfig>, client: SupabaseClient = context.client): ViewerSyncService {
  const repository = new SupabaseEventRepository(client, new SnapshotMapper(), new SupabaseErrorTranslator(), { requestTimeoutMs: 10_000 });
  const notifier = new SupabaseEventChangeNotifier(client, { channelName: `viewer-sync-it-${crypto.randomUUID()}` });
  const service = new ViewerSyncService(new FixedModeTeamReader('match', TEAM), repository, new FailingPracticeViewReader(), new MemoryTeamStore(), notifier, new BrowserVisibilityNotifier(document, logger), logger, config);
  services.push(service);
  return service;
}

/** Realtime を単独で切断できるよう、専用のクライアントを作る。 */
function createDedicatedClient(): SupabaseClient {
  const client = SupabaseClientFactory.create({ url: environment.url, publishableKey: environment.publishableKey });
  extraClients.push(client);
  return client;
}

beforeAll(async () => {
  currentEventId = await seedEvent(context, '統合試験 閲覧同期', true);
  await context.seeder.setCurrentEvent(currentEventId);
}, 60_000);

afterEach(async () => {
  services.splice(0).forEach((service) => service.stop());
  await Promise.all(extraClients.splice(0).map((client) => client.removeAllChannels()));
});

afterAll(async () => {
  await context.client.removeAllChannels();
});

describe('ViewerSyncService（試験用Supabase）', () => {
  it('start_withCurrentEvent_becomesLiveWithConsistentSnapshot', async () => {
    const service = createService(SLOW_POLL);
    service.start(TEAM);
    await waitUntil(() => service.model().status === 'Live', 'Live への遷移', WAIT_MS);
    const model = service.model();
    expect(model.snapshot?.event.id.value).toBe(currentEventId);
    expect(model.snapshot?.roundCount()).toBe(3);
    expect(model.lastFetchedAt).not.toBeNull();
    expect(model).toMatchObject({ failure: null, consecutiveFailures: 0, connection: 'Connected' });
  });

  it('start_whenEventUpdated_refetchesByRealtimeWithoutPolling', async () => {
    const service = createService(SLOW_POLL);
    service.start(TEAM);
    await waitUntil(() => service.model().status === 'Live', 'Live への遷移', WAIT_MS);
    const before = service.model().snapshot?.event.currentRound.toInt();
    const target = before === 3 ? 1 : 3;
    await context.seeder.setCurrentRound(currentEventId, target);
    await waitUntil(() => service.model().snapshot?.event.currentRound.toInt() === target, 'Realtime通知による再取得', WAIT_MS);
  });

  it('start_whenOtherEventUpdated_doesNotRefetch', async () => {
    const service = createService(SLOW_POLL);
    service.start(TEAM);
    await waitUntil(() => service.model().status === 'Live', 'Live への遷移', WAIT_MS);
    const fetchedAt = service.model().lastFetchedAt;
    await seedEvent(context, '統合試験 閲覧同期（別イベント）', false);
    await sleep(SETTLE_MS);
    expect(service.model().lastFetchedAt).toBe(fetchedAt);
  });

  it('start_whenRealtimeDisconnected_switchesToPollingAndKeepsUpdating', async () => {
    const client = createDedicatedClient();
    const service = createService(FAST_POLL, client);
    service.start(TEAM);
    await waitUntil(() => service.model().status === 'Live', 'Live への遷移', WAIT_MS);
    await client.realtime.disconnect();
    await waitUntil(() => service.model().status === 'Polling', 'Polling への遷移', WAIT_MS);
    expect(service.model().connection).toBe('Disconnected');
    const before = service.model().snapshot?.event.currentRound.toInt();
    const target = before === 3 ? 1 : 3;
    await context.seeder.setCurrentRound(currentEventId, target);
    await waitUntil(() => service.model().snapshot?.event.currentRound.toInt() === target, 'ポーリングによる再取得', WAIT_MS);
  });

  it('start_whenPageBecomesVisible_refetchesImmediately', async () => {
    const service = createService(SLOW_POLL);
    service.start(TEAM);
    await waitUntil(() => service.model().status === 'Live', 'Live への遷移', WAIT_MS);
    const fetchedAt = service.model().lastFetchedAt;
    await sleep(20);
    document.dispatchEvent(new Event('visibilitychange'));
    await waitUntil(() => service.model().lastFetchedAt !== fetchedAt, '画面復帰による再取得', WAIT_MS);
  });

  it('stop_afterLive_stopsFollowingChanges', async () => {
    const service = createService(FAST_POLL);
    service.start(TEAM);
    await waitUntil(() => service.model().status === 'Live', 'Live への遷移', WAIT_MS);
    service.stop();
    const before = service.model().snapshot?.event.currentRound.toInt();
    await context.seeder.setCurrentRound(currentEventId, before === 3 ? 1 : 3);
    await sleep(SETTLE_MS);
    expect(service.model().snapshot?.event.currentRound.toInt()).toBe(before);
  });

  it('start_whenCurrentEventChanged_switchesToNewCurrentEvent', async () => {
    const service = createService(SLOW_POLL);
    service.start(TEAM);
    await waitUntil(() => service.model().status === 'Live', 'Live への遷移', WAIT_MS);
    const nextEventId = await seedEvent(context, '統合試験 閲覧同期（切替先）', true);
    await context.seeder.setCurrentEvent(nextEventId);
    try {
      await waitUntil(() => service.model().snapshot?.event.id.value === nextEventId, '現在イベントの切替', WAIT_MS);
    } finally {
      await context.seeder.setCurrentEvent(currentEventId);
    }
  });
});
