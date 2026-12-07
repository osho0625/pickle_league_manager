import type { SupabaseClient } from '@supabase/supabase-js';
import type { GatewayErrorCode, GatewayResult } from '@/application/admin/ports/admin-command-gateway';
import type { DataAccessErrorKind } from '@/domain/errors/data-access-error';
import type { SupabaseErrorTranslator } from '@/infrastructure/supabase/supabase-error-translator';
import type { Logger } from '@/shared/logger';
import type { RpcEnvelope } from './admin-rpc-result-mapper';
import type { PracticeRpcResultMapper } from './practice-rpc-result-mapper';

const CODE_OF_KIND: Readonly<Record<DataAccessErrorKind, GatewayErrorCode>> = {
  Communication: 'COMMUNICATION',
  Timeout: 'TIMEOUT',
  ServiceUnavailable: 'SERVICE_UNAVAILABLE',
  Unexpected: 'UNEXPECTED',
};

interface RpcResponse {
  readonly data: unknown;
  readonly error: { readonly message: string; readonly code: string; readonly hint?: string; readonly details?: string } | null;
  readonly status: number;
}

/**
 * 練習 RPC を1回だけ呼ぶ共通の送り口（リトライしない。再送は PracticeSyncService が行う）。
 * 通信失敗・想定外の例外もすべて `GatewayResult` の失敗にして、例外を送出しない。
 */
export class PracticeRpcTransport {
  constructor(
    private readonly client: SupabaseClient,
    private readonly mapper: PracticeRpcResultMapper,
    private readonly translator: SupabaseErrorTranslator,
    private readonly logger: Logger,
    private readonly options: { readonly requestTimeoutMs: number },
  ) {}

  /**
   * @param fn RPC 名
   * @param params 引数（トークンを含む）
   * @returns 成功時は戻りのエンベロープ
   */
  async invoke(fn: string, params: Record<string, unknown>): Promise<GatewayResult<RpcEnvelope>> {
    let response: RpcResponse;
    try {
      response = await this.client.rpc(fn, params).abortSignal(AbortSignal.timeout(this.options.requestTimeoutMs));
    } catch (cause) {
      return this.transportFailure(cause, fn);
    }
    if (response.error !== null) {
      const { message, code, hint, details } = response.error;
      return this.transportFailure({ message, code, hint, details, status: response.status }, fn);
    }
    return this.mapper.toEnvelope(response.data);
  }

  private transportFailure(cause: unknown, fn: string): GatewayResult<never> {
    const error = this.translator.translate(cause, fn);
    this.logger.debug(`${fn} の通信失敗を結果に変換しました（${error.kind}）`);
    return { ok: false, code: CODE_OF_KIND[error.kind] };
  }
}
