import { describe, expect, it } from 'vitest';
import type { PracticeUploadErrorCode } from '@/application/admin/ports/practice-upload-gateway';
import { PracticeRemoteService } from '@/application/admin/practice/practice-remote-service';
import type { PracticeRemoteFailure } from '@/application/admin/practice/practice-remote-service';
import { PracticeWorkspace } from '@/application/admin/practice/practice-workspace';
import { DataAccessError } from '@/domain/errors/data-access-error';
import { PracticeSessionId } from '@/domain/practice/practice-session-id';
import { createLogger } from '@/shared/logger';
import { InMemoryPracticeSessionRepository } from '../../../support/in-memory-practice-session-repository';
import { InMemoryPracticeSessionStore } from '../../../support/in-memory-practice-session-store';
import { buildSession } from '../../../support/practice-builders';
import { RecordingPracticeUploadGateway } from '../../../support/recording-practice-upload-gateway';
import { RecordingSink } from '../../../support/recording-sink';

const LOCAL_ID = '99999999-9999-4999-8999-999999999999';
const REMOTE_ID = '11111111-1111-4111-8111-111111111111';
const PIN = 'secret-pin-9999';
const NOW = new Date('2026-12-05T12:00:00Z');

function kit() {
  const sink = new RecordingSink();
  const logger = createLogger('test/practice-remote', { level: 'DEBUG', sink });
  const store = new InMemoryPracticeSessionStore();
  const workspace = new PracticeWorkspace(store, { newSessionId: () => LOCAL_ID, today: () => '2026-12-05', now: () => NOW }, logger);
  workspace.start();
  const repository = new InMemoryPracticeSessionRepository();
  const gateway = new RecordingPracticeUploadGateway();
  return { sink, store, workspace, repository, gateway, service: new PracticeRemoteService(repository, gateway, workspace, logger) };
}

/** 値の中（オブジェクトの入れ子・Map・配列）に文字列が含まれているか。 */
function contains(value: unknown, needle: string, seen = new Set<unknown>()): boolean {
  if (typeof value === 'string') {
    return value.includes(needle);
  }
  if (typeof value !== 'object' || value === null || seen.has(value)) {
    return false;
  }
  seen.add(value);
  const children = value instanceof Map ? [...value.entries()].flat() : Object.values(value);
  return children.some((child) => contains(child, needle, seen));
}

describe('PracticeRemoteService.listRemote', () => {
  it('listRemote_withSessions_returnsSummariesWithoutPin_AC053', async () => {
    const { service, repository } = kit();
    repository.put(buildSession({ id: REMOTE_ID, date: '2026-12-01' }));
    const outcome = await service.listRemote();
    expect(outcome.ok && outcome.sessions.map((s) => s.id.value)).toEqual([REMOTE_ID]);
  });

  it.each([
    ['Communication', 'Communication'],
    ['Timeout', 'Communication'],
    ['ServiceUnavailable', 'Communication'],
    ['Unexpected', 'Unexpected'],
  ] as const)('listRemote_whenRepositoryFails%s_returns%sFailure', async (kind, expected) => {
    const { service, repository } = kit();
    repository.failNext('listSessions', new DataAccessError(kind, '失敗'));
    expect(await service.listRemote()).toEqual({ ok: false, failure: { kind: expected } });
  });

  it('listRemote_whenSomethingElseIsThrown_returnsUnexpected', async () => {
    const { service, repository } = kit();
    repository.failNext('listSessions', new TypeError('想定外') as unknown as DataAccessError);
    expect(await service.listRemote()).toEqual({ ok: false, failure: { kind: 'Unexpected' } });
  });
});

describe('PracticeRemoteService.loadRemote', () => {
  it('loadRemote_withNewId_opensRemoteSession_AC054', async () => {
    const { service, repository, workspace } = kit();
    repository.put(buildSession({ id: REMOTE_ID, members: 9, rounds: 1, scored: true }));
    expect(await service.loadRemote(PracticeSessionId.of(REMOTE_ID), false)).toEqual({ ok: true });
    expect(workspace.model().session?.id.value).toBe(REMOTE_ID);
    expect(workspace.model().session?.rounds).toHaveLength(1);
  });

  it('loadRemote_withSameIdAsLocalAndNoConfirmation_asksConfirmAndReadsNothing_AC102', async () => {
    const { service, repository, workspace } = kit();
    repository.put(buildSession({ id: LOCAL_ID, members: 9 }));
    const before = workspace.model().session;
    expect(await service.loadRemote(PracticeSessionId.of(LOCAL_ID), false)).toEqual({ ok: false, needsConfirm: true });
    expect(repository.callCounts.loadSession).toBe(0);
    expect(workspace.model().session).toBe(before);
  });

  it('loadRemote_withConfirmation_overwritesLocalCopy_AC102', async () => {
    const { service, repository, workspace } = kit();
    repository.put(buildSession({ id: LOCAL_ID, members: 9 }));
    expect(await service.loadRemote(PracticeSessionId.of(LOCAL_ID), true)).toEqual({ ok: true });
    expect(workspace.model().session?.roster.activeCount()).toBe(9);
  });

  it('loadRemote_withUnknownId_returnsNotFoundAndKeepsCurrentSession', async () => {
    const { service, workspace } = kit();
    expect(await service.loadRemote(PracticeSessionId.of(REMOTE_ID), false)).toEqual({ ok: false, notFound: true });
    expect(workspace.model().session?.id.value).toBe(LOCAL_ID);
  });

  it('loadRemote_whenCommunicationFails_returnsFailureAndKeepsCurrentSession', async () => {
    const { service, repository, workspace } = kit();
    repository.failNext('loadSession', new DataAccessError('Timeout', '時間切れ'));
    expect(await service.loadRemote(PracticeSessionId.of(REMOTE_ID), false)).toEqual({ ok: false, failure: { kind: 'Communication' } });
    expect(workspace.model().session?.id.value).toBe(LOCAL_ID);
  });
});

