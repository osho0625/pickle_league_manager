import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PracticeSessionId } from '@/domain/practice/practice-session-id';
import { PracticeSessionJson } from '@/domain/practice/practice-session-json';
import { PracticeStandings } from '@/domain/practice/practice-standings';
import { PracticeUploadResultMapper } from '@/infrastructure/admin/practice-upload-result-mapper';
import { SupabasePracticeUploadGateway } from '@/infrastructure/admin/supabase-practice-upload-gateway';
import { PracticeSessionMapper } from '@/infrastructure/supabase/practice-session-mapper';
import { SupabaseErrorTranslator } from '@/infrastructure/supabase/supabase-error-translator';
import { SupabasePracticeSessionRepository } from '@/infrastructure/supabase/supabase-practice-session-repository';
import { createLogger } from '@/shared/logger';
import { ADMIN_REQUEST_TIMEOUT_MS } from '../../support/admin-integration';
import { createIntegrationContext } from '../../support/integration-fixture';
import { buildSession } from '../../support/practice-builders';
import { RecordingSink } from '../../support/recording-sink';
/**
 * `SupabasePracticeSessionRepository`（公開キーの読み取り）を、試験用 Supabase の実RPCで確かめる
 * （`npm run test:integration` でのみ実行。PENDING-001）。練習会は運営のゲートウェイでアップロードして用意し、最後に削除する。
 * 事前条件: 試験用DBにマイグレーションが適用済みで、試験用PINが登録済み。
 */
const context = createIntegrationContext();
const PIN = context.environment.adminPin;
const logger = createLogger('test/practice-repository-integration', { level: 'DEBUG', sink: new RecordingSink() });
const translator = new SupabaseErrorTranslator();
const options = { requestTimeoutMs: ADMIN_REQUEST_TIMEOUT_MS };
const gateway = new SupabasePracticeUploadGateway(context.client, new PracticeUploadResultMapper(), translator, logger, options);
const repository = new SupabasePracticeSessionRepository(context.client, new PracticeSessionMapper(logger), translator, options);
const olderId = PracticeSessionId.of(crypto.randomUUID());
const newerId = PracticeSessionId.of(crypto.randomUUID());
const OLDER = buildSession({ id: olderId.value, name: '統合試験 読み取り 古い', date: '2026-01-02', members: 8, rounds: 2, scored: true });
const NEWER = buildSession({ id: newerId.value, name: '統合試験 読み取り 新しい', date: '2026-12-30', members: 8, rounds: 1 });
beforeAll(async () => {
  for (const session of [OLDER, NEWER]) {
    const result = await gateway.upload(PIN, session);
    if (!result.ok) {
      throw new Error(`試験用の練習会のアップロードに失敗しました（${result.code}）`);
    }
  }
}, 60_000);
afterAll(async () => {
  await gateway.remove(PIN, olderId);
  await gateway.remove(PIN, newerId);
}, 60_000);
describe('SupabasePracticeSessionRepository（試験用Supabase）', () => {
  it('loadSession_afterUpload_restoresTheSameSessionEquivalently_AC054', async () => {
    const loaded = await repository.loadSession(olderId);
    expect(loaded).not.toBeNull();
    expect(PracticeSessionJson.toJson(loaded!)).toEqual(PracticeSessionJson.toJson(OLDER));
  }, 60_000);
  it('loadSession_withUnknownId_returnsNull', async () => {
    expect(await repository.loadSession(PracticeSessionId.of(crypto.randomUUID()))).toBeNull();
  }, 60_000);
  it('listSessions_afterUpload_containsBothSessionsNewestDateFirst_AC058', async () => {
    const summaries = await repository.listSessions();
    const indexOf = (id: PracticeSessionId): number => summaries.findIndex((summary) => summary.id.equals(id));
    expect(indexOf(olderId)).toBeGreaterThanOrEqual(0);
    expect(indexOf(newerId)).toBeGreaterThanOrEqual(0);
    expect(indexOf(newerId)).toBeLessThan(indexOf(olderId));
    const older = summaries[indexOf(olderId)]!;
    expect(older).toMatchObject({ memberCount: 8, roundCount: 2, scoredMatchCount: OLDER.scoredRecords().length });
    expect(older.date.value).toBe('2026-01-02');
  }, 60_000);
  it('loadScoredRecords_afterUpload_includesTheScoredMatchesOfUploadedSessions_AC062', async () => {
    const records = await repository.loadScoredRecords();
    const expected = OLDER.scoredRecords();
    expect(expected.length).toBeGreaterThan(0);
    for (const record of expected) {
      expect(records).toContainEqual(record);
    }
    expect(PracticeStandings.of(records).rows.length).toBeGreaterThan(0);
  }, 60_000);
  it('loadScoredRecords_afterRemove_excludesTheRemovedSessionRecords_AC056', async () => {
    const removedId = PracticeSessionId.of(crypto.randomUUID());
    const removed = buildSession({ id: removedId.value, name: '統合試験 削除される', members: 8, rounds: 1, scored: true });
    await gateway.upload(PIN, removed);
    const before = (await repository.loadScoredRecords()).length;
    await gateway.remove(PIN, removedId);
    const after = (await repository.loadScoredRecords()).length;
    expect(before - after).toBe(removed.scoredRecords().length);
  }, 60_000);
});
