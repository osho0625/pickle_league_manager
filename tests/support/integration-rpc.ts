import type { SupabaseClient } from '@supabase/supabase-js';
/** RPC の戻り（エンベロープ）。試験が見る項目だけを型にする。 */
export interface RpcEnvelope {
  readonly ok: boolean;
  readonly code?: string;
  readonly [key: string]: unknown;
}
/**
 * 公開キーのクライアントで RPC を直接呼ぶ（統合試験用。応答の形を検証するため、ゲートウェイを通さない）。
 * 通信・HTTP レベルの失敗は例外にする（RPC の失敗コードは戻り値で返る）。
 */
export async function callRpc(client: SupabaseClient, name: string, args: Record<string, unknown>): Promise<RpcEnvelope> {
  const { data, error } = await client.rpc(name, args);
  if (error !== null) {
    throw new Error(`RPC の呼び出しに失敗しました: ${name} (${error.code})`);
  }
  return data as RpcEnvelope;
}
