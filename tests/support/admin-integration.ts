import { AdminSession } from '@/application/admin/admin-session';
import { AuthorizedCommandExecutor } from '@/application/admin/authorized-command-executor';
import { AdminRpcPayloadSerializer } from '@/infrastructure/admin/admin-rpc-payload-serializer';
import { AdminRpcResultMapper } from '@/infrastructure/admin/admin-rpc-result-mapper';
import { LocalStorageAdminTokenStore } from '@/infrastructure/admin/local-storage-admin-token-store';
import { SupabaseAdminCommandGateway } from '@/infrastructure/admin/supabase-admin-command-gateway';
import { SnapshotMapper } from '@/infrastructure/supabase/snapshot-mapper';
import { SupabaseErrorTranslator } from '@/infrastructure/supabase/supabase-error-translator';
import { SupabaseEventChangeNotifier } from '@/infrastructure/supabase/supabase-event-change-notifier';
import { SupabaseEventRepository } from '@/infrastructure/supabase/supabase-event-repository';
import { createLogger, type Logger } from '@/shared/logger';
import type { IntegrationContext } from './integration-seed';
import { RecordingSink } from './recording-sink';

/** 運営RPCは bcrypt 検証を含むため、読み取りより長く取る（設計の既定と同じ15秒）。 */
export const ADMIN_REQUEST_TIMEOUT_MS = 15_000;


/** 試験用DBに登録済みのチームID（運営PINは SUPABASE_TEST_ADMIN_PIN。testing/test-db-pin-registration.md）。 */
export const TEST_TEAM_ID = 'integration-test';

/** 統合試験で使う、試験用Supabaseに接続した実の運営スタック（ダミー不使用）。 */
export interface AdminIntegrationStack {
  readonly sink: RecordingSink;
  readonly logger: Logger;
  readonly gateway: SupabaseAdminCommandGateway;
  readonly repository: SupabaseEventRepository;
  readonly notifier: SupabaseEventChangeNotifier;
  readonly tokenStore: LocalStorageAdminTokenStore;
  readonly session: AdminSession;
  readonly executor: AuthorizedCommandExecutor;
}

/**
 * 試験用Supabaseに接続した、ゲートウェイ・リポジトリ・通知・セッション・実行器を作る。
 * トークンの保存先（`storage`）を渡さないときは、セッションはメモリ上でのみトークンを保持する（Node の統合試験）。
 * 実ブラウザの統合試験は `window.sessionStorage` を渡す。
 * @param context 統合試験の共通の準備
 * @param now 実行器が使う時計
 * @param storage トークンの保存先。既定は null（保存しない）
 */
export function createAdminStack(
  context: IntegrationContext,
  now: () => Date = () => new Date(),
  storage: Storage | null = null,
): AdminIntegrationStack {
  const sink = new RecordingSink();
  const logger = createLogger('test/admin-integration', { level: 'DEBUG', sink });
  const translator = new SupabaseErrorTranslator();
  const gateway = new SupabaseAdminCommandGateway(
    context.client,
    new AdminRpcPayloadSerializer(),
    new AdminRpcResultMapper(),
    translator,
    logger,
    { requestTimeoutMs: ADMIN_REQUEST_TIMEOUT_MS },
  );
  const repository = new SupabaseEventRepository(context.client, new SnapshotMapper(), translator, {
    requestTimeoutMs: ADMIN_REQUEST_TIMEOUT_MS,
  });
  const notifier = new SupabaseEventChangeNotifier(context.client, { channelName: `admin-integration-${crypto.randomUUID()}` });
  const tokenStore = new LocalStorageAdminTokenStore(storage, logger);
  const session = new AdminSession(gateway, tokenStore, logger);
  return { sink, logger, gateway, repository, notifier, tokenStore, session, executor: new AuthorizedCommandExecutor(session, logger, now) };
}

/** 試験用PINでログインする。失敗したら試験を止める（PINは含めない）。 */
export async function loginForTest(stack: AdminIntegrationStack, pin: string): Promise<void> {
  const outcome = await stack.session.login(TEST_TEAM_ID, pin, new Date());
  if (outcome.kind !== 'Success') {
    throw new Error(`試験用PINでのログインに失敗しました（${outcome.kind}）。試験用DBの失敗ロックが残っている場合は60秒待ってください`);
  }
}
