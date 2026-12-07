import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MatchTableImportService } from '@/application/admin/match-table-import-service';
import { EventSnapshot } from '@/domain/event/event-snapshot';
import { MatchTableImportValidator } from '@/domain/match-table-import/match-table-import-validator';
import type { MatchTable } from '@/domain/match-table/match-table';
import { EventId } from '@/domain/names/event-id';
import { ImportHeaderResolver } from '@/infrastructure/admin/import-header-resolver';
import { ImportTextDecoder } from '@/infrastructure/admin/import-text-decoder';
import { DEFAULT_MAX_IMPORT_BYTES, SheetJsMatchTableFileParser, type SheetJsModule } from '@/infrastructure/admin/sheetjs-match-table-file-parser';
import { UndoRegistry } from '@/application/admin/undo/undo-registry';
import { PlayerName } from '@/domain/names/player-name';
import { createAdminStack, loginForTest, type AdminIntegrationStack } from '../../support/admin-integration';
import { buildEvent, ref } from '../../support/domain-builders';
import { createIntegrationContext, seedEvent } from '../../support/integration-fixture';
import { loadSheetJsForNode } from '../../support/load-sheetjs-for-node';
import { TeamId } from '@/domain/team/team-id';
const TEAM = TeamId.create('integration-test');

/**
 * 取込サービスの保存・上書き・Undo を、試験用 Supabase の実RPC・実パーサー・実ファイルで確かめる（`npm run test:integration` でのみ実行）。
 * 事前条件: 試験用DBにマイグレーション6本が適用済みで、試験用PINが登録済み（testing/test-db-pin-registration.md）。
 * SheetJS は Node では vendor の UMD をスクリプトとして評価して使う（実ブラウザの試験は *.browser.test.ts）。
 */
const context = createIntegrationContext();
const PIN = context.environment.adminPin;
const T0 = new Date('2026-12-03T10:00:00.000Z');
const HEADER = 'ラウンド,コート,ペア1,ペア2';

function fixtureBytes(fileName: string): ArrayBuffer {
  const buffer = readFileSync(new URL(`../../fixtures/${fileName}`, import.meta.url));
  return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer;
}

function csvBytes(rows: readonly string[]): ArrayBuffer {
  return new TextEncoder().encode([HEADER, ...rows].join('\r\n') + '\r\n').buffer as ArrayBuffer;
}

interface Scene {
  readonly stack: AdminIntegrationStack;
  readonly service: MatchTableImportService;
  readonly undo: UndoRegistry;
  readonly eventId: EventId;
}

async function prepare(withMatches: boolean, loggedIn = true): Promise<Scene> {
  const stack = createAdminStack(context);
  if (loggedIn) {
    await loginForTest(stack, PIN);
  }
  const eventId = EventId.of(await seedEvent(context, '統合試験 取込', withMatches));
  const undo = new UndoRegistry();
  const sheetJs: () => Promise<SheetJsModule> = loadSheetJsForNode;
  const parser = new SheetJsMatchTableFileParser(sheetJs, new ImportTextDecoder(), new ImportHeaderResolver(), { maxBytes: DEFAULT_MAX_IMPORT_BYTES }, stack.logger);
  const service = new MatchTableImportService(
    parser,
    new MatchTableImportValidator(),
    stack.repository,
    stack.gateway,
    stack.executor,
    undo,
    stack.logger,
    () => T0,
  );
  return { stack, service, undo, eventId };
}

async function snapshotOf(scene: Scene): Promise<EventSnapshot> {
  const snapshot = await scene.stack.repository.loadById(TEAM, scene.eventId);
  if (snapshot === null) {
    throw new Error('試験用イベントを読み取れませんでした');
  }
  return snapshot;
}

function describeTable(table: MatchTable | null): string[] {
  return table === null ? [] : table.matches.map((match) => `${match.round.value}${match.court.letter}:${match.participants().map((name) => name.value).join('/')}`);
}

