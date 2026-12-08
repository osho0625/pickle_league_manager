import { describe, expect, it } from 'vitest';
import { AdminOperationError } from '@/application/admin/admin-operation-error';
import type { RenameMemberOutcome, RestoreRenameRequest } from '@/application/admin/ports/admin-command-gateway';
import { RestoreRenameOperation } from '@/application/admin/undo/restore-rename-operation';
import { UndoRegistry } from '@/application/admin/undo/undo-registry';
import { EventId } from '@/domain/names/event-id';
import { PlayerName } from '@/domain/names/player-name';
import { createAdminStack, loginForTest } from '../../../support/admin-integration';
import { createIntegrationContext, seedEvent } from '../../../support/integration-fixture';
import { name, ref } from '../../../support/domain-builders';
import { TeamId } from '@/domain/team/team-id';
const TEAM = TeamId.create('integration-test');

/**
 * 名前変更（範囲指定）の取り消しを、ローカル Supabase の実RPCで確かめる（`npm run test:integration` でのみ実行）。
 * 事前条件: ローカルDBにマイグレーション9本が適用済みで、試験用PINが登録済み（docs/operations-checklist.md・dev-environment.md 10章）。
 * 試験データの山田は R1・R2・R3 のコートAペア1の1人目。名簿に山田が含まれる。
 * 注意: 作成とレビューまで（実行は後日、ローカル Supabase のある環境で。PENDING-001）。
 */
const context = createIntegrationContext();
const PIN = context.environment.adminPin;
const T0 = new Date('2026-12-04T10:00:00.000Z');
const NEW_NAME = name('新人');
/** 起点（R2 コートA ペア1の1人目）。FROM_ROUND では R2・R3 の山田が変わる。 */
const ORIGIN = ref(2, 'A', 0);
const LATER = ref(3, 'A', 0);
const EARLIER = ref(1, 'A', 0);

async function prepare() {
  const stack = createAdminStack(context);
  await loginForTest(stack, PIN);
  const eventId = EventId.of(await seedEvent(context, '統合試験 名前変更の取り消し', true));
  return { stack, eventId };
}

/** 名前変更の結果から、取り消しの依頼を作る。 */
function requestOf(outcome: RenameMemberOutcome): RestoreRenameRequest {
  return {
    oldName: outcome.name!,
    newName: outcome.newName,
    slots: outcome.slots,
    scope: outcome.scope,
    previousAbsentFromRound: outcome.previousAbsentFromRound,
    rosterAdded: outcome.rosterAdded,
    rosterRemovedIndex: outcome.rosterRemovedIndex,
  };
}

