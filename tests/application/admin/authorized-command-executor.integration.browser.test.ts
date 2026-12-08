import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AdminOperationError } from '@/application/admin/admin-operation-error';
import { EventId } from '@/domain/names/event-id';
import type { AdminToken } from '@/application/admin/ports/admin-login';
import { TeamId } from '@/domain/team/team-id';
import { ADMIN_SESSION_STORAGE_KEY } from '@/infrastructure/admin/local-storage-admin-token-store';
import { createAdminStack, TEST_TEAM_ID } from '../../support/admin-integration';
import { readBrowserIntegrationEnvironment } from '../../support/integration-environment-browser';
import { createContext } from '../../support/integration-seed';

/**
 * 保存済みトークンが失効している状況（再読込後にトークンが無効になっていた場合）を、実ブラウザの localStorage と
 * 試験用 Supabase の実RPCで確かめる（`npm run test:integration` でのみ実行）。
 *  * 事前条件: 試験用DBにマイグレーション6本が適用済みで、試験用チームと運営PINが登録済み（.env.test.local）。
 */
const environment = readBrowserIntegrationEnvironment();
const context = createContext(environment);
const STALE_TOKEN = 'stale-token-for-integration-test' as AdminToken;

beforeEach(() => {
  window.localStorage.removeItem(ADMIN_SESSION_STORAGE_KEY);
});

afterEach(() => {
  window.localStorage.removeItem(ADMIN_SESSION_STORAGE_KEY);
});

describe('AuthorizedCommandExecutor.run（保存済みトークンの失効・実ブラウザ）', () => {
  it('run_withStoredTokenRejectedByServer_throwsTokenRejectedAndLogsOut', async () => {
    const stack = createAdminStack(context, () => new Date(), window.localStorage);
    stack.tokenStore.save({ token: STALE_TOKEN, teamId: TeamId.create(TEST_TEAM_ID) });
    stack.session.restore();
    expect(stack.session.model().state).toBe('LoggedIn');

    let caught: unknown = null;
    try {
      await stack.executor.run((token) => stack.gateway.setCurrentEvent(token, EventId.of(crypto.randomUUID())));
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(AdminOperationError);
    expect((caught as AdminOperationError).kind).toBe('TokenRejected');
    expect(stack.session.model()).toMatchObject({ state: 'LoggedOut', notice: 'TokenRejected' });
    expect(window.localStorage.getItem(ADMIN_SESSION_STORAGE_KEY)).toBeNull();
    expect(stack.sink.lines.join('\n')).not.toContain(STALE_TOKEN);

    const recovery = createAdminStack(context);
    expect((await recovery.session.login(TEST_TEAM_ID, environment.adminPin, new Date())).kind).toBe('Success');
  });

  it('restore_afterLogin_keepsSessionAcrossNewSessionObject', async () => {
    const first = createAdminStack(context, () => new Date(), window.localStorage);
    expect((await first.session.login(TEST_TEAM_ID, environment.adminPin, new Date())).kind).toBe('Success');
    const reopened = createAdminStack(context, () => new Date(), window.localStorage);
    reopened.session.restore();
    expect(reopened.session.model().state).toBe('LoggedIn');
    await reopened.session.logout();
    expect(window.localStorage.getItem(ADMIN_SESSION_STORAGE_KEY)).toBeNull();
  });
});
