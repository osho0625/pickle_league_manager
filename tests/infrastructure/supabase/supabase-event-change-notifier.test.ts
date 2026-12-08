import type { RealtimePostgresChangesPayload, SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';
import type { ChangeSignal, ConnectionState } from '@/domain/ports/event-change-notifier';
import { TeamId } from '@/domain/team/team-id';
import { SupabaseEventChangeNotifier } from '@/infrastructure/supabase/supabase-event-change-notifier';

type Handler = (payload: RealtimePostgresChangesPayload<Record<string, unknown>>) => void;
interface Registration {
  readonly filter: { readonly event: string; readonly table: string; readonly filter: string };
  readonly handler: Handler;
}

/** supabase-js の channel API だけを真似た偽クライアント（通信しない）。 */
function fakeClient() {
  const registrations: Registration[] = [];
  const channels: string[] = [];
  const removed: unknown[] = [];
  let statusCallback: (status: string) => void = () => undefined;
  const channel = {
    on(_type: string, filter: Registration['filter'], handler: Handler) {
      registrations.push({ filter, handler });
      return channel;
    },
    subscribe(callback: (status: string) => void) {
      statusCallback = callback;
      return channel;
    },
  };
  const client = {
    channel: (name: string) => {
      channels.push(name);
      return channel;
    },
    removeChannel: (target: unknown) => {
      removed.push(target);
      return Promise.resolve('ok');
    },
  } as unknown as SupabaseClient;
  const emit = (table: string, event: string, row: Record<string, unknown>) => {
    for (const r of registrations.filter((x) => x.filter.table === table && x.filter.event === event)) {
      r.handler({ new: row } as unknown as RealtimePostgresChangesPayload<Record<string, unknown>>);
    }
  };
  return { client, registrations, channels, removed, emit, status: (s: string) => statusCallback(s) };
}

const TEAM = TeamId.create('team-a');
const EVENT_ID = '3f2b6f2e-0000-4000-8000-000000000001';

function start(fake: ReturnType<typeof fakeClient>) {
  const signals: ChangeSignal[] = [];
  const states: ConnectionState[] = [];
  const notifier = new SupabaseEventChangeNotifier(fake.client, { channelName: 'event-changes' });
  const stop = notifier.start(TEAM, { onChange: (s) => signals.push(s), onConnectionChange: (s) => states.push(s) });
  return { notifier, stop, signals, states };
}

describe('SupabaseEventChangeNotifier.start', () => {
  it('start_withTeam_usesTeamSpecificChannelNameAndTeamFilterOnAllSubscriptions', () => {
    const fake = fakeClient();
    start(fake);
    expect(fake.channels).toEqual(['event-changes-team-a']);
    expect(fake.registrations.map((r) => [r.filter.table, r.filter.event, r.filter.filter])).toEqual([
      ['events', 'INSERT', 'team_id=eq.team-a'],
      ['events', 'UPDATE', 'team_id=eq.team-a'],
      ['app_state', 'UPDATE', 'team_id=eq.team-a'],
    ]);
  });

  it('start_whenSubscribedAndClosed_notifiesConnectionStates', () => {
    const fake = fakeClient();
    const { states, notifier } = start(fake);
    fake.status('SUBSCRIBED');
    fake.status('CHANNEL_ERROR');
    expect(states).toEqual(['Connecting', 'Connected', 'Disconnected']);
    expect(notifier.connectionState()).toBe('Disconnected');
  });

  it('start_whenEventRowChanges_emitsEventUpdatedWithRevision', () => {
    const fake = fakeClient();
    const { signals } = start(fake);
    fake.emit('events', 'UPDATE', { id: EVENT_ID, revision: 7 });
    expect(signals).toHaveLength(1);
    expect(signals[0]).toMatchObject({ kind: 'EventUpdated', revision: 7 });
  });

  it('start_whenAppStateChanges_emitsCurrentEventAndModeChanged', () => {
    const fake = fakeClient();
    const { signals } = start(fake);
    fake.emit('app_state', 'UPDATE', { current_event_id: EVENT_ID, mode: 'match', practice_revision: 1 });
    expect(signals.map((s) => s.kind)).toEqual(['CurrentEventChanged', 'ModeChanged']);
  });

  it('start_whenAppStateModeIsNull_emitsModeChangedWithoutWarning', () => {
    const fake = fakeClient();
    const { signals } = start(fake);
    fake.emit('app_state', 'UPDATE', { current_event_id: EVENT_ID, mode: null, practice_revision: 1 });
    expect(signals.map((s) => s.kind)).toEqual(['CurrentEventChanged', 'ModeChanged']);
  });
  it('start_whenPracticeRevisionIncreases_emitsPracticeChangedOnlyAfterBaseline', () => {
    const fake = fakeClient();
    const { signals } = start(fake);
    const row = (rev: number) => ({ current_event_id: null, mode: 'practice', practice_revision: rev });
    fake.emit('app_state', 'UPDATE', row(3));
    fake.emit('app_state', 'UPDATE', row(3));
    fake.emit('app_state', 'UPDATE', row(4));
    const practice = signals.filter((s) => s.kind === 'PracticeChanged');
    expect(practice).toEqual([{ kind: 'PracticeChanged', practiceRevision: 4 }]);
  });

  it('start_whenAppStateChangesWithoutPracticeIncrease_doesNotWarnAboutUnreadablePayload', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      const fake = fakeClient();
      start(fake);
      const row = { current_event_id: EVENT_ID, mode: 'match', practice_revision: 2 };
      fake.emit('app_state', 'UPDATE', row);
      fake.emit('app_state', 'UPDATE', row);
      expect(warn).not.toHaveBeenCalled();
    } finally {
      warn.mockRestore();
    }
  });
  it('start_whenAppStateRowIsUnreadable_warnsOncePerConverter', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      const fake = fakeClient();
      const { signals } = start(fake);
      fake.emit('app_state', 'UPDATE', { team_id: 'team-a' });
      expect(signals).toEqual([]);
      expect(warn).toHaveBeenCalledTimes(3);
    } finally {
      warn.mockRestore();
    }
  });
  it('start_whenRowIsUnreadable_ignoresItWithoutThrowing', () => {
    const fake = fakeClient();
    const { signals } = start(fake);
    expect(() => fake.emit('events', 'UPDATE', { id: 5 })).not.toThrow();
    expect(signals).toEqual([]);
  });

  it('start_whenStopped_removesChannelOnceAndIgnoresLaterSignals', () => {
    const fake = fakeClient();
    const { stop, signals } = start(fake);
    stop();
    stop();
    fake.emit('events', 'UPDATE', { id: EVENT_ID, revision: 8 });
    expect(fake.removed).toHaveLength(1);
    expect(signals).toEqual([]);
  });

  it('start_whenCalledTwice_stopsPreviousSubscription', () => {
    const fake = fakeClient();
    const first = start(fake);
    first.notifier.start(TeamId.create('team-b'), { onChange: () => undefined, onConnectionChange: () => undefined });
    expect(fake.removed).toHaveLength(1);
    expect(fake.channels).toEqual(['event-changes-team-a', 'event-changes-team-b']);
  });
});