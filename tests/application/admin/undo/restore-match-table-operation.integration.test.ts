import { describe, expect, it } from 'vitest';
import type { Roster } from '@/domain/event/roster';
import { RestoreMatchTableOperation } from '@/application/admin/undo/restore-match-table-operation';
import { UndoRegistry } from '@/application/admin/undo/undo-registry';
import { EventId } from '@/domain/names/event-id';
import { PlayerName } from '@/domain/names/player-name';
import { CurrentRound } from '@/domain/schedule/current-round';
import { AdminRpcPayloadSerializer } from '@/infrastructure/admin/admin-rpc-payload-serializer';
import { createAdminStack, loginForTest } from '../../../support/admin-integration';
import { buildMatchTable, ref, SAMPLE_SPECS } from '../../../support/domain-builders';
import { createIntegrationContext, seedEvent } from '../../../support/integration-fixture';
import { TeamId } from '@/domain/team/team-id';
const TEAM = TeamId.create('integration-test');

/**
 * 取込上書きの取り消し（上書き前の試合表と名簿・欠席者の復元）を、ローカル Supabase の実RPCで確かめる（`npm run test:integration` でのみ実行）。
 * 事前条件: ローカルDBにマイグレーション8本が適用済みで、試験用PINが登録済み（docs/operations-checklist.md・dev-environment.md 10章）。
 */
const context = createIntegrationContext();
const PIN = context.environment.adminPin;
const T0 = new Date('2026-12-02T10:00:00.000Z');
const serializer = new AdminRpcPayloadSerializer();
const rosterNames = (roster: Roster): string[] => roster.members.map((member) => member.value);

async function prepare() {
  const stack = createAdminStack(context);
  await loginForTest(stack, PIN);
  const id = await seedEvent(context, '統合試験 取込取り消し', true);
  return { stack, eventId: EventId.of(id) };
}

describe('RestoreMatchTableOperation.undo（試験用Supabase）', () => {
  it('undo_afterOverwritingTable_restoresPreviousTableAndRosterExactly', async () => {
    const { stack, eventId } = await prepare();
    const before = (await stack.repository.loadById(TEAM, eventId))!;
    const previous = before.matchTable!;
    const previousRoster = before.event.roster;
    const overwritten = buildMatchTable([[1, 'A', ['新1', '新2'], ['新3', '新4']]], eventId);
    await stack.executor.run((pin) => stack.gateway.importMatchTable(pin, eventId, overwritten, null));
    const overwrittenSnapshot = (await stack.repository.loadById(TEAM, eventId))!;
    expect(overwrittenSnapshot.matchTable!.roundCount()).toBe(1);
    expect(rosterNames(overwrittenSnapshot.event.roster)).toEqual(['新1', '新2', '新3', '新4']);
    await new RestoreMatchTableOperation(stack.executor, stack.gateway, eventId, previous, previousRoster).undo();
    const restored = (await stack.repository.loadById(TEAM, eventId))!;
    expect(serializer.matches(restored.matchTable!)).toEqual(serializer.matches(previous));
    expect(restored.matchTable!.roundCount()).toBe(3);
    expect(rosterNames(restored.event.roster)).toEqual(rosterNames(previousRoster));
  }, 60_000);

  it('undo_afterOpeningSlotsBeforeOverwrite_restoresAbsentRecordsToo', async () => {
    const { stack, eventId } = await prepare();
    const origin = ref(2, 'A', 0);
    await stack.executor.run((pin) => stack.gateway.openSlotFromRound(pin, eventId, origin));
    const before = (await stack.repository.loadById(TEAM, eventId))!;
    const previousRoster = before.event.roster;
    expect(previousRoster.absentFromRoundOf(PlayerName.of('山田'))?.value).toBe(2);
    await stack.executor.run((pin) =>
      stack.gateway.importMatchTable(pin, eventId, buildMatchTable([[1, 'A', ['新1', '新2'], ['新3', '新4']]], eventId), null),
    );
    expect((await stack.repository.loadById(TEAM, eventId))!.event.roster.absent).toHaveLength(0);
    await new RestoreMatchTableOperation(stack.executor, stack.gateway, eventId, before.matchTable!, previousRoster).undo();
    const restored = (await stack.repository.loadById(TEAM, eventId))!;
    expect(restored.event.roster.absentFromRoundOf(PlayerName.of('山田'))?.value).toBe(2);
    expect(serializer.matches(restored.matchTable!)).toEqual(serializer.matches(before.matchTable!));
  }, 60_000);

  it('undo_whenOverwriteResetCurrentRound_restoresTableAndLeavesRoundNotStarted', async () => {
    const { stack, eventId } = await prepare();
    const previous = buildMatchTable(SAMPLE_SPECS, eventId);
    const previousRoster = (await stack.repository.loadById(TEAM, eventId))!.event.roster;
    const outcome = await stack.executor.run((pin) =>
      stack.gateway.importMatchTable(pin, eventId, buildMatchTable([[1, 'A', ['新1', '新2'], ['新3', '新4']]], eventId), null),
    );
    expect(outcome.currentRoundReset).toBe(true);
    await new RestoreMatchTableOperation(stack.executor, stack.gateway, eventId, previous, previousRoster).undo();
    const snapshot = (await stack.repository.loadById(TEAM, eventId))!;
    expect(snapshot.matchTable!.roundCount()).toBe(3);
    expect(snapshot.event.currentRound.isNotStarted()).toBe(true);
    await stack.executor.run((pin) => stack.gateway.setCurrentRound(pin, eventId, CurrentRound.of(2, 3)));
  }, 60_000);

  it('undo_calledTwice_isIdempotent', async () => {
    const { stack, eventId } = await prepare();
    const previous = buildMatchTable(SAMPLE_SPECS, eventId);
    const previousRoster = (await stack.repository.loadById(TEAM, eventId))!.event.roster;
    const operation = new RestoreMatchTableOperation(stack.executor, stack.gateway, eventId, previous, previousRoster);
    await operation.undo();
    await operation.undo();
    expect(serializer.matches((await stack.repository.loadById(TEAM, eventId))!.matchTable!)).toEqual(serializer.matches(previous));
  }, 60_000);

  it('undoLast_throughRegistry_restoresWithinTenSecondsAndExpiresAfter', async () => {
    const { stack, eventId } = await prepare();
    const before = (await stack.repository.loadById(TEAM, eventId))!;
    const previous = before.matchTable!;
    const previousRoster = before.event.roster;
    await stack.executor.run((pin) =>
      stack.gateway.importMatchTable(pin, eventId, buildMatchTable([[1, 'A', ['新1', '新2'], ['新3', '新4']]], eventId), null),
    );
    const registry = new UndoRegistry();
    registry.register(new RestoreMatchTableOperation(stack.executor, stack.gateway, eventId, previous, previousRoster), T0);
    expect(await registry.undoLast(new Date(T0.getTime() + 9_999))).toBe('Undone');
    expect((await stack.repository.loadById(TEAM, eventId))!.matchTable!.roundCount()).toBe(3);
    registry.register(new RestoreMatchTableOperation(stack.executor, stack.gateway, eventId, previous, previousRoster), T0);
    expect(await registry.undoLast(new Date(T0.getTime() + 10_000))).toBe('Expired');
  }, 60_000);
});
