import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  AdminCommandGateway,
  GatewayErrorCode,
  GatewayResult,
  ReplaceMatchTableOutcome,
} from '@/application/admin/ports/admin-command-gateway';
import type { DataAccessErrorKind } from '@/domain/errors/data-access-error';
import type { Event } from '@/domain/event/event';
import type { Roster } from '@/domain/event/roster';
import type { MatchTable } from '@/domain/match-table/match-table';
import type { SlotRef } from '@/domain/match-table/slot-ref';
import type { EventId } from '@/domain/names/event-id';
import type { EventName } from '@/domain/names/event-name';
import type { PlayerName } from '@/domain/names/player-name';
import type { CurrentRound } from '@/domain/schedule/current-round';
import type { SupabaseErrorTranslator } from '@/infrastructure/supabase/supabase-error-translator';
import type { Logger } from '@/shared/logger';
import type { AdminRpcPayloadSerializer } from './admin-rpc-payload-serializer';
import type { AdminRpcResultMapper, RpcEnvelope } from './admin-rpc-result-mapper';

/** 通信・HTTPレベルの失敗種別から、ゲートウェイの失敗コードへの対応。 */
const CODE_OF_KIND: Readonly<Record<DataAccessErrorKind, GatewayErrorCode>> = {
  Communication: 'COMMUNICATION',
  Timeout: 'TIMEOUT',
  ServiceUnavailable: 'SERVICE_UNAVAILABLE',
  Unexpected: 'UNEXPECTED',
};

/** 成功の戻りに値がない操作用。 */
const NO_VALUE = (): void => undefined;

/** PostgREST の応答のうち、運営RPCで使う部分。 */
interface RpcResponse {
  readonly data: unknown;
  readonly error: { readonly message: string; readonly code: string; readonly hint?: string; readonly details?: string } | null;
  readonly status: number;
}

/** 枠を指すRPC引数（ラウンド・コート・位置）。 */
function slotArgs(ref: SlotRef): Record<string, unknown> {
  return { p_round: ref.round.value, p_court: ref.court.letter, p_position: ref.position.index };
}

/** 置換成功の戻りから、ラウンド数と現在ラウンドのリセット有無を読む。 */
function pickReplaceOutcome(envelope: RpcEnvelope): ReplaceMatchTableOutcome {
  const roundCount = envelope['round_count'];
  const reset = envelope['current_round_reset'];
  if (typeof roundCount !== 'number' || !Number.isInteger(roundCount) || typeof reset !== 'boolean') {
    throw new Error('admin_replace_match_table の戻りの形式が正しくありません');
  }
  return { roundCount, currentRoundReset: reset };
}

/**
 * `AdminCommandGateway` の Supabase 実装。各メソッドは `client.rpc()` を1回だけ呼ぶ（リトライしない。再送は利用者の再操作＝冪等なRPC）。
 * 例外を送出せず、通信失敗・想定外の例外も `GatewayResult` の失敗で返す。
 * PINはRPCの引数にだけ入れ、ログ・結果には出さない（UR-022）。
 * 通信系の失敗後は書き込みが実行済みか不明なため、呼び出し側は最新を再取得してから再操作させる。
 */
export class SupabaseAdminCommandGateway implements AdminCommandGateway {
  constructor(
    private readonly client: SupabaseClient,
    private readonly serializer: AdminRpcPayloadSerializer,
    private readonly resultMapper: AdminRpcResultMapper,
    private readonly translator: SupabaseErrorTranslator,
    private readonly logger: Logger,
    private readonly options: { readonly requestTimeoutMs: number },
  ) {}

  /** `admin_verify_pin` でPINを検証する（ロック・失敗回数の更新はサーバー側）。 */
  verifyPin(pin: string): Promise<GatewayResult<void>> {
    return this.call('admin_verify_pin', { p_pin: pin }, NO_VALUE);
  }

