import { describe, expect, it } from 'vitest';
import { AdminSession } from '@/application/admin/admin-session';
import { createAdminStack } from '../../support/admin-integration';
import { createIntegrationContext } from '../../support/integration-fixture';
import { INTEGRATION_DEDICATED_TEAMS } from '../../support/integration-seed';
import { sleep } from '../../support/wait-until';

/**
 * 認証状態の遷移を、試験用 Supabase の実RPC（正しいチームIDとPIN・誤PIN・失敗ロック・ロック解除）で確かめる
 * （`npm run test:integration` でのみ実行）。時刻は引数で渡すため遷移の判定は時計に依存しないが、
 * サーバー側のロック解除（60秒）は実時間で待つ。
 * 事前条件: 試験用DBに専用チーム（INTEGRATION_DEDICATED_TEAMS.lock）と運営PINが登録済み（CI は globalSetup が作る）。
 * 注意: 5回連続の誤PINでそのチームが60秒ロックされる。他の統合試験が同じチームでログインして失敗しないよう、この試験だけの専用チームを使う。
 */
const TEST_TEAM_ID = INTEGRATION_DEDICATED_TEAMS.lock;
const context = createIntegrationContext(TEST_TEAM_ID);
const PIN = context.environment.adminPin;
const WRONG_PIN = 'wrong-pin-for-integration-test';
const LOCK_SECONDS = 60;
const LOCK_WAIT_MARGIN_MS = 3_000;

function newSession(): AdminSession {
  return createAdminStack(context).session;
}

describe('AdminSession.login（試験用Supabase）', () => {
  it('login_withCorrectPin_succeedsAndBecomesLoggedInWithTokenAvailable', async () => {
    const session = newSession();
    const states: string[] = [];
    session.subscribe((model) => states.push(model.state));
    const outcome = await session.login(TEST_TEAM_ID, PIN, new Date());
    expect(outcome.kind).toBe('Success');
    expect(session.model()).toEqual({ state: 'LoggedIn', lockedUntil: null, notice: null });
    expect(session.requireToken()).not.toBe('');
    expect(session.current()?.teamId.value).toBe(TEST_TEAM_ID);
    expect(states).toEqual(['LoggedOut', 'Verifying', 'LoggedIn']);
  });

  it('login_withWrongPin_isRejectedWithoutRemainingAttemptsAndStaysLoggedOut', async () => {
    const session = newSession();
    const outcome = await session.login(TEST_TEAM_ID, WRONG_PIN, new Date());
    expect(outcome).toEqual({ kind: 'Rejected' });
    expect(session.model()).toMatchObject({ state: 'LoggedOut', notice: null });
    expect(() => session.requireToken()).toThrow();
    expect((await session.login(TEST_TEAM_ID, PIN, new Date())).kind).toBe('Success');
  });

  it('login_withUnknownTeamId_isRejectedLikeWrongPin', async () => {
    const session = newSession();
    expect(await session.login('no-such-team-for-test', PIN, new Date())).toEqual({ kind: 'Rejected' });
  });

  it('login_afterLogout_canLogInAgain', async () => {
    const session = newSession();
    await session.login(TEST_TEAM_ID, PIN, new Date());
    await session.logout();
    expect(session.model().state).toBe('LoggedOut');
    expect((await session.login(TEST_TEAM_ID, PIN, new Date())).kind).toBe('Success');
  });

  it(
    'login_fiveConsecutiveWrongPins_locksEvenCorrectPinThenRecoversAfterSixtySeconds',
    async () => {
      const session = newSession();
      const outcomes: string[] = [];
      for (let attempt = 0; attempt < 5; attempt += 1) {
        outcomes.push((await session.login(TEST_TEAM_ID, WRONG_PIN, new Date())).kind);
      }
      expect(outcomes.slice(0, 4)).toEqual(['Rejected', 'Rejected', 'Rejected', 'Rejected']);
      expect(outcomes[4]).toBe('Locked');
      expect(session.model().state).toBe('Locked');

      const lockedUntil = session.model().lockedUntil;
      expect(lockedUntil).not.toBeNull();
      const now = new Date();
      expect(session.remainingLockSeconds(now)).toBeGreaterThan(0);
      expect(session.remainingLockSeconds(now)).toBeLessThanOrEqual(LOCK_SECONDS);

      // クライアント側でもロック中はRPCを出さずに拒否する。サーバー側のロックは、新しいセッション（誤PIN・正PIN）で確かめる。
      expect((await session.login(TEST_TEAM_ID, PIN, now)).kind).toBe('Locked');
      const other = newSession();
      expect((await other.login(TEST_TEAM_ID, PIN, new Date())).kind).toBe('Locked');

      session.tick(new Date(lockedUntil!.getTime()));
      expect(session.model().state).toBe('LoggedOut');

      await sleep(LOCK_SECONDS * 1000 + LOCK_WAIT_MARGIN_MS);
      expect((await other.login(TEST_TEAM_ID, PIN, new Date())).kind).toBe('Success');
    },
    (LOCK_SECONDS + 30) * 1000,
  );
});

describe('AdminSession（ログ）', () => {
  it('login_neverLogsThePinsOrTokens', async () => {
    const stack = createAdminStack(context);
    await stack.session.login(TEST_TEAM_ID, PIN, new Date());
    const token = stack.session.requireToken();
    await stack.session.logout();
    await stack.session.login(TEST_TEAM_ID, WRONG_PIN, new Date());
    await stack.session.login(TEST_TEAM_ID, PIN, new Date());
    const logs = stack.sink.lines.join('\n');
    expect(logs).not.toContain(PIN);
    expect(logs).not.toContain(token);
    expect(logs).not.toContain(WRONG_PIN);
  });
});
