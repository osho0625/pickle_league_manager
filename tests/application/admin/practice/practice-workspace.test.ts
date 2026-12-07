import { describe, expect, it } from 'vitest';
import { PracticeWorkspace } from '@/application/admin/practice/practice-workspace';
import type { PracticeWorkspaceModel } from '@/application/admin/practice/practice-workspace-model';
import type { PracticeResult } from '@/domain/practice/practice-error';
import { PracticeSessionId } from '@/domain/practice/practice-session-id';
import { PracticeSessionJson } from '@/domain/practice/practice-session-json';
import { createLogger } from '@/shared/logger';
import { InMemoryPracticeSessionStore } from '../../../support/in-memory-practice-session-store';
import { buildSession } from '../../../support/practice-builders';
import { RecordingSink } from '../../../support/recording-sink';
import { memberIdOf } from '../../../support/member-ids';

const ID_NEW = '99999999-9999-4999-8999-999999999999';
const ID_A = '11111111-1111-4111-8111-111111111111';
const ID_B = '22222222-2222-4222-8222-222222222222';
const NOW = new Date('2026-12-05T12:00:00.000Z');

interface Kit {
  readonly store: InMemoryPracticeSessionStore;
  readonly workspace: PracticeWorkspace;
  readonly sink: RecordingSink;
  readonly ids: string[];
}

function kit(options: { ids?: string[]; today?: string } = {}): Kit {
  const store = new InMemoryPracticeSessionStore();
  const sink = new RecordingSink();
  const ids = options.ids ?? [ID_NEW];
  const workspace = new PracticeWorkspace(
    store,
    { newSessionId: () => ids.shift() ?? ID_NEW, today: () => options.today ?? '2026-12-05', now: () => NOW },
    createLogger('test/practice-workspace', { level: 'DEBUG', sink }),
  );
  return { store, workspace, sink, ids };
}

const addMember = (name: string) => (s: ReturnType<typeof buildSession>): PracticeResult<ReturnType<typeof buildSession>> => s.addMember(name, 'MALE');

describe('PracticeWorkspace.start', () => {
  it('start_withNothingStored_createsAndSavesNewSession_AC047', () => {
    const { workspace, store } = kit({ today: '2026-12-31' });
    workspace.start();
    const model = workspace.model();
    expect(model.session?.id.value).toBe(ID_NEW);
    expect(model.session?.name.value).toBe('練習');
    expect(model.session?.date.value).toBe('2026-12-31');
    expect(model.saveStatus).toBe('Saved');
    expect(model.storageAvailable).toBe(true);
    expect(model.restoreIssue).toBeNull();
    expect(model.localSessions.map((s) => s.id.value)).toEqual([ID_NEW]);
    expect(store.lastOpenedId()?.value).toBe(ID_NEW);
  });

  it('start_withLastOpenedSession_restoresIt', () => {
    const { workspace, store } = kit();
    store.save(buildSession({ id: ID_A, members: 6, rounds: 1 }), NOW);
    store.save(buildSession({ id: ID_B, members: 4 }), NOW);
    store.markOpened(PracticeSessionId.of(ID_A));
    workspace.start();
    expect(workspace.model().session?.id.value).toBe(ID_A);
    expect(workspace.model().session?.rounds).toHaveLength(1);
    expect(workspace.model().localSessions).toHaveLength(2);
    expect(workspace.model().saveStatus).toBe('Saved');
  });

  it('start_withCorruptLastOpened_marksRestoreIssueAndOpensNewSession', () => {
    const { workspace, store, sink } = kit();
    store.save(buildSession({ id: ID_A }), NOW);
    store.corrupt(PracticeSessionId.of(ID_A));
    workspace.start();
    expect(workspace.model().restoreIssue).toBe('CORRUPT');
    expect(workspace.model().session?.id.value).toBe(ID_NEW);
    expect(sink.includes('壊れて')).toBe(true);
  });

  it('start_withUnavailableStorage_opensNewSessionAndWarns', () => {
    const { workspace, store } = kit();
    store.setUnavailable(true);
    workspace.start();
    const model = workspace.model();
    expect(model.storageAvailable).toBe(false);
    expect(model.session?.id.value).toBe(ID_NEW);
    expect(model.saveStatus).toBe('Failed');
    expect(model.saveFailure).toBe('UNAVAILABLE');
    expect(model.localSessions).toEqual([]);
  });
});