describe('MatchTableImportService.commit（試験用Supabase）', () => {
  it('commit_firstImportOfUtf8Csv_savesTableWithoutUndo', async () => {
    const scene = await prepare(false);
    const preview = await scene.service.analyze({ fileName: 'a.csv', bytes: fixtureBytes('match-table-utf8.csv') }, await snapshotOf(scene));
    const result = await scene.service.commit(TEAM, preview, false);
    expect(result).toEqual({ roundCount: 3, currentRoundReset: false, rosterCount: 8, undoAvailable: false });
    expect((await snapshotOf(scene)).matchTable?.roundCount()).toBe(3);
    expect(scene.undo.pending(T0)).toBeNull();
  }, 60_000);

  it.each(['match-table-sjis.csv', 'match-table.xlsx'])('commit_firstImportOf_%s_savesSameTableAsUtf8', async (fileName) => {
    const scene = await prepare(false);
    const preview = await scene.service.analyze({ fileName, bytes: fixtureBytes(fileName) }, await snapshotOf(scene));
    await scene.service.commit(TEAM, preview, false);
    const saved = describeTable((await snapshotOf(scene)).matchTable);
    expect(saved).toHaveLength(6);
    expect(saved[3]).toContain('伊藤');
  }, 60_000);

  it('commit_overwriteConfirmedWithFewerRounds_resetsCurrentRoundAndRegistersUndo', async () => {
    const scene = await prepare(true);
    const before = describeTable((await snapshotOf(scene)).matchTable);
    const preview = await scene.service.analyze({ fileName: 'one.csv', bytes: csvBytes(['1,A,山田・佐藤,鈴木・高橋']) }, await snapshotOf(scene));
    expect(preview.mode).toBe('Overwrite');
    const result = await scene.service.commit(TEAM, preview, true);
    expect(result).toEqual({ roundCount: 1, currentRoundReset: true, rosterCount: 4, undoAvailable: true });
    const after = await snapshotOf(scene);
    expect(after.matchTable?.roundCount()).toBe(1);
    expect(after.event.currentRound.isNotStarted()).toBe(true);
    expect(scene.undo.pending(T0)).toEqual({ label: '試合表の取込', remainingMs: 10_000 });
    expect(await scene.undo.undoLast(new Date(T0.getTime() + 9_999))).toBe('Undone');
    expect(describeTable((await snapshotOf(scene)).matchTable)).toEqual(before);
  }, 60_000);

  it('commit_undoAfterTenSeconds_isExpiredAndKeepsNewTable', async () => {
    const scene = await prepare(true);
    const preview = await scene.service.analyze({ fileName: 'one.csv', bytes: csvBytes(['1,A,山田・佐藤,鈴木・高橋']) }, await snapshotOf(scene));
    await scene.service.commit(TEAM, preview, true);
    expect(await scene.undo.undoLast(new Date(T0.getTime() + 10_000))).toBe('Expired');
    expect((await snapshotOf(scene)).matchTable?.roundCount()).toBe(1);
  }, 60_000);

  it('commit_overwriteWithoutConfirmation_throwsAndKeepsTable', async () => {
    const scene = await prepare(true);
    const before = describeTable((await snapshotOf(scene)).matchTable);
    const preview = await scene.service.analyze({ fileName: 'one.csv', bytes: csvBytes(['1,A,山田・佐藤,鈴木・高橋']) }, await snapshotOf(scene));
    await expect(scene.service.commit(TEAM, preview, false)).rejects.toThrow('上書きの確認');
    expect(describeTable((await snapshotOf(scene)).matchTable)).toEqual(before);
  }, 60_000);

  it('commit_whenAnotherOperatorImportedAfterPreview_throwsConflictAndKeepsTable', async () => {
    const scene = await prepare(true);
    const stale = EventSnapshot.of((await snapshotOf(scene)).event, null);
    const before = describeTable((await snapshotOf(scene)).matchTable);
    const preview = await scene.service.analyze({ fileName: 'one.csv', bytes: csvBytes(['1,A,山田・佐藤,鈴木・高橋']) }, stale);
    expect(preview.mode).toBe('New');
    await expect(scene.service.commit(TEAM, preview, false)).rejects.toMatchObject({ kind: 'Conflict' });
    expect(describeTable((await snapshotOf(scene)).matchTable)).toEqual(before);
  }, 60_000);

  it('commit_whenNotLoggedIn_throwsNotLoggedInAndKeepsTable', async () => {
    const scene = await prepare(true, false);
    const before = describeTable((await snapshotOf(scene)).matchTable);
    const preview = await scene.service.analyze({ fileName: 'one.csv', bytes: csvBytes(['1,A,山田・佐藤,鈴木・高橋']) }, await snapshotOf(scene));
    await expect(scene.service.commit(TEAM, preview, true)).rejects.toMatchObject({ kind: 'NotLoggedIn' });
    expect(describeTable((await snapshotOf(scene)).matchTable)).toEqual(before);
    expect(scene.undo.pending(T0)).toBeNull();
  }, 60_000);

  it('commit_importedNames_becomeTheRosterInAppearanceOrder', async () => {
    const scene = await prepare(false);
    const preview = await scene.service.analyze({ fileName: 'x.csv', bytes: csvBytes(['1,A,山田・新人,鈴木・高橋']) }, await snapshotOf(scene));
    expect(preview.report.warnings).toEqual([]);
    const result = await scene.service.commit(TEAM, preview, false);
    expect(result.rosterCount).toBe(4);
    const saved = await snapshotOf(scene);
    expect(describeTable(saved.matchTable)[0]).toContain('新人');
    expect(saved.event.roster.members.map((member) => member.value)).toEqual(['山田', '新人', '鈴木', '高橋']);
    expect(saved.event.roster.absent).toHaveLength(0);
  }, 60_000);

  it('commit_whenOverwritingAfterOpenPropagation_undoRestoresPreviousRosterAndAbsentRecord', async () => {
    const scene = await prepare(true);
    await scene.stack.executor.run((pin) => scene.stack.gateway.openSlotFromRound(pin, scene.eventId, ref(2, 'A', 0)));
    const before = await snapshotOf(scene);
    expect(before.event.roster.absentFromRoundOf(PlayerName.of('山田'))?.value).toBe(2);
    const stale = EventSnapshot.of(before.event, before.matchTable);
    const preview = await scene.service.analyze({ fileName: 'one.csv', bytes: csvBytes(['1,A,新1・新2,新3・新4']) }, stale);
    await scene.service.commit(TEAM, preview, true);
    expect((await snapshotOf(scene)).event.roster.absent).toHaveLength(0);
    expect(await scene.undo.undoLast(new Date(T0.getTime() + 9_999))).toBe('Undone');
    const restored = await snapshotOf(scene);
    expect(restored.event.roster.absentFromRoundOf(PlayerName.of('山田'))?.value).toBe(2);
    expect(restored.event.roster.members.map((member) => member.value)).toEqual(before.event.roster.members.map((member) => member.value));
    expect(describeTable(restored.matchTable)).toEqual(describeTable(before.matchTable));
  }, 60_000);

  it('commit_whenAbsentRecordChangedAfterPreview_undoRestoresLatestRosterNotPreviewOne', async () => {
    const scene = await prepare(true);
    const preview = await scene.service.analyze({ fileName: 'one.csv', bytes: csvBytes(['1,A,新1・新2,新3・新4']) }, await snapshotOf(scene));
    await scene.stack.executor.run((pin) => scene.stack.gateway.openSlotFromRound(pin, scene.eventId, ref(2, 'A', 0)));
    await scene.service.commit(TEAM, preview, true);
    expect(await scene.undo.undoLast(new Date(T0.getTime() + 9_999))).toBe('Undone');
    expect((await snapshotOf(scene)).event.roster.absentFromRoundOf(PlayerName.of('山田'))?.value).toBe(2);
  }, 60_000);

  it('commit_whenEventDoesNotExist_throwsConflictWithNotFound', async () => {
    const scene = await prepare(false);
    const missing = EventSnapshot.of(buildEvent({ id: EventId.of(crypto.randomUUID()) }), null);
    const preview = await scene.service.analyze({ fileName: 'x.csv', bytes: csvBytes(['1,A,山田・佐藤,鈴木・高橋']) }, missing);
    await expect(scene.service.commit(TEAM, preview, false)).rejects.toMatchObject({ kind: 'Conflict', code: 'NOT_FOUND' });
  }, 60_000);
});
