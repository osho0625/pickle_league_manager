import type { SupabaseClient } from '@supabase/supabase-js';
import type { DevErrorCode, DevGateway, DevResult, DevTeamEntry } from '@/application/dev/ports/dev-gateway';
import type { DataAccessErrorKind } from '@/domain/errors/data-access-error';
import { DisplayMode } from '@/domain/team/display-mode';
import { TeamDisplayName } from '@/domain/team/team-display-name';
import { TeamId } from '@/domain/team/team-id';
import type { SupabaseErrorTranslator } from '@/infrastructure/supabase/supabase-error-translator';
import type { Logger } from '@/shared/logger';
import type { DevRpcEnvelope, DevRpcResultMapper } from './dev-rpc-result-mapper';
import type { DevRpcSerializer } from './dev-rpc-serializer';
/** 通信・HTTPレベルの失敗種別から、開発者操作の失敗コードへの対応。 */
const CODE_OF_KIND: Readonly<Record<DataAccessErrorKind, DevErrorCode>> = {
  Communication: 'COMMUNICATION',
  Timeout: 'TIMEOUT',
  ServiceUnavailable: 'SERVICE_UNAVAILABLE',
  Unexpected: 'UNEXPECTED',
};
const NO_VALUE = (): void => undefined;
/** PostgREST の応答のうち、開発者RPCで使う部分。 */
interface RpcResponse {
  readonly data: unknown;
  readonly error: {
    readonly message: string;
    readonly code: string;
    readonly hint?: string;
    readonly details?: string;
  } | null;
  readonly status: number;
}
/** 一覧の戻り（`teams` の配列）を `DevTeamEntry` にする。形が違えば例外（`UNEXPECTED` になる）。 */
function pickTeams(envelope: DevRpcEnvelope): readonly DevTeamEntry[] {
  const raw = envelope['teams'];
  if (!Array.isArray(raw)) {
    throw new Error('dev_list_teams の戻りの形式が正しくありません');
  }
  return raw.map((item: unknown): DevTeamEntry => {
    if (typeof item !== 'object' || item === null) {
      throw new Error('dev_list_teams の戻りの形式が正しくありません');
    }
    const entry = item as DevRpcEnvelope;
    const id = typeof entry['id'] === 'string' ? TeamId.tryCreate(entry['id']) : null;
    if (id === null || typeof entry['display_name'] !== 'string') {
      throw new Error('dev_list_teams の戻りの形式が正しくありません');
    }
    const mode = typeof entry['mode'] === 'string' ? entry['mode'] : null;
    return {
      id,
      displayName: TeamDisplayName.create(entry['display_name']),
      mode: DisplayMode.fromServer(mode),
    };
  });
}
/**
 * `DevGateway` の Supabase 実装（開発者RPC 6本）。例外を送出せず、通信失敗もサーバーの失敗も `DevResult` にそろえる。
 * 開発者PINは引数としてのみ扱い、ログ・例外に含めない。通信失敗の後は実行済みか不明なため、呼び出し側は一覧を読み直してから再操作させる。
 */
export class SupabaseDevGateway implements DevGateway {
  constructor(
    private readonly client: SupabaseClient,
    private readonly serializer: DevRpcSerializer,
    private readonly resultMapper: DevRpcResultMapper,
    private readonly translator: SupabaseErrorTranslator,
    private readonly logger: Logger,
    private readonly options: { readonly requestTimeoutMs: number },
  ) {}
  /** `dev_login`。 */
  login(pin: string): Promise<DevResult<void>> {
    return this.call('dev_login', this.serializer.login(pin), NO_VALUE);
  }
  /** `dev_list_teams`。 */
  listTeams(pin: string): Promise<DevResult<readonly DevTeamEntry[]>> {
    return this.call('dev_list_teams', this.serializer.listTeams(pin), pickTeams);
  }
  /** `dev_create_team`。 */
  createTeam(pin: string, teamId: TeamId, displayName: TeamDisplayName, newPin: string): Promise<DevResult<void>> {
    return this.call('dev_create_team', this.serializer.createTeam(pin, teamId, displayName, newPin), NO_VALUE);
  }
  /** `dev_rename_team`。 */
  renameTeam(pin: string, teamId: TeamId, displayName: TeamDisplayName): Promise<DevResult<void>> {
    return this.call('dev_rename_team', this.serializer.renameTeam(pin, teamId, displayName), NO_VALUE);
  }
  /** `dev_reset_operator_pin`。 */
  resetOperatorPin(pin: string, teamId: TeamId, newPin: string): Promise<DevResult<void>> {
    return this.call('dev_reset_operator_pin', this.serializer.resetOperatorPin(pin, teamId, newPin), NO_VALUE);
  }
  /** `dev_delete_team`。 */
  deleteTeam(pin: string, teamId: TeamId, confirmTeamId: string): Promise<DevResult<void>> {
    return this.call('dev_delete_team', this.serializer.deleteTeam(pin, teamId, confirmTeamId), NO_VALUE);
  }
  /** RPCを1回呼び、通信失敗・サーバーの失敗・想定外の形をすべて `DevResult` にそろえる。 */
  private async call<T>(rpc: string, args: Record<string, unknown>, pick: (envelope: DevRpcEnvelope) => T): Promise<DevResult<T>> {
    let response: RpcResponse;
    try {
      response = await this.client.rpc(rpc, args).abortSignal(AbortSignal.timeout(this.options.requestTimeoutMs));
    } catch (cause) {
      return this.transportFailure(cause, rpc);
    }
    if (response.error !== null) {
      const { message, code, hint, details } = response.error;
      return this.transportFailure({ message, code, hint, details, status: response.status }, rpc);
    }
    return this.resultMapper.toResult(response.data, pick);
  }
  /** 通信・HTTPレベルの失敗を分類して失敗結果にする。詳細は `SupabaseErrorTranslator` がログに残す（PINを含まない）。 */
  private transportFailure(cause: unknown, rpc: string): DevResult<never> {
    const error = this.translator.translate(cause, rpc);
    this.logger.debug(`${rpc} の通信失敗を結果に変換しました（${error.kind}）`);
    return { ok: false, code: CODE_OF_KIND[error.kind] };
  }
}
