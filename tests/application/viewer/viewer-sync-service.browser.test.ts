import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_SYNC_CONFIG, ViewerSyncService, type SyncConfig, type SyncModel } from '@/application/viewer/viewer-sync-service';
import type { SupabaseClient } from '@supabase/supabase-js';
import { BrowserVisibilityNotifier } from '@/infrastructure/viewer/browser-visibility-notifier';
import { SnapshotMapper } from '@/infrastructure/supabase/snapshot-mapper';
import { SupabaseClientFactory } from '@/infrastructure/supabase/supabase-client-factory';
import { SupabaseErrorTranslator } from '@/infrastructure/supabase/supabase-error-translator';
import { SupabaseEventChangeNotifier } from '@/infrastructure/supabase/supabase-event-change-notifier';
import { SupabaseEventRepository } from '@/infrastructure/supabase/supabase-event-repository';
import { createLogger, type LogSink } from '@/shared/logger';
import { sleep, waitUntil } from '../../support/wait-until';
import { FailingPracticeViewReader, FailingTeamReader, MemoryTeamStore, VIEWER_TEST_TEAM } from '../../support/viewer-sync-fakes';

/**
 * 同期サービスの「失敗系」を、実ブラウザ・実の通信失敗（接続を受け付けないホスト）で確かめる。
 * Supabase には接続しない。成功系・Realtime は viewer-sync-service.integration.test.ts（試験用Supabase）で確かめる。
 */
const UNREACHABLE_URL = 'https://127.0.0.1:1';
const UNREACHABLE_KEY = 'sb_publishable_unreachable_host_for_tests';
const REQUEST_TIMEOUT_MS = 5_000;
const NEVER_POLL: Partial<SyncConfig> = { pollIntervalMs: 600_000 };

/** 出力された行を覚えておくログの出力先。 */
class RecordingSink implements LogSink {
  readonly lines: string[] = [];

  debug(line: string): void {
    this.lines.push(line);
  }

  info(line: string): void {
    this.lines.push(line);
  }

  warn(line: string): void {
    this.lines.push(line);
  }

  error(line: string): void {
    this.lines.push(line);
  }

  /** 取得の失敗を知らせたログの行数（失敗1回につき1行）。 */
  failureCount(): number {
    return this.lines.filter((line) => line.includes('失敗')).length;
  }
}

const services: ViewerSyncService[] = [];
const clients: SupabaseClient[] = [];

function createService(config: Partial<SyncConfig>, sink: RecordingSink): ViewerSyncService {
  const logger = createLogger('test/viewer-sync-service', { level: 'DEBUG', sink });
  const client = SupabaseClientFactory.create({ url: UNREACHABLE_URL, publishableKey: UNREACHABLE_KEY });
  clients.push(client);
  const repository = new SupabaseEventRepository(client, new SnapshotMapper(), new SupabaseErrorTranslator(), {
    requestTimeoutMs: REQUEST_TIMEOUT_MS,
  });
  const notifier = new SupabaseEventChangeNotifier(client, { channelName: `viewer-sync-test-${crypto.randomUUID()}` });
  const service = new ViewerSyncService(new FailingTeamReader(), repository, new FailingPracticeViewReader(), new MemoryTeamStore(), notifier, new BrowserVisibilityNotifier(document, logger), logger, config);
  services.push(service);
  return service;
}

/** 状態の通知をすべて記録する。 */
function record(service: ViewerSyncService): SyncModel[] {
  const models: SyncModel[] = [];
  service.subscribe((model) => models.push(model));
  return models;
}

/** 連続して同じ値が並んだとき、1つにまとめる（接続状態だけが変わった通知を除いて、遷移だけを見るため）。 */
function distinct<T>(values: readonly T[]): T[] {
  return values.filter((value, index) => index === 0 || value !== values[index - 1]);
}

afterEach(async () => {
  services.splice(0).forEach((service) => service.stop());
  await Promise.all(clients.splice(0).map((client) => client.removeAllChannels()));
});

