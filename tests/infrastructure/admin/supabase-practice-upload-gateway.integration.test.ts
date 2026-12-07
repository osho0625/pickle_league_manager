import { afterAll, describe, expect, it } from 'vitest';
import { PracticeSessionId } from '@/domain/practice/practice-session-id';
import { PracticeSessionMapper } from '@/infrastructure/supabase/practice-session-mapper';
import { PracticeUploadResultMapper } from '@/infrastructure/admin/practice-upload-result-mapper';
import { SupabasePracticeUploadGateway } from '@/infrastructure/admin/supabase-practice-upload-gateway';
import { SupabasePracticeSessionRepository } from '@/infrastructure/supabase/supabase-practice-session-repository';
import { SupabaseErrorTranslator } from '@/infrastructure/supabase/supabase-error-translator';
import { createLogger } from '@/shared/logger';
import { ADMIN_REQUEST_TIMEOUT_MS } from '../../support/admin-integration';
import { createIntegrationContext } from '../../support/integration-fixture';
import { buildSession } from '../../support/practice-builders';
import { RecordingSink } from '../../support/recording-sink';
/**
 * `SupabasePracticeUploadGateway` を、試験用 Supabase の実RPCで確かめる（`npm run test:integration` でのみ実行。PENDING-001）。
 * 事前条件: 試験用DBにマイグレーションが適用済みで、試験用PINが登録済み。
 * 失敗ロックは他の統合試験（運営PINの連続失敗）に影響するため、ここでは誤PINを1回だけ使う。
 * ロックの共有（AC-100）は pgTAP（`supabase/tests/database/`）で確かめる（DS-18）。
 * 作った練習会は、各試験の最後と `afterAll` で削除する（本番相当のデータを残さない）。
 */
const context = createIntegrationContext();
const PIN = context.environment.adminPin;
const WRONG_PIN = 'wrong-pin-for-integration-test';
const sink = new RecordingSink();
const logger = createLogger('test/practice-upload-integration', { level: 'DEBUG', sink });
const translator = new SupabaseErrorTranslator();
const gateway = new SupabasePracticeUploadGateway(context.client, new PracticeUploadResultMapper(), translator, logger, {
  requestTimeoutMs: ADMIN_REQUEST_TIMEOUT_MS,
});
const repository = new SupabasePracticeSessionRepository(context.client, new PracticeSessionMapper(logger), translator, {
  requestTimeoutMs: ADMIN_REQUEST_TIMEOUT_MS,
});
const createdIds: PracticeSessionId[] = [];
function newSessionId(): PracticeSessionId {
  const id = PracticeSessionId.of(crypto.randomUUID());
  createdIds.push(id);
  return id;
}
function sessionOf(id: PracticeSessionId, name: string, rounds = 1) {
  return buildSession({ id: id.value, name, members: 8, rounds, date: '2026-12-05' });
}
async function existsOnServer(id: PracticeSessionId): Promise<boolean> {
  return (await repository.loadSession(id)) !== null;
}
afterAll(async () => {
  for (const id of createdIds) {
    await gateway.remove(PIN, id);
  }
}, 60_000);
describe('SupabasePracticeUploadGateway（試験用Supabase）', () => {
  it('upload_withCorrectPin_createsThenOverwritesWithoutIncreasingCount_AC051', async () => {
    const id = newSessionId();
    const first = await gateway.upload(PIN, sessionOf(id, '統合試験 上書き 1回目', 1));
    expect(first).toEqual({ ok: true, value: { created: true } });
    const countAfterFirst = (await repository.listSessions()).length;
    const second = await gateway.upload(PIN, sessionOf(id, '統合試験 上書き 2回目', 2));
    expect(second).toEqual({ ok: true, value: { created: false } });
    expect((await repository.listSessions()).length).toBe(countAfterFirst);
    const loaded = await repository.loadSession(id);
    expect(loaded?.name.value).toBe('統合試験 上書き 2回目');
    expect(loaded?.rounds).toHaveLength(2);
  }, 60_000);
  it('upload_withWrongPin_returnsPinInvalidAndSavesNothing_AC050', async () => {
    const id = newSessionId();
    const result = await gateway.upload(WRONG_PIN, sessionOf(id, '統合試験 誤PIN'));
    expect(result).toMatchObject({ ok: false, code: 'PIN_INVALID' });
    expect(await existsOnServer(id)).toBe(false);
    expect(await gateway.upload(PIN, sessionOf(id, '統合試験 誤PINの直後'))).toEqual({ ok: true, value: { created: true } });
  }, 60_000);
  it('remove_withWrongPin_returnsPinInvalidAndKeepsTheSession_AC055', async () => {
    const id = newSessionId();
    await gateway.upload(PIN, sessionOf(id, '統合試験 削除の誤PIN'));
    const result = await gateway.remove(WRONG_PIN, id);
    expect(result).toMatchObject({ ok: false, code: 'PIN_INVALID' });
    expect(await existsOnServer(id)).toBe(true);
  }, 60_000);
  it('remove_withCorrectPin_deletesAndIsIdempotent_AC056', async () => {
    const id = newSessionId();
    await gateway.upload(PIN, sessionOf(id, '統合試験 削除'));
    expect(await gateway.remove(PIN, id)).toEqual({ ok: true, value: { deleted: true } });
    expect(await existsOnServer(id)).toBe(false);
    expect(await gateway.remove(PIN, id)).toEqual({ ok: true, value: { deleted: false } });
    expect((await repository.listSessions()).some((summary) => summary.id.equals(id))).toBe(false);
  }, 60_000);
  it('upload_andRemove_doNotLogPinOrSessionBody', async () => {
    const id = newSessionId();
    await gateway.upload(WRONG_PIN, sessionOf(id, '秘密の練習会名 統合'));
    await gateway.remove(WRONG_PIN, id);
    expect(sink.includes(WRONG_PIN)).toBe(false);
    expect(sink.includes(PIN)).toBe(false);
    expect(sink.includes('秘密の練習会名 統合')).toBe(false);
  }, 60_000);
});
