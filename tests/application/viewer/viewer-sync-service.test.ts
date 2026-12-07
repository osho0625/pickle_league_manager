import { describe, expect, it } from 'vitest';
import { ViewerSyncService, viewStateOf, type SyncModel } from '@/application/viewer/viewer-sync-service';
import type { ConnectionState, EventChangeListener, EventChangeNotifier } from '@/domain/ports/event-change-notifier';
import type { EventRepository } from '@/domain/ports/event-repository';
import type { PracticeView, PracticeViewReader } from '@/domain/ports/practice-view-reader';
import type { TeamId } from '@/domain/team/team-id';
import { createLogger } from '@/shared/logger';
import { FixedModeTeamReader, MemoryTeamStore, VIEWER_TEST_TEAM } from '../../support/viewer-sync-fakes';
import { waitUntil } from '../../support/wait-until';

const logger = createLogger('test/viewer-sync-service', { level: 'ERROR' });

class FakeNotifier implements EventChangeNotifier {
  startedFor: TeamId | null = null;
  start(team: TeamId, _listener: EventChangeListener): () => void {
    this.startedFor = team;
    return () => undefined;
  }
  connectionState(): ConnectionState {
    return 'Connected';
  }
}

class CountingEvents implements EventRepository {
  loads = 0;
  loadCurrent(): Promise<null> {
    this.loads += 1;
    return Promise.resolve(null);
  }
  loadById(): Promise<null> {
    return Promise.resolve(null);
  }
  listSummaries(): Promise<[]> {
    return Promise.resolve([]);
  }
}

class CountingPractice implements PracticeViewReader {
  reads = 0;
  read(): Promise<PracticeView> {
    this.reads += 1;
    return Promise.resolve({ today: '2026-12-07' as never, members: [], currentRound: null, todayRounds: [], standings: [] });
  }
}

function build(mode: 'practice' | 'match' | 'unselected' | 'missing') {
  const events = new CountingEvents();
  const practice = new CountingPractice();
  const store = new MemoryTeamStore();
  const notifier = new FakeNotifier();
  const visibility = { start: () => () => undefined };
  const service = new ViewerSyncService(new FixedModeTeamReader(mode), events, practice, store, notifier, visibility, logger, {
    pollIntervalMs: 600_000,
  });
  return { service, events, practice, store, notifier };
}

function modelOf(overrides: Partial<SyncModel>): SyncModel {
  return { status: 'Live', snapshot: null, team: null, practice: null, lastFetchedAt: null, failure: null, consecutiveFailures: 0, connection: 'Connected', ...overrides };
}

describe('ViewerSyncService（モード分岐）', () => {
  it('start_practiceMode_readsPracticeViewAndSubscribesToTeam', async () => {
    const { service, events, practice, notifier } = build('practice');
    service.start(VIEWER_TEST_TEAM);
    await waitUntil(() => service.model().practice !== null, '練習の取得');
    expect(practice.reads).toBe(1);
    expect(events.loads).toBe(0);
    expect(notifier.startedFor).toBe(VIEWER_TEST_TEAM);
    expect(viewStateOf(service.model()).kind).toBe('Practice');
    service.stop();
  });

  it('start_unselectedMode_isUnpublishedAndReadsNoDetail', async () => {
    const { service, events, practice } = build('unselected');
    service.start(VIEWER_TEST_TEAM);
    await waitUntil(() => service.model().team !== null, 'チームの取得');
    expect(viewStateOf(service.model()).kind).toBe('Unpublished');
    expect(events.loads + practice.reads).toBe(0);
    service.stop();
  });

  it('start_matchModeWithoutCurrentEvent_failsWithNoCurrentEvent', async () => {
    const { service, events } = build('match');
    service.start(VIEWER_TEST_TEAM);
    await waitUntil(() => service.model().status === 'Failed', 'Failed への遷移');
    expect(service.model().failure).toBe('NoCurrentEvent');
    expect(events.loads).toBe(1);
    service.stop();
  });

  it('start_teamDeleted_isTeamErrorAndClearsRememberedTeam', async () => {
    const { service, store } = build('missing');
    service.start(VIEWER_TEST_TEAM);
    await waitUntil(() => service.model().failure === 'TeamNotFound', 'TeamNotFound への遷移');
    expect(viewStateOf(service.model()).kind).toBe('TeamError');
    expect(store.cleared).toBe(1);
    service.stop();
  });
});

describe('viewStateOf', () => {
  it('modelWithoutDetail_isPending', () => {
    expect(viewStateOf(modelOf({}))).toEqual({ kind: 'Pending' });
  });
});