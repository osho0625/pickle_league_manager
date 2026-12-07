import type { GatewayResult } from '@/application/admin/ports/admin-command-gateway';
import type { AdminRpcResultMapper, RpcEnvelope } from '@/infrastructure/admin/admin-rpc-result-mapper';

/** 練習 RPC の戻り（`{ok: true, ...}` または `{ok:false, code}`）を値なしの GatewayResult にする。 */
export class PracticeRpcResultMapper {
  constructor(private readonly base: AdminRpcResultMapper) {}

  /** 書き込み系 RPC の戻りを結果にする（成功時の値は使わない）。 */
  toVoid(data: unknown): GatewayResult<void> {
    return this.base.toResult(data, (): void => undefined);
  }

  /** 読み取り RPC の戻りを、成功エンベロープのまま結果にする。 */
  toEnvelope(data: unknown): GatewayResult<RpcEnvelope> {
    return this.base.toResult(data, (envelope) => envelope);
  }
}
