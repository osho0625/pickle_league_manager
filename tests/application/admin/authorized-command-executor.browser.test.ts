import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AdminOperationError, type AdminOperationErrorKind } from '@/application/admin/admin-operation-error';
import { AdminSession } from '@/application/admin/admin-session';
import { AuthorizedCommandExecutor } from '@/application/admin/authorized-command-executor';
import type { GatewayErrorCode, GatewayResult } from '@/application/admin/ports/admin-command-gateway';
import type { AdminToken } from '@/application/admin/ports/admin-login';
import { TeamId } from '@/domain/team/team-id';
import { ADMIN_SESSION_STORAGE_KEY, LocalStorageAdminTokenStore } from '@/infrastructure/admin/local-storage-admin-token-store';
import { createUnreachableKit, type UnreachableKit } from '../../support/admin-unreachable';

/**
 * トークン付き実行器の、サーバーの応答を要しない部分（トークンの受け渡し・失敗コードの分類・セッションへの反映・
 * 連続失敗の数え方・例外の包み）を、実ブラウザの localStorage と実の `AdminSession` で確かめる。
 * `operation` は呼び出し側が渡す関数であり、結果は試験の入力として与える。
 * 実RPCとの結合は authorized-command-executor.integration.test.ts（試験用Supabase）で確かめる。
 */
const TOKEN = 'executor-secret-token-1' as AdminToken;
const FIXED_NOW = new Date('2026-12-02T10:00:00.000Z');
const kits: UnreachableKit[] = [];

interface Fixture {
  readonly executor: AuthorizedCommandExecutor;
  readonly session: AdminSession;
  readonly store: LocalStorageAdminTokenStore;
  readonly kit: UnreachableKit;
}

function newFixture(loggedIn = true): Fixture {
  const kit = createUnreachableKit('test/authorized-command-executor');
  kits.push(kit);
  const store = new LocalStorageAdminTokenStore(window.localStorage, kit.logger);
  const session = new AdminSession(kit.gateway, store, kit.logger);
  if (loggedIn) {
    store.save({ token: TOKEN, teamId: TeamId.create('bay-team') });
  }
  session.restore();
  return { executor: new AuthorizedCommandExecutor(session, kit.logger, () => FIXED_NOW), session, store, kit };
}

function failure(code: GatewayErrorCode, extra: Record<string, unknown> = {}): Promise<GatewayResult<never>> {
  return Promise.resolve({ ok: false, code, ...extra } as GatewayResult<never>);
}

async function errorOf(run: Promise<unknown>): Promise<AdminOperationError> {
  try {
    await run;
  } catch (error) {
    expect(error).toBeInstanceOf(AdminOperationError);
    return error as AdminOperationError;
  }
  throw new Error('例外が送出されませんでした');
}

beforeEach(() => {
  window.localStorage.removeItem(ADMIN_SESSION_STORAGE_KEY);
});

afterEach(async () => {
  window.localStorage.removeItem(ADMIN_SESSION_STORAGE_KEY);
  await Promise.all(kits.splice(0).map((kit) => kit.client.removeAllChannels()));
});

describe('AuthorizedCommandExecutor.run（成功・未ログイン）', () => {
  it('run_whenLoggedIn_passesStoredTokenAndReturnsValue', async () => {
    const { executor } = newFixture();
    let receivedToken = '';
    const value = await executor.run((token) => {
      receivedToken = token;
      return Promise.resolve({ ok: true as const, value: 42 });
    });
    expect(value).toBe(42);
    expect(receivedToken).toBe(TOKEN);
  });

  it('run_whenNotLoggedIn_throwsNotLoggedInWithoutCallingOperation', async () => {
    const { executor } = newFixture(false);
    let called = false;
    const error = await errorOf(
      executor.run(() => {
        called = true;
        return Promise.resolve({ ok: true as const, value: 1 });
      }),
    );
    expect(error.kind).toBe('NotLoggedIn');
    expect(called).toBe(false);
  });

  it('run_afterLogout_throwsNotLoggedIn', async () => {
    const { executor, session } = newFixture();
    await session.logout();
    expect((await errorOf(executor.run(() => failure('UNEXPECTED')))).kind).toBe('NotLoggedIn');
  });
});

