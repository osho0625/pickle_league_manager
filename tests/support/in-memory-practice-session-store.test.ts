import { describe, expect, it } from 'vitest';
import { PracticeDate } from '@/domain/practice/practice-date';
import { PracticeSessionId } from '@/domain/practice/practice-session-id';
import { PracticeSessionJson } from '@/domain/practice/practice-session-json';
import { InMemoryPracticeSessionStore } from './in-memory-practice-session-store';
import { buildSession } from './practice-builders';

const ID_A = '11111111-1111-4111-8111-111111111111';
const ID_B = '22222222-2222-4222-8222-222222222222';
const ID_C = '33333333-3333-4333-8333-333333333333';
const T1 = new Date('2026-12-05T10:00:00.000Z');
const T2 = new Date('2026-12-05T11:00:00.000Z');

describe('InMemoryPracticeSessionStore.list / load', () => {
  it('load_afterSave_restoresEquivalentSession', () => {
    const store = new InMemoryPracticeSessionStore();
    const session = buildSession({ members: 8, rounds: 2, scored: true });
    expect(store.save(session, T1)).toEqual({ ok: true });
    const loaded = store.load(session.id);
    expect(loaded.ok && PracticeSessionJson.toText(loaded.session)).toBe(PracticeSessionJson.toText(session));
  });

  it('load_withUnknownId_returnsNotFound', () => {
    expect(new InMemoryPracticeSessionStore().load(PracticeSessionId.of(ID_A))).toEqual({ ok: false, reason: 'NOT_FOUND' });
  });

  it('load_afterCorrupt_returnsCorrupt', () => {
    const store = new InMemoryPracticeSessionStore();
    const session = buildSession();
    store.save(session, T1);
    store.corrupt(session.id);
    expect(store.load(session.id)).toEqual({ ok: false, reason: 'CORRUPT' });
  });

  it('list_withSessions_ordersByDateDescThenSavedAtDesc', () => {
    const store = new InMemoryPracticeSessionStore();
    store.save(buildSession({ id: ID_A, date: '2026-12-01' }), T1);
    store.save(buildSession({ id: ID_B, date: '2026-12-05' }), T1);
    store.save(buildSession({ id: ID_C, date: '2026-12-05' }), T2);
    const listed = store.list();
    expect(listed.ok && listed.entries.map((e) => e.id.value)).toEqual([ID_C, ID_B, ID_A]);
    expect(listed.ok && listed.entries[0]?.date).toEqual(PracticeDate.of('2026-12-05'));
  });

  it('list_withNoSessions_returnsEmptyList', () => {
    expect(new InMemoryPracticeSessionStore().list()).toEqual({ ok: true, entries: [] });
  });
});

describe('InMemoryPracticeSessionStore.save / markOpened / lastOpenedId', () => {
  it('save_twiceWithSameId_keepsLatestContentOnly', () => {
    const store = new InMemoryPracticeSessionStore();
    store.save(buildSession({ members: 4 }), T1);
    store.save(buildSession({ members: 8 }), T2);
    const listed = store.list();
    expect(listed.ok && listed.entries).toHaveLength(1);
    expect(listed.ok && listed.entries[0]?.memberCount).toBe(8);
  });

  it('save_makesSessionTheLastOpened_andMarkOpenedChangesIt', () => {
    const store = new InMemoryPracticeSessionStore();
    expect(store.lastOpenedId()).toBeNull();
    store.save(buildSession({ id: ID_A }), T1);
    store.save(buildSession({ id: ID_B }), T1);
    expect(store.lastOpenedId()?.value).toBe(ID_B);
    expect(store.markOpened(PracticeSessionId.of(ID_A))).toEqual({ ok: true });
    expect(store.lastOpenedId()?.value).toBe(ID_A);
  });

  it.each(['QUOTA', 'UNAVAILABLE', 'FAILED'] as const)('failNext_%s_failsOnlyTheNextSaveAndKeepsContent', (reason) => {
    const store = new InMemoryPracticeSessionStore();
    const original = buildSession({ members: 4 });
    store.save(original, T1);
    store.failNext(reason);
    expect(store.save(buildSession({ members: 8 }), T2)).toEqual({ ok: false, reason });
    const kept = store.list();
    expect(kept.ok && kept.entries[0]?.memberCount).toBe(4);
    expect(store.save(buildSession({ members: 8 }), T2)).toEqual({ ok: true });
  });

  it('failNext_appliesToMarkOpenedToo', () => {
    const store = new InMemoryPracticeSessionStore();
    store.save(buildSession({ id: ID_A }), T1);
    store.failNext('QUOTA');
    expect(store.markOpened(PracticeSessionId.of(ID_A))).toEqual({ ok: false, reason: 'QUOTA' });
  });

  it('setUnavailable_makesEveryOperationUnavailable', () => {
    const store = new InMemoryPracticeSessionStore();
    const session = buildSession();
    store.save(session, T1);
    store.setUnavailable(true);
    expect(store.list()).toEqual({ ok: false, reason: 'UNAVAILABLE' });
    expect(store.load(session.id)).toEqual({ ok: false, reason: 'UNAVAILABLE' });
    expect(store.save(session, T2)).toEqual({ ok: false, reason: 'UNAVAILABLE' });
    expect(store.lastOpenedId()).toBeNull();
    store.setUnavailable(false);
    expect(store.list().ok).toBe(true);
  });
});
