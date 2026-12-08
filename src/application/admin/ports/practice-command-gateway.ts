import type { AdminToken } from '@/application/admin/ports/admin-login';
import type { GatewayResult } from '@/application/admin/ports/admin-command-gateway';
import type { PracticeChange } from '@/application/admin/ports/practice-change';

/**
 * 練習の書き込み RPC（W19〜W29）のポート。各メソッドは PracticeChange.args をそのまま受ける。
 * 失敗は値で返し、例外を送出しない。DUPLICATE・RESULT_OUT_OF_RANGE は実装側で VALIDATION に写す（DS候補）。
 */
export interface PracticeCommandGateway {
  upsertMember(token: AdminToken, args: PracticeChange['args']): Promise<GatewayResult<void>>;
  importMembers(token: AdminToken, args: PracticeChange['args']): Promise<GatewayResult<void>>;
  deleteMember(token: AdminToken, args: PracticeChange['args']): Promise<GatewayResult<void>>;
  setParticipation(token: AdminToken, args: PracticeChange['args']): Promise<GatewayResult<void>>;
  setMatchups(token: AdminToken, args: PracticeChange['args']): Promise<GatewayResult<void>>;
  setMemberSettings(token: AdminToken, args: PracticeChange['args']): Promise<GatewayResult<void>>;
  setAllParticipation(token: AdminToken, args: PracticeChange['args']): Promise<GatewayResult<void>>;
  saveRound(token: AdminToken, args: PracticeChange['args']): Promise<GatewayResult<void>>;
  setResult(token: AdminToken, args: PracticeChange['args']): Promise<GatewayResult<void>>;
  clearResult(token: AdminToken, args: PracticeChange['args']): Promise<GatewayResult<void>>;
  /** 練習の記録をすべて消す（キューを経由しない。O-5）。 */
  clearAll(token: AdminToken): Promise<GatewayResult<void>>;
}