describe('AuthorizedCommandExecutor.run（失敗コードの分類）', () => {
  const CASES: readonly (readonly [GatewayErrorCode, AdminOperationErrorKind])[] = [
    ['TOKEN_INVALID', 'TokenRejected'],
    ['LOCKED', 'Locked'],
    ['PIN_NOT_SET', 'ServiceUnavailable'],
    ['VALIDATION', 'Validation'],
    ['NOT_FOUND', 'Conflict'],
    ['SLOT_NOT_OPEN', 'Conflict'],
    ['NOT_REST_PLAYER', 'Conflict'],
    ['COURT_IN_USE', 'Conflict'],
    ['ROUND_OUT_OF_RANGE', 'Conflict'],
    ['NAME_ALREADY_IN_ROUND', 'Conflict'],
    ['NAME_ABSENT_IN_ROUND', 'Conflict'],
    ['ROSTER_FULL', 'Conflict'],
    ['COMMUNICATION', 'Communication'],
    ['TIMEOUT', 'Communication'],
    ['SERVICE_UNAVAILABLE', 'ServiceUnavailable'],
    ['UNEXPECTED', 'Unexpected'],
  ];

  it.each(CASES)('run_withFailureCode_%s_throwsKind_%s', async (code, kind) => {
    const { executor } = newFixture();
    const error = await errorOf(executor.run(() => failure(code)));
    expect(error.kind).toBe(kind);
    expect(error.code).toBe(code);
  });

  it('run_withValidationIssues_carriesIssuesOnError', async () => {
    const { executor } = newFixture();
    const issues = [{ field: 'matchMinutes', code: 'OUT_OF_RANGE', params: { min: 1, max: 60 } }];
    const error = await errorOf(executor.run(() => failure('VALIDATION', { issues })));
    expect(error.issues).toEqual(issues);
  });

  it('run_withNameConflict_carriesConflictOnError', async () => {
    const { executor } = newFixture();
    const conflict = { name: '佐々木', rounds: [5, 7] };
    const error = await errorOf(executor.run(() => failure('NAME_ALREADY_IN_ROUND', { conflict })));
    expect(error.kind).toBe('Conflict');
    expect(error.conflict).toEqual(conflict);
  });

  it('run_withConflictCodeWithoutConflictDetail_leavesConflictUndefined', async () => {
    const { executor } = newFixture();
    const error = await errorOf(executor.run(() => failure('ROSTER_FULL')));
    expect(error.conflict).toBeUndefined();
  });

  it('run_withTokenInvalid_hasNoRemainingAttempts', async () => {
    const { executor } = newFixture();
    const error = await errorOf(executor.run(() => failure('TOKEN_INVALID')));
    expect(error.remainingAttempts).toBeUndefined();
  });
});

describe('AuthorizedCommandExecutor.run（セッションへの反映）', () => {
  it('run_withTokenInvalid_logsOutAndNotesRejection', async () => {
    const { executor, session, store } = newFixture();
    await errorOf(executor.run(() => failure('TOKEN_INVALID')));
    expect(session.model()).toMatchObject({ state: 'LoggedOut', notice: 'TokenRejected' });
    expect(store.load()).toBeNull();
  });

  it('run_withLocked_locksSessionUntilNowPlusRetryAfter', async () => {
    const { executor, session, store } = newFixture();
    const error = await errorOf(executor.run(() => failure('LOCKED', { retryAfterSeconds: 45 })));
    expect(error.retryAfterSeconds).toBe(45);
    expect(session.model().state).toBe('Locked');
    expect(session.model().lockedUntil).toEqual(new Date(FIXED_NOW.getTime() + 45_000));
    expect(store.load()).toBeNull();
  });

  it('run_withLockedWithoutSeconds_usesSixtySecondsDefault', async () => {
    const { executor, session } = newFixture();
    const error = await errorOf(executor.run(() => failure('LOCKED')));
    expect(error.retryAfterSeconds).toBe(60);
    expect(session.model().lockedUntil).toEqual(new Date(FIXED_NOW.getTime() + 60_000));
  });

  it.each(['VALIDATION', 'NOT_FOUND', 'COMMUNICATION', 'UNEXPECTED'] as const)(
    'run_withFailureCode_%s_keepsSessionLoggedIn',
    async (code) => {
      const { executor, session } = newFixture();
      await errorOf(executor.run(() => failure(code)));
      expect(session.model().state).toBe('LoggedIn');
    },
  );
});

