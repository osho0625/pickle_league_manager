import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  AdminCommandGateway,
  GatewayErrorCode,
  GatewayResult,
  ImportMatchTableOutcome,
  OpenFromRoundOutcome,
  RestoreOpenSlotsOutcome,
} from '@/application/admin/ports/admin-command-gateway';
import type { DataAccessErrorKind } from '@/domain/errors/data-access-error';
import type { Event } from '@/domain/event/event';
import type { Roster } from '@/domain/event/roster';
import type { MatchTable } from '@/domain/match-table/match-table';
import { SlotPosition } from '@/domain/match-table/slot-position';
import { SlotRef } from '@/domain/match-table/slot-ref';
import type { EventId } from '@/domain/names/event-id';
import type { EventName } from '@/domain/names/event-name';
import { PlayerName } from '@/domain/names/player-name';
import { CourtId } from '@/domain/schedule/court-id';
import type { CurrentRound } from '@/domain/schedule/current-round';
import { RoundNumber } from '@/domain/schedule/round-number';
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

/** 枠を `{ round, court, position }` にする（`p_slots` の1要素）。 */
function slotRefPayload(ref: SlotRef): { round: number; court: string; position: number } {
  return { round: ref.round.value, court: ref.court.letter, position: ref.position.index };
}

/** 戻りの整数を読む。整数でなければ形式エラー（`AdminRpcResultMapper` が `UNEXPECTED` にする）。 */
function pickInteger(envelope: RpcEnvelope, key: string, rpc: string): number {
  const value = envelope[key];
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    throw new Error(`${rpc} の戻りの形式が正しくありません`);
  }
  return value;
}

/** 戻りの整数または null を、ラウンド番号または null にする。 */
function pickAbsentRound(envelope: RpcEnvelope, rpc: string): RoundNumber | null {
  return envelope['previous_absent_from_round'] === null ? null : RoundNumber.of(pickInteger(envelope, 'previous_absent_from_round', rpc));
}

/** 戻りの `slots`（`{ round, court, position }` の配列）を枠の指定にする。 */
function pickSlotRefs(envelope: RpcEnvelope, rpc: string): SlotRef[] {
  const raw = envelope['slots'];
  if (!Array.isArray(raw)) {
    throw new Error(`${rpc} の戻りの形式が正しくありません`);
  }
  return raw.map((item: unknown) => {
    if (typeof item !== 'object' || item === null) {
      throw new Error(`${rpc} の戻りの形式が正しくありません`);
    }
    const entry = item as RpcEnvelope;
    const court = entry['court'];
    if (typeof court !== 'string') {
      throw new Error(`${rpc} の戻りの形式が正しくありません`);
    }
    return SlotRef.of(RoundNumber.of(pickInteger(entry, 'round', rpc)), CourtId.of(court), SlotPosition.of(pickInteger(entry, 'position', rpc)));
  });
}

/** 取込成功の戻りから、ラウンド数・現在ラウンドのリセット有無・出場者数を読む。 */
function pickImportOutcome(envelope: RpcEnvelope): ImportMatchTableOutcome {
  const rpc = 'admin_import_match_table';
  const reset = envelope['current_round_reset'];
  if (typeof reset !== 'boolean') {
    throw new Error(`${rpc} の戻りの形式が正しくありません`);
  }
  return { roundCount: pickInteger(envelope, 'round_count', rpc), currentRoundReset: reset, rosterCount: pickInteger(envelope, 'roster_count', rpc) };
}

/** OPEN化成功の戻りから、名前（変更なしは null）・OPENにした枠・変更前の欠席の開始ラウンドを読む。 */
function pickOpenOutcome(envelope: RpcEnvelope): OpenFromRoundOutcome {
  const rpc = 'admin_open_slot_from_round';
  const name = envelope['name'];
  if (name !== null && typeof name !== 'string') {
    throw new Error(`${rpc} の戻りの形式が正しくありません`);
  }
  return { name: name === null ? null : PlayerName.of(name), slots: pickSlotRefs(envelope, rpc), previousAbsentFromRound: pickAbsentRound(envelope, rpc) };
}

/** 取り消し成功の戻りから、戻した枠の数と戻さなかった枠の数を読む。 */
function pickRestoreOutcome(envelope: RpcEnvelope): RestoreOpenSlotsOutcome {
  const rpc = 'admin_restore_open_slots';
  return { restoredCount: pickInteger(envelope, 'restored_count', rpc), skippedCount: pickInteger(envelope, 'skipped_count', rpc) };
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

  /** `admin_set_current_round`（0=未開始）。 */
  setCurrentRound(pin: string, eventId: EventId, round: CurrentRound): Promise<GatewayResult<void>> {
    return this.call('admin_set_current_round', { p_pin: pin, p_event_id: eventId.value, p_round: round.toInt() }, NO_VALUE);
  }

  /**
   * `admin_import_match_table`（原子的・冪等）。試合表を置換し、名簿を同じ呼び出しで作り直す。
   * `roster` が null なら `p_roster` のキーを送らない（DB が試合表から名簿を作る。JSON の null は送らない）。指定があればその名簿・欠席者で復元する。
   */
  importMatchTable(pin: string, eventId: EventId, table: MatchTable, roster: Roster | null): Promise<GatewayResult<ImportMatchTableOutcome>> {
    const args: Record<string, unknown> = { p_pin: pin, p_event_id: eventId.value, p_matches: this.serializer.matches(table) };
    if (roster !== null) {
      args['p_roster'] = this.serializer.roster(roster);
    }
    return this.call('admin_import_match_table', args, pickImportOutcome);
  }
  /** `admin_rename_slot`。 */
  renameSlot(pin: string, eventId: EventId, ref: SlotRef, name: PlayerName): Promise<GatewayResult<void>> {
    return this.call('admin_rename_slot', { p_pin: pin, p_event_id: eventId.value, ...slotArgs(ref), p_name: name.value }, NO_VALUE);
  }

  /** `admin_open_slot_from_round`。起点の枠の名前を、そのラウンド以降の同名の枠すべてでOPENにし、欠席者を記録する。起点がOPENなら変更なしで成功する。 */
  openSlotFromRound(pin: string, eventId: EventId, ref: SlotRef): Promise<GatewayResult<OpenFromRoundOutcome>> {
    return this.call('admin_open_slot_from_round', { p_pin: pin, p_event_id: eventId.value, ...slotArgs(ref) }, pickOpenOutcome);
  }

  /** `admin_restore_open_slots`。OPEN化した枠を元の名前へ戻し、欠席の記録を戻す。別の名前に変わった枠は戻さず件数に数える。 */
  restoreOpenSlots(
    pin: string,
    eventId: EventId,
    name: PlayerName,
    slots: readonly SlotRef[],
    previousAbsentFromRound: RoundNumber | null,
  ): Promise<GatewayResult<RestoreOpenSlotsOutcome>> {
    const args = {
      p_pin: pin,
      p_event_id: eventId.value,
      p_name: name.value,
      p_slots: slots.map(slotRefPayload),
      p_previous_absent_from_round: previousAbsentFromRound?.value ?? null,
    };
    return this.call('admin_restore_open_slots', args, pickRestoreOutcome);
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
