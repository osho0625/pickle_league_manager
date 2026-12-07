import { describe, expect, it } from 'vitest';
import { MatchTableEditService } from '@/application/admin/match-table-edit-service';
import { UndoRegistry } from '@/application/admin/undo/undo-registry';
import type { EventSnapshot } from '@/domain/event/event-snapshot';
import type { SlotRef } from '@/domain/match-table/slot-ref';
import { EventId } from '@/domain/names/event-id';
import { createAdminStack, loginForTest, type AdminIntegrationStack } from '../../support/admin-integration';
import { ref, name } from '../../support/domain-builders';
import { createIntegrationContext, seedEvent } from '../../support/integration-fixture';
import { TeamId } from '@/domain/team/team-id';
const TEAM = TeamId.create('integration-test');

/**
 * 枠の編集サービスを、試験用 Supabase の実RPCで確かめる（`npm run test:integration` でのみ実行）。
 * 事前条件: 試験用DBにマイグレーション6本が適用済みで、試験用PINが登録済み（testing/test-db-pin-registration.md）。
 * 試験データ: SEEDED_MATCHES（3ラウンド×2コート。ラウンド2コートBの位置3がOPEN。小林は試合表に登場しない休憩者）。
 */
const context = createIntegrationContext();
const PIN = context.environment.adminPin;
const T0 = new Date('2026-12-03T10:00:00.000Z');

/** 変更なしの編集結果（7項目）。 */
const NO_CHANGE_OUTCOME = {
  warnings: [],
  undoAvailable: false,
  openedSlotCount: 0,
  renamedSlotCount: 0,
  rosterAdded: false,
  rosterRemoved: false,
  absenceRecorded: false,
};

interface Scene {
  readonly stack: AdminIntegrationStack;
  readonly service: MatchTableEditService;
  readonly undo: UndoRegistry;
  readonly eventId: EventId;
}

async function prepare(): Promise<Scene> {
  const stack = createAdminStack(context);
  await loginForTest(stack, PIN);
  const eventId = EventId.of(await seedEvent(context, '統合試験 枠編集', true));
  const undo = new UndoRegistry();
  return { stack, service: new MatchTableEditService(stack.gateway, stack.executor, undo, stack.logger, () => T0), undo, eventId };
}

async function snapshotOf(scene: Scene): Promise<EventSnapshot> {
  const snapshot = await scene.stack.repository.loadById(TEAM, scene.eventId);
  if (snapshot === null) {
    throw new Error('試験用イベントを読み取れませんでした');
  }
  return snapshot;
}

/** DBに保存されている枠の名前（OPENは null）。 */
async function savedName(scene: Scene, slotRef: SlotRef): Promise<string | null> {
  return (await snapshotOf(scene)).matchTable?.slotAt(slotRef).name()?.value ?? null;
}

describe('MatchTableEditService.renameSlot（試験用Supabase）', () => {
  it('renameSlot_rosterMember_savesWithoutWarnings', async () => {
    const scene = await prepare();
    const outcome = await scene.service.renameSlot(await snapshotOf(scene), ref(3, 'A', 0), '小林');
    expect(outcome).toEqual({ ...NO_CHANGE_OUTCOME, undoAvailable: true, renamedSlotCount: 1 });
    expect(await savedName(scene, ref(3, 'A', 0))).toBe('小林');
    expect(scene.undo.pending(T0)).toEqual({ label: '名前の変更', remainingMs: 5_000 });
  }, 60_000);

  it('renameSlot_nameNotInRoster_savesWithNotInRosterWarning', async () => {
    const scene = await prepare();
    const outcome = await scene.service.renameSlot(await snapshotOf(scene), ref(3, 'A', 0), '新人');
    expect(outcome.warnings).toEqual(['NOT_IN_ROSTER']);
    expect(await savedName(scene, ref(3, 'A', 0))).toBe('新人');
  }, 60_000);

  it('renameSlot_nameAlreadyInRound_savesWithDuplicateWarning', async () => {
    const scene = await prepare();
    const outcome = await scene.service.renameSlot(await snapshotOf(scene), ref(1, 'A', 0), '田中');
    expect(outcome.warnings).toEqual(['DUPLICATE_IN_ROUND']);
    expect(await savedName(scene, ref(1, 'A', 0))).toBe('田中');
  }, 60_000);

  it('renameSlot_openSlot_fillsItWithName', async () => {
    const scene = await prepare();
    await scene.service.renameSlot(await snapshotOf(scene), ref(2, 'B', 3), '小林');
    expect(await savedName(scene, ref(2, 'B', 3))).toBe('小林');
  }, 60_000);

  it('renameSlot_fullWidthInput_isSavedNormalized', async () => {
    const scene = await prepare();
    await scene.service.renameSlot(await snapshotOf(scene), ref(3, 'A', 0), ' Ｔａｒｏ　Ｙａｍａ ');
    expect(await savedName(scene, ref(3, 'A', 0))).toBe('Taro Yama');
  }, 60_000);

  it('renameSlot_invalidName_isRejectedBeforeSavingAndKeepsName', async () => {
    const scene = await prepare();
    await expect(scene.service.renameSlot(await snapshotOf(scene), ref(3, 'A', 0), 'open')).rejects.toMatchObject({ kind: 'Validation' });
    expect(await savedName(scene, ref(3, 'A', 0))).toBe('山田');
  }, 60_000);
});

