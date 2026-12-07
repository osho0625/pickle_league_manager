import type { SupabaseClient } from '@supabase/supabase-js';
import type { PracticeUploadErrorCode, PracticeUploadGateway, PracticeUploadResult } from '@/application/admin/ports/practice-upload-gateway';
import type { DataAccessErrorKind } from '@/domain/errors/data-access-error';
import type { PracticeSession } from '@/domain/practice/practice-session';
import type { PracticeSessionId } from '@/domain/practice/practice-session-id';
import { PracticeSessionJson } from '@/domain/practice/practice-session-json';
import type { SupabaseErrorTranslator } from '@/infrastructure/supabase/supabase-error-translator';
import type { Logger } from '@/shared/logger';
import type { PracticeUploadResultMapper } from './practice-upload-result-mapper';
/** 通信・HTTPレベルの失敗種別から、失敗コードへの対応（`SupabaseAdminCommandGateway` と同じ）。 */
const CODE_OF_KIND: Readonly<Record<DataAccessErrorKind, PracticeUploadErrorCode>> = {
  Communication: 'COMMUNICATION',
  Timeout: 'TIMEOUT',
  ServiceUnavailable: 'SERVICE_UNAVAILABLE',
  Unexpected: 'UNEXPECTED',
};
/** PostgREST の応答のうち、RPC で使う部分。 */
interface RpcResponse {
  readonly data: unknown;
  readonly error: { readonly message: string; readonly code: string; readonly hint?: string; readonly details?: string } | null;
  readonly status: number;
}
/**
 * `PracticeUploadGateway` の Supabase 実装。各メソッドは `client.rpc()` を1回だけ呼ぶ（リトライしない。同じ練習会IDの再送は上書き＝冪等）。
 * 例外を送出せず、通信失敗・想定外の例外も失敗の値で返す。PIN と本文は RPC の引数にだけ入れ、ログ・結果に出さない。
 */
export class SupabasePracticeUploadGateway implements PracticeUploadGateway {
  constructor(
    private readonly client: SupabaseClient,
    private readonly mapper: PracticeUploadResultMapper,
    private readonly translator: SupabaseErrorTranslator,
    private readonly logger: Logger,
    private readonly options: { readonly requestTimeoutMs: number },
  ) {}
  /**
   * `admin_upload_practice_session` で練習会を送る。
   * @param pin 運営PIN（この呼び出しだけで使う）
   * @param session 送る練習会
   */
  async upload(pin: string, session: PracticeSession): Promise<PracticeUploadResult<{ readonly created: boolean }>> {
    const args = { p_pin: pin, p_session_id: session.id.value, p_payload: PracticeSessionJson.toJson(session) };
    const response = await this.call('admin_upload_practice_session', args);
    return 'failure' in response ? response.failure : this.mapper.toUploadResult(response.data);
  }
  /**
   * `admin_delete_practice_session` でアップロード済みの練習会を削除する。
   * @param pin 運営PIN（この呼び出しだけで使う）
   * @param id 削除する練習会ID
   */
  async remove(pin: string, id: PracticeSessionId): Promise<PracticeUploadResult<{ readonly deleted: boolean }>> {
    const response = await this.call('admin_delete_practice_session', { p_pin: pin, p_session_id: id.value });
    return 'failure' in response ? response.failure : this.mapper.toRemoveResult(response.data);
  }
  /** RPC を1回呼ぶ。通信・HTTP の失敗は失敗の値にし、成功なら応答の本体を返す。 */
  private async call(rpc: string, args: Record<string, unknown>): Promise<{ readonly data: unknown } | { readonly failure: PracticeUploadResult<never> }> {
    let response: RpcResponse;
    try {
      response = await this.client.rpc(rpc, args).abortSignal(AbortSignal.timeout(this.options.requestTimeoutMs));
    } catch (cause) {
      return { failure: this.transportFailure(cause, rpc) };
    }
    if (response.error !== null) {
      const { message, code, hint, details } = response.error;
      return { failure: this.transportFailure({ message, code, hint, details, status: response.status }, rpc) };
    }
    return { data: response.data };
  }
  /** 通信・HTTPレベルの失敗を分類して失敗の値にする。詳細は `SupabaseErrorTranslator` がログに残す（PIN・本文は含まれない）。 */
  private transportFailure(cause: unknown, rpc: string): PracticeUploadResult<never> {
    const error = this.translator.translate(cause, rpc);
    this.logger.debug(`${rpc} の通信失敗を結果に変換しました（${error.kind}）`);
    return { ok: false, code: CODE_OF_KIND[error.kind] };
  }
}
