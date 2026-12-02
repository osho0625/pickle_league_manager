import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AdminOperationError } from '@/application/admin/admin-operation-error';
import { AdminSession } from '@/application/admin/admin-session';
import type { AdminSessionModel } from '@/application/admin/admin-session-model';
import { ADMIN_PIN_STORAGE_KEY, SessionStorageAdminPinStore } from '@/infrastructure/admin/session-storage-admin-pin-store';
import { createUnreachableKit, type UnreachableKit } from '../../support/admin-unreachable';

/**
 * 認証状態の遷移のうち、サーバーの応答を要しない部分（保存済みPINの復元・形式検査・ログアウト・
 * ロック表示・購読・通信失敗）を、実ブラウザの sessionStorage と実の通信失敗で確かめる。
 * PINの照合・失敗回数・ロックは admin-session.integration.test.ts（試験用Supabase）で確かめる。
 */
const PIN = 'valid-pin-12345';
const T0 = new Date('2026-12-02T10:00:00.000Z');
const kits: UnreachableKit[] = [];

interface Fixture {
  readonly session: AdminSession;
  readonly store: SessionStorageAdminPinStore;
  readonly kit: UnreachableKit;
}

function newFixture(): Fixture {
  const kit = createUnreachableKit('test/admin-session');
  kits.push(kit);
  const store = new SessionStorageAdminPinStore(window.sessionStorage, kit.logger);
  return { session: new AdminSession(kit.gateway, store, kit.logger), store, kit };
}

function after(ms: number): Date {
  return new Date(T0.getTime() + ms);
}

beforeEach(() => {
  window.sessionStorage.removeItem(ADMIN_PIN_STORAGE_KEY);
});

afterEach(async () => {
  window.sessionStorage.removeItem(ADMIN_PIN_STORAGE_KEY);
  await Promise.all(kits.splice(0).map((kit) => kit.client.removeAllChannels()));
});

describe('AdminSession.restore / requirePin / logout', () => {
  it('restore_withoutStoredPin_staysLoggedOut', () => {
    const { session } = newFixture();
    session.restore();
    expect(session.model()).toEqual({ state: 'LoggedOut', lockedUntil: null, remainingAttempts: null, notice: null });
  });

  it('restore_withStoredPin_becomesLoggedInAndRequirePinReturnsIt', () => {
    const { session, store } = newFixture();
    store.save(PIN);
    session.restore();
    expect(session.model().state).toBe('LoggedIn');
    expect(session.requirePin()).toBe(PIN);
  });

  it('requirePin_whenLoggedOut_throwsNotLoggedIn', () => {
    const { session } = newFixture();
    session.restore();
    expect(() => session.requirePin()).toThrow(AdminOperationError);
    try {
      session.requirePin();
    } catch (error) {
      expect((error as AdminOperationError).kind).toBe('NotLoggedIn');
    }
  });

  it('requirePin_beforeRestore_throwsNotLoggedIn', () => {
    expect(() => newFixture().session.requirePin()).toThrow(AdminOperationError);
  });

  it('logout_whenLoggedIn_clearsStoreMemoryAndState', () => {
    const { session, store } = newFixture();
    store.save(PIN);
    session.restore();
    session.logout();
    expect(session.model().state).toBe('LoggedOut');
    expect(store.load()).toBeNull();
    expect(() => session.requirePin()).toThrow(AdminOperationError);
  });

  it('logout_afterPinRejectedNotice_clearsNotice', () => {
    const { session, store } = newFixture();
    store.save(PIN);
    session.restore();
    session.onPinRejected();
    session.logout();
    expect(session.model().notice).toBeNull();
  });

  it('logout_whenLockedAndRestoredAgain_isLoggedOutWithoutPin', () => {
    const { session, store } = newFixture();
    session.onLocked(after(60_000));
    session.logout();
    session.restore();
    expect(session.model().state).toBe('LoggedOut');
    expect(store.load()).toBeNull();
  });
});

