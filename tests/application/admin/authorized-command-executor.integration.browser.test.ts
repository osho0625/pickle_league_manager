import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AdminOperationError } from '@/application/admin/admin-operation-error';
import { EventId } from '@/domain/names/event-id';
import { ADMIN_PIN_STORAGE_KEY } from '@/infrastructure/admin/session-storage-admin-pin-store';
import { createAdminStack } from '../../support/admin-integration';
import { readBrowserIntegrationEnvironment } from '../../support/integration-environment-browser';
import { createContext } from '../../support/integration-seed';

/**
 * 保存済みPINが失効している状況（再読込後に運営PINが変更されていた場合）を、実ブラウザの sessionStorage と
 * 試験用 Supabase の実RPCで確かめる（`npm run test:integration` でのみ実行）。
 * 誤PINを1回だけ使う（5回連続でロックされる）。直後に正しいPINで検証して失敗回数を戻す。
 * 事前条件: 試験用DBにマイグレーション6本が適用済みで、試験用PINが登録済み（.env.test.local）。
 */
const environment = readBrowserIntegrationEnvironment();
const context = createContext(environment);
const STALE_PIN = 'stale-pin-for-integration-test';

beforeEach(() => {
  window.sessionStorage.removeItem(ADMIN_PIN_STORAGE_KEY);
});

afterEach(() => {
  window.sessionStorage.removeItem(ADMIN_PIN_STORAGE_KEY);
});

describe('AuthorizedCommandExecutor.run（保存済みPINの失効・実ブラウザ）', () => {
  it('run_withStoredPinRejectedByServer_throwsPinRejectedAndLogsOut', async () => {
    const stack = createAdminStack(context, () => new Date(), window.sessionStorage);
    stack.pinStore.save(STALE_PIN);
    stack.session.restore();
    expect(stack.session.model().state).toBe('LoggedIn');

    let caught: unknown = null;
    try {
      await stack.executor.run((pin) => stack.gateway.setCurrentEvent(pin, EventId.of(crypto.randomUUID())));
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(AdminOperationError);
    expect((caught as AdminOperationError).kind).toBe('PinRejected');
    expect(stack.session.model()).toMatchObject({ state: 'LoggedOut', notice: 'PinRejected' });
    expect(window.sessionStorage.getItem(ADMIN_PIN_STORAGE_KEY)).toBeNull();
    expect(stack.sink.lines.join('\n')).not.toContain(STALE_PIN);

    const recovery = createAdminStack(context);
    expect((await recovery.session.login(environment.adminPin, new Date())).kind).toBe('Success');
  });

  it('restore_afterLogin_keepsSessionAcrossNewSessionObjectInSameTab', async () => {
    const first = createAdminStack(context, () => new Date(), window.sessionStorage);
    expect((await first.session.login(environment.adminPin, new Date())).kind).toBe('Success');
    const reopened = createAdminStack(context, () => new Date(), window.sessionStorage);
    reopened.session.restore();
    expect(reopened.session.model().state).toBe('LoggedIn');
    reopened.session.logout();
    expect(window.sessionStorage.getItem(ADMIN_PIN_STORAGE_KEY)).toBeNull();
  });
});
