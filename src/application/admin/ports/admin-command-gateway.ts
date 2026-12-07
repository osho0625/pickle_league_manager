import type { AdminToken } from '@/application/admin/ports/admin-login';
import type { ValidationIssue } from '@/domain/common/validation-issue';
import type { Event } from '@/domain/event/event';
import type { Roster } from '@/domain/event/roster';
import type { MatchTable } from '@/domain/match-table/match-table';
import type { RenameScope } from '@/domain/match-table/rename-plan';
import type { SlotRef } from '@/domain/match-table/slot-ref';
import type { DisplayMode } from '@/domain/team/display-mode';
import type { TeamId } from '@/domain/team/team-id';
import type { EventId } from '@/domain/names/event-id';
import type { EventName } from '@/domain/names/event-name';
import type { PlayerName } from '@/domain/names/player-name';
import type { CurrentRound } from '@/domain/schedule/current-round';
import type { RoundNumber } from '@/domain/schedule/round-number';

/** ゲートウェイが返す失敗コード（RPCの戻りコード・通信失敗の分類。infra-interface-design.md 1.3）。 */
export type GatewayErrorCode =
  | 'PIN_INVALID'
  | 'TOKEN_INVALID'
  | 'LOCKED'
  | 'PIN_NOT_SET'
  | 'VALIDATION'
  | 'NOT_FOUND'
  | 'SLOT_NOT_OPEN'
  | 'NOT_REST_PLAYER'
  | 'COURT_IN_USE'
  | 'ROUND_OUT_OF_RANGE'
  | 'NAME_ALREADY_IN_ROUND'
  | 'NAME_ABSENT_IN_ROUND'
  | 'ROSTER_FULL'
  | 'DUPLICATE'
  | 'RESULT_OUT_OF_RANGE'
  | 'COMMUNICATION'
  | 'TIMEOUT'
  | 'SERVICE_UNAVAILABLE'
  | 'UNEXPECTED';

/** ログイン成功の結果。 */
export interface LoginResult {
  readonly token: AdminToken;
  readonly teamId: TeamId;
  readonly displayName: string;
  readonly mode: DisplayMode;
}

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
  /** `NAME_ALREADY_IN_ROUND`・`NAME_ABSENT_IN_ROUND` のとき、該当する名前とラウンド（昇順）。 */
  readonly conflict?: { readonly name: string; readonly rounds: readonly number[] };
}

/** ゲートウェイの戻り値。例外を送出せず、成功も失敗もこの型で返す。 */
export type GatewayResult<T> = { readonly ok: true; readonly value: T } | GatewayFailure;

/** 試合表の取込（試合表と名簿の置換）の結果。 */
export interface ImportMatchTableOutcome {
  readonly roundCount: number;
  /** 置換により現在ラウンドが新しいラウンド数を超えたため、未開始へ戻した。 */
  readonly currentRoundReset: boolean;
  /** 取込後の名簿の人数。 */
  readonly rosterCount: number;
}

/** OPEN 化（起点ラウンド以降の同名の枠）の結果。変更なしのとき `name` は null、`slots` は空。 */
export interface OpenFromRoundOutcome {
  readonly name: PlayerName | null;
  /** OPEN にした枠。 */
  readonly slots: readonly SlotRef[];
  /** OPEN 化の前の欠席の開始ラウンド。欠席でなければ null。 */
  readonly previousAbsentFromRound: RoundNumber | null;
}

/** OPEN 化の取り消しの結果。 */
export interface RestoreOpenSlotsOutcome {
  /** 名前を戻した枠の数。 */
  readonly restoredCount: number;
  /** すでに別の名前に変わっていたため戻さなかった枠の数。 */
  readonly skippedCount: number;
}

/** 範囲指定の名前変更の結果。変更なし・起点が OPEN だったときは `name` が null（変更なしでは `slots` も空）。 */
export interface RenameMemberOutcome {
  /** 変更前の名前。 */
  readonly name: PlayerName | null;
  readonly newName: PlayerName;
  /** 有効な範囲（起点が OPEN だった場合は `SLOT`）。 */
  readonly scope: RenameScope;
  /** 名前を変えた枠（昇順。起点を含む）。 */
  readonly slots: readonly SlotRef[];
  /** 変更前の欠席の開始ラウンド。欠席でなければ null。 */
  readonly previousAbsentFromRound: RoundNumber | null;
  /** 新しい名前を名簿に追加したか。 */
  readonly rosterAdded: boolean;
  /** 旧名を名簿から外したときの、除外前の通し番号（外さなければ null）。 */
  readonly rosterRemovedIndex: number | null;
  /** 旧名の欠席の記録を書いたか。 */
  readonly absenceRecorded: boolean;
}

