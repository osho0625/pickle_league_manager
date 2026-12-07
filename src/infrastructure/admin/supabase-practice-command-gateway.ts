import type { GatewayResult } from '@/application/admin/ports/admin-command-gateway';
import type { AdminToken } from '@/application/admin/ports/admin-login';
import type { PracticeChange, PracticeRpcName } from '@/application/admin/ports/practice-change';
import type { PracticeCommandGateway } from '@/application/admin/ports/practice-command-gateway';
import type { PracticeRpcSerializer } from './practice-rpc-serializer';
import type { PracticeRpcTransport } from './practice-rpc-transport';

type Args = PracticeChange['args'];

/**
 * `PracticeCommandGateway` の Supabase 実装。各メソッドは RPC を1回だけ呼び（リトライなし）、
 * 例外を送出せず `GatewayResult` で返す。画面用の `roundKey` は送信前に除く。
 */
export class SupabasePracticeCommandGateway implements PracticeCommandGateway {
  constructor(
    private readonly transport: PracticeRpcTransport,
    private readonly serializer: PracticeRpcSerializer,
  ) {}

  upsertMember(token: AdminToken, args: Args): Promise<GatewayResult<void>> {
    return this.send('upsertMember', token, args);
  }
  importMembers(token: AdminToken, args: Args): Promise<GatewayResult<void>> {
    return this.send('importMembers', token, args);
  }
  deleteMember(token: AdminToken, args: Args): Promise<GatewayResult<void>> {
    return this.send('deleteMember', token, args);
  }
  setParticipation(token: AdminToken, args: Args): Promise<GatewayResult<void>> {
    return this.send('setParticipation', token, args);
  }
  setMatchups(token: AdminToken, args: Args): Promise<GatewayResult<void>> {
    return this.send('setMatchups', token, args);
  }
  setMemberSettings(token: AdminToken, args: Args): Promise<GatewayResult<void>> {
    return this.send('setMemberSettings', token, args);
  }
  setAllParticipation(token: AdminToken, args: Args): Promise<GatewayResult<void>> {
    return this.send('setAllParticipation', token, args);
  }
  saveRound(token: AdminToken, args: Args): Promise<GatewayResult<void>> {
    return this.send('saveRound', token, args);
  }
  setResult(token: AdminToken, args: Args): Promise<GatewayResult<void>> {
    return this.send('setResult', token, args);
  }
  clearResult(token: AdminToken, args: Args): Promise<GatewayResult<void>> {
    return this.send('clearResult', token, args);
  }

  async clearAll(token: AdminToken): Promise<GatewayResult<void>> {
    const result = await this.transport.invoke('practice_clear_all', { p_token: token });
    return result.ok ? { ok: true, value: undefined } : result;
  }

  private async send(rpc: PracticeRpcName, token: AdminToken, args: Args): Promise<GatewayResult<void>> {
    // roundKey は畳み込み用でサーバーへは送らない（serializer も参照しないが、渡す前に取り除く）。
    const payload = Object.fromEntries(Object.entries(args).filter(([key]) => key !== 'roundKey'));
    const call = this.serializer.serialize(rpc, token, payload);
    const result = await this.transport.invoke(call.fn, call.params);
    return result.ok ? { ok: true, value: undefined } : result;
  }
}
