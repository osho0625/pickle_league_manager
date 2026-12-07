import { beforeAll, describe, expect, it } from 'vitest';
import { DataAccessError } from '@/domain/errors/data-access-error';
import { EventId } from '@/domain/names/event-id';
import { RoundNumber } from '@/domain/schedule/round-number';
import { SnapshotMapper } from '@/infrastructure/supabase/snapshot-mapper';
import { SupabaseClientFactory } from '@/infrastructure/supabase/supabase-client-factory';
import { SupabaseErrorTranslator } from '@/infrastructure/supabase/supabase-error-translator';
import { SupabaseEventRepository } from '@/infrastructure/supabase/supabase-event-repository';
import { createIntegrationContext, SEEDED_ROSTER, seedEvent } from '../../support/integration-fixture';
import { TeamId } from '@/domain/team/team-id';
const TEAM = TeamId.create('integration-test');

/**
 * 試験用 Supabase の実サービスに対する統合試験（`npm run test:integration` でのみ実行）。
 * 事前条件: 試験用DBにマイグレーション6本が適用済みで、試験用PINが登録済み（testing/test-db-pin-registration.md）。
 */
const REQUEST_TIMEOUT_MS = 15_000;
const context = createIntegrationContext();
const repository = new SupabaseEventRepository(context.client, new SnapshotMapper(), new SupabaseErrorTranslator(), {
  requestTimeoutMs: REQUEST_TIMEOUT_MS,
});
const EVENT_NAME = '統合試験 イベント読み取り';
let eventId = '';
let emptyEventId = '';

async function failureOf(run: Promise<unknown>): Promise<DataAccessError> {
  try {
    await run;
  } catch (error) {
    expect(error).toBeInstanceOf(DataAccessError);
    return error as DataAccessError;
  }
  throw new Error('例外が送出されませんでした');
}

describe('SupabaseEventRepository（試験用Supabase）', () => {
  beforeAll(async () => {
    eventId = await seedEvent(context, EVENT_NAME, true);
    emptyEventId = await seedEvent(context, `${EVENT_NAME}（試合表なし）`, false);
    await context.seeder.setCurrentEvent(eventId);
  }, 60_000);

  describe('loadCurrent', () => {
    it('loadCurrent_afterSelectingEvent_returnsConsistentSnapshot', async () => {
      const snapshot = await repository.loadCurrent(TEAM);
      expect(snapshot).not.toBeNull();
      const event = snapshot!.event;
      expect(event.id.value).toBe(eventId);
      expect(event.name.value).toBe(EVENT_NAME);
      expect(event.teamNames.team1.value).toBe('BAY');
      expect(event.settings.startTime.totalMinutes).toBe(19 * 60 + 25);
      expect(event.settings.courtCount).toBe(2);
      expect(event.currentRound.toInt()).toBe(2);
      expect(event.roster.members.map((p) => p.value)).toEqual([...SEEDED_ROSTER.team1, ...SEEDED_ROSTER.team2]);
      expect(event.roster.absent).toEqual([]);
      expect(snapshot!.matchTable!.roundCount()).toBe(3);
      expect(snapshot!.matchTable!.eventId.value).toBe(eventId);
    });

    it('loadCurrent_withOpenSlot_keepsSlotOpen', async () => {
      const table = (await repository.loadCurrent(TEAM))!.matchTable!;
      const openCount = table.matchesOf(RoundNumber.of(2)).flatMap((m) => [...m.pair1.slots(), ...m.pair2.slots()]).filter((s) => s.isOpen()).length;
      expect(openCount).toBe(1);
    });
  });

  describe('loadById', () => {
    it('loadById_withExistingEvent_returnsThatEvent', async () => {
      const snapshot = await repository.loadById(TEAM, EventId.of(eventId));
      expect(snapshot!.event.id.value).toBe(eventId);
      expect(snapshot!.matchTable!.roundCount()).toBe(3);
    });

    it('loadById_withEventWithoutMatchTable_returnsSnapshotWithNullMatchTable', async () => {
      const snapshot = await repository.loadById(TEAM, EventId.of(emptyEventId));
      expect(snapshot!.event.id.value).toBe(emptyEventId);
      expect(snapshot!.matchTable).toBeNull();
      expect(snapshot!.event.matchTableUpdatedAt).toBeNull();
      expect(snapshot!.event.currentRound.isNotStarted()).toBe(true);
    });

    it('loadById_withUnknownId_returnsNull', async () => {
      expect(await repository.loadById(TEAM, EventId.of(crypto.randomUUID()))).toBeNull();
    });
  });

  describe('listSummaries', () => {
    it('listSummaries_afterSeeding_listsNewestFirstAndMarksCurrent', async () => {
      const summaries = await repository.listSummaries(TEAM);
      const ids = summaries.map((s) => s.id.value);
      expect(ids).toContain(eventId);
      expect(ids.indexOf(emptyEventId)).toBeLessThan(ids.indexOf(eventId));
      expect(summaries.filter((s) => s.isCurrent).map((s) => s.id.value)).toEqual([eventId]);
    });

    it('listSummaries_withEvents_returnsRoundCountAndMatchTableTime', async () => {
      const summaries = await repository.listSummaries(TEAM);
      const withMatches = summaries.find((s) => s.id.value === eventId)!;
      const withoutMatches = summaries.find((s) => s.id.value === emptyEventId)!;
      expect(withMatches.roundCount).toBe(3);
      expect(withMatches.matchTableUpdatedAt).not.toBeNull();
      expect(withoutMatches.roundCount).toBe(0);
      expect(withoutMatches.matchTableUpdatedAt).toBeNull();
    });
  });

  describe('失敗時', () => {
    it('loadCurrent_withUnreachableHost_throwsCommunicationError', async () => {
      const client = SupabaseClientFactory.create({ url: 'https://unreachable-host.invalid', publishableKey: context.environment.publishableKey });
      const unreachable = new SupabaseEventRepository(client, new SnapshotMapper(), new SupabaseErrorTranslator(), { requestTimeoutMs: REQUEST_TIMEOUT_MS });
      expect((await failureOf(unreachable.loadCurrent(TEAM))).kind).toBe('Communication');
      expect((await failureOf(unreachable.listSummaries(TEAM))).kind).toBe('Communication');
    });

    it('loadCurrent_withTimeoutOfOneMillisecond_throwsTimeoutError', async () => {
      const tooShort = new SupabaseEventRepository(context.client, new SnapshotMapper(), new SupabaseErrorTranslator(), { requestTimeoutMs: 1 });
      expect((await failureOf(tooShort.loadCurrent(TEAM))).kind).toBe('Timeout');
      expect((await failureOf(tooShort.loadById(TEAM, EventId.of(eventId)))).kind).toBe('Timeout');
      expect((await failureOf(tooShort.listSummaries(TEAM))).kind).toBe('Timeout');
    });
  });
});
