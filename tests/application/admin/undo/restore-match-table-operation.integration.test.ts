import { describe, expect, it } from 'vitest';
import { RestoreMatchTableOperation } from '@/application/admin/undo/restore-match-table-operation';
import { UndoRegistry } from '@/application/admin/undo/undo-registry';
import { EventId } from '@/domain/names/event-id';
import { CurrentRound } from '@/domain/schedule/current-round';
import { AdminRpcPayloadSerializer } from '@/infrastructure/admin/admin-rpc-payload-serializer';
import { createAdminStack, loginForTest } from '../../../support/admin-integration';
import { buildMatchTable, SAMPLE_SPECS } from '../../../support/domain-builders';
import { createIntegrationContext, seedEvent } from '../../../support/integration-fixture';

/**
 * 取込上書きの取り消し（上書き前の試合表の復元）を、試験用 Supabase の実RPCで確かめる（`npm run test:integration` でのみ実行）。
 * 事前条件: 試験用DBにマイグレーション6本が適用済みで、試験用PINが登録済み（testing/test-db-pin-registration.md）。
 */
const context = createIntegrationContext();
const PIN = context.environment.adminPin;
const T0 = new Date('2026-12-02T10:00:00.000Z');
const serializer = new AdminRpcPayloadSerializer();

async function prepare() {
  const stack = createAdminStack(context);
  await loginForTest(stack, PIN);
  const id = await seedEvent(context, '統合試験 取込取り消し', true);
  return { stack, eventId: EventId.of(id) };
}

describe('RestoreMatchTableOperation.undo（試験用Supabase）', () => {
  it('undo_afterOverwritingTable_restoresPreviousTableExactly', async () => {
    const { stack, eventId } = await prepare();
    const previous = (await stack.repository.loadById(eventId))!.matchTable!;
    const overwritten = buildMatchTable([[1, 'A', ['新1', '新2'], ['新3', '新4']]], eventId);
    await stack.executor.run((pin) => stack.gateway.replaceMatchTable(pin, eventId, overwritten));
    expect((await stack.repository.loadById(eventId))!.matchTable!.roundCount()).toBe(1);
    await new RestoreMatchTableOperation(stack.executor, stack.gateway, eventId, previous).undo();
    const restored = (await stack.repository.loadById(eventId))!.matchTable!;
    expect(serializer.matches(restored)).toEqual(serializer.matches(previous));
    expect(restored.roundCount()).toBe(3);
  }, 60_000);

  it('undo_whenOverwriteResetCurrentRound_restoresTableAndLeavesRoundNotStarted', async () => {
    const { stack, eventId } = await prepare();
    const previous = buildMatchTable(SAMPLE_SPECS, eventId);
    const outcome = await stack.executor.run((pin) =>
      stack.gateway.replaceMatchTable(pin, eventId, buildMatchTable([[1, 'A', ['新1', '新2'], ['新3', '新4']]], eventId)),
    );
    expect(outcome.currentRoundReset).toBe(true);
    await new RestoreMatchTableOperation(stack.executor, stack.gateway, eventId, previous).undo();
    const snapshot = (await stack.repository.loadById(eventId))!;
    expect(snapshot.matchTable!.roundCount()).toBe(3);
    expect(snapshot.event.currentRound.isNotStarted()).toBe(true);
    await stack.executor.run((pin) => stack.gateway.setCurrentRound(pin, eventId, CurrentRound.of(2, 3)));
  }, 60_000);

  it('undo_calledTwice_isIdempotent', async () => {
    const { stack, eventId } = await prepare();
    const previous = buildMatchTable(SAMPLE_SPECS, eventId);
    const operation = new RestoreMatchTableOperation(stack.executor, stack.gateway, eventId, previous);
    await operation.undo();
    await operation.undo();
    expect(serializer.matches((await stack.repository.loadById(eventId))!.matchTable!)).toEqual(serializer.matches(previous));
  }, 60_000);

  it('undoLast_throughRegistry_restoresWithinTenSecondsAndExpiresAfter', async () => {
    const { stack, eventId } = await prepare();
    const previous = (await stack.repository.loadById(eventId))!.matchTable!;
    await stack.executor.run((pin) =>
      stack.gateway.replaceMatchTable(pin, eventId, buildMatchTable([[1, 'A', ['新1', '新2'], ['新3', '新4']]], eventId)),
    );
    const registry = new UndoRegistry();
    registry.register(new RestoreMatchTableOperation(stack.executor, stack.gateway, eventId, previous), T0);
    expect(await registry.undoLast(new Date(T0.getTime() + 9_999))).toBe('Undone');
    expect((await stack.repository.loadById(eventId))!.matchTable!.roundCount()).toBe(3);
    registry.register(new RestoreMatchTableOperation(stack.executor, stack.gateway, eventId, previous), T0);
    expect(await registry.undoLast(new Date(T0.getTime() + 10_000))).toBe('Expired');
  }, 60_000);
});
