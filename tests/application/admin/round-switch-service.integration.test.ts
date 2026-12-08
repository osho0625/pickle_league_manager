import { describe, expect, it } from 'vitest';
import { RoundSwitchService } from '@/application/admin/round-switch-service';
import { UndoRegistry } from '@/application/admin/undo/undo-registry';
import type { EventSnapshot } from '@/domain/event/event-snapshot';
import { EventId } from '@/domain/names/event-id';
import { createAdminStack, loginForTest, type AdminIntegrationStack } from '../../support/admin-integration';
import { createIntegrationContext, seedEvent } from '../../support/integration-fixture';
import { TeamId } from '@/domain/team/team-id';
const TEAM = TeamId.create('integration-test');

/**
 * ラウンド切替サービスを、試験用 Supabase の実RPCで確かめる（`npm run test:integration` でのみ実行）。
 * 事前条件: 試験用DBにマイグレーション6本が適用済みで、試験用PINが登録済み（testing/test-db-pin-registration.md）。
 * 試験データ: 3ラウンドの試合表・現在ラウンド2。
 */
const context = createIntegrationContext();
const PIN = context.environment.adminPin;
const T0 = new Date('2026-12-03T10:00:00.000Z');

interface Scene {
  readonly stack: AdminIntegrationStack;
  readonly service: RoundSwitchService;
  readonly undo: UndoRegistry;
  readonly eventId: EventId;
}

async function prepare(): Promise<Scene> {
  const stack = createAdminStack(context);
  await loginForTest(stack, PIN);
  const eventId = EventId.of(await seedEvent(context, '統合試験 ラウンド切替', true));
  const undo = new UndoRegistry();
  return { stack, service: new RoundSwitchService(stack.gateway, stack.executor, undo, stack.logger, () => T0), undo, eventId };
}

async function snapshotOf(scene: Scene): Promise<EventSnapshot> {
  const snapshot = await scene.stack.repository.loadById(TEAM, scene.eventId);
  if (snapshot === null) {
    throw new Error('試験用イベントを読み取れませんでした');
  }
  return snapshot;
}

async function savedRound(scene: Scene): Promise<number> {
  return (await snapshotOf(scene)).event.currentRound.toInt();
}

describe('RoundSwitchService（試験用Supabase）', () => {
  it('next_fromRoundTwo_movesToRoundThreeAndRegistersFiveSecondUndo', async () => {
    const scene = await prepare();
    expect(await scene.service.next(await snapshotOf(scene))).toEqual({ changed: true });
    expect(await savedRound(scene)).toBe(3);
    expect(scene.undo.pending(T0)).toEqual({ label: 'ラウンド切替', remainingMs: 5_000 });
  }, 60_000);

  it('next_thenUndoWithinFiveSeconds_returnsToRoundTwo', async () => {
    const scene = await prepare();
    await scene.service.next(await snapshotOf(scene));
    expect(await scene.undo.undoLast(new Date(T0.getTime() + 4_999))).toBe('Undone');
    expect(await savedRound(scene)).toBe(2);
  }, 60_000);

  it('next_thenUndoAfterFiveSeconds_isExpiredAndKeepsNewRound', async () => {
    const scene = await prepare();
    await scene.service.next(await snapshotOf(scene));
    expect(await scene.undo.undoLast(new Date(T0.getTime() + 5_000))).toBe('Expired');
    expect(await savedRound(scene)).toBe(3);
  }, 60_000);

  it('previous_fromRoundTwo_movesToRoundOne', async () => {
    const scene = await prepare();
    await scene.service.previous(await snapshotOf(scene));
    expect(await savedRound(scene)).toBe(1);
  }, 60_000);

  it('previous_fromRoundOne_movesToNotStarted', async () => {
    const scene = await prepare();
    await scene.service.jumpTo(await snapshotOf(scene), 1);
    await scene.service.previous(await snapshotOf(scene));
    expect(await savedRound(scene)).toBe(0);
  }, 60_000);

  it('jumpTo_toNotStartedAndToLastRound_savesEachValue', async () => {
    const scene = await prepare();
    await scene.service.jumpTo(await snapshotOf(scene), 0);
    expect(await savedRound(scene)).toBe(0);
    await scene.service.jumpTo(await snapshotOf(scene), 3);
    expect(await savedRound(scene)).toBe(3);
  }, 60_000);

  it('jumpTo_sameAsCurrent_changesNothingAndRegistersNoUndo', async () => {
    const scene = await prepare();
    expect(await scene.service.jumpTo(await snapshotOf(scene), 2)).toEqual({ changed: false });
    expect(scene.undo.pending(T0)).toBeNull();
  }, 60_000);

  it('next_atLastRound_throwsConflictAndKeepsRound', async () => {
    const scene = await prepare();
    await scene.service.jumpTo(await snapshotOf(scene), 3);
    await expect(scene.service.next(await snapshotOf(scene))).rejects.toMatchObject({ kind: 'Conflict', code: 'ROUND_OUT_OF_RANGE' });
    expect(await savedRound(scene)).toBe(3);
  }, 60_000);

  it('jumpTo_whenTableShrankAfterSnapshot_throwsConflictFromServerAndKeepsRound', async () => {
    const scene = await prepare();
    const stale = await snapshotOf(scene);
    await context.seeder.replaceMatchTable(scene.eventId.value, [{ round: 1, court: 'A', slots: ['山田', '佐藤', '鈴木', '高橋'] }]);
    await expect(scene.service.jumpTo(stale, 3)).rejects.toMatchObject({ kind: 'Conflict', code: 'ROUND_OUT_OF_RANGE' });
    expect(await savedRound(scene)).toBe(0);
  }, 60_000);

  it('next_whenNotLoggedIn_throwsNotLoggedInAndKeepsRound', async () => {
    const scene = await prepare();
    scene.stack.session.logout();
    await expect(scene.service.next(await snapshotOf(scene))).rejects.toMatchObject({ kind: 'NotLoggedIn' });
    expect(await savedRound(scene)).toBe(2);
  }, 60_000);
});