describe('AdminSession.onPinRejected / onLocked / tick / remainingLockSeconds', () => {
  it('onPinRejected_whenLoggedIn_discardsPinAndSetsNotice', () => {
    const { session, store } = newFixture();
    store.save(PIN);
    session.restore();
    session.onPinRejected();
    expect(session.model()).toEqual({ state: 'LoggedOut', lockedUntil: null, remainingAttempts: null, notice: 'PinRejected' });
    expect(store.load()).toBeNull();
    expect(() => session.requirePin()).toThrow(AdminOperationError);
  });

  it('onLocked_whenLoggedIn_discardsPinAndLocksUntilGivenTime', () => {
    const { session, store } = newFixture();
    store.save(PIN);
    session.restore();
    session.onLocked(after(60_000));
    expect(session.model()).toEqual({ state: 'Locked', lockedUntil: after(60_000), remainingAttempts: null, notice: null });
    expect(store.load()).toBeNull();
    expect(() => session.requirePin()).toThrow(AdminOperationError);
  });

  it('tick_beforeLockedUntil_keepsLocked', () => {
    const { session } = newFixture();
    session.onLocked(after(60_000));
    session.tick(after(59_999));
    expect(session.model().state).toBe('Locked');
  });

  it('tick_atLockedUntil_returnsToLoggedOutAndClearsLock', () => {
    const { session } = newFixture();
    session.onLocked(after(60_000));
    session.tick(after(60_000));
    expect(session.model()).toEqual({ state: 'LoggedOut', lockedUntil: null, remainingAttempts: null, notice: null });
  });

  it('tick_whenNotLocked_changesNothing', () => {
    const { session } = newFixture();
    session.restore();
    const before = session.model();
    session.tick(after(1_000_000));
    expect(session.model()).toBe(before);
  });

  it.each([
    [0, 60],
    [1, 60],
    [59_000, 1],
    [59_001, 1],
    [59_999, 1],
    [60_000, 0],
    [120_000, 0],
  ])('remainingLockSeconds_at%ims_returns%i', (elapsedMs, expected) => {
    const { session } = newFixture();
    session.onLocked(after(60_000));
    expect(session.remainingLockSeconds(after(elapsedMs))).toBe(expected);
  });

  it('remainingLockSeconds_whenNotLocked_returnsZero', () => {
    const { session } = newFixture();
    expect(session.remainingLockSeconds(T0)).toBe(0);
  });
});

