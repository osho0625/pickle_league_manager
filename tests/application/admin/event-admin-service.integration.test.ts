import { describe, expect, it } from 'vitest';
import { EventAdminService, type SettingsDraft } from '@/application/admin/event-admin-service';
import type { EventSnapshot } from '@/domain/event/event-snapshot';
import { EventId } from '@/domain/names/event-id';
import { createAdminStack, loginForTest, type AdminIntegrationStack } from '../../support/admin-integration';
import { createIntegrationContext, seedEvent } from '../../support/integration-fixture';
import { TeamId } from '@/domain/team/team-id';
const TEAM = TeamId.create('integration-test');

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
  const snapshot = await scene.stack.repository.loadById(TEAM, id);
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
    const created = (await service.listEvents(TEAM)).find((summary) => summary.id.equals(id));
    expect(created?.name.value).toBe('統合試験 作成');
    expect(created?.roundCount).toBe(0);
    expect(created?.matchTableUpdatedAt).toBeNull();
  }, 60_000);

  it('createEvent_sameIdTwice_succeedsBothTimesAsIdempotent', async () => {
    const { service } = await prepare();
    const id = EventId.of(crypto.randomUUID());
    await service.createEvent(id, '統合試験 冪等');
    await expect(service.createEvent(id, '統合試験 冪等')).resolves.toBe(id);
    expect((await service.listEvents(TEAM)).filter((summary) => summary.id.equals(id))).toHaveLength(1);
  }, 60_000);

  it('createEvent_invalidName_isRejectedBeforeSaving', async () => {
    const { service } = await prepare();
    await expect(service.createEvent(EventId.of(crypto.randomUUID()), '   ')).rejects.toMatchObject({ kind: 'Validation' });
  }, 60_000);

  it('createAsCurrentEvent_newEvent_becomesTheOnlyCurrentEvent', async () => {
    const { service } = await prepare();
    const id = EventId.of(crypto.randomUUID());
    expect(await service.createAsCurrentEvent(id, '統合試験 作成して現在化')).toBe(id);
    const summaries = await service.listEvents(TEAM);
    expect(summaries.filter((summary) => summary.isCurrent).map((summary) => summary.id.value)).toEqual([id.value]);
    expect((await reload(await prepare(), id)).event.name.value).toBe('統合試験 作成して現在化');
  }, 60_000);

  it('createAsCurrentEvent_sameIdTwice_succeedsAndDoesNotDuplicateTheEvent', async () => {
    const { service } = await prepare();
    const id = EventId.of(crypto.randomUUID());
    await service.createAsCurrentEvent(id, '統合試験 現在化の再試行');
    await expect(service.createAsCurrentEvent(id, '統合試験 現在化の再試行')).resolves.toBe(id);
    const summaries = await service.listEvents(TEAM);
    expect(summaries.filter((summary) => summary.id.equals(id))).toHaveLength(1);
    expect(summaries.find((summary) => summary.id.equals(id))?.isCurrent).toBe(true);
  }, 60_000);

  it('setCurrentEvent_existingEvent_marksOnlyThatEventAsCurrent', async () => {
    const { service } = await prepare();
    const id = EventId.of(await seedEvent(context, '統合試験 現在イベント', true));
    await service.setCurrentEvent(id);
    const summaries = await service.listEvents(TEAM);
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

describe('EventAdminService.listEvents / loadForReview（試験用Supabase）', () => {
  it('listEvents_afterSeeding_includesEventWithRoundCountAndUpdateTimes', async () => {
    const { service } = await prepare();
    const id = EventId.of(await seedEvent(context, '統合試験 一覧', true));
    const found = (await service.listEvents(TEAM)).find((summary) => summary.id.equals(id));
    expect(found?.roundCount).toBe(3);
    expect(found?.matchTableUpdatedAt).not.toBeNull();
  }, 60_000);

  it('loadForReview_existingEvent_returnsSnapshotWithMatchTable', async () => {
    const { service } = await prepare();
    const id = EventId.of(await seedEvent(context, '統合試験 閲覧', true));
    const snapshot = await service.loadForReview(TEAM, id);
    expect(snapshot?.event.name.value).toBe('統合試験 閲覧');
    expect(snapshot?.matchTable?.roundCount()).toBe(3);
  }, 60_000);

  it('loadForReview_unknownEvent_returnsNull', async () => {
    const { service } = await prepare();
    expect(await service.loadForReview(TEAM, EventId.of(crypto.randomUUID()))).toBeNull();
  }, 60_000);
});
