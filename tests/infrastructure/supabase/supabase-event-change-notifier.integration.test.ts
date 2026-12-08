import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { ChangeSignal, ConnectionState, EventChangeListener, Unsubscribe } from '@/domain/ports/event-change-notifier';
import { SupabaseEventChangeNotifier } from '@/infrastructure/supabase/supabase-event-change-notifier';
import { createIntegrationContext, SEEDED_MATCHES, seedEvent } from '../../support/integration-fixture';
import { INTEGRATION_DEDICATED_TEAMS } from '../../support/integration-seed';
import { TeamId } from '@/domain/team/team-id';
/** 通知の件数を数えるため、他の統合試験（並列）の更新が混ざらない専用チームを使う。 */
const TEAM = TeamId.create(INTEGRATION_DEDICATED_TEAMS.notify);

/**
 * 試験用 Supabase の Realtime（実サービス）に対する統合試験（`npm run test:integration` でのみ実行）。
 * 事前条件: 試験用DBにマイグレーション6本（Realtime publication を含む）が適用済みで、試験用PINが登録済み。
 */
const WAIT_TIMEOUT_MS = 20_000;
const SETTLE_MS = 2_000;
const context = createIntegrationContext(TEAM.value);
let eventId = '';

/** 受け取った通知を記録するリスナー。`failOnFirstChange` が true なら最初の通知で例外を投げる。 */
class RecordingListener implements EventChangeListener {
  readonly signals: ChangeSignal[] = [];
  readonly states: ConnectionState[] = [];

  constructor(private failOnFirstChange = false) {}

  onChange(signal: ChangeSignal): void {
    this.signals.push(signal);
    if (this.failOnFirstChange) {
      this.failOnFirstChange = false;
      throw new Error('リスナーの失敗（試験用）');
    }
  }

  onConnectionChange(state: ConnectionState): void {
    this.states.push(state);
  }
}

