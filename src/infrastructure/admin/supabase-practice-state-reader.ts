import type { GatewayErrorCode, GatewayFailure, GatewayResult } from '@/application/admin/ports/admin-command-gateway';
import type { AdminToken } from '@/application/admin/ports/admin-login';
import type { PracticeStateCacheBinding } from '@/application/admin/ports/practice-state-cache';
import type { PracticeState, PracticeStateReader } from '@/application/admin/ports/practice-state-reader';
import type { Logger } from '@/shared/logger';
import { mapPracticeState } from './practice-state-mapper';
import type { PracticeRpcTransport } from './practice-rpc-transport';

/** 端末の写しで代える失敗（サービスに届かなかった場合だけ）。 */
const OFFLINE_CODES: readonly GatewayErrorCode[] = ['COMMUNICATION', 'TIMEOUT', 'SERVICE_UNAVAILABLE'];

/** 運営の練習の状態を practice_get_state で読む。失敗は GatewayResult の失敗で返し、例外を送出しない。 */
export class SupabasePracticeStateReader implements PracticeStateReader {
  constructor(
    private readonly transport: PracticeRpcTransport,
    private readonly logger: Logger,
    private readonly cache?: PracticeStateCacheBinding,
  ) {}

  async read(token: AdminToken): Promise<GatewayResult<PracticeState>> {
    // チームは読み取りを始める前に確定する（読み取り中にチームが変わっても、他チームの写しを保存・返却しない）。
    const teamId = this.cache?.teamId() ?? null;
    const result = await this.transport.invoke('practice_get_state', { p_token: token });
    // 読み取り中にログアウト・チーム切替が起きていたら、他チームの状態も写しも返さず失敗で返す（画面・写しに混ぜない）。
    if ((this.cache?.teamId() ?? null) !== teamId) {
      return { ok: false, code: 'UNEXPECTED' };
    }
    if (!result.ok) {
      return this.fallback(result, teamId);
    }
    try {
      const state = mapPracticeState(result.value);
      if (teamId !== null) {
        this.cache?.store.save(teamId, result.value as Readonly<Record<string, unknown>>);
      }
      return { ok: true, value: state };
    } catch (cause) {
      this.logger.error('練習の状態の形式が正しくありません', cause);
      return { ok: false, code: 'UNEXPECTED' };
    }
  }

  /** 通信できなかったときだけ、端末に残した直近の写しを返す（AC-040）。トークン無効などはそのまま失敗で返す。 */
  private fallback(failure: GatewayFailure, teamId: string | null): GatewayResult<PracticeState> {
    if (teamId === null || !OFFLINE_CODES.includes(failure.code)) {
      return failure;
    }
    const cached = this.cache?.store.load(teamId) ?? null;
    if (cached === null) {
      return failure;
    }
    try {
      this.logger.warning('通信できないため、端末に残した直近の練習の状態を使います');
      return { ok: true, value: { ...mapPracticeState(cached), fromCache: true } };
    } catch {
      return failure;
    }
  }
}