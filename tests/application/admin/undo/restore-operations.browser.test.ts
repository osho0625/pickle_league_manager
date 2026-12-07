import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AdminOperationError } from '@/application/admin/admin-operation-error';
import { AdminSession } from '@/application/admin/admin-session';
import type { AdminToken } from '@/application/admin/ports/admin-login';
import { TeamId } from '@/domain/team/team-id';
import { AuthorizedCommandExecutor } from '@/application/admin/authorized-command-executor';
import { RestoreMatchTableOperation } from '@/application/admin/undo/restore-match-table-operation';
import { RestoreRoundOperation } from '@/application/admin/undo/restore-round-operation';
import { RestoreOpenSlotsOperation } from '@/application/admin/undo/restore-open-slots-operation';
import { UndoRegistry } from '@/application/admin/undo/undo-registry';
import { CurrentRound } from '@/domain/schedule/current-round';
import { RoundNumber } from '@/domain/schedule/round-number';
import { ADMIN_SESSION_STORAGE_KEY, LocalStorageAdminTokenStore } from '@/infrastructure/admin/local-storage-admin-token-store';
import { buildMatchTable, buildRoster, EVENT_ID, name, ref } from '../../../support/domain-builders';
import { createUnreachableKit, type UnreachableKit } from '../../../support/admin-unreachable';

/**
 * 取り消し操作の、サーバーに届かないとき・未ログインのときの失敗の伝え方と、レジストリとの組み合わせを、
 * 実の `AdminSession`・実の通信失敗（接続を受け付けないホスト）で確かめる。Supabase には接続しない。
 * 取り消しRPCの成功（ラウンド・名前・試合表が実際に戻ること）は
 * restore-round-operation / restore-open-slots-operation / restore-match-table-operation の
 * `*.integration.test.ts`（試験用Supabase）で確かめる。
 */
const TOKEN = 'undo-secret-token-1234' as AdminToken;
const T0 = new Date('2026-12-02T10:00:00.000Z');
const kits: UnreachableKit[] = [];

interface Fixture {
  readonly executor: AuthorizedCommandExecutor;
  readonly session: AdminSession;
  readonly kit: UnreachableKit;
}

function newFixture(loggedIn: boolean): Fixture {
  const kit = createUnreachableKit('test/restore-operations');
  kits.push(kit);
  const store = new LocalStorageAdminTokenStore(window.localStorage, kit.logger);
  const session = new AdminSession(kit.gateway, store, kit.logger);
  if (loggedIn) {
    store.save({ token: TOKEN, teamId: TeamId.create('bay-team') });
  }
  session.restore();
  return { executor: new AuthorizedCommandExecutor(session, kit.logger), session, kit };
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

function operations(fixture: Fixture, onSkipped?: (skippedCount: number) => void) {
  const { executor, kit } = fixture;
  const slots = [ref(2, 'B', 3), ref(3, 'B', 3)];
  return [
    new RestoreRoundOperation(executor, kit.gateway, EVENT_ID, CurrentRound.of(1, 3)),
    new RestoreOpenSlotsOperation(executor, kit.gateway, EVENT_ID, name('山田'), slots, RoundNumber.of(2), onSkipped),
    new RestoreMatchTableOperation(executor, kit.gateway, EVENT_ID, buildMatchTable(), buildRoster(['山田', '佐藤'], [['山田', 2]])),
  ] as const;
}

describe('取り消し操作の仕様値', () => {
  it('label_and_ttl_matchDesign', () => {
    const [round, slot, table] = operations(newFixture(true));
    expect([round.label, round.ttlMs]).toEqual(['ラウンド切替', 5000]);
    expect([slot.label, slot.ttlMs]).toEqual(['枠のOPEN化', 5000]);
    expect([table.label, table.ttlMs]).toEqual(['試合表の取込', 10_000]);
  });
});

describe('RestoreOpenSlotsOperation の onSkipped', () => {
  it('undo_whenServerUnreachable_doesNotCallOnSkipped', async () => {
    const skipped: number[] = [];
    const [, slot] = operations(newFixture(true), (count) => skipped.push(count));
    expect((await errorOf(slot.undo())).kind).toBe('Communication');
    expect(skipped).toEqual([]);
  });
});

describe('取り消し操作 undo（未ログイン）', () => {
  it.each([0, 1, 2])('undo_whenNotLoggedIn_operation%i_throwsNotLoggedIn', async (index) => {
    const operation = operations(newFixture(false))[index]!;
    expect((await errorOf(operation.undo())).kind).toBe('NotLoggedIn');
  });
});

describe('取り消し操作 undo（接続できないとき）', () => {
  it.each([0, 1, 2])('undo_whenServerUnreachable_operation%i_throwsCommunicationAndKeepsLogin', async (index) => {
    const fixture = newFixture(true);
    const error = await errorOf(operations(fixture)[index]!.undo());
    expect(error.kind).toBe('Communication');
    expect(error.code).toBe('COMMUNICATION');
    expect(fixture.session.model().state).toBe('LoggedIn');
    expect(fixture.kit.sink.lines.join('\n')).not.toContain(TOKEN);
  });
});

describe('UndoRegistry と取り消し操作の組み合わせ', () => {
  it('undoLast_whenUndoFailsByCommunication_keepsOperationAndAllowsRetryWithinTtl', async () => {
    const fixture = newFixture(true);
    const registry = new UndoRegistry();
    const [round] = operations(fixture);
    registry.register(round, T0);
    expect((await errorOf(registry.undoLast(new Date(T0.getTime() + 1000)))).kind).toBe('Communication');
    expect(registry.pending(new Date(T0.getTime() + 1000))).toEqual({ label: 'ラウンド切替', remainingMs: 4000 });
    expect((await errorOf(registry.undoLast(new Date(T0.getTime() + 2000)))).kind).toBe('Communication');
    expect(await registry.undoLast(new Date(T0.getTime() + 5000))).toBe('Expired');
  });

  it('undoLast_afterLogout_failsWithNotLoggedInUnlessRegistryIsCleared', async () => {
    const fixture = newFixture(true);
    const registry = new UndoRegistry();
    registry.register(operations(fixture)[2], T0);
    fixture.session.logout();
    expect((await errorOf(registry.undoLast(new Date(T0.getTime() + 1000)))).kind).toBe('NotLoggedIn');
    registry.clear();
    expect(await registry.undoLast(new Date(T0.getTime() + 1500))).toBe('Nothing');
  });
});
