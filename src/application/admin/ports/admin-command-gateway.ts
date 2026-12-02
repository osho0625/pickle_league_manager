import type { ValidationIssue } from '@/domain/common/validation-issue';
import type { Event } from '@/domain/event/event';
import type { Roster } from '@/domain/event/roster';
import type { MatchTable } from '@/domain/match-table/match-table';
import type { SlotRef } from '@/domain/match-table/slot-ref';
import type { EventId } from '@/domain/names/event-id';
import type { EventName } from '@/domain/names/event-name';
import type { PlayerName } from '@/domain/names/player-name';
import type { CurrentRound } from '@/domain/schedule/current-round';

/** ゲートウェイが返す失敗コード（RPCの戻りコード・通信失敗の分類。infra-interface-design.md 1.3）。 */
export type GatewayErrorCode =
  | 'PIN_INVALID'
  | 'LOCKED'
  | 'PIN_NOT_SET'
  | 'VALIDATION'
  | 'NOT_FOUND'
  | 'SLOT_NOT_OPEN'
  | 'NOT_REST_PLAYER'
  | 'COURT_IN_USE'
  | 'ROUND_OUT_OF_RANGE'
  | 'COMMUNICATION'
  | 'TIMEOUT'
  | 'SERVICE_UNAVAILABLE'
  | 'UNEXPECTED';

/** ゲートウェイの失敗。PINは含めない。 */
export interface GatewayFailure {
  readonly ok: false;
  readonly code: GatewayErrorCode;
  /** `PIN_INVALID` のとき、ロックまでの残り失敗許容回数。 */
  readonly remainingAttempts?: number;
  /** `LOCKED` のとき、解除までの秒数。 */
  readonly retryAfterSeconds?: number;
  /** `VALIDATION` のとき、サーバー側検証の指摘。 */
  readonly issues?: readonly ValidationIssue[];
}

/** ゲートウェイの戻り値。例外を送出せず、成功も失敗もこの型で返す。 */
export type GatewayResult<T> = { readonly ok: true; readonly value: T } | GatewayFailure;

/** 試合表置換の結果。 */
export interface ReplaceMatchTableOutcome {
  readonly roundCount: number;
  /** 置換により現在ラウンドが新しいラウンド数を超えたため、未開始へ戻した。 */
  readonly currentRoundReset: boolean;
}

/**
 * 運営操作（PIN付きRPC）の契約。実装はインフラ層が持つ。
 * 全メソッドは例外を送出せず、通信失敗も `ok:false`（`COMMUNICATION`・`TIMEOUT`・`SERVICE_UNAVAILABLE`）で返す。
 * PINはログ・例外に出さない。
 */
export interface AdminCommandGateway {
  /** PINを検証する（ロック・失敗回数の更新を含む）。 */
  verifyPin(pin: string): Promise<GatewayResult<void>>;

  /** イベントを作る。`eventId` は作成操作ごとにクライアントが採番し、同じIDの再送は作成済みとして成功する（冪等）。 */
  createEvent(pin: string, eventId: EventId, name: EventName): Promise<GatewayResult<void>>;

  /** 現在イベントを選ぶ。 */
  setCurrentEvent(pin: string, eventId: EventId): Promise<GatewayResult<void>>;

  /** `event` の名前・チーム名・設定を保存する（検証済みの値を渡す）。 */
  updateEventSettings(pin: string, event: Event): Promise<GatewayResult<void>>;

  /** 名簿を置き換える。 */
  replaceRoster(pin: string, eventId: EventId, roster: Roster): Promise<GatewayResult<void>>;

  /** 現在ラウンドを設定する（未開始は 0）。 */
  setCurrentRound(pin: string, eventId: EventId, round: CurrentRound): Promise<GatewayResult<void>>;

  /** 試合表を置き換える（原子的・冪等）。 */
  replaceMatchTable(pin: string, eventId: EventId, table: MatchTable): Promise<GatewayResult<ReplaceMatchTableOutcome>>;

  /** 枠の名前を変更する。 */
  renameSlot(pin: string, eventId: EventId, ref: SlotRef, name: PlayerName): Promise<GatewayResult<void>>;

  /** 枠をOPENにする。 */
  openSlot(pin: string, eventId: EventId, ref: SlotRef): Promise<GatewayResult<void>>;

  /** OPEN枠に休憩者を割り当てる。 */
  assignRestPlayer(pin: string, eventId: EventId, ref: SlotRef, name: PlayerName): Promise<GatewayResult<void>>;
}