describe('AuthorizedCommandExecutor.run（通信系の連続失敗）', () => {
  it('run_threeConsecutiveCommunicationFailures_setsServiceSuspectedFromThird', async () => {
    const { executor } = newFixture();
    const flags: boolean[] = [];
    for (let attempt = 0; attempt < 4; attempt += 1) {
      flags.push((await errorOf(executor.run(() => failure('COMMUNICATION')))).serviceSuspected);
    }
    expect(flags).toEqual([false, false, true, true]);
  });

  it('run_mixedTransportCodes_countTowardsSameStreak', async () => {
    const { executor } = newFixture();
    await errorOf(executor.run(() => failure('COMMUNICATION')));
    await errorOf(executor.run(() => failure('TIMEOUT')));
    const third = await errorOf(executor.run(() => failure('SERVICE_UNAVAILABLE')));
    expect(third.serviceSuspected).toBe(true);
  });

  it('run_successBetweenFailures_resetsStreak', async () => {
    const { executor } = newFixture();
    await errorOf(executor.run(() => failure('COMMUNICATION')));
    await errorOf(executor.run(() => failure('COMMUNICATION')));
    await executor.run(() => Promise.resolve({ ok: true as const, value: 0 }));
    const next = await errorOf(executor.run(() => failure('COMMUNICATION')));
    expect(next.serviceSuspected).toBe(false);
  });

  it('run_businessFailureBetweenTransportFailures_resetsStreak', async () => {
    const { executor } = newFixture();
    await errorOf(executor.run(() => failure('COMMUNICATION')));
    await errorOf(executor.run(() => failure('COMMUNICATION')));
    await errorOf(executor.run(() => failure('NOT_FOUND')));
    const next = await errorOf(executor.run(() => failure('COMMUNICATION')));
    expect(next.serviceSuspected).toBe(false);
  });

  it('run_nonTransportFailureAfterStreak_isNeverMarkedServiceSuspected', async () => {
    const { executor } = newFixture();
    for (let attempt = 0; attempt < 3; attempt += 1) {
      await errorOf(executor.run(() => failure('COMMUNICATION')));
    }
    expect((await errorOf(executor.run(() => failure('UNEXPECTED')))).serviceSuspected).toBe(false);
  });
});

describe('AuthorizedCommandExecutor.run（例外・ログ）', () => {
  it('run_whenOperationThrows_wrapsAsUnexpectedWithCause', async () => {
    const { executor, kit } = newFixture();
    const cause = new Error('想定外');
    const error = await errorOf(
      executor.run(() => {
        throw cause;
      }),
    );
    expect(error.kind).toBe('Unexpected');
    expect(error.code).toBe('UNEXPECTED');
    expect(error.cause).toBe(cause);
    expect(kit.sink.includes('[ERROR]')).toBe(true);
  });

  it('run_whenOperationRejectsWithAdminOperationError_rethrowsSameError', async () => {
    const { executor } = newFixture();
    const original = new AdminOperationError('Conflict');
    const error = await errorOf(executor.run(() => Promise.reject(original)));
    expect(error).toBe(original);
  });

  it('run_onFailure_logsCodeButNeverTheToken', async () => {
    const { executor, kit } = newFixture();
    await errorOf(executor.run(() => failure('COMMUNICATION')));
    await errorOf(executor.run(() => failure('TOKEN_INVALID')));
    expect(kit.sink.includes('COMMUNICATION')).toBe(true);
    expect(kit.sink.lines.join('\n')).not.toContain(TOKEN);
  });

  it('run_whenOperationThrowsErrorMentioningPin_logDoesNotLeakItThroughRedactableForms', async () => {
    const { executor, kit } = newFixture();
    await errorOf(
      executor.run(() => {
        throw new Error('failed with key sb_secret_abcdefghijklmnop');
      }),
    );
    expect(kit.sink.lines.join('\n')).not.toContain('sb_secret_abcdefghijklmnop');
  });
});
