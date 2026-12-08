import { describe, expect, it } from 'vitest';
import { RestoreRoundOperation } from '@/application/admin/undo/restore-round-operation';
import { UndoRegistry } from '@/application/admin/undo/undo-registry';
import { EventId } from '@/domain/names/event-id';
import { CurrentRound } from '@/domain/schedule/current-round';
import { createAdminStack, loginForTest } from '../../../support/admin-integration';
import { createIntegrationContext, seedEvent } from '../../../support/integration-fixture';
import { TeamId } from '@/domain/team/team-id';
const TEAM = TeamId.create('integration-test');

/**
 * ラウンド切替の取り消しを、試験用 Supabase の実RPCで確かめる（`npm run test:integration` でのみ実行）。
 * 事前条件: 試験用DBにマイグレーション6本が適用済みで、試験用PINが登録済み（testing/test-db-pin-registration.md）。
 */
const context = createIntegrationContext();
const PIN = context.environment.adminPin;
const T0 = new Date('2026-12-02T10:00:00.000Z');

async function prepare() {
  const stack = createAdminStack(context);
  await loginForTest(stack, PIN);
  const eventId = EventId.of(await seedEvent(context, '統合試験 ラウンド取り消し', true));
  return { stack, eventId };
}

describe('RestoreRoundOperation.undo（試験用Supabase）', () => {
  it('undo_afterSwitchingRound_restoresPreviousRound', async () => {
    const { stack, eventId } = await prepare();
    expect((await stack.repository.loadById(TEAM, eventId))!.event.currentRound.toInt()).toBe(2);
    await stack.executor.run((pin) => stack.gateway.setCurrentRound(pin, eventId, CurrentRound.of(3, 3)));
    await new RestoreRoundOperation(stack.executor, stack.gateway, eventId, CurrentRound.of(2, 3)).undo();
    expect((await stack.repository.loadById(TEAM, eventId))!.event.currentRound.toInt()).toBe(2);
  }, 60_000);

  it('undo_toNotStarted_restoresZero', async () => {
    const { stack, eventId } = await prepare();
    await new RestoreRoundOperation(stack.executor, stack.gateway, eventId, CurrentRound.NOT_STARTED).undo();
    expect((await stack.repository.loadById(TEAM, eventId))!.event.currentRound.isNotStarted()).toBe(true);
  }, 60_000);

  it('undo_calledTwice_isIdempotent', async () => {
    const { stack, eventId } = await prepare();
    const operation = new RestoreRoundOperation(stack.executor, stack.gateway, eventId, CurrentRound.of(1, 3));
    await operation.undo();
    await operation.undo();
    expect((await stack.repository.loadById(TEAM, eventId))!.event.currentRound.toInt()).toBe(1);
  }, 60_000);

  it('undoLast_throughRegistry_restoresAndDiscards', async () => {
    const { stack, eventId } = await prepare();
    const registry = new UndoRegistry();
    await stack.executor.run((pin) => stack.gateway.setCurrentRound(pin, eventId, CurrentRound.of(3, 3)));
    registry.register(new RestoreRoundOperation(stack.executor, stack.gateway, eventId, CurrentRound.of(2, 3)), T0);
    expect(await registry.undoLast(new Date(T0.getTime() + 4_999))).toBe('Undone');
    expect((await stack.repository.loadById(TEAM, eventId))!.event.currentRound.toInt()).toBe(2);
    expect(await registry.undoLast(new Date(T0.getTime() + 5_000))).toBe('Nothing');
  }, 60_000);

  it('undo_whenRoundNoLongerExists_throwsConflictAndKeepsRegistryOperation', async () => {
    const { stack, eventId } = await prepare();
    const registry = new UndoRegistry();
    registry.register(new RestoreRoundOperation(stack.executor, stack.gateway, eventId, CurrentRound.of(9, 9)), T0);
    await expect(registry.undoLast(new Date(T0.getTime() + 1_000))).rejects.toMatchObject({ kind: 'Conflict', code: 'ROUND_OUT_OF_RANGE' });
    expect(registry.pending(new Date(T0.getTime() + 1_000))?.label).toBe('ラウンド切替');
  }, 60_000);
});