/** 名前変更の取り消しの依頼。`RenameMemberOutcome` の値をそのまま渡す。 */
export interface RestoreRenameRequest {
  readonly oldName: PlayerName;
  readonly newName: PlayerName;
  readonly slots: readonly SlotRef[];
  readonly scope: RenameScope;
  readonly previousAbsentFromRound: RoundNumber | null;
  readonly rosterAdded: boolean;
  readonly rosterRemovedIndex: number | null;
}

/** 名前変更の取り消しの結果。 */
export interface RestoreRenameOutcome {
  /** 名前を戻した枠の数。 */
  readonly restoredCount: number;
  /** すでに別の名前に変わっていたため戻さなかった枠の数。 */
  readonly skippedCount: number;
  /** 名簿を計画どおり戻せたか（戻す必要がなければ真）。 */
  readonly rosterRestored: boolean;
}

/**
 * 運営操作（トークン付きRPC）の契約。実装はインフラ層が持つ。
 * 全メソッドは例外を送出せず、通信失敗も `ok:false`（`COMMUNICATION`・`TIMEOUT`・`SERVICE_UNAVAILABLE`）で返す。
 * PIN・トークンはログ・例外に出さない。
 */
export interface AdminCommandGateway {
  /** チームIDと運営PINでログインし、トークンを得る（ロック・失敗回数の更新はサーバー側）。 */
  login(teamId: string, pin: string): Promise<GatewayResult<LoginResult>>;

  /** トークンを失効させる。すでに無効でもサーバーは成功を返す（冪等）。 */
  logout(token: AdminToken): Promise<GatewayResult<void>>;

  /** チームの表示モード（練習・交流戦）を切り替える。 */
  setMode(token: AdminToken, mode: 'practice' | 'match'): Promise<GatewayResult<void>>;

  /** イベントを作る。`eventId` は作成操作ごとにクライアントが採番し、同じIDの再送は作成済みとして成功する（冪等）。 */
  createEvent(token: AdminToken, eventId: EventId, name: EventName): Promise<GatewayResult<void>>;

  /** 現在イベントを選ぶ。 */
  setCurrentEvent(token: AdminToken, eventId: EventId): Promise<GatewayResult<void>>;

  /** `event` の名前・チーム名・設定を保存する（検証済みの値を渡す）。 */
  updateEventSettings(token: AdminToken, event: Event): Promise<GatewayResult<void>>;

  /** 現在ラウンドを設定する（未開始は 0）。 */
  setCurrentRound(token: AdminToken, eventId: EventId, round: CurrentRound): Promise<GatewayResult<void>>;

  /**
   * 試合表を取り込む（原子的・冪等）。`roster` が null なら試合表の出場者から名簿を作り、指定があればその名簿・欠席者で復元する。
   */
  importMatchTable(token: AdminToken, eventId: EventId, table: MatchTable, roster: Roster | null): Promise<GatewayResult<ImportMatchTableOutcome>>;

  /**
   * 起点の枠の名前を、そのラウンド以降のすべての同名の枠でOPENにし、欠席者を記録する。
   * 起点がすでにOPENなら変更なしで成功する。
   */
  openSlotFromRound(token: AdminToken, eventId: EventId, ref: SlotRef): Promise<GatewayResult<OpenFromRoundOutcome>>;

  /** `openSlotFromRound` の結果を元に戻す。すでに別の名前に変わっていた枠は戻さず、件数に数える。 */
  restoreOpenSlots(
    token: AdminToken,
    eventId: EventId,
    name: PlayerName,
    slots: readonly SlotRef[],
    previousAbsentFromRound: RoundNumber | null,
  ): Promise<GatewayResult<RestoreOpenSlotsOutcome>>;

  /**
   * 範囲を指定して名前を変更する（枠・名簿・欠席の記録を1回の操作で）。重複・欠席・名簿の上限は
   * `NAME_ALREADY_IN_ROUND`・`NAME_ABSENT_IN_ROUND`・`ROSTER_FULL` の失敗で返し、何も保存しない。
   * 新しい名前が旧名と同じ（変更なし）なら何も保存せず成功する（`name` は null・`slots` は空）。
   */
  renameMember(token: AdminToken, eventId: EventId, ref: SlotRef, name: PlayerName, scope: RenameScope): Promise<GatewayResult<RenameMemberOutcome>>;

  /** `renameMember` の結果を元に戻す。すでに別の名前に変わっていた枠は戻さず、件数に数える。 */
  restoreRenameMember(token: AdminToken, eventId: EventId, request: RestoreRenameRequest): Promise<GatewayResult<RestoreRenameOutcome>>;

  /** OPEN枠に休憩者を割り当てる。 */
  assignRestPlayer(token: AdminToken, eventId: EventId, ref: SlotRef, name: PlayerName): Promise<GatewayResult<void>>;
}