describe('MatchTableEditService.openSlot（試験用Supabase）', () => {
  it('openSlot_namedSlot_opensAndRegistersFiveSecondUndo', async () => {
    const scene = await prepare();
    const outcome = await scene.service.openSlot(await snapshotOf(scene), ref(3, 'A', 0));
    expect(outcome).toEqual({ ...NO_CHANGE_OUTCOME, undoAvailable: true, openedSlotCount: 1 });
    expect(await savedName(scene, ref(3, 'A', 0))).toBeNull();
    expect(scene.undo.pending(T0)).toEqual({ label: '枠のOPEN化', remainingMs: 5_000 });
  }, 60_000);

  it('openSlot_thenUndoWithinFiveSeconds_restoresOriginalName', async () => {
    const scene = await prepare();
    await scene.service.openSlot(await snapshotOf(scene), ref(3, 'A', 0));
    expect(await scene.undo.undoLast(new Date(T0.getTime() + 4_999))).toBe('Undone');
    expect(await savedName(scene, ref(3, 'A', 0))).toBe('山田');
  }, 60_000);

  it('openSlot_thenUndoAfterFiveSeconds_isExpiredAndKeepsSlotOpen', async () => {
    const scene = await prepare();
    await scene.service.openSlot(await snapshotOf(scene), ref(3, 'A', 0));
    expect(await scene.undo.undoLast(new Date(T0.getTime() + 5_000))).toBe('Expired');
    expect(await savedName(scene, ref(3, 'A', 0))).toBeNull();
  }, 60_000);

  it('openSlot_alreadyOpenSlot_changesNothingAndRegistersNoUndo', async () => {
    const scene = await prepare();
    const outcome = await scene.service.openSlot(await snapshotOf(scene), ref(2, 'B', 3));
    expect(outcome).toEqual(NO_CHANGE_OUTCOME);
    expect(scene.undo.pending(T0)).toBeNull();
  }, 60_000);
});