describe('AdminSession.login（接続できないとき・形式不正）', () => {
  it.each([
    ['短すぎる', 'short'],
    ['長すぎる', 'a'.repeat(65)],
    ['制御文字を含む', 'abcd\tefgh'],
  ])('login_withInvalidFormat_%s_returnsInvalidFormatWithoutCallingServer', async (_label, pin) => {
    const { session, kit } = newFixture();
    session.restore();
    const outcome = await session.login(pin, T0);
    expect(outcome).toEqual({ kind: 'InvalidFormat' });
    expect(session.model().state).toBe('LoggedOut');
    expect(kit.sink.includes('admin_verify_pin')).toBe(false);
  });

  it('login_whenServerUnreachable_returnsCommunicationErrorAndStaysLoggedOut', async () => {
    const { session, store } = newFixture();
    session.restore();
    const outcome = await session.login(PIN, T0);
    expect(outcome).toEqual({ kind: 'CommunicationError' });
    expect(session.model()).toEqual({ state: 'LoggedOut', lockedUntil: null, remainingAttempts: null, notice: null });
    expect(store.load()).toBeNull();
    expect(() => session.requirePin()).toThrow(AdminOperationError);
  });

  it.each([8, 64])('login_withBoundaryLengthPin_%i_isSentToServer', async (length) => {
    const { session, kit } = newFixture();
    session.restore();
    const outcome = await session.login('p'.repeat(length), T0);
    expect(outcome).toEqual({ kind: 'CommunicationError' });
    expect(kit.sink.includes('admin_verify_pin')).toBe(true);
  });

  it('login_whileVerifying_sharesInFlightRequestAndCallsServerOnce', async () => {
    const { session, kit } = newFixture();
    session.restore();
    const states: string[] = [];
    session.subscribe((model) => states.push(model.state));
    const first = session.login(PIN, T0);
    const second = session.login(PIN, T0);
    expect(session.model().state).toBe('Verifying');
    expect(await first).toEqual({ kind: 'CommunicationError' });
    expect(await second).toEqual({ kind: 'CommunicationError' });
    expect(states).toEqual(['LoggedOut', 'Verifying', 'LoggedOut']);
    expect(kit.sink.lines.filter((line) => line.includes('admin_verify_pin') && line.includes('[DEBUG]'))).toHaveLength(1);
  });

  it('login_afterFailure_canBeRetried', async () => {
    const { session } = newFixture();
    session.restore();
    await session.login(PIN, T0);
    expect(await session.login(PIN, T0)).toEqual({ kind: 'CommunicationError' });
  });

  it('login_whileLockedBeforeDeadline_returnsLockedWithoutCallingServer', async () => {
    const { session, kit } = newFixture();
    session.onLocked(after(60_000));
    const outcome = await session.login(PIN, after(30_000));
    expect(outcome).toEqual({ kind: 'Locked', until: after(60_000) });
    expect(session.model().state).toBe('Locked');
    expect(kit.sink.includes('admin_verify_pin')).toBe(false);
  });

  it('login_whileLockedAfterDeadlineWithoutTick_callsServer', async () => {
    const { session, kit } = newFixture();
    session.onLocked(after(60_000));
    const outcome = await session.login(PIN, after(60_000));
    expect(outcome).toEqual({ kind: 'CommunicationError' });
    expect(session.model().state).toBe('LoggedOut');
    expect(kit.sink.includes('admin_verify_pin')).toBe(true);
  });

  it('login_withPinRejectedNotice_clearsNoticeOnNextAttempt', async () => {
    const { session, store } = newFixture();
    store.save(PIN);
    session.restore();
    session.onPinRejected();
    await session.login(PIN, T0);
    expect(session.model().notice).toBeNull();
  });
});

describe('AdminSession.subscribe / model', () => {
  it('subscribe_onRegister_notifiesCurrentModelOnce', () => {
    const { session } = newFixture();
    const received: AdminSessionModel[] = [];
    session.subscribe((model) => received.push(model));
    expect(received).toHaveLength(1);
    expect(received[0]).toBe(session.model());
  });

  it('subscribe_afterUnsubscribe_receivesNoMoreNotifications', () => {
    const { session } = newFixture();
    const received: AdminSessionModel[] = [];
    const unsubscribe = session.subscribe((model) => received.push(model));
    unsubscribe();
    session.onLocked(after(60_000));
    expect(received).toHaveLength(1);
  });

  it('subscribe_whenListenerThrows_otherListenersStillReceiveAndErrorIsLogged', () => {
    const { session, kit } = newFixture();
    const received: AdminSessionModel[] = [];
    session.subscribe((model) => {
      if (model.state === 'Locked') {
        throw new Error('購読者の失敗');
      }
    });
    session.subscribe((model) => received.push(model));
    session.onLocked(after(60_000));
    expect(received.map((model) => model.state)).toEqual(['LoggedOut', 'Locked']);
    expect(kit.sink.includes('[ERROR]')).toBe(true);
  });

  it('model_afterEachTransition_returnsNewObjectAndNeverMutatesPrevious', () => {
    const { session } = newFixture();
    const before = session.model();
    session.onLocked(after(60_000));
    expect(session.model()).not.toBe(before);
    expect(before.state).toBe('LoggedOut');
  });
});

describe('AdminSession（ログ）', () => {
  it('allOperations_neverLogThePin', async () => {
    const { session, store, kit } = newFixture();
    session.restore();
    await session.login(PIN, T0);
    store.save(PIN);
    session.restore();
    session.onPinRejected();
    session.onLocked(after(60_000));
    session.logout();
    expect(kit.sink.lines.length).toBeGreaterThan(0);
    expect(kit.sink.lines.join('\n')).not.toContain(PIN);
  });
});
