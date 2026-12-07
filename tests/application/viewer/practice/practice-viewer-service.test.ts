import { describe, expect, it } from 'vitest';
import { PracticeViewerService } from '@/application/viewer/practice/practice-viewer-service';
import type { PracticeViewerModel } from '@/application/viewer/practice/practice-viewer-model';
import { DataAccessError } from '@/domain/errors/data-access-error';
import { createLogger } from '@/shared/logger';
import { InMemoryPracticeSessionRepository } from '../../../support/in-memory-practice-session-repository';
import { buildSession } from '../../../support/practice-builders';
import { RecordingSink } from '../../../support/recording-sink';

const ID_A = '11111111-1111-4111-8111-111111111111';
const ID_B = '22222222-2222-4222-8222-222222222222';
const NOW = new Date('2026-12-05T12:00:00.000Z');

function kit() {
  const repository = new InMemoryPracticeSessionRepository();
  const sink = new RecordingSink();
  const service = new PracticeViewerService(repository, createLogger('test/practice-viewer', { level: 'DEBUG', sink }), () => NOW);
  return { repository, service, sink };
}

describe('PracticeViewerService.load', () => {
  it('constructor_andSubscribe_doNotReadAnything_AC103', () => {
    const { repository, service } = kit();
    service.subscribe(() => undefined);
    expect(service.model().status).toBe('Idle');
    expect(repository.callCounts).toEqual({ listSessions: 0, loadSession: 0, loadScoredRecords: 0 });
  });

  it('load_withSessions_setsLoadedListAndAggregatedStandings', async () => {
    const { repository, service } = kit();
    repository.put(buildSession({ id: ID_A, date: '2026-12-01', members: 4, rounds: 1, scored: true }));
    repository.put(buildSession({ id: ID_B, date: '2026-12-05', members: 4, rounds: 2, scored: true }));
    await service.load();
    const model = service.model();
    expect(model.status).toBe('Loaded');
    expect(model.sessions.map((s) => s.id.value)).toEqual([ID_B, ID_A]);
    expect(model.loadedAt).toEqual(NOW);
    expect(model.failure).toBeNull();
    // 3試合（各 11-7）の通算: 勝ち2人×3・負け2人×3、得点 (11+11+7+7)×3
    const total = (key: 'wins' | 'losses' | 'pointsFor') => model.standings.reduce((sum, row) => sum + row[key], 0);
    expect([total('wins'), total('losses'), total('pointsFor')]).toEqual([6, 6, 108]);
    expect(repository.callCounts).toEqual({ listSessions: 1, loadSession: 0, loadScoredRecords: 1 });
  });

  it('load_withNoSessions_isLoadedWithEmptyData_AC061', async () => {
    const { service } = kit();
    await service.load();
    expect(service.model()).toMatchObject({ status: 'Loaded', sessions: [], standings: [] });
  });

  it('load_whenCommunicationFails_setsFailedAndRecoversOnNextLoad', async () => {
    const { repository, service, sink } = kit();
    repository.put(buildSession({ id: ID_A, rounds: 1, scored: true }));
    await service.load();
    repository.failNext('listSessions', new DataAccessError('Timeout', '時間切れ'));
    await service.load();
    expect(service.model()).toMatchObject({ status: 'Failed', failure: 'Communication', sessions: [], standings: [] });
    expect(sink.lines.some((line) => line.includes('読み込めませんでした'))).toBe(true);
    await service.load();
    expect(service.model().status).toBe('Loaded');
    expect(service.model().sessions).toHaveLength(1);
  });

  it('load_whenResponseIsUnexpected_setsFailedUnexpected', async () => {
    const { repository, service } = kit();
    repository.failNext('loadScoredRecords', new DataAccessError('Unexpected', '形式が違う'));
    await service.load();
    expect(service.model()).toMatchObject({ status: 'Failed', failure: 'Unexpected' });
  });

  it('load_whenCalledTwice_adoptsOnlyTheLatestResponse', async () => {
    const { repository, service } = kit();
    repository.put(buildSession({ id: ID_A }));
    const releaseFirst = repository.holdNext('listSessions');
    const first = service.load();
    repository.put(buildSession({ id: ID_B }));
    const second = service.load();
    await second;
    expect(service.model().sessions).toHaveLength(2);
    releaseFirst();
    await first;
    expect(service.model().sessions).toHaveLength(2);
    expect(service.model().status).toBe('Loaded');
  });

  it('load_whenOlderCallFailsAfterNewerSucceeded_ignoresTheFailure', async () => {
    const { repository, service } = kit();
    const release = repository.holdNext('listSessions');
    repository.failNext('loadScoredRecords', new DataAccessError('Communication', '失敗'));
    const first = service.load();
    await service.load();
    release();
    await first;
    expect(service.model().status).toBe('Loaded');
    expect(service.model().failure).toBeNull();
  });

  it('subscribe_withListener_receivesLoadingThenLoaded_andStopsAfterUnsubscribe', async () => {
    const { service } = kit();
    const seen: PracticeViewerModel['status'][] = [];
    const unsubscribe = service.subscribe((m) => seen.push(m.status));
    await service.load();
    expect(seen).toEqual(['Loading', 'Loaded']);
    unsubscribe();
    await service.load();
    expect(seen).toHaveLength(2);
  });
});

