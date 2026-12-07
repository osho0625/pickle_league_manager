import type { GatewayResult } from '@/application/admin/ports/admin-command-gateway';
import type { AdminToken } from '@/application/admin/ports/admin-login';
import type { PracticeState, PracticeStateReader } from '@/application/admin/ports/practice-state-reader';
import type { Logger } from '@/shared/logger';
import { mapPracticeState } from './practice-state-mapper';
import type { PracticeRpcTransport } from './practice-rpc-transport';

/** 運営の練習の状態を practice_get_state で読む。失敗は GatewayResult の失敗で返し、例外を送出しない。 */
export class SupabasePracticeStateReader implements PracticeStateReader {
  constructor(
    private readonly transport: PracticeRpcTransport,
    private readonly logger: Logger,
  ) {}

  async read(token: AdminToken): Promise<GatewayResult<PracticeState>> {
    const result = await this.transport.invoke('practice_get_state', { p_token: token });
    if (!result.ok) {
      return result;
    }
    try {
      return { ok: true, value: mapPracticeState(result.value) };
    } catch (cause) {
      this.logger.error('練習の状態の形式が正しくありません', cause);
      return { ok: false, code: 'UNEXPECTED' };
    }
  }
}