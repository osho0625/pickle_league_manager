import { describe, expect, it } from 'vitest';
import { PracticeSessionId } from '@/domain/practice/practice-session-id';
import { PracticeUploadResultMapper } from '@/infrastructure/admin/practice-upload-result-mapper';
import { SupabasePracticeUploadGateway } from '@/infrastructure/admin/supabase-practice-upload-gateway';
import { SupabaseClientFactory } from '@/infrastructure/supabase/supabase-client-factory';
import { SupabaseErrorTranslator } from '@/infrastructure/supabase/supabase-error-translator';
import { createLogger } from '@/shared/logger';
import { UNREACHABLE_KEY, UNREACHABLE_TIMEOUT_MS, UNREACHABLE_URL } from '../../support/admin-unreachable';
import { buildSession } from '../../support/practice-builders';
import { RecordingSink } from '../../support/recording-sink';
/**
 * 接続を受け付けないホストに向けた実のクライアントで、通信失敗の扱いを確かめる（Supabase には接続しない）。
 * 成功系・PIN 検証・ロックは、統合試験（試験用Supabase。PENDING-001）で確かめる。
 */
const SECRET_PIN = 'secret-pin-246810';
const SECRET_NAME = '秘密の練習会名';
function createGateway(sink: RecordingSink = new RecordingSink(), timeoutMs = UNREACHABLE_TIMEOUT_MS): SupabasePracticeUploadGateway {
  const client = SupabaseClientFactory.create({ url: UNREACHABLE_URL, publishableKey: UNREACHABLE_KEY });
  const logger = createLogger('practice-upload-gateway-test', { level: 'DEBUG', sink });
  return new SupabasePracticeUploadGateway(client, new PracticeUploadResultMapper(), new SupabaseErrorTranslator(), logger, { requestTimeoutMs: timeoutMs });
}
const session = () => buildSession({ members: 8, rounds: 1, name: SECRET_NAME });
describe('SupabasePracticeUploadGateway', () => {
  it('upload_withUnreachableHost_returnsCommunicationFailureWithoutThrowing', async () => {
    const result = await createGateway().upload(SECRET_PIN, session());
    expect(result).toEqual({ ok: false, code: 'COMMUNICATION' });
  });
  it('remove_withUnreachableHost_returnsCommunicationFailureWithoutThrowing', async () => {
    const result = await createGateway().remove(SECRET_PIN, PracticeSessionId.of('11111111-1111-4111-8111-111111111111'));
    expect(result).toEqual({ ok: false, code: 'COMMUNICATION' });
  });
  it('upload_failure_doesNotLogPinOrSessionBody', async () => {
    const sink = new RecordingSink();
    await createGateway(sink).upload(SECRET_PIN, session());
    expect(sink.lines.length).toBeGreaterThan(0);
    expect(sink.includes(SECRET_PIN)).toBe(false);
    expect(sink.includes(SECRET_NAME)).toBe(false);
  });
  it('remove_failure_doesNotLogPin', async () => {
    const sink = new RecordingSink();
    await createGateway(sink).remove(SECRET_PIN, PracticeSessionId.of('11111111-1111-4111-8111-111111111111'));
    expect(sink.lines.length).toBeGreaterThan(0);
    expect(sink.includes(SECRET_PIN)).toBe(false);
  });
  it('upload_failure_resultDoesNotContainPin', async () => {
    const result = await createGateway().upload(SECRET_PIN, session());
    expect(JSON.stringify(result)).not.toContain(SECRET_PIN);
  });
  it('upload_calledTwiceWithSameSession_returnsFailureEachTimeWithoutRetryingInside', async () => {
    const gateway = createGateway();
    const first = await gateway.upload(SECRET_PIN, session());
    const second = await gateway.upload(SECRET_PIN, session());
    expect([first.ok, second.ok]).toEqual([false, false]);
  });
});