  /** `admin_create_event`。同じ `eventId` の再送は作成済みとして成功する。 */
  createEvent(pin: string, eventId: EventId, name: EventName): Promise<GatewayResult<void>> {
    return this.call('admin_create_event', { p_pin: pin, p_event_id: eventId.value, p_name: name.value }, NO_VALUE);
  }

  /** `admin_set_current_event`。 */
  setCurrentEvent(pin: string, eventId: EventId): Promise<GatewayResult<void>> {
    return this.call('admin_set_current_event', { p_pin: pin, p_event_id: eventId.value }, NO_VALUE);
  }

  /** `admin_update_event_settings`。名前・チーム名・開始時刻・試合の長さ・コート数を保存する。 */
  updateEventSettings(pin: string, event: Event): Promise<GatewayResult<void>> {
    return this.call('admin_update_event_settings', { p_pin: pin, ...this.serializer.event(event) }, NO_VALUE);
  }

  /** `admin_replace_roster`。 */
  replaceRoster(pin: string, eventId: EventId, roster: Roster): Promise<GatewayResult<void>> {
    const { team1, team2 } = this.serializer.roster(roster);
    return this.call('admin_replace_roster', { p_pin: pin, p_event_id: eventId.value, p_team1: team1, p_team2: team2 }, NO_VALUE);
  }

  /** `admin_set_current_round`（0=未開始）。 */
  setCurrentRound(pin: string, eventId: EventId, round: CurrentRound): Promise<GatewayResult<void>> {
    return this.call('admin_set_current_round', { p_pin: pin, p_event_id: eventId.value, p_round: round.toInt() }, NO_VALUE);
  }

  /** `admin_replace_match_table`（原子的・冪等）。成功時はラウンド数と現在ラウンドのリセット有無を返す。 */
  replaceMatchTable(pin: string, eventId: EventId, table: MatchTable): Promise<GatewayResult<ReplaceMatchTableOutcome>> {
    return this.call(
      'admin_replace_match_table',
      { p_pin: pin, p_event_id: eventId.value, p_matches: this.serializer.matches(table) },
      pickReplaceOutcome,
    );
  }

  /** `admin_rename_slot`。 */
  renameSlot(pin: string, eventId: EventId, ref: SlotRef, name: PlayerName): Promise<GatewayResult<void>> {
    return this.call('admin_rename_slot', { p_pin: pin, p_event_id: eventId.value, ...slotArgs(ref), p_name: name.value }, NO_VALUE);
  }

  /** `admin_open_slot`。 */
  openSlot(pin: string, eventId: EventId, ref: SlotRef): Promise<GatewayResult<void>> {
    return this.call('admin_open_slot', { p_pin: pin, p_event_id: eventId.value, ...slotArgs(ref) }, NO_VALUE);
  }

  /** `admin_assign_rest_player`。 */
  assignRestPlayer(pin: string, eventId: EventId, ref: SlotRef, name: PlayerName): Promise<GatewayResult<void>> {
    return this.call(
      'admin_assign_rest_player',
      { p_pin: pin, p_event_id: eventId.value, ...slotArgs(ref), p_name: name.value },
      NO_VALUE,
    );
  }

  /** RPCを1回呼び、通信失敗・サーバーの失敗エンベロープ・想定外の例外をすべて `GatewayResult` にそろえる。 */
  private async call<T>(
    rpc: string,
    args: Record<string, unknown>,
    pick: (envelope: RpcEnvelope) => T,
  ): Promise<GatewayResult<T>> {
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

  /**
   * 通信・HTTPレベルの失敗を分類して失敗結果にする。
   * 失敗の詳細は `SupabaseErrorTranslator` がログに残す（ここでは二重に計上しない）。PINは含まれない。
   */
  private transportFailure(cause: unknown, rpc: string): GatewayResult<never> {
    const error = this.translator.translate(cause, rpc);
    this.logger.debug(`${rpc} の通信失敗を結果に変換しました（${error.kind}）`);
    return { ok: false, code: CODE_OF_KIND[error.kind] };
  }
}
