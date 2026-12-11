import { describe, expect, it } from 'vitest';
import { TeamChoiceService } from '@/application/admin/team-choice-service';
import { createLogger } from '@/shared/logger';
import { InMemoryTeamChoiceReader, teamOf } from '../../support/in-memory-team-choice-reader';
import { RecordingSink } from '../../support/recording-sink';

const TEAM_A = teamOf('bay-team', 'BAYチーム');
const TEAM_B = teamOf('kpc-yokohama', 'KPC');

function setup(teams = [TEAM_A, TEAM_B]) {
  const reader = new InMemoryTeamChoiceReader(teams);
  const sink = new RecordingSink();
  const service = new TeamChoiceService(reader, createLogger('test/team-choice-service', { level: 'DEBUG', sink }));
  let notified = 0;
  service.subscribe(() => {
    notified += 1;
  });
  return { reader, sink, service, notifiedCount: () => notified };
}

describe('TeamChoiceService', () => {
  it('model_initially_isIdleWithNoChoices', () => {
    const { service } = setup();
    expect(service.model()).toEqual({ status: 'Idle', choices: [] });
  });

  it('ensureLoaded_whenIdle_becomesLoadingWithoutNotifyThenLoadedWithOneNotify', async () => {
    const { reader, service, notifiedCount } = setup();
    reader.hold();
    service.ensureLoaded();
    expect(service.model().status).toBe('Loading');
    expect(notifiedCount()).toBe(0);
    reader.release();
    await service.load();
    expect(service.model().status).toBe('Loaded');
    expect(service.model().choices.map((team) => team.id.value)).toEqual(['bay-team', 'kpc-yokohama']);
    expect(notifiedCount()).toBe(1);
    expect(reader.calls).toBe(1);
  });

  it('load_whenReaderFails_becomesFailedWithEmptyChoicesAndOneNotify', async () => {
    const { reader, service, notifiedCount, sink } = setup();
    reader.setFailing(true);
    await service.load();
    expect(service.model()).toEqual({ status: 'Failed', choices: [] });
    expect(notifiedCount()).toBe(1);
    expect(sink.includes('チーム一覧の読み込みに失敗しました')).toBe(true);
    expect(sink.includes('bay-team')).toBe(false);
  });

  it('load_afterFailed_becomesLoaded', async () => {
    const { reader, service } = setup();
    reader.setFailing(true);
    await service.load();
    reader.setFailing(false);
    await service.load();
    expect(service.model().status).toBe('Loaded');
    expect(service.model().choices).toHaveLength(2);
  });

  it('load_whenReaderReturnsNoTeams_isLoadedWithEmptyChoices', async () => {
    const { service } = setup([]);
    await service.load();
    expect(service.model()).toEqual({ status: 'Loaded', choices: [] });
  });

  it('load_whileLoading_sharesInFlightReadAndCallsReaderOnce', async () => {
    const { reader, service, notifiedCount } = setup();
    reader.hold();
    const first = service.load();
    const second = service.load();
    reader.release();
    await Promise.all([first, second]);
    expect(reader.calls).toBe(1);
    expect(notifiedCount()).toBe(1);
  });

  it('load_whenLoaded_readsAgainAndKeepsLatestChoices', async () => {
    const { reader, service } = setup();
    await service.load();
    reader.setTeams([TEAM_B]);
    const reloading = service.load();
    expect(service.model()).toEqual({ status: 'Loading', choices: [] });
    await reloading;
    expect(service.model().choices.map((team) => team.id.value)).toEqual(['kpc-yokohama']);
    expect(reader.calls).toBe(2);
  });

  it('ensureLoaded_whenNotIdle_doesNotCallReader', async () => {
    const { reader, service } = setup();
    await service.load();
    service.ensureLoaded();
    expect(reader.calls).toBe(1);
    reader.setFailing(true);
    await service.load();
    service.ensureLoaded();
    expect(reader.calls).toBe(2);
  });

  it('ensureLoaded_whileLoading_doesNotCallReaderAgain', async () => {
    const { reader, service } = setup();
    reader.hold();
    service.ensureLoaded();
    service.ensureLoaded();
    reader.release();
    await service.load();
    expect(reader.calls).toBe(1);
  });

  it('invalidate_whileLoading_discardsStaleResultAndStaysIdle', async () => {
    const { reader, service, notifiedCount } = setup();
    reader.hold();
    const stale = service.load();
    service.invalidate();
    reader.release();
    await stale;
    expect(service.model()).toEqual({ status: 'Idle', choices: [] });
    expect(notifiedCount()).toBe(0);
  });

  it('invalidate_thenLoadWhileStaleReadPending_appliesOnlyNewResult', async () => {
    const { reader, service } = setup();
    reader.hold();
    const stale = service.load();
    service.invalidate();
    reader.setTeams([TEAM_B]);
    const fresh = service.load();
    reader.release();
    await Promise.all([stale, fresh]);
    expect(service.model().choices.map((team) => team.id.value)).toEqual(['kpc-yokohama']);
    expect(service.model().status).toBe('Loaded');
  });

  it('invalidate_whenLoaded_returnsToIdleWithoutNotify', async () => {
    const { service, notifiedCount } = setup();
    await service.load();
    const before = notifiedCount();
    service.invalidate();
    expect(service.model()).toEqual({ status: 'Idle', choices: [] });
    expect(notifiedCount()).toBe(before);
  });

  it('contains_whenLoaded_trueOnlyForListedId', async () => {
    const { service } = setup();
    await service.load();
    expect(service.contains('bay-team')).toBe(true);
    expect(service.contains('nobody-team')).toBe(false);
    expect(service.contains('')).toBe(false);
  });

  it('contains_whenNotLoaded_isFalse', async () => {
    const { reader, service } = setup();
    expect(service.contains('bay-team')).toBe(false);
    reader.hold();
    const loading = service.load();
    expect(service.contains('bay-team')).toBe(false);
    reader.release();
    await loading;
    reader.setFailing(true);
    await service.load();
    expect(service.contains('bay-team')).toBe(false);
  });

  it('load_withSameDisplayNameDifferentIds_keepsBothTeams', async () => {
    const { service } = setup([teamOf('bay-team', 'BAY'), teamOf('bay-team-2', 'BAY')]);
    await service.load();
    expect(service.model().choices).toHaveLength(2);
    expect(service.contains('bay-team-2')).toBe(true);
  });

  it('subscribe_afterUnsubscribe_doesNotNotifyAndUnsubscribeIsIdempotent', async () => {
    const { reader, service } = setup();
    let count = 0;
    const unsubscribe = service.subscribe(() => {
      count += 1;
    });
    unsubscribe();
    unsubscribe();
    await service.load();
    expect(reader.calls).toBe(1);
    expect(count).toBe(0);
  });

  it('load_whenListenerThrows_stillNotifiesOthersAndDoesNotReject', async () => {
    const { service } = setup();
    let other = 0;
    service.subscribe(() => {
      throw new Error('listener failure');
    });
    service.subscribe(() => {
      other += 1;
    });
    await expect(service.load()).resolves.toBeUndefined();
    expect(other).toBe(1);
    expect(service.model().status).toBe('Loaded');
  });
});