describe('ViewerSyncService.start（接続できないとき）', () => {
  it('start_whenFirstFetchFails_movesFromLoadingToFailedWithFetchFailed', async () => {
    const service = createService(NEVER_POLL, new RecordingSink());
    const models = record(service);
    expect(models[0]?.status).toBe('Loading');
    service.start(VIEWER_TEST_TEAM);
    await waitUntil(() => service.model().status === 'Failed', 'Failed への遷移');
    expect(service.model()).toMatchObject({ failure: 'FetchFailed', consecutiveFailures: 1, snapshot: null, lastFetchedAt: null });
    expect(models.map((model) => model.status)).toContain('Loading');
  });

  it('start_whenFailuresContinue_becomesServiceSuspectedAtThirdFailure', async () => {
    const sink = new RecordingSink();
    const service = createService({ pollIntervalMs: 30, maxBackoffMs: 60 }, sink);
    const models = record(service);
    service.start(VIEWER_TEST_TEAM);
    await waitUntil(() => service.model().failure === 'ServiceSuspected', 'ServiceSuspected への遷移');
    expect(service.model().consecutiveFailures).toBeGreaterThanOrEqual(DEFAULT_SYNC_CONFIG.suspectAfterFailures);
    const failedSteps = models
      .filter((model) => model.status === 'Failed')
      .map((model) => `${model.failure}:${model.consecutiveFailures}`);
    expect(distinct(failedSteps).slice(0, 3)).toEqual(['FetchFailed:1', 'FetchFailed:2', 'ServiceSuspected:3']);
  });

  it('start_whenFirstFetchFails_logsErrorOnceAndWarningsAfterwards', async () => {
    const sink = new RecordingSink();
    const service = createService({ pollIntervalMs: 30, maxBackoffMs: 60 }, sink);
    service.start(VIEWER_TEST_TEAM);
    await waitUntil(() => sink.failureCount() >= 2, '2回目の失敗');
    expect(sink.lines.filter((line) => line.includes('[ERROR]') && line.includes('初回取得に失敗'))).toHaveLength(1);
    expect(sink.lines.some((line) => line.includes('[WARNING]') && line.includes('再取得に失敗（連続2回）'))).toBe(true);
  });

  it('start_calledTwice_restartsFromLoading', async () => {
    const service = createService(NEVER_POLL, new RecordingSink());
    service.start(VIEWER_TEST_TEAM);
    await waitUntil(() => service.model().status === 'Failed', '1回目の Failed');
    service.start(VIEWER_TEST_TEAM);
    expect(service.model()).toMatchObject({ status: 'Loading', consecutiveFailures: 0, failure: null });
    await waitUntil(() => service.model().status === 'Failed', '2回目の Failed');
    expect(service.model().consecutiveFailures).toBe(1);
  });
});

describe('ViewerSyncService.retry / refresh', () => {
  it('retry_fromFailed_returnsToLoadingThenFailsAgainWithCountedFailures', async () => {
    const service = createService(NEVER_POLL, new RecordingSink());
    service.start(VIEWER_TEST_TEAM);
    await waitUntil(() => service.model().status === 'Failed', '最初の Failed');
    const models = record(service);
    await service.retry();
    expect(distinct(models.map((model) => model.status))).toEqual(['Failed', 'Loading', 'Failed']);
    expect(service.model()).toMatchObject({ failure: 'FetchFailed', consecutiveFailures: 2 });
    await service.retry();
    expect(service.model()).toMatchObject({ failure: 'ServiceSuspected', consecutiveFailures: 3 });
  });

  it('refresh_calledWhileFetching_runsExactlyOneExtraFetch', async () => {
    const sink = new RecordingSink();
    const service = createService(NEVER_POLL, sink);
    service.start(VIEWER_TEST_TEAM);
    await Promise.all([service.refresh(), service.refresh(), service.refresh()]);
    expect(sink.failureCount()).toBe(2);
    expect(service.model().consecutiveFailures).toBe(2);
  });

  it('refresh_afterFetchSettled_runsOneNewFetch', async () => {
    const sink = new RecordingSink();
    const service = createService(NEVER_POLL, sink);
    service.start(VIEWER_TEST_TEAM);
    await waitUntil(() => service.model().status === 'Failed', 'Failed への遷移');
    await service.refresh();
    expect(sink.failureCount()).toBe(2);
  });
});