describe('MatchTableEditService.openSlot の伝播（試験用Supabase）', () => {
  it('openSlot_fromRound2_opensSameNameInRound2AndLaterOnlyAndRecordsAbsence', async () => {
    const scene = await prepare();
    const outcome = await scene.service.openSlot(await snapshotOf(scene), ref(2, 'A', 0));
    expect(outcome).toEqual({ ...NO_CHANGE_OUTCOME, undoAvailable: true, openedSlotCount: 2 });
    expect(await savedName(scene, ref(1, 'A', 0))).toBe('山田');
    expect(await savedName(scene, ref(2, 'A', 0))).toBeNull();
    expect(await savedName(scene, ref(3, 'A', 0))).toBeNull();
    const after = await snapshotOf(scene);
    expect(after.event.roster.absentFromRoundOf(name('山田'))?.value).toBe(2);
    expect(scene.service.restPlayersOf(after, ref(3, 'A', 0).round).map((player) => player.value)).not.toContain('山田');
  }, 60_000);

  it('openSlot_thenUndo_restoresAllOpenedSlotsAndAbsentRecord', async () => {
    const scene = await prepare();
    await scene.service.openSlot(await snapshotOf(scene), ref(2, 'A', 0));
    expect(await scene.undo.undoLast(new Date(T0.getTime() + 4_999))).toBe('Undone');
    expect(await savedName(scene, ref(2, 'A', 0))).toBe('山田');
    expect(await savedName(scene, ref(3, 'A', 0))).toBe('山田');
    expect((await snapshotOf(scene)).event.roster.absentFromRoundOf(name('山田'))).toBeNull();
  }, 60_000);

  it('openSlot_thenUndoWhenOneSlotWasFilled_callsOnUndoSkippedOnceWithCount', async () => {
    const scene = await prepare();
    const skipped: number[] = [];
    await scene.service.openSlot(await snapshotOf(scene), ref(2, 'A', 0), (count) => skipped.push(count));
    // 名前変更サービスは取り消しを登録して OPEN 化の取り消しを置き換えるため、他の操作をゲートウェイで直接行う。
    await scene.stack.executor.run((token) => scene.stack.gateway.renameMember(token, scene.eventId, ref(3, 'A', 0), name('小林'), 'SLOT'));
    expect(await scene.undo.undoLast(new Date(T0.getTime() + 1_000))).toBe('Undone');
    expect(skipped).toEqual([1]);
    expect(await savedName(scene, ref(2, 'A', 0))).toBe('山田');
    expect(await savedName(scene, ref(3, 'A', 0))).toBe('小林');
  }, 60_000);

  it('openSlot_whenAnotherTerminalOpenedFirst_returnsNoChangeAndRegistersNoUndo', async () => {
    const scene = await prepare();
    const stale = await snapshotOf(scene);
    await scene.stack.executor.run((pin) => scene.stack.gateway.openSlotFromRound(pin, scene.eventId, ref(2, 'A', 0)));
    const outcome = await scene.service.openSlot(stale, ref(2, 'A', 0));
    expect(outcome).toEqual(NO_CHANGE_OUTCOME);
    expect(scene.undo.pending(T0)).toBeNull();
  }, 60_000);

  it('renameSlot_toAbsentPlayerName_savesWithAbsentPlayerWarningOnlyForThatSlot', async () => {
    const scene = await prepare();
    await scene.service.openSlot(await snapshotOf(scene), ref(2, 'A', 0));
    const outcome = await scene.service.renameSlot(await snapshotOf(scene), ref(2, 'A', 0), '山田');
    expect(outcome.warnings).toEqual(['ABSENT_PLAYER']);
    expect(await savedName(scene, ref(2, 'A', 0))).toBe('山田');
    expect(await savedName(scene, ref(3, 'A', 0))).toBeNull();
  }, 60_000);
});
describe('MatchTableEditService.assignRestPlayer（試験用Supabase）', () => {
  it('assignRestPlayer_restPlayerToOpenSlot_savesName', async () => {
    const scene = await prepare();
    const snapshot = await snapshotOf(scene);
    expect(scene.service.restPlayersOf(snapshot, ref(2, 'B', 3).round).map((player) => player.value)).toEqual(['中村', '小林']);
    await scene.service.assignRestPlayer(snapshot, ref(2, 'B', 3), name('小林'));
    expect(await savedName(scene, ref(2, 'B', 3))).toBe('小林');
  }, 60_000);

  it('assignRestPlayer_whenAnotherOperatorFilledSlotFirst_throwsConflictSlotNotOpen', async () => {
    const scene = await prepare();
    const stale = await snapshotOf(scene);
    await scene.service.assignRestPlayer(stale, ref(2, 'B', 3), name('小林'));
    await expect(scene.service.assignRestPlayer(stale, ref(2, 'B', 3), name('中村'))).rejects.toMatchObject({
      kind: 'Conflict',
      code: 'SLOT_NOT_OPEN',
    });
    expect(await savedName(scene, ref(2, 'B', 3))).toBe('小林');
  }, 60_000);

  it('assignRestPlayer_whenPlayerStartedPlayingAfterSnapshot_throwsConflictNotRestPlayer', async () => {
    const scene = await prepare();
    const stale = await snapshotOf(scene);
    await scene.service.renameSlot(stale, ref(2, 'A', 0), '中村');
    await expect(scene.service.assignRestPlayer(stale, ref(2, 'B', 3), name('中村'))).rejects.toMatchObject({
      kind: 'Conflict',
      code: 'NOT_REST_PLAYER',
    });
    expect(await savedName(scene, ref(2, 'B', 3))).toBeNull();
  }, 60_000);

  it('assignRestPlayer_whenNotLoggedIn_throwsNotLoggedInAndKeepsSlotOpen', async () => {
    const scene = await prepare();
    scene.stack.session.logout();
    await expect(scene.service.assignRestPlayer(await snapshotOf(scene), ref(2, 'B', 3), name('小林'))).rejects.toMatchObject({
      kind: 'NotLoggedIn',
    });
    expect(await savedName(scene, ref(2, 'B', 3))).toBeNull();
  }, 60_000);
});

