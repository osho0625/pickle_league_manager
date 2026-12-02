import { DataAccessError } from '@/domain/errors/data-access-error';
import type { SupabaseErrorTranslator } from './supabase-error-translator';

/** supabase-js（PostgREST）の応答のうち、読み取りに使う部分。 */
export interface QueryResponse {
  readonly data: unknown;
  readonly error: { readonly message: string; readonly code: string; readonly hint?: string; readonly details?: string } | null;
  readonly status: number;
}

/**
 * 読み取りの問い合わせを、タイムアウト付きで1回だけ実行し、失敗を `DataAccessError` にそろえる。
 * リトライはしない（再試行の方針は上位の同期サービスが持つ。infra-interface-design.md 3.3）。
 * @param translator 失敗の分類器
 * @param context 失敗時のログ用の処理名（例: `get_snapshot`）
 * @param timeoutMs 1リクエストの制限時間（ミリ秒）
 * @param query 中断用の信号を受け取り、問い合わせを実行する関数
 * @returns 応答の `data`
 * @throws {DataAccessError} 通信失敗・タイムアウト・サービス停止・サーバーの失敗応答
 */
export async function executeReadQuery(
  translator: SupabaseErrorTranslator,
  context: string,
  timeoutMs: number,
  query: (signal: AbortSignal) => PromiseLike<QueryResponse>,
): Promise<unknown> {
  let response: QueryResponse;
  try {
    response = await query(AbortSignal.timeout(timeoutMs));
  } catch (cause) {
    throw cause instanceof DataAccessError ? cause : translator.translate(cause, context);
  }
  if (response.error !== null) {
    const { message, code, hint, details } = response.error;
    throw translator.translate({ message, code, hint, details, status: response.status }, context);
  }
  return response.data;
}
