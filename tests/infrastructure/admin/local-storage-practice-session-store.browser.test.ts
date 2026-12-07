import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PracticeSessionId } from '@/domain/practice/practice-session-id';
import { LocalStoragePracticeSessionStore } from '@/infrastructure/admin/local-storage-practice-session-store';
import { createLogger } from '@/shared/logger';
import { buildSession } from '../../support/practice-builders';
import { RecordingSink } from '../../support/recording-sink';
import { clearStorageFiller, fillStorageToQuota } from '../../support/storage-quota';
const ID_A = '11111111-1111-4111-8111-111111111111';
const ID_B = '22222222-2222-4222-8222-222222222222';
const ID_C = '33333333-3333-4333-8333-333333333333';
const INDEX_KEY = 'pickle.practice.index.v1';
const sessionKey = (id: string): string => `pickle.practice.session.${id}.v1`;
const SAVED_AT = new Date(2026, 11, 5, 19, 30, 0);
function createStore(sink = new RecordingSink()): LocalStoragePracticeSessionStore {
  return new LocalStoragePracticeSessionStore(window.localStorage, createLogger('practice-store-test', { level: 'DEBUG', sink }));
}
function practiceKeys(): string[] {
  return Object.keys(window.localStorage).filter((key) => key.startsWith('pickle.practice.'));
}
function clearPracticeKeys(): void {
  practiceKeys().forEach((key) => window.localStorage.removeItem(key));
}
describe('LocalStoragePracticeSessionStore', () => {
  beforeEach(clearPracticeKeys);
  afterEach(() => {
    clearStorageFiller();
    clearPracticeKeys();
  });
  it('save_thenLoadWithNewInstance_restoresSameSession_AC047', () => {
    const session = buildSession({ id: ID_A, members: 8, rounds: 2, scored: true, name: '土曜練習' });
    expect(createStore().save(session, SAVED_AT)).toEqual({ ok: true });
    const loaded = createStore().load(PracticeSessionId.of(ID_A));
    expect(loaded.ok).toBe(true);
    if (loaded.ok) {
      expect(loaded.session.name.value).toBe('土曜練習');
      expect(loaded.session.rounds.length).toBe(2);
      expect(loaded.session.scoredRecords().length).toBe(session.scoredRecords().length);
    }
  });
  it('save_twiceForSameSession_keepsLastSavedContentAndOneEntry_AC099', () => {
    const store = createStore();
    store.save(buildSession({ id: ID_A, name: '最初' }), SAVED_AT);
    store.save(buildSession({ id: ID_A, name: '最後', rounds: 1 }), new Date(2026, 11, 5, 20, 0, 0));
    const list = store.list();
    expect(list.ok && list.entries.map((e) => e.name.value)).toEqual(['最後']);
    const loaded = store.load(PracticeSessionId.of(ID_A));
    expect(loaded.ok && loaded.session.rounds.length).toBe(1);
  });
  it('save_severalSessions_listsNewestDateFirstThenNewestSavedAt_AC110', () => {
    const store = createStore();
    store.save(buildSession({ id: ID_A, name: '古い日', date: '2026-11-01' }), new Date(2026, 11, 5, 10, 0, 0));
    store.save(buildSession({ id: ID_B, name: '同じ日の先', date: '2026-12-05' }), new Date(2026, 11, 5, 11, 0, 0));
    store.save(buildSession({ id: ID_C, name: '同じ日の後', date: '2026-12-05' }), new Date(2026, 11, 5, 12, 0, 0));
    const list = store.list();
    expect(list.ok && list.entries.map((e) => e.name.value)).toEqual(['同じ日の後', '同じ日の先', '古い日']);
    expect(list.ok && list.entries[0]!.memberCount).toBe(8);
  });
  it('save_isMarkedAsLastOpened', () => {
    const store = createStore();
    expect(store.lastOpenedId()).toBeNull();
    store.save(buildSession({ id: ID_A }), SAVED_AT);
    store.save(buildSession({ id: ID_B }), SAVED_AT);
    expect(store.lastOpenedId()?.value).toBe(ID_B);
    expect(store.markOpened(PracticeSessionId.of(ID_A))).toEqual({ ok: true });
    expect(createStore().lastOpenedId()?.value).toBe(ID_A);
  });
  it('save_rereadsIndexBeforeWriting_keepsEntriesAddedByAnotherTab_AC099', () => {
    const first = createStore();
    const otherTab = createStore();
    first.save(buildSession({ id: ID_A, name: '自分のタブ' }), SAVED_AT);
    otherTab.save(buildSession({ id: ID_B, name: '他のタブ' }), SAVED_AT);
    first.save(buildSession({ id: ID_A, name: '自分のタブ（更新）' }), SAVED_AT);
    const list = first.list();
    expect(list.ok && list.entries.map((e) => e.name.value).sort()).toEqual(['他のタブ', '自分のタブ（更新）']);
  });
  it('save_withFullStorage_returnsQuotaAndKeepsEarlierContent_AC098', () => {
    const store = createStore();
    store.save(buildSession({ id: ID_A, name: '保存済み' }), SAVED_AT);
    fillStorageToQuota();
    const outcome = store.save(buildSession({ id: ID_A, name: '容量を超える', rounds: 3 }), SAVED_AT);
    expect(outcome).toEqual({ ok: false, reason: 'QUOTA' });
    clearStorageFiller();
    const loaded = store.load(PracticeSessionId.of(ID_A));
    expect(loaded.ok && loaded.session.name.value).toBe('保存済み');
  });
  it('save_afterQuotaFreed_succeedsAgain', () => {
    const store = createStore();
    fillStorageToQuota();
    expect(store.save(buildSession({ id: ID_A }), SAVED_AT).ok).toBe(false);
    clearStorageFiller();
    expect(store.save(buildSession({ id: ID_A }), SAVED_AT)).toEqual({ ok: true });
  });
  it('save_onlyWritesKeysWithPracticePrefix_doesNotTouchViewerOrAdminKeys', () => {
    window.localStorage.setItem('pickle.viewer.selectedName', 'keep');
    window.localStorage.setItem('pickle.admin.other', 'keep');
    const before = Object.keys(window.localStorage).filter((key) => !key.startsWith('pickle.practice.'));
    createStore().save(buildSession({ id: ID_A }), SAVED_AT);
    expect(practiceKeys().sort()).toEqual([INDEX_KEY, sessionKey(ID_A)].sort());
    expect(Object.keys(window.localStorage).filter((key) => !key.startsWith('pickle.practice.')).sort()).toEqual(before.sort());
    expect(window.localStorage.getItem('pickle.viewer.selectedName')).toBe('keep');
    window.localStorage.removeItem('pickle.viewer.selectedName');
    window.localStorage.removeItem('pickle.admin.other');
  });
  it('list_withCorruptIndex_returnsEmptyAndWarnsButKeepsBodies', () => {
    const sink = new RecordingSink();
    const store = createStore(sink);
    store.save(buildSession({ id: ID_A, name: '本体は残る' }), SAVED_AT);
    window.localStorage.setItem(INDEX_KEY, '{ not json');
    expect(store.list()).toEqual({ ok: true, entries: [] });
    expect(sink.includes('壊れている')).toBe(true);
    const loaded = store.load(PracticeSessionId.of(ID_A));
    expect(loaded.ok && loaded.session.name.value).toBe('本体は残る');
  });
  it.each([
    ['別の版数', JSON.stringify({ schemaVersion: 2, lastOpenedId: null, entries: [] })],
    ['entries が配列でない', JSON.stringify({ schemaVersion: 1, lastOpenedId: null, entries: {} })],
    ['配列そのもの', '[]'],
  ])('list_withIndexOf%s_returnsEmpty', (_label, text) => {
    window.localStorage.setItem(INDEX_KEY, text);
    expect(createStore().list()).toEqual({ ok: true, entries: [] });
  });
  it('list_withInvalidEntries_skipsOnlyThoseEntries', () => {
    const good = { id: ID_A, name: '正しい', date: '2026-12-05', memberCount: 4, roundCount: 1, scoredMatchCount: 0, savedAt: null };
    const entries = [good, { ...good, id: 'not-a-uuid', name: '壊れたID' }, { ...good, id: ID_B, date: '2026-13-45', name: '壊れた日付' }, { id: ID_C }, 'text'];
    window.localStorage.setItem(INDEX_KEY, JSON.stringify({ schemaVersion: 1, lastOpenedId: null, entries }));
    const list = createStore().list();
    expect(list.ok && list.entries.map((e) => e.name.value)).toEqual(['正しい']);
  });
  it('load_withMissingBody_returnsNotFound', () => {
    expect(createStore().load(PracticeSessionId.of(ID_A))).toEqual({ ok: false, reason: 'NOT_FOUND' });
  });
  it('load_withCorruptBody_returnsCorrupt', () => {
    const store = createStore();
    store.save(buildSession({ id: ID_A }), SAVED_AT);
    window.localStorage.setItem(sessionKey(ID_A), '{"broken":');
    expect(store.load(PracticeSessionId.of(ID_A))).toEqual({ ok: false, reason: 'CORRUPT' });
  });
  it('lastOpenedId_withInvalidStoredValue_returnsNull', () => {
    window.localStorage.setItem(INDEX_KEY, JSON.stringify({ schemaVersion: 1, lastOpenedId: 'bad id', entries: [] }));
    expect(createStore().lastOpenedId()).toBeNull();
  });
  it('allOperations_withoutStorage_returnUnavailableWithoutThrowing', () => {
    const store = new LocalStoragePracticeSessionStore(null, createLogger('practice-store-null'));
    expect(store.list()).toEqual({ ok: false, reason: 'UNAVAILABLE' });
    expect(store.load(PracticeSessionId.of(ID_A))).toEqual({ ok: false, reason: 'UNAVAILABLE' });
    expect(store.save(buildSession({ id: ID_A }), SAVED_AT)).toEqual({ ok: false, reason: 'UNAVAILABLE' });
    expect(store.markOpened(PracticeSessionId.of(ID_A))).toEqual({ ok: false, reason: 'UNAVAILABLE' });
    expect(store.lastOpenedId()).toBeNull();
  });
  it('save_doesNotLogNamesOrBodies', () => {
    const sink = new RecordingSink();
    const store = createStore(sink);
    fillStorageToQuota();
    store.save(buildSession({ id: ID_A, name: '秘密の練習会名' }), SAVED_AT);
    expect(sink.lines.length).toBeGreaterThan(0);
    expect(sink.includes('秘密の練習会名')).toBe(false);
  });
});