describe('RestoreRenameOperation.undo（試験用Supabase）', () => {
  it('undo_afterRenamingFromRound_restoresNamesRosterAndAbsentRecord', async () => {
    const { stack, eventId } = await prepare();
    const before = (await stack.repository.loadById(TEAM, eventId))!;
    const renamed = await stack.executor.run((pin) => stack.gateway.renameMember(pin, eventId, ORIGIN, NEW_NAME, 'FROM_ROUND'));
    expect(renamed.slots).toHaveLength(2);
    const after = (await stack.repository.loadById(TEAM, eventId))!;
    expect(after.matchTable!.slotAt(ORIGIN).name()?.value).toBe('新人');
    expect(after.matchTable!.slotAt(LATER).name()?.value).toBe('新人');
    expect(after.matchTable!.slotAt(EARLIER).name()?.value).toBe('山田');
    expect(after.event.roster.absentFromRoundOf(name('山田'))?.value).toBe(2);
    const skipped: number[] = [];
    await new RestoreRenameOperation(stack.executor, stack.gateway, eventId, requestOf(renamed), (count) => skipped.push(count)).undo();
    const restored = (await stack.repository.loadById(TEAM, eventId))!;
    expect(restored.matchTable!.slotAt(ORIGIN).name()?.value).toBe('山田');
    expect(restored.matchTable!.slotAt(LATER).name()?.value).toBe('山田');
    expect(restored.event.roster.absentFromRoundOf(name('山田'))).toBeNull();
    expect(restored.event.roster.contains(NEW_NAME)).toBe(before.event.roster.contains(NEW_NAME));
    expect(restored.event.roster.allNames().map((n) => n.value)).toEqual(before.event.roster.allNames().map((n) => n.value));
    expect(skipped).toEqual([]);
  }, 60_000);

  it('undo_afterRenamingAll_putsOriginalNameBackAtItsOriginalRosterPosition', async () => {
    const { stack, eventId } = await prepare();
    const before = (await stack.repository.loadById(TEAM, eventId))!;
    const renamed = await stack.executor.run((pin) => stack.gateway.renameMember(pin, eventId, ORIGIN, NEW_NAME, 'ALL'));
    expect(renamed.rosterRemovedIndex).not.toBeNull();
    const after = (await stack.repository.loadById(TEAM, eventId))!;
    expect(after.event.roster.contains(name('山田'))).toBe(false);
    await new RestoreRenameOperation(stack.executor, stack.gateway, eventId, requestOf(renamed)).undo();
    const restored = (await stack.repository.loadById(TEAM, eventId))!;
    expect(restored.event.roster.allNames().map((n) => n.value)).toEqual(before.event.roster.allNames().map((n) => n.value));
    expect(restored.matchTable!.slotAt(EARLIER).name()?.value).toBe('山田');
  }, 60_000);

  it('undo_whenOneSlotWasChangedByOtherTerminal_succeedsAndCallsOnSkippedOnce', async () => {
    const { stack, eventId } = await prepare();
    const renamed = await stack.executor.run((pin) => stack.gateway.renameMember(pin, eventId, ORIGIN, NEW_NAME, 'FROM_ROUND'));
    await stack.executor.run((token) => stack.gateway.renameMember(token, eventId, LATER, name('別の人'), 'SLOT'));
    const skipped: number[] = [];
    await new RestoreRenameOperation(stack.executor, stack.gateway, eventId, requestOf(renamed), (count) => skipped.push(count)).undo();
    const restored = (await stack.repository.loadById(TEAM, eventId))!;
    expect(restored.matchTable!.slotAt(ORIGIN).name()?.value).toBe('山田');
    expect(restored.matchTable!.slotAt(LATER).name()?.value).toBe('別の人');
    expect(skipped).toEqual([1]);
  }, 60_000);

  it('undo_withoutOnSkippedCallback_doesNotThrowWhenSlotsWereSkipped', async () => {
    const { stack, eventId } = await prepare();
    const renamed = await stack.executor.run((pin) => stack.gateway.renameMember(pin, eventId, ORIGIN, NEW_NAME, 'SLOT'));
    await stack.executor.run((token) => stack.gateway.renameMember(token, eventId, ORIGIN, name('別の人'), 'SLOT'));
    await expect(new RestoreRenameOperation(stack.executor, stack.gateway, eventId, requestOf(renamed)).undo()).resolves.toBeUndefined();
  }, 60_000);

  it('undo_calledTwice_isIdempotent', async () => {
    const { stack, eventId } = await prepare();
    const renamed = await stack.executor.run((pin) => stack.gateway.renameMember(pin, eventId, ORIGIN, NEW_NAME, 'ALL'));
    const operation = new RestoreRenameOperation(stack.executor, stack.gateway, eventId, requestOf(renamed));
    await operation.undo();
    const once = (await stack.repository.loadById(TEAM, eventId))!;
    await operation.undo();
    const twice = (await stack.repository.loadById(TEAM, eventId))!;
    expect(twice.event.roster.allNames().map((n) => n.value)).toEqual(once.event.roster.allNames().map((n) => n.value));
    expect(twice.matchTable!.slotAt(ORIGIN).name()?.value).toBe('山田');
  }, 60_000);

  it('undo_whenNotLoggedIn_throwsAdminOperationErrorAndRegistryKeepsOperation', async () => {
    const { stack, eventId } = await prepare();
    const loggedOut = createAdminStack(context);
    const request: RestoreRenameRequest = {
      oldName: PlayerName.of('山田'),
      newName: NEW_NAME,
      slots: [ORIGIN],
      scope: 'SLOT',
      previousAbsentFromRound: null,
      rosterAdded: false,
      rosterRemovedIndex: null,
    };
    const operation = new RestoreRenameOperation(loggedOut.executor, loggedOut.gateway, eventId, request);
    await expect(operation.undo()).rejects.toBeInstanceOf(AdminOperationError);
    const registry = new UndoRegistry();
    registry.register(operation, T0);
    await expect(registry.undoLast(new Date(T0.getTime() + 1_000))).rejects.toBeInstanceOf(AdminOperationError);
    expect(registry.pending(new Date(T0.getTime() + 1_000))).not.toBeNull();
    expect((await stack.repository.loadById(TEAM, eventId))!.matchTable!.slotAt(ORIGIN).name()?.value).toBe('山田');
  }, 60_000);

  it('undoLast_throughRegistry_restoresWithinFiveSecondsOnly', async () => {
    const { stack, eventId } = await prepare();
    const renamed = await stack.executor.run((pin) => stack.gateway.renameMember(pin, eventId, ORIGIN, NEW_NAME, 'SLOT'));
    const registry = new UndoRegistry();
    const make = () => new RestoreRenameOperation(stack.executor, stack.gateway, eventId, requestOf(renamed));
    registry.register(make(), T0);
    expect(await registry.undoLast(new Date(T0.getTime() + 4_999))).toBe('Undone');
    expect((await stack.repository.loadById(TEAM, eventId))!.matchTable!.slotAt(ORIGIN).name()?.value).toBe('山田');
    await stack.executor.run((pin) => stack.gateway.renameMember(pin, eventId, ORIGIN, NEW_NAME, 'SLOT'));
    registry.register(make(), T0);
    expect(await registry.undoLast(new Date(T0.getTime() + 5_000))).toBe('Expired');
    expect((await stack.repository.loadById(TEAM, eventId))!.matchTable!.slotAt(ORIGIN).name()?.value).toBe('新人');
  }, 60_000);

  it('label_and_ttl_matchTheRenameUndoContract', async () => {
    const { stack, eventId } = await prepare();
    const request: RestoreRenameRequest = {
      oldName: name('山田'),
      newName: NEW_NAME,
      slots: [ORIGIN],
      scope: 'SLOT',
      previousAbsentFromRound: null,
      rosterAdded: false,
      rosterRemovedIndex: null,
    };
    const operation = new RestoreRenameOperation(stack.executor, stack.gateway, eventId, request);
    expect(operation.label).toBe('名前の変更');
    expect(operation.ttlMs).toBe(5000);
  }, 60_000);
});