describe('ViewerSyncService のポーリング', () => {
  it('poll_withConsecutiveFailures_extendsIntervalExponentially', async () => {
    const sink = new RecordingSink();
    const service = createService({ pollIntervalMs: 200, maxBackoffMs: 400 }, sink);
    service.start(VIEWER_TEST_TEAM);
    await sleep(1_100);
    // 間隔が延びなければ 0・200・400…と約6回になる。延びると 0・200・600・1000 の4回前後になる。
    expect(sink.failureCount()).toBeGreaterThanOrEqual(3);
    expect(sink.failureCount()).toBeLessThanOrEqual(5);
  });

  it('stop_afterStart_stopsPollingAndSilencesListeners', async () => {
    const sink = new RecordingSink();
    const service = createService({ pollIntervalMs: 30, maxBackoffMs: 30 }, sink);
    const models = record(service);
    service.start(VIEWER_TEST_TEAM);
    await waitUntil(() => sink.failureCount() >= 2, '2回目の失敗');
    service.stop();
    const failuresAtStop = sink.failureCount();
    const notificationsAtStop = models.length;
    await sleep(300);
    expect(sink.failureCount()).toBe(failuresAtStop);
    expect(models).toHaveLength(notificationsAtStop);
  });

  it('stop_whileFirstFetchInFlight_ignoresTheLateResult', async () => {
    const sink = new RecordingSink();
    const service = createService(NEVER_POLL, sink);
    const models = record(service);
    service.start(VIEWER_TEST_TEAM);
    service.stop();
    await sleep(500);
    expect(service.model().status).toBe('Loading');
    expect(models.every((model) => model.status === 'Loading')).toBe(true);
    expect(sink.failureCount()).toBe(0);
  });
});

describe('ViewerSyncService と画面復帰（実ブラウザの visibilitychange）', () => {
  it('start_whenPageBecomesVisible_refetchesImmediately', async () => {
    const service = createService(NEVER_POLL, new RecordingSink());
    service.start(VIEWER_TEST_TEAM);
    await waitUntil(() => service.model().status === 'Failed', '最初の Failed');
    document.dispatchEvent(new Event('visibilitychange'));
    await waitUntil(() => service.model().consecutiveFailures === 2, '画面復帰による再取得');
  });

  it('stop_thenVisibilityChange_doesNotRefetch', async () => {
    const sink = new RecordingSink();
    const service = createService(NEVER_POLL, sink);
    service.start(VIEWER_TEST_TEAM);
    await waitUntil(() => service.model().status === 'Failed', '最初の Failed');
    service.stop();
    document.dispatchEvent(new Event('visibilitychange'));
    await sleep(300);
    expect(sink.failureCount()).toBe(1);
  });
});

describe('ViewerSyncService.subscribe / model', () => {
  it('subscribe_onRegistration_notifiesCurrentModelOnce', () => {
    const service = createService(NEVER_POLL, new RecordingSink());
    const models = record(service);
    expect(models).toHaveLength(1);
    expect(models[0]).toBe(service.model());
  });

  it('subscribe_afterUnsubscribe_stopsNotifying', async () => {
    const service = createService(NEVER_POLL, new RecordingSink());
    const models: SyncModel[] = [];
    const unsubscribe = service.subscribe((model) => models.push(model));
    unsubscribe();
    service.start(VIEWER_TEST_TEAM);
    await waitUntil(() => service.model().status === 'Failed', 'Failed への遷移');
    expect(models).toHaveLength(1);
  });

  it('subscribe_whenListenerThrows_logsErrorAndStillNotifiesOthers', async () => {
    const sink = new RecordingSink();
    const service = createService(NEVER_POLL, sink);
    service.subscribe(() => {
      throw new Error('購読者の失敗（試験用）');
    });
    const models = record(service);
    service.start(VIEWER_TEST_TEAM);
    await waitUntil(() => service.model().status === 'Failed', 'Failed への遷移');
    expect(models.at(-1)?.status).toBe('Failed');
    expect(sink.lines.some((line) => line.includes('[ERROR]') && line.includes('購読者の処理で例外'))).toBe(true);
  });

  it('model_beforeStart_isLoadingWithNoSnapshot', () => {
    const service = createService(NEVER_POLL, new RecordingSink());
    expect(service.model()).toMatchObject({ status: 'Loading', snapshot: null, lastFetchedAt: null, failure: null, consecutiveFailures: 0 });
  });
});
