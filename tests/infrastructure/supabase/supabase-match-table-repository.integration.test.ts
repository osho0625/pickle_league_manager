import { beforeAll, describe, expect, it } from 'vitest';
import { DataAccessError } from '@/domain/errors/data-access-error';
import { EventId } from '@/domain/names/event-id';
import { RoundNumber } from '@/domain/schedule/round-number';
import { SnapshotMapper } from '@/infrastructure/supabase/snapshot-mapper';
import { SupabaseClientFactory } from '@/infrastructure/supabase/supabase-client-factory';
import { SupabaseErrorTranslator } from '@/infrastructure/supabase/supabase-error-translator';
import { SupabaseMatchTableRepository } from '@/infrastructure/supabase/supabase-match-table-repository';
import { createIntegrationContext, SEEDED_MATCHES, seedEvent } from '../../support/integration-fixture';
import { TeamId } from '@/domain/team/team-id';
const TEAM = TeamId.create('integration-test');

/**
 * 試験用 Supabase の実サービスに対する統合試験（`npm run test:integration` でのみ実行）。
 * 事前条件: 試験用DBにマイグレーション6本が適用済みで、試験用PINが登録済み（testing/test-db-pin-registration.md）。
 */
const REQUEST_TIMEOUT_MS = 15_000;
const context = createIntegrationContext();
const repository = new SupabaseMatchTableRepository(context.client, new SnapshotMapper(), new SupabaseErrorTranslator(), {
  requestTimeoutMs: REQUEST_TIMEOUT_MS,
});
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

describe('SupabaseMatchTableRepository.findByEventId（試験用Supabase）', () => {
  beforeAll(async () => {
    eventId = await seedEvent(context, '統合試験 試合表読み取り', true);
    emptyEventId = await seedEvent(context, '統合試験 試合表読み取り（試合表なし）', false);
  }, 60_000);

  it('findByEventId_withImportedMatchTable_returnsAllMatchesInOrder', async () => {
    const table = await repository.findByEventId(TEAM, EventId.of(eventId));
    expect(table).not.toBeNull();
    expect(table!.eventId.value).toBe(eventId);
    expect(table!.matches).toHaveLength(SEEDED_MATCHES.length);
    expect(table!.roundCount()).toBe(3);
    expect(table!.matches.map((m) => `${m.round.value}${m.court.letter}`)).toEqual(['1A', '1B', '2A', '2B', '3A', '3B']);
  });

  it('findByEventId_withOpenSlot_keepsPositionOfOpenSlot', async () => {
    const table = (await repository.findByEventId(TEAM, EventId.of(eventId)))!;
    const match = table.matchesOf(RoundNumber.of(2)).find((m) => m.court.letter === 'B')!;
    expect(match.pair2.slots().map((s) => s.isOpen())).toEqual([false, true]);
    expect(match.pair1.slots().map((s) => s.name()?.value)).toEqual(['佐藤', '高橋']);
  });

  it('findByEventId_withEventWithoutMatchTable_returnsNull', async () => {
    expect(await repository.findByEventId(TEAM, EventId.of(emptyEventId))).toBeNull();
  });

  it('findByEventId_withUnknownEventId_returnsNull', async () => {
    expect(await repository.findByEventId(TEAM, EventId.of(crypto.randomUUID()))).toBeNull();
  });

  it('findByEventId_withUnreachableHost_throwsCommunicationError', async () => {
    const client = SupabaseClientFactory.create({ url: 'https://unreachable-host.invalid', publishableKey: context.environment.publishableKey });
    const unreachable = new SupabaseMatchTableRepository(client, new SnapshotMapper(), new SupabaseErrorTranslator(), { requestTimeoutMs: REQUEST_TIMEOUT_MS });
    expect((await failureOf(unreachable.findByEventId(TEAM, EventId.of(eventId)))).kind).toBe('Communication');
  });

  it('findByEventId_withTimeoutOfOneMillisecond_throwsTimeoutError', async () => {
    const tooShort = new SupabaseMatchTableRepository(context.client, new SnapshotMapper(), new SupabaseErrorTranslator(), { requestTimeoutMs: 1 });
    expect((await failureOf(tooShort.findByEventId(TEAM, EventId.of(eventId)))).kind).toBe('Timeout');
  });
});
