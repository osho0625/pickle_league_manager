import { describe, expect, it } from 'vitest';
import { AdminOperationError } from '@/application/admin/admin-operation-error';
import { RestoreOpenSlotsOperation } from '@/application/admin/undo/restore-open-slots-operation';
import { UndoRegistry } from '@/application/admin/undo/undo-registry';
import { EventId } from '@/domain/names/event-id';
import { PlayerName } from '@/domain/names/player-name';
import { RoundNumber } from '@/domain/schedule/round-number';
import { createAdminStack, loginForTest } from '../../../support/admin-integration';
import { createIntegrationContext, seedEvent } from '../../../support/integration-fixture';
import { name, ref } from '../../../support/domain-builders';
import { TeamId } from '@/domain/team/team-id';
const TEAM = TeamId.create('integration-test');

/**
 * OPEN化（起点以降の同名の枠）の取り消しを、ローカル Supabase の実RPCで確かめる（`npm run test:integration` でのみ実行）。
 * 事前条件: ローカルDBにマイグレーション8本が適用済みで、試験用PINが登録済み（docs/operations-checklist.md・dev-environment.md 10章）。
 * 試験データの山田は R1・R2・R3 のコートAペア1の1人目。
 */
const context = createIntegrationContext();
const PIN = context.environment.adminPin;
const T0 = new Date('2026-12-02T10:00:00.000Z');
/** 起点（R2 コートA ペア1の1人目）。R2・R3 の山田が OPEN になる。 */
const ORIGIN = ref(2, 'A', 0);
const LATER = ref(3, 'A', 0);
const EARLIER = ref(1, 'A', 0);

async function prepare() {
  const stack = createAdminStack(context);
  await loginForTest(stack, PIN);
  const eventId = EventId.of(await seedEvent(context, '統合試験 OPEN化の取り消し', true));
  return { stack, eventId };
}

