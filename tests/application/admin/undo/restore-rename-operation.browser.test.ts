import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AdminOperationError } from '@/application/admin/admin-operation-error';
import { AdminSession } from '@/application/admin/admin-session';
import type { AdminToken } from '@/application/admin/ports/admin-login';
import { TeamId } from '@/domain/team/team-id';
import { AuthorizedCommandExecutor } from '@/application/admin/authorized-command-executor';
import type { RestoreRenameRequest } from '@/application/admin/ports/admin-command-gateway';
import { RestoreRenameOperation } from '@/application/admin/undo/restore-rename-operation';
import { UndoRegistry } from '@/application/admin/undo/undo-registry';
import { ADMIN_SESSION_STORAGE_KEY, LocalStorageAdminTokenStore } from '@/infrastructure/admin/local-storage-admin-token-store';
import { EVENT_ID, name, ref } from '../../../support/domain-builders';
import { createUnreachableKit, type UnreachableKit } from '../../../support/admin-unreachable';

/**
 * 名前変更の取り消し（RestoreRenameOperation）の、サーバーに届かないとき・未ログインのときの失敗の伝え方と、
 * レジストリとの組み合わせを、実の `AdminSession`・実の通信失敗（接続を受け付けないホスト）で確かめる。Supabase には接続しない。
 * 取り消しRPCの成功（枠・名簿・欠席の記録が実際に戻ること、onSkipped の呼び出し）は
 * restore-rename-operation.integration.test.ts（試験用Supabase）で確かめる。
 */
const TOKEN = 'undo-rename-secret-token-1' as AdminToken;
const T0 = new Date('2026-12-04T10:00:00.000Z');
const kits: UnreachableKit[] = [];

const REQUEST: RestoreRenameRequest = {
  oldName: name('山田'),
  newName: name('新人'),
  slots: [ref(2, 'A', 0), ref(3, 'A', 0)],
  scope: 'ALL',
  previousAbsentFromRound: null,
  rosterAdded: true,
  rosterRemovedIndex: 0,
};

interface Fixture {
  readonly executor: AuthorizedCommandExecutor;
  readonly session: AdminSession;
  readonly kit: UnreachableKit;
}

function newFixture(loggedIn: boolean): Fixture {
  const kit = createUnreachableKit('test/restore-rename-operation');
  kits.push(kit);
  const store = new LocalStorageAdminTokenStore(window.localStorage, kit.logger);
  const session = new AdminSession(kit.gateway, store, kit.logger);
  if (loggedIn) {
    store.save({ token: TOKEN, teamId: TeamId.create('bay-team') });
  }
  session.restore();
  return { executor: new AuthorizedCommandExecutor(session, kit.logger), session, kit };
}

function operationOf(fixture: Fixture, onSkipped?: (skippedCount: number) => void): RestoreRenameOperation {
  return new RestoreRenameOperation(fixture.executor, fixture.kit.gateway, EVENT_ID, REQUEST, onSkipped);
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

describe('RestoreRenameOperation の仕様値', () => {
  it('label_and_ttl_matchDesign', () => {
    const operation = operationOf(newFixture(true));
    expect([operation.label, operation.ttlMs]).toEqual(['名前の変更', 5000]);
  });
});

describe('RestoreRenameOperation.undo（未ログイン）', () => {
  it('undo_whenNotLoggedIn_throwsNotLoggedInWithoutCallingOnSkipped', async () => {
    const skipped: number[] = [];
    const error = await errorOf(operationOf(newFixture(false), (count) => skipped.push(count)).undo());
    expect(error.kind).toBe('NotLoggedIn');
    expect(skipped).toEqual([]);
  });
});

describe('RestoreRenameOperation.undo（接続できないとき）', () => {
  it('undo_whenServerUnreachable_throwsCommunicationKeepsLoginAndDoesNotCallOnSkipped', async () => {
    const fixture = newFixture(true);
    const skipped: number[] = [];
    const error = await errorOf(operationOf(fixture, (count) => skipped.push(count)).undo());
    expect(error.kind).toBe('Communication');
    expect(error.code).toBe('COMMUNICATION');
    expect(fixture.session.model().state).toBe('LoggedIn');
    expect(fixture.kit.sink.lines.join('\n')).not.toContain(TOKEN);
    expect(skipped).toEqual([]);
  });
});

describe('UndoRegistry と RestoreRenameOperation の組み合わせ', () => {
  it('undoLast_whenUndoFailsByCommunication_keepsOperationAndAllowsRetryWithinTtl', async () => {
    const registry = new UndoRegistry();
    registry.register(operationOf(newFixture(true)), T0);
    expect((await errorOf(registry.undoLast(new Date(T0.getTime() + 1000)))).kind).toBe('Communication');
    expect(registry.pending(new Date(T0.getTime() + 1000))).toEqual({ label: '名前の変更', remainingMs: 4000 });
    expect((await errorOf(registry.undoLast(new Date(T0.getTime() + 2000)))).kind).toBe('Communication');
    expect(await registry.undoLast(new Date(T0.getTime() + 5000))).toBe('Expired');
  });

  it('undoLast_afterLogout_failsWithNotLoggedInUnlessRegistryIsCleared', async () => {
    const fixture = newFixture(true);
    const registry = new UndoRegistry();
    registry.register(operationOf(fixture), T0);
    fixture.session.logout();
    expect((await errorOf(registry.undoLast(new Date(T0.getTime() + 1000)))).kind).toBe('NotLoggedIn');
    registry.clear();
    expect(await registry.undoLast(new Date(T0.getTime() + 1500))).toBe('Nothing');
  });
});