describe('MatchTableEditService.renameSlot の範囲指定（試験用Supabase）', () => {
  it('renameSlot_fromRound2_renamesRound2AndLaterRecordsAbsenceAndAddsNewName', async () => {
    const scene = await prepare();
    const outcome = await scene.service.renameSlot(await snapshotOf(scene), ref(2, 'A', 0), '新人', 'FROM_ROUND');
    expect(outcome).toEqual({ ...NO_CHANGE_OUTCOME, warnings: ['NOT_IN_ROSTER'], undoAvailable: true, renamedSlotCount: 2, rosterAdded: true, absenceRecorded: true });
    expect(await savedName(scene, ref(1, 'A', 0))).toBe('山田');
    expect(await savedName(scene, ref(2, 'A', 0))).toBe('新人');
    expect(await savedName(scene, ref(3, 'A', 0))).toBe('新人');
    const roster = (await snapshotOf(scene)).event.roster;
    expect(roster.absentFromRoundOf(name('山田'))?.value).toBe(2);
    expect(roster.contains(name('新人'))).toBe(true);
  }, 60_000);

  it('renameSlot_all_renamesEverySlotAndRemovesOldNameFromRoster', async () => {
    const scene = await prepare();
    const outcome = await scene.service.renameSlot(await snapshotOf(scene), ref(2, 'A', 0), '小林', 'ALL');
    expect(outcome).toMatchObject({ undoAvailable: true, renamedSlotCount: 3, rosterAdded: false, rosterRemoved: true, absenceRecorded: false });
    expect(await savedName(scene, ref(1, 'A', 0))).toBe('小林');
    expect((await snapshotOf(scene)).event.roster.contains(name('山田'))).toBe(false);
  }, 60_000);

  it('renameSlot_allThenUndo_restoresSlotsAndOldNameAtOriginalRosterPosition', async () => {
    const scene = await prepare();
    const before = (await snapshotOf(scene)).event.roster.allNames().map((player) => player.value);
    await scene.service.renameSlot(await snapshotOf(scene), ref(2, 'A', 0), '小林', 'ALL');
    expect(await scene.undo.undoLast(new Date(T0.getTime() + 4_999))).toBe('Undone');
    expect(await savedName(scene, ref(3, 'A', 0))).toBe('山田');
    expect((await snapshotOf(scene)).event.roster.allNames().map((player) => player.value)).toEqual(before);
  }, 60_000);

  it('renameSlot_fromRoundThenUndoWhenOneSlotWasChanged_callsOnUndoSkippedOnce', async () => {
    const scene = await prepare();
    const skipped: number[] = [];
    await scene.service.renameSlot(await snapshotOf(scene), ref(2, 'A', 0), '新人', 'FROM_ROUND', (count) => skipped.push(count));
    await scene.stack.executor.run((token) => scene.stack.gateway.renameMember(token, scene.eventId, ref(3, 'A', 0), name('小林'), 'SLOT'));
    expect(await scene.undo.undoLast(new Date(T0.getTime() + 1_000))).toBe('Undone');
    expect(skipped).toEqual([1]);
    expect(await savedName(scene, ref(2, 'A', 0))).toBe('山田');
    expect(await savedName(scene, ref(3, 'A', 0))).toBe('小林');
  }, 60_000);

  it('renameSlot_fromRoundToNameAlreadyThere_isRejectedByServiceAndSavesNothing', async () => {
    const scene = await prepare();
    await expect(scene.service.renameSlot(await snapshotOf(scene), ref(2, 'A', 0), '田中', 'FROM_ROUND')).rejects.toMatchObject({
      kind: 'Conflict',
      code: 'NAME_ALREADY_IN_ROUND',
    });
    expect(await savedName(scene, ref(2, 'A', 0))).toBe('山田');
  }, 60_000);

  it('renameSlot_whenAnotherTerminalAddedTheNameAfterSnapshot_isRejectedByDatabaseWithConflictDetail', async () => {
    const scene = await prepare();
    const stale = await snapshotOf(scene);
    await scene.stack.executor.run((token) => scene.stack.gateway.renameMember(token, scene.eventId, ref(3, 'B', 0), name('小林'), 'SLOT'));
    await expect(scene.service.renameSlot(stale, ref(2, 'A', 0), '小林', 'FROM_ROUND')).rejects.toMatchObject({
      kind: 'Conflict',
      code: 'NAME_ALREADY_IN_ROUND',
      conflict: { name: '小林', rounds: [3] },
    });
    expect(scene.undo.pending(T0)).toBeNull();
  }, 60_000);
});