describe('PracticeWorkspace.startNew / open / importRemote / hasLocal', () => {
  it('startNew_withoutCarry_keepsPreviousSessionOnDeviceAndOpensEmptyOne_AC111', () => {
    const { workspace, store } = kit({ ids: [ID_A, ID_B] });
    workspace.start();
    workspace.update(addMember('山口'));
    expect(workspace.startNew({ carryRoster: false })).toEqual({ ok: true });
    expect(workspace.model().session?.id.value).toBe(ID_B);
    expect(workspace.model().session?.roster.activeCount()).toBe(0);
    expect(workspace.model().localSessions.map((s) => s.id.value).sort()).toEqual([ID_A, ID_B]);
    const kept = store.load(PracticeSessionId.of(ID_A));
    expect(kept.ok && kept.session.roster.activeCount()).toBe(1);
  });

  it('startNew_withCarry_copiesActiveMembersWithoutRoundsOrParticipants_AC110', () => {
    const { workspace } = kit({ ids: [ID_A, ID_B] });
    workspace.start();
    workspace.update(addMember('山口'));
    workspace.update(addMember('田中'));
    workspace.update((s) => s.removeMember(memberIdOf(1)));
    workspace.startNew({ carryRoster: true });
    const session = workspace.model().session;
    expect(session?.roster.active().map((m) => m.name.value)).toEqual(['田中']);
    expect(session?.participants).toEqual([]);
    expect(session?.rounds).toEqual([]);
  });

  it('open_withStoredSession_opensItAndMarksItOpened', () => {
    const { workspace, store } = kit();
    store.save(buildSession({ id: ID_A, members: 5 }), NOW);
    workspace.start();
    store.save(buildSession({ id: ID_B, members: 7 }), NOW);
    expect(workspace.open(PracticeSessionId.of(ID_B))).toEqual({ ok: true });
    expect(workspace.model().session?.roster.activeCount()).toBe(7);
    expect(store.lastOpenedId()?.value).toBe(ID_B);
  });

  it('open_withUnknownId_failsAndKeepsCurrentSession', () => {
    const { workspace } = kit();
    workspace.start();
    const result = workspace.open(PracticeSessionId.of(ID_A));
    expect(result).toEqual({ ok: false, error: { code: 'SESSION_NOT_FOUND' } });
    expect(workspace.model().session?.id.value).toBe(ID_NEW);
  });

  it('open_withCorruptSession_failsAndReportsRestoreIssue', () => {
    const { workspace, store } = kit();
    store.save(buildSession({ id: ID_A }), NOW);
    workspace.start();
    store.corrupt(PracticeSessionId.of(ID_A));
    expect(workspace.open(PracticeSessionId.of(ID_A)).ok).toBe(false);
    expect(workspace.model().restoreIssue).toBe('CORRUPT');
  });

  it('importRemote_withSameIdAsLocal_overwritesLocalCopy_AC102', () => {
    const { workspace, store } = kit();
    store.save(buildSession({ id: ID_A, members: 4 }), NOW);
    workspace.start();
    expect(workspace.hasLocal(PracticeSessionId.of(ID_A))).toBe(true);
    expect(workspace.importRemote(buildSession({ id: ID_A, members: 9 }))).toEqual({ ok: true });
    const stored = store.load(PracticeSessionId.of(ID_A));
    expect(stored.ok && stored.session.roster.activeCount()).toBe(9);
    expect(workspace.model().session?.roster.activeCount()).toBe(9);
    expect(workspace.model().localSessions.filter((s) => s.id.value === ID_A)).toHaveLength(1);
  });

  it('hasLocal_withUnknownId_returnsFalse', () => {
    const { workspace } = kit();
    workspace.start();
    expect(workspace.hasLocal(PracticeSessionId.of(ID_B))).toBe(false);
  });
});

describe('PracticeWorkspace.update', () => {
  it('update_withSuccessfulChange_savesEachOperationOnce_AC098', () => {
    const { workspace, store } = kit();
    workspace.start();
    expect(workspace.update(addMember('山口'))).toEqual({ ok: true });
    const stored = store.load(PracticeSessionId.of(ID_NEW));
    expect(stored.ok && PracticeSessionJson.toText(stored.session)).toBe(PracticeSessionJson.toText(workspace.model().session!));
    expect(workspace.model().saveStatus).toBe('Saved');
    expect(workspace.model().localSessions[0]?.memberCount).toBe(1);
  });

  it('update_whenChangeFails_returnsErrorAndChangesNothing', () => {
    const { workspace, store } = kit();
    workspace.start();
    workspace.update(addMember('山口'));
    const before = workspace.model().session;
    expect(workspace.update(addMember('山口'))).toEqual({ ok: false, error: { code: 'NAME_DUPLICATE' } });
    expect(workspace.model().session).toBe(before);
    const stored = store.load(PracticeSessionId.of(ID_NEW));
    expect(stored.ok && stored.session.roster.activeCount()).toBe(1);
  });

  it('update_whenSaveFails_keepsInMemoryChangeAndSetsFailed_thenRecoversOnNextSave', () => {
    const { workspace, store } = kit();
    workspace.start();
    store.failNext('QUOTA');
    expect(workspace.update(addMember('山口'))).toEqual({ ok: true });
    expect(workspace.model().session?.roster.activeCount()).toBe(1);
    expect(workspace.model().saveStatus).toBe('Failed');
    expect(workspace.model().saveFailure).toBe('QUOTA');
    expect(workspace.model().storageAvailable).toBe(true);
    workspace.update(addMember('田中'));
    expect(workspace.model().saveStatus).toBe('Saved');
    expect(workspace.model().saveFailure).toBeNull();
    const stored = store.load(PracticeSessionId.of(ID_NEW));
    expect(stored.ok && stored.session.roster.activeCount()).toBe(2);
  });

  it('update_withoutOpenSession_returnsSessionNotFound', () => {
    expect(kit().workspace.update(addMember('山口'))).toEqual({ ok: false, error: { code: 'SESSION_NOT_FOUND' } });
  });
});

describe('PracticeWorkspace.subscribe / logging', () => {
  it('subscribe_withListener_receivesEachChangeUntilUnsubscribed', () => {
    const { workspace } = kit();
    const seen: PracticeWorkspaceModel[] = [];
    const unsubscribe = workspace.subscribe((model) => seen.push(model));
    workspace.start();
    workspace.update(addMember('山口'));
    expect(seen).toHaveLength(2);
    unsubscribe();
    workspace.update(addMember('田中'));
    expect(seen).toHaveLength(2);
  });

  it('logging_whenSaveFails_doesNotContainMemberNames', () => {
    const { workspace, store, sink } = kit();
    workspace.start();
    store.failNext('FAILED');
    workspace.update(addMember('山口太郎'));
    expect(sink.lines.some((line) => line.includes('保存できませんでした'))).toBe(true);
    expect(sink.includes('山口太郎')).toBe(false);
  });
});
