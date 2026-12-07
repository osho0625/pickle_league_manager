import { describe, expect, it } from 'vitest';
import { DataAccessError } from '@/domain/errors/data-access-error';
import { PracticeSessionId } from '@/domain/practice/practice-session-id';
import { InMemoryPracticeSessionRepository } from './in-memory-practice-session-repository';
import { buildSession } from './practice-builders';

const ID_A = '11111111-1111-4111-8111-111111111111';
const ID_B = '22222222-2222-4222-8222-222222222222';

describe('InMemoryPracticeSessionRepository.listSessions', () => {
  it('listSessions_withSessions_ordersByDateDescThenUpdatedAtDesc', async () => {
    const repo = new InMemoryPracticeSessionRepository();
    repo.put(buildSession({ id: ID_A, date: '2026-12-01' }), new Date('2026-12-01T10:00:00Z'));
    repo.put(buildSession({ id: ID_B, date: '2026-12-05' }), new Date('2026-12-05T10:00:00Z'));
    expect((await repo.listSessions()).map((s) => s.id.value)).toEqual([ID_B, ID_A]);
    expect(repo.callCounts.listSessions).toBe(1);
  });

  it('listSessions_withNoSessions_returnsEmpty', async () => {
    expect(await new InMemoryPracticeSessionRepository().listSessions()).toEqual([]);
  });

  it('listSessions_afterFailNext_rejectsOnceWithTheInjectedError', async () => {
    const repo = new InMemoryPracticeSessionRepository();
    const error = new DataAccessError('Communication', '通信に失敗');
    repo.failNext('listSessions', error);
    await expect(repo.listSessions()).rejects.toBe(error);
    await expect(repo.listSessions()).resolves.toEqual([]);
    expect(repo.callCounts.listSessions).toBe(2);
  });
});

describe('InMemoryPracticeSessionRepository.loadSession', () => {
  it('loadSession_withExistingId_returnsSession_andUnknownReturnsNull', async () => {
    const repo = new InMemoryPracticeSessionRepository();
    const session = buildSession({ id: ID_A });
    repo.put(session);
    expect(await repo.loadSession(PracticeSessionId.of(ID_A))).toBe(session);
    expect(await repo.loadSession(PracticeSessionId.of(ID_B))).toBeNull();
    expect(repo.callCounts.loadSession).toBe(2);
  });

  it('loadSession_afterDelete_returnsNull', async () => {
    const repo = new InMemoryPracticeSessionRepository();
    repo.put(buildSession({ id: ID_A }));
    repo.delete(PracticeSessionId.of(ID_A));
    expect(await repo.loadSession(PracticeSessionId.of(ID_A))).toBeNull();
  });

  it('loadSession_withHoldNext_resolvesOnlyAfterRelease', async () => {
    const repo = new InMemoryPracticeSessionRepository();
    repo.put(buildSession({ id: ID_A }));
    const release = repo.holdNext('loadSession');
    let done = false;
    const pending = repo.loadSession(PracticeSessionId.of(ID_A)).then((s) => {
      done = true;
      return s;
    });
    await Promise.resolve();
    expect(done).toBe(false);
    release();
    expect(await pending).not.toBeNull();
    expect(done).toBe(true);
  });
});

describe('InMemoryPracticeSessionRepository.loadScoredRecords', () => {
  it('loadScoredRecords_withScoredSessions_returnsAllRecords', async () => {
    const repo = new InMemoryPracticeSessionRepository();
    repo.put(buildSession({ id: ID_A, members: 8, rounds: 1, scored: true }));
    repo.put(buildSession({ id: ID_B, members: 4, rounds: 2, scored: true }));
    expect(await repo.loadScoredRecords()).toHaveLength(2 + 2);
    expect(repo.callCounts.loadScoredRecords).toBe(1);
  });

  it('loadScoredRecords_withUnscoredSession_returnsEmpty', async () => {
    const repo = new InMemoryPracticeSessionRepository();
    repo.put(buildSession({ rounds: 1 }));
    expect(await repo.loadScoredRecords()).toEqual([]);
  });

  it('loadScoredRecords_afterFailNext_rejectsWithError', async () => {
    const repo = new InMemoryPracticeSessionRepository();
    repo.failNext('loadScoredRecords', new DataAccessError('Timeout', '時間切れ'));
    await expect(repo.loadScoredRecords()).rejects.toBeInstanceOf(DataAccessError);
  });
});
