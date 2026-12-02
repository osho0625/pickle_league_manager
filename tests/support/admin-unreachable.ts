import type { SupabaseClient } from '@supabase/supabase-js';
import { SupabaseAdminCommandGateway } from '@/infrastructure/admin/supabase-admin-command-gateway';
import { AdminRpcPayloadSerializer } from '@/infrastructure/admin/admin-rpc-payload-serializer';
import { AdminRpcResultMapper } from '@/infrastructure/admin/admin-rpc-result-mapper';
import { SnapshotMapper } from '@/infrastructure/supabase/snapshot-mapper';
import { SupabaseClientFactory } from '@/infrastructure/supabase/supabase-client-factory';
import { SupabaseErrorTranslator } from '@/infrastructure/supabase/supabase-error-translator';
import { SupabaseEventChangeNotifier } from '@/infrastructure/supabase/supabase-event-change-notifier';
import { SupabaseEventRepository } from '@/infrastructure/supabase/supabase-event-repository';
import { createLogger, type Logger } from '@/shared/logger';
import { RecordingSink } from './recording-sink';

/**
 * 実ブラウザの試験で使う「接続を受け付けないホスト」（実の通信失敗を起こす。Supabase には接続しない）。
 * 成功系・サーバー側の検証は `*.integration.*` 試験（試験用Supabase）で確かめる。
 */
export const UNREACHABLE_URL = 'https://127.0.0.1:1';
export const UNREACHABLE_KEY = 'sb_publishable_unreachable_host_for_tests';
export const UNREACHABLE_TIMEOUT_MS = 5_000;

/** 接続できないホスト向けの実クライアント一式。 */
export interface UnreachableKit {
  readonly client: SupabaseClient;
  readonly sink: RecordingSink;
  readonly logger: Logger;
  readonly gateway: SupabaseAdminCommandGateway;
  readonly repository: SupabaseEventRepository;
  readonly notifier: SupabaseEventChangeNotifier;
}

/** 接続できないホストを向いた、実のクライアント・ゲートウェイ・リポジトリ・通知を作る。 */
export function createUnreachableKit(moduleName: string): UnreachableKit {
  const sink = new RecordingSink();
  const logger = createLogger(moduleName, { level: 'DEBUG', sink });
  const client = SupabaseClientFactory.create({ url: UNREACHABLE_URL, publishableKey: UNREACHABLE_KEY });
  const translator = new SupabaseErrorTranslator();
  const gateway = new SupabaseAdminCommandGateway(
    client,
    new AdminRpcPayloadSerializer(),
    new AdminRpcResultMapper(),
    translator,
    logger,
    { requestTimeoutMs: UNREACHABLE_TIMEOUT_MS },
  );
  const repository = new SupabaseEventRepository(client, new SnapshotMapper(), translator, { requestTimeoutMs: UNREACHABLE_TIMEOUT_MS });
  const notifier = new SupabaseEventChangeNotifier(client, { channelName: `admin-test-${crypto.randomUUID()}` });
  return { client, sink, logger, gateway, repository, notifier };
}
