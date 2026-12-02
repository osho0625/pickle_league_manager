import { describe, expect, it } from 'vitest';
import { EventAdminService, type SettingsDraft } from '@/application/admin/event-admin-service';
import type { EventSnapshot } from '@/domain/event/event-snapshot';
import { EventId } from '@/domain/names/event-id';
import { createAdminStack, loginForTest, type AdminIntegrationStack } from '../../support/admin-integration';
import { createIntegrationContext, seedEvent } from '../../support/integration-fixture';

/**
 * イベント管理サービスを、試験用 Supabase の実RPCで確かめる（`npm run test:integration` でのみ実行。
 * 現在イベントを書き換えるため、他の統合試験と同時に走らせない: `--no-file-parallelism`）。
 * 事前条件: 試験用DBにマイグレーション6本が適用済みで、試験用PINが登録済み（testing/test-db-pin-registration.md）。
 * 試験データ: SEEDED_MATCHES（コートA・B）・名簿9名（小林は試合表に登場しない）。
 */
const context = createIntegrationContext();
const PIN = context.environment.adminPin;

interface Scene {
  readonly stack: AdminIntegrationStack;
  readonly service: EventAdminService;
}

async function prepare(): Promise<Scene> {
  const stack = createAdminStack(context);
  await loginForTest(stack, PIN);
  return { stack, service: new EventAdminService(stack.repository, stack.gateway, stack.executor, stack.logger) };
}

async function reload(scene: Scene, id: EventId): Promise<EventSnapshot> {
  const snapshot = await scene.stack.repository.loadById(id);
  if (snapshot === null) {
    throw new Error('試験用イベントを読み取れませんでした');
  }
  return snapshot;
}

const DRAFT: SettingsDraft = {
  eventName: '統合試験 設定変更後',
  team1Name: 'ALPHA',
  team2Name: 'BETA',
  startTime: '18:30',
  matchMinutes: '10',
  courtCount: '3',
};

describe('EventAdminService.createEvent / setCurrentEvent（試験用Supabase）', () => {
  it('createEvent_newEvent_isListedWithoutBecomingCurrent', async () => {
    const { service } = await prepare();
    const id = EventId.of(crypto.randomUUID());
    expect(await service.createEvent(id, '統合試験 作成')).toBe(id);
    const created = (await service.listEvents()).find((summary) => summary.id.equals(id));
    expect(created?.name.value).toBe('統合試験 作成');
    expect(created?.roundCount).toBe(0);
    expect(created?.matchTableUpdatedAt).toBeNull();
  }, 60_000);

  it('createEvent_sameIdTwice_succeedsBothTimesAsIdempotent', async () => {
    const { service } = await prepare();
    const id = EventId.of(crypto.randomUUID());
    await service.createEvent(id, '統合試験 冪等');
    await expect(service.createEvent(id, '統合試験 冪等')).resolves.toBe(id);
    expect((await service.listEvents()).filter((summary) => summary.id.equals(id))).toHaveLength(1);
  }, 60_000);

  it('createEvent_invalidName_isRejectedBeforeSaving', async () => {
    const { service } = await prepare();
    await expect(service.createEvent(EventId.of(crypto.randomUUID()), '   ')).rejects.toMatchObject({ kind: 'Validation' });
  }, 60_000);

  it('setCurrentEvent_existingEvent_marksOnlyThatEventAsCurrent', async () => {
    const { service } = await prepare();
    const id = EventId.of(await seedEvent(context, '統合試験 現在イベント', true));
    await service.setCurrentEvent(id);
    const summaries = await service.listEvents();
    expect(summaries.filter((summary) => summary.isCurrent).map((summary) => summary.id.value)).toEqual([id.value]);
  }, 60_000);

  it('setCurrentEvent_unknownEvent_throwsConflictNotFound', async () => {
    const { service } = await prepare();
    await expect(service.setCurrentEvent(EventId.of(crypto.randomUUID()))).rejects.toMatchObject({ kind: 'Conflict', code: 'NOT_FOUND' });
  }, 60_000);
});

