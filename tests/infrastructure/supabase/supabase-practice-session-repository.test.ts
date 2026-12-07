import { describe, expect, it } from 'vitest';
import { DataAccessError } from '@/domain/errors/data-access-error';
import { PracticeSessionId } from '@/domain/practice/practice-session-id';
import { PracticeSessionMapper } from '@/infrastructure/supabase/practice-session-mapper';
import { SupabaseClientFactory } from '@/infrastructure/supabase/supabase-client-factory';
import { SupabaseErrorTranslator } from '@/infrastructure/supabase/supabase-error-translator';
import { SupabasePracticeSessionRepository } from '@/infrastructure/supabase/supabase-practice-session-repository';
import { createLogger } from '@/shared/logger';
import { RecordingSink } from '../../support/recording-sink';
import { UNREACHABLE_KEY, UNREACHABLE_TIMEOUT_MS, UNREACHABLE_URL } from '../../support/admin-unreachable';
/**
 * 接続を受け付けないホストに向けた実のクライアントで、通信失敗の扱いを確かめる（Supabase には接続しない）。
 * 成功系・サーバー側の応答は、統合試験（試験用Supabase。PENDING-001）で確かめる。
 */
function createRepository(): { repository: SupabasePracticeSessionRepository; calls: string[] } {
  const client = SupabaseClientFactory.create({ url: UNREACHABLE_URL, publishableKey: UNREACHABLE_KEY });
  const calls: string[] = [];
  const originalRpc = client.rpc.bind(client);
  (client as { rpc: unknown }).rpc = (name: string, args?: Record<string, unknown>) => {
    calls.push(name);
    return originalRpc(name, args);
  };
  const sink = new RecordingSink();
  const mapper = new PracticeSessionMapper(createLogger('practice-session-repository-test', { level: 'DEBUG', sink }));
  const repository = new SupabasePracticeSessionRepository(client, mapper, new SupabaseErrorTranslator(), { requestTimeoutMs: UNREACHABLE_TIMEOUT_MS });
  return { repository, calls };
}
async function failureOf(run: Promise<unknown>): Promise<DataAccessError> {
  try {
    await run;
  } catch (error) {
    expect(error).toBeInstanceOf(DataAccessError);
    return error as DataAccessError;
  }
  throw new Error('例外が送出されませんでした');
}
const SESSION_ID = PracticeSessionId.of('11111111-1111-4111-8111-111111111111');
describe('SupabasePracticeSessionRepository', () => {
  it('listSessions_withUnreachableHost_rejectsWithCommunicationError', async () => {
    const { repository } = createRepository();
    expect((await failureOf(repository.listSessions())).kind).toBe('Communication');
  });
  it('loadSession_withUnreachableHost_rejectsWithCommunicationError', async () => {
    const { repository } = createRepository();
    expect((await failureOf(repository.loadSession(SESSION_ID))).kind).toBe('Communication');
  });
  it('loadScoredRecords_withUnreachableHost_rejectsWithCommunicationError', async () => {
    const { repository } = createRepository();
    expect((await failureOf(repository.loadScoredRecords())).kind).toBe('Communication');
  });
  it('allMethods_callOnlyReadRpcsWhoseNamesDoNotStartWithAdmin', async () => {
    const { repository, calls } = createRepository();
    await failureOf(repository.listSessions());
    await failureOf(repository.loadSession(SESSION_ID));
    await failureOf(repository.loadScoredRecords());
    expect(calls).toEqual(['list_practice_sessions', 'get_practice_session', 'get_practice_records']);
    expect(calls.some((name) => name.startsWith('admin_'))).toBe(false);
  });
  it('error_doesNotContainSessionIdInMessage', async () => {
    const { repository } = createRepository();
    const error = await failureOf(repository.loadSession(SESSION_ID));
    expect(error.message).not.toContain(SESSION_ID.value);
  });
});
