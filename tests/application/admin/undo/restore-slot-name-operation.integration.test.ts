import { describe, expect, it } from 'vitest';
import { RestoreSlotNameOperation } from '@/application/admin/undo/restore-slot-name-operation';
import { UndoRegistry } from '@/application/admin/undo/undo-registry';
import { EventId } from '@/domain/names/event-id';
import { createAdminStack, loginForTest } from '../../../support/admin-integration';
import { createIntegrationContext, seedEvent } from '../../../support/integration-fixture';
import { name, ref } from '../../../support/domain-builders';

/**
 * OPEN化の取り消し（枠を元の名前に戻す）を、試験用 Supabase の実RPCで確かめる（`npm run test:integration` でのみ実行）。
 * 事前条件: 試験用DBにマイグレーション6本が適用済みで、試験用PINが登録済み（testing/test-db-pin-registration.md）。
 */
const context = createIntegrationContext();
const PIN = context.environment.adminPin;
const T0 = new Date('2026-12-02T10:00:00.000Z');
/** 試験データの R1 コートA ペア1の1人目（山田）。 */
const TARGET = ref(1, 'A', 0);

async function prepare() {
  const stack = createAdminStack(context);
  await loginForTest(stack, PIN);
  const eventId = EventId.of(await seedEvent(context, '統合試験 枠の取り消し', true));
  return { stack, eventId };
}

describe('RestoreSlotNameOperation.undo（試験用Supabase）', () => {
  it('undo_afterOpeningSlot_restoresOriginalName', async () => {
    const { stack, eventId } = await prepare();
    await stack.executor.run((pin) => stack.gateway.openSlot(pin, eventId, TARGET));
    expect((await stack.repository.loadById(eventId))!.matchTable!.slotAt(TARGET).isOpen()).toBe(true);
    await new RestoreSlotNameOperation(stack.executor, stack.gateway, eventId, TARGET, name('山田')).undo();
    expect((await stack.repository.loadById(eventId))!.matchTable!.slotAt(TARGET).name()?.value).toBe('山田');
  }, 60_000);

  it('undo_whenSlotWasRenamedByOtherTerminal_overwritesWithOriginalName（後勝ち）', async () => {
    const { stack, eventId } = await prepare();
    await stack.executor.run((pin) => stack.gateway.renameSlot(pin, eventId, TARGET, name('別の人')));
    await new RestoreSlotNameOperation(stack.executor, stack.gateway, eventId, TARGET, name('山田')).undo();
    expect((await stack.repository.loadById(eventId))!.matchTable!.slotAt(TARGET).name()?.value).toBe('山田');
  }, 60_000);

  it('undoLast_throughRegistry_restoresWithinFiveSecondsOnly', async () => {
    const { stack, eventId } = await prepare();
    const registry = new UndoRegistry();
    await stack.executor.run((pin) => stack.gateway.openSlot(pin, eventId, TARGET));
    registry.register(new RestoreSlotNameOperation(stack.executor, stack.gateway, eventId, TARGET, name('山田')), T0);
    expect(await registry.undoLast(new Date(T0.getTime() + 5_000))).toBe('Expired');
    expect((await stack.repository.loadById(eventId))!.matchTable!.slotAt(TARGET).isOpen()).toBe(true);
  }, 60_000);

  it('undo_whenSlotNoLongerExists_throwsConflictWithNotFound', async () => {
    const { stack, eventId } = await prepare();
    const operation = new RestoreSlotNameOperation(stack.executor, stack.gateway, eventId, ref(9, 'A', 0), name('山田'));
    await expect(operation.undo()).rejects.toMatchObject({ kind: 'Conflict', code: 'NOT_FOUND' });
  }, 60_000);
});