describe('EventAdminService.saveSettings（試験用Supabase）', () => {
  it('saveSettings_validDraft_savesNameTeamNamesAndSettings', async () => {
    const scene = await prepare();
    const id = EventId.of(await seedEvent(context, '統合試験 設定', true));
    await scene.service.saveSettings(await reload(scene, id), DRAFT);
    const { event } = await reload(scene, id);
    expect(event.name.value).toBe('統合試験 設定変更後');
    expect(event.teamNames.label()).toBe('ALPHA VS BETA');
    expect(event.settings.startTime.format()).toBe('18:30');
    expect(event.settings.matchMinutes).toBe(10);
    expect(event.settings.courtCount).toBe(3);
  }, 60_000);

  it('saveSettings_courtCountBelowUsedCourt_isRejectedWithCourtInUseAndKeepsSettings', async () => {
    const scene = await prepare();
    const id = EventId.of(await seedEvent(context, '統合試験 コート数', true));
    await expect(scene.service.saveSettings(await reload(scene, id), { ...DRAFT, courtCount: '1' })).rejects.toMatchObject({
      kind: 'Validation',
      code: 'COURT_IN_USE',
    });
    expect((await reload(scene, id)).event.settings.courtCount).toBe(2);
  }, 60_000);

  it('saveSettings_invalidDraft_isRejectedBeforeSavingAndKeepsName', async () => {
    const scene = await prepare();
    const id = EventId.of(await seedEvent(context, '統合試験 設定不正', true));
    await expect(scene.service.saveSettings(await reload(scene, id), { ...DRAFT, matchMinutes: '99' })).rejects.toMatchObject({ kind: 'Validation' });
    expect((await reload(scene, id)).event.name.value).toBe('統合試験 設定不正');
  }, 60_000);
});

describe('EventAdminService.saveRoster（試験用Supabase）', () => {
  it('saveRoster_validRoster_replacesRosterAndReportsNamesMissingFromIt', async () => {
    const scene = await prepare();
    const id = EventId.of(await seedEvent(context, '統合試験 名簿', true));
    const outcome = await scene.service.saveRoster(await reload(scene, id), { team1Lines: ['佐藤', '鈴木', '高橋'], team2Lines: ['田中', '伊藤', '渡辺', '中村', '小林'] });
    expect(outcome.missingFromRoster.map((player) => player.value)).toEqual(['山田']);
    const { event } = await reload(scene, id);
    expect(event.roster.team1.map((player) => player.value)).toEqual(['佐藤', '鈴木', '高橋']);
    expect(event.roster.size()).toBe(8);
  }, 60_000);

  it('saveRoster_everyTableNameIncluded_reportsNothingMissing', async () => {
    const scene = await prepare();
    const id = EventId.of(await seedEvent(context, '統合試験 名簿全員', true));
    const outcome = await scene.service.saveRoster(await reload(scene, id), { team1Lines: ['山田', '佐藤', '鈴木', '高橋'], team2Lines: ['田中', '伊藤', '渡辺', '中村'] });
    expect(outcome.missingFromRoster).toEqual([]);
  }, 60_000);

  it('saveRoster_emptyRoster_isSavedAndReportsNothingMissing', async () => {
    const scene = await prepare();
    const id = EventId.of(await seedEvent(context, '統合試験 名簿空', true));
    const outcome = await scene.service.saveRoster(await reload(scene, id), { team1Lines: [], team2Lines: [] });
    expect(outcome.missingFromRoster).toEqual([]);
    expect((await reload(scene, id)).event.roster.isEmpty()).toBe(true);
  }, 60_000);

  it('saveRoster_duplicateNames_isRejectedAndKeepsRoster', async () => {
    const scene = await prepare();
    const id = EventId.of(await seedEvent(context, '統合試験 名簿重複', true));
    await expect(scene.service.saveRoster(await reload(scene, id), { team1Lines: ['山田'], team2Lines: ['山田'] })).rejects.toMatchObject({ kind: 'Validation' });
    expect((await reload(scene, id)).event.roster.size()).toBe(9);
  }, 60_000);
});

describe('EventAdminService.listEvents / loadForReview（試験用Supabase）', () => {
  it('listEvents_afterSeeding_includesEventWithRoundCountAndUpdateTimes', async () => {
    const { service } = await prepare();
    const id = EventId.of(await seedEvent(context, '統合試験 一覧', true));
    const found = (await service.listEvents()).find((summary) => summary.id.equals(id));
    expect(found?.roundCount).toBe(3);
    expect(found?.matchTableUpdatedAt).not.toBeNull();
  }, 60_000);

  it('loadForReview_existingEvent_returnsSnapshotWithMatchTable', async () => {
    const { service } = await prepare();
    const id = EventId.of(await seedEvent(context, '統合試験 閲覧', true));
    const snapshot = await service.loadForReview(id);
    expect(snapshot?.event.name.value).toBe('統合試験 閲覧');
    expect(snapshot?.matchTable?.roundCount()).toBe(3);
  }, 60_000);

  it('loadForReview_unknownEvent_returnsNull', async () => {
    const { service } = await prepare();
    expect(await service.loadForReview(EventId.of(crypto.randomUUID()))).toBeNull();
  }, 60_000);
});