describe('RestoreOpenSlotsOperation.undo（試験用Supabase）', () => {
  it('undo_afterOpeningFromRound_restoresNamesAndAbsentRecord', async () => {
    const { stack, eventId } = await prepare();
    const opened = await stack.executor.run((pin) => stack.gateway.openSlotFromRound(pin, eventId, ORIGIN));
    expect(opened.slots).toHaveLength(2);
    const afterOpen = (await stack.repository.loadById(TEAM, eventId))!;
    expect(afterOpen.matchTable!.slotAt(ORIGIN).isOpen()).toBe(true);
    expect(afterOpen.matchTable!.slotAt(LATER).isOpen()).toBe(true);
    expect(afterOpen.event.roster.absentFromRoundOf(name('山田'))?.value).toBe(2);
    const skipped: number[] = [];
    const operation = new RestoreOpenSlotsOperation(stack.executor, stack.gateway, eventId, opened.name!, opened.slots, opened.previousAbsentFromRound, (count) =>
      skipped.push(count),
    );
    await operation.undo();
    const restored = (await stack.repository.loadById(TEAM, eventId))!;
    expect(restored.matchTable!.slotAt(ORIGIN).name()?.value).toBe('山田');
    expect(restored.matchTable!.slotAt(LATER).name()?.value).toBe('山田');
    expect(restored.matchTable!.slotAt(EARLIER).name()?.value).toBe('山田');
    expect(restored.event.roster.absentFromRoundOf(name('山田'))).toBeNull();
    expect(skipped).toEqual([]);
  }, 60_000);

  it('undo_whenOneSlotWasFilledByOtherTerminal_succeedsAndCallsOnSkippedOnce', async () => {
    const { stack, eventId } = await prepare();
    const opened = await stack.executor.run((pin) => stack.gateway.openSlotFromRound(pin, eventId, ORIGIN));
    await stack.executor.run((token) => stack.gateway.renameMember(token, eventId, LATER, name('別の人'), 'SLOT'));
    const skipped: number[] = [];
    const operation = new RestoreOpenSlotsOperation(stack.executor, stack.gateway, eventId, opened.name!, opened.slots, opened.previousAbsentFromRound, (count) =>
      skipped.push(count),
    );
    await operation.undo();
    const restored = (await stack.repository.loadById(TEAM, eventId))!;
    expect(restored.matchTable!.slotAt(ORIGIN).name()?.value).toBe('山田');
    expect(restored.matchTable!.slotAt(LATER).name()?.value).toBe('別の人');
    expect(skipped).toEqual([1]);
  }, 60_000);

  it('undo_withoutOnSkippedCallback_doesNotThrowWhenSlotsWereSkipped', async () => {
    const { stack, eventId } = await prepare();
    const opened = await stack.executor.run((pin) => stack.gateway.openSlotFromRound(pin, eventId, ORIGIN));
    await stack.executor.run((token) => stack.gateway.renameMember(token, eventId, ORIGIN, name('別の人'), 'SLOT'));
    const operation = new RestoreOpenSlotsOperation(stack.executor, stack.gateway, eventId, opened.name!, opened.slots, opened.previousAbsentFromRound);
    await expect(operation.undo()).resolves.toBeUndefined();
  }, 60_000);

  it('undo_calledTwice_isIdempotent', async () => {
    const { stack, eventId } = await prepare();
    const opened = await stack.executor.run((pin) => stack.gateway.openSlotFromRound(pin, eventId, ORIGIN));
    const operation = new RestoreOpenSlotsOperation(stack.executor, stack.gateway, eventId, opened.name!, opened.slots, opened.previousAbsentFromRound);
    await operation.undo();
    await operation.undo();
    const restored = (await stack.repository.loadById(TEAM, eventId))!;
    expect(restored.matchTable!.slotAt(ORIGIN).name()?.value).toBe('山田');
    expect(restored.event.roster.absentFromRoundOf(name('山田'))).toBeNull();
  }, 60_000);

  it('undo_whenNotLoggedIn_throwsAdminOperationErrorAndRegistryKeepsOperation', async () => {
    const { stack, eventId } = await prepare();
    const loggedOut = createAdminStack(context);
    const operation = new RestoreOpenSlotsOperation(loggedOut.executor, loggedOut.gateway, eventId, PlayerName.of('山田'), [ORIGIN], null);
    await expect(operation.undo()).rejects.toBeInstanceOf(AdminOperationError);
    const registry = new UndoRegistry();
    registry.register(operation, T0);
    await expect(registry.undoLast(new Date(T0.getTime() + 1_000))).rejects.toBeInstanceOf(AdminOperationError);
    expect(registry.pending(new Date(T0.getTime() + 1_000))).not.toBeNull();
    expect((await stack.repository.loadById(TEAM, eventId))!.matchTable!.slotAt(ORIGIN).name()?.value).toBe('山田');
  }, 60_000);

  it('undoLast_throughRegistry_restoresWithinFiveSecondsOnly', async () => {
    const { stack, eventId } = await prepare();
    const opened = await stack.executor.run((pin) => stack.gateway.openSlotFromRound(pin, eventId, ORIGIN));
    const registry = new UndoRegistry();
    const make = () => new RestoreOpenSlotsOperation(stack.executor, stack.gateway, eventId, opened.name!, opened.slots, opened.previousAbsentFromRound);
    registry.register(make(), T0);
    expect(await registry.undoLast(new Date(T0.getTime() + 4_999))).toBe('Undone');
    expect((await stack.repository.loadById(TEAM, eventId))!.matchTable!.slotAt(ORIGIN).name()?.value).toBe('山田');
    await stack.executor.run((pin) => stack.gateway.openSlotFromRound(pin, eventId, ORIGIN));
    registry.register(make(), T0);
    expect(await registry.undoLast(new Date(T0.getTime() + 5_000))).toBe('Expired');
    expect((await stack.repository.loadById(TEAM, eventId))!.matchTable!.slotAt(ORIGIN).isOpen()).toBe(true);
  }, 60_000);

  it('label_and_ttl_matchTheSlotOpenUndoContract', async () => {
    const { stack, eventId } = await prepare();
    const operation = new RestoreOpenSlotsOperation(stack.executor, stack.gateway, eventId, name('山田'), [ORIGIN], RoundNumber.of(2));
    expect(operation.label).toBe('枠のOPEN化');
    expect(operation.ttlMs).toBe(5000);
  }, 60_000);
});