describe('PracticeRemoteService.upload', () => {
  it('upload_withCorrectPin_sendsOpenSessionAndReturnsCreated_AC049', async () => {
    const { service, gateway, workspace } = kit();
    expect(await service.upload(PIN)).toEqual({ ok: true, created: true });
    expect(gateway.calls).toEqual([{ kind: 'upload', pin: PIN, session: workspace.model().session }]);
  });

  it('upload_whenOverwriting_returnsCreatedFalse', async () => {
    const { service, gateway } = kit();
    gateway.respondWith({ created: false });
    expect(await service.upload(PIN)).toEqual({ ok: true, created: false });
  });

  it.each<[PracticeUploadErrorCode, PracticeRemoteFailure]>([
    ['PIN_INVALID', { kind: 'PinRejected', remainingAttempts: 2 }],
    ['LOCKED', { kind: 'Locked', retryAfterSeconds: 45 }],
    ['PIN_NOT_SET', { kind: 'PinNotSet' }],
    ['VALIDATION', { kind: 'Rejected' }],
    ['LIMIT_EXCEEDED', { kind: 'LimitExceeded' }],
    ['COMMUNICATION', { kind: 'Communication' }],
    ['TIMEOUT', { kind: 'Communication' }],
    ['SERVICE_UNAVAILABLE', { kind: 'Communication' }],
    ['UNEXPECTED', { kind: 'Unexpected' }],
  ])('upload_whenGatewayReports%s_returnsMappedFailure', async (code, expected) => {
    const { service, gateway } = kit();
    gateway.failNext({ code, remainingAttempts: 2, retryAfterSeconds: 45 });
    expect(await service.upload(PIN)).toEqual({ ok: false, failure: expected });
  });

  it('upload_whenPinRejectedWithoutDetails_usesNullAttemptsAndZeroSeconds', async () => {
    const { service, gateway } = kit();
    gateway.failNext({ code: 'PIN_INVALID' });
    gateway.failNext({ code: 'LOCKED' });
    expect(await service.upload(PIN)).toEqual({ ok: false, failure: { kind: 'PinRejected', remainingAttempts: null } });
    expect(await service.upload(PIN)).toEqual({ ok: false, failure: { kind: 'Locked', retryAfterSeconds: 0 } });
  });

  it('upload_whenItFails_keepsLocalSessionAndSavedCopyUnchanged_AC052', async () => {
    const { service, gateway, workspace, store } = kit();
    workspace.update((s) => s.addMember('山口', 'MALE'));
    const before = workspace.model();
    gateway.failNext({ code: 'COMMUNICATION' });
    await service.upload(PIN);
    expect(workspace.model()).toBe(before);
    const stored = store.load(PracticeSessionId.of(LOCAL_ID));
    expect(stored.ok && stored.session.roster.activeCount()).toBe(1);
  });

  it('upload_always_doesNotKeepOrLogThePin_AC050', async () => {
    const { service, gateway, sink, repository, workspace } = kit();
    gateway.failNext({ code: 'PIN_INVALID', remainingAttempts: 1 });
    await service.upload(PIN);
    await service.upload(PIN);
    await service.remove(PIN, PracticeSessionId.of(REMOTE_ID));
    expect(sink.includes(PIN)).toBe(false);
    // サービス自身のフィールド（記録つきのゲートウェイは試験側の記録なので除く）にも PIN が残らない
    const own = Object.entries(service).filter(([, value]) => value !== gateway);
    expect(own.length).toBeGreaterThan(0);
    expect(contains(own, PIN)).toBe(false);
    expect(contains([repository, workspace.model()], PIN)).toBe(false);
  });
});

describe('PracticeRemoteService.remove', () => {
  it('remove_withCorrectPin_deletesRemoteAndKeepsLocalCopy_AC055', async () => {
    const { service, gateway, workspace } = kit();
    const localCount = workspace.model().localSessions.length;
    expect(await service.remove(PIN, PracticeSessionId.of(LOCAL_ID))).toEqual({ ok: true, deleted: true });
    expect(gateway.calls).toEqual([{ kind: 'remove', pin: PIN, id: PracticeSessionId.of(LOCAL_ID) }]);
    expect(workspace.model().localSessions).toHaveLength(localCount);
    expect(workspace.model().session?.id.value).toBe(LOCAL_ID);
  });

  it('remove_whenAlreadyGone_returnsDeletedFalse', async () => {
    const { service, gateway } = kit();
    gateway.respondWith({ deleted: false });
    expect(await service.remove(PIN, PracticeSessionId.of(REMOTE_ID))).toEqual({ ok: true, deleted: false });
  });

  it('remove_whenPinRejected_returnsPinRejectedFailure', async () => {
    const { service, gateway } = kit();
    gateway.failNext({ code: 'PIN_INVALID', remainingAttempts: 3 });
    expect(await service.remove(PIN, PracticeSessionId.of(REMOTE_ID))).toEqual({ ok: false, failure: { kind: 'PinRejected', remainingAttempts: 3 } });
  });
});