async function waitUntil(condition: () => boolean, description: string): Promise<void> {
  const deadline = Date.now() + WAIT_TIMEOUT_MS;
  while (!condition()) {
    if (Date.now() > deadline) {
      throw new Error(`時間内に成立しませんでした: ${description}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}

const stops: Unsubscribe[] = [];

/** 購読を開始し、`Connected` になるまで待つ。 */
async function startAndConnect(notifier: SupabaseEventChangeNotifier, listener: RecordingListener): Promise<Unsubscribe> {
  const stop = notifier.start(TEAM, listener);
  stops.push(stop);
  await waitUntil(() => listener.states.includes('Connected'), 'Connected の通知');
  return stop;
}

function newNotifier(): SupabaseEventChangeNotifier {
  return new SupabaseEventChangeNotifier(context.client, { channelName: `pickle-changes-test-${crypto.randomUUID()}` });
}

describe('SupabaseEventChangeNotifier（試験用Supabase）', () => {
  beforeAll(async () => {
    eventId = await seedEvent(context, '統合試験 変更通知', true);
  }, 60_000);

  afterEach(() => {
    stops.splice(0).forEach((stop) => stop());
  });

  describe('start と connectionState', () => {
    it('start_beforeConnected_reportsConnecting', () => {
      const notifier = newNotifier();
      expect(notifier.connectionState()).toBe('Connecting');
      const listener = new RecordingListener();
      stops.push(notifier.start(TEAM, listener));
      expect(notifier.connectionState()).toBe('Connecting');
      expect(listener.states[0]).toBe('Connecting');
    });

    it('start_withReachableService_becomesConnected', async () => {
      const notifier = newNotifier();
      const listener = new RecordingListener();
      await startAndConnect(notifier, listener);
      expect(notifier.connectionState()).toBe('Connected');
      expect(listener.states[0]).toBe('Connecting');
      expect(listener.states).toContain('Connected');
    });

    it('start_afterUnsubscribe_reportsDisconnectedAndStopsNotifying', async () => {
      const notifier = newNotifier();
      const listener = new RecordingListener();
      const stop = await startAndConnect(notifier, listener);
      stop();
      expect(notifier.connectionState()).toBe('Disconnected');
      await context.seeder.replaceRoster(eventId, ['山田'], ['田中']);
      await new Promise((resolve) => setTimeout(resolve, SETTLE_MS));
      expect(listener.signals).toEqual([]);
    });

    it('start_unsubscribeCalledTwice_isHarmless', async () => {
      const notifier = newNotifier();
      const stop = await startAndConnect(notifier, new RecordingListener());
      stop();
      expect(() => stop()).not.toThrow();
    });

    it('start_calledTwice_stopsPreviousSubscription', async () => {
      const notifier = newNotifier();
      const first = new RecordingListener();
      await startAndConnect(notifier, first);
      const second = new RecordingListener();
      await startAndConnect(notifier, second);
      await context.seeder.updateSettings(eventId, { name: '統合試験 変更通知', team1: 'BAY', team2: 'KPC', startTime: '19:30', matchMinutes: 8, courtCount: 2 });
      await waitUntil(() => second.signals.length > 0, '2つ目のリスナーへの通知');
      expect(first.signals).toEqual([]);
    });
  });

  describe('変更の合図', () => {
    it('start_whenEventUpdated_notifiesEventUpdatedWithIdAndRevision', async () => {
      const listener = new RecordingListener();
      await startAndConnect(newNotifier(), listener);
      await context.seeder.updateSettings(eventId, { name: '統合試験 変更通知', team1: 'BAY', team2: 'KPC', startTime: '19:35', matchMinutes: 8, courtCount: 2 });
      await waitUntil(() => listener.signals.some((s) => s.kind === 'EventUpdated'), 'EventUpdated の通知');
      const signal = listener.signals.find((s) => s.kind === 'EventUpdated')!;
      expect(signal.kind === 'EventUpdated' && signal.eventId.value).toBe(eventId);
      expect(signal.kind === 'EventUpdated' && Number.isInteger(signal.revision) && signal.revision >= 2).toBe(true);
    });

    it('start_whenEventCreated_notifiesEventUpdatedForNewEvent', async () => {
      const listener = new RecordingListener();
      await startAndConnect(newNotifier(), listener);
      const newId = await seedEvent(context, '統合試験 変更通知（新規）', false);
      await waitUntil(() => listener.signals.some((s) => s.kind === 'EventUpdated' && s.eventId.value === newId), '新規イベントの通知');
    });

    it('start_whenCurrentEventChanged_notifiesCurrentEventChanged', async () => {
      const listener = new RecordingListener();
      await startAndConnect(newNotifier(), listener);
      await context.seeder.setCurrentEvent(eventId);
      await waitUntil(() => listener.signals.some((s) => s.kind === 'CurrentEventChanged'), 'CurrentEventChanged の通知');
      const signal = listener.signals.find((s) => s.kind === 'CurrentEventChanged')!;
      expect(signal.kind === 'CurrentEventChanged' && signal.eventId?.value).toBe(eventId);
    });

    it('start_whenMatchTableReplaced_notifiesExactlyOnce', async () => {
      const listener = new RecordingListener();
      await startAndConnect(newNotifier(), listener);
      await context.seeder.replaceMatchTable(eventId, SEEDED_MATCHES);
      await waitUntil(() => listener.signals.length > 0, '試合表置換の通知');
      await new Promise((resolve) => setTimeout(resolve, SETTLE_MS));
      expect(listener.signals).toHaveLength(1);
      expect(listener.signals[0]!.kind).toBe('EventUpdated');
    });

    it('start_whenListenerThrows_keepsDeliveringLaterSignals', async () => {
      const listener = new RecordingListener(true);
      await startAndConnect(newNotifier(), listener);
      await context.seeder.setCurrentRound(eventId, 1);
      await waitUntil(() => listener.signals.length >= 1, '最初の通知');
      await context.seeder.setCurrentRound(eventId, 2);
      await waitUntil(() => listener.signals.length >= 2, '2回目の通知');
      expect(listener.signals.length).toBeGreaterThanOrEqual(2);
    });
  });
});