describe('PracticeViewerService.openSession / closeSession', () => {
  it('openSession_withExistingSession_loadsDetailWithStandings_AC059', async () => {
    const { repository, service } = kit();
    repository.put(buildSession({ id: ID_A, members: 4, rounds: 1, scored: true }));
    await service.openSession(ID_A);
    const detail = service.model().detail;
    expect(detail.kind).toBe('Loaded');
    if (detail.kind === 'Loaded') {
      expect(detail.session.id.value).toBe(ID_A);
      expect(detail.standings).toHaveLength(4);
    }
    expect(repository.callCounts.loadSession).toBe(1);
  });

  it('openSession_withMissingSession_setsNotFound', async () => {
    const { service } = kit();
    await service.openSession(ID_A);
    expect(service.model().detail).toEqual({ kind: 'Failed', id: ID_A, reason: 'NotFound' });
  });

  it('openSession_whenCommunicationFails_setsCommunicationFailure', async () => {
    const { repository, service } = kit();
    repository.failNext('loadSession', new DataAccessError('ServiceUnavailable', '停止中'));
    await service.openSession(ID_A);
    expect(service.model().detail).toEqual({ kind: 'Failed', id: ID_A, reason: 'Communication' });
  });

  it('openSession_withMalformedId_failsWithoutReading', async () => {
    const { repository, service } = kit();
    await service.openSession('not-a-uuid');
    expect(service.model().detail).toEqual({ kind: 'Failed', id: 'not-a-uuid', reason: 'Unexpected' });
    expect(repository.callCounts.loadSession).toBe(0);
  });

  it('openSession_whenCalledForAnotherSession_ignoresTheStaleResponse', async () => {
    const { repository, service } = kit();
    repository.put(buildSession({ id: ID_A, members: 4 }));
    repository.put(buildSession({ id: ID_B, members: 8 }));
    const release = repository.holdNext('loadSession');
    const first = service.openSession(ID_A);
    await service.openSession(ID_B);
    release();
    await first;
    const detail = service.model().detail;
    expect(detail.kind === 'Loaded' && detail.session.id.value).toBe(ID_B);
  });

  it('closeSession_afterOpen_returnsToNone_andDiscardsPendingResponse', async () => {
    const { repository, service } = kit();
    repository.put(buildSession({ id: ID_A }));
    const release = repository.holdNext('loadSession');
    const pending = service.openSession(ID_A);
    expect(service.model().detail).toEqual({ kind: 'Loading', id: ID_A });
    service.closeSession();
    release();
    await pending;
    expect(service.model().detail).toEqual({ kind: 'None' });
  });

  it('openSession_doesNotChangeTheListOrStandings', async () => {
    const { repository, service } = kit();
    repository.put(buildSession({ id: ID_A, rounds: 1, scored: true }));
    await service.load();
    const before = service.model();
    await service.openSession(ID_A);
    expect(service.model().sessions).toBe(before.sessions);
    expect(service.model().standings).toBe(before.standings);
  });
});
