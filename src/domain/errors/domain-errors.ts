import type { ValidationIssue } from '@/domain/common/validation-issue';
import type { CourtId } from '@/domain/schedule/court-id';
import type { PlayerName } from '@/domain/names/player-name';
import type { SlotRef } from '@/domain/match-table/slot-ref';

/** ドメイン固有の例外の共通親。`code` は種別の識別子。 */
export class DomainError extends Error {
  readonly code: string;

  constructor(code: string, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = new.target.name;
    this.code = code;
  }
}

/** 値オブジェクト・ドメイン操作の入力が制約を満たさない。 */
export class DomainValidationError extends DomainError {
  readonly issues: readonly ValidationIssue[];

  constructor(issues: readonly ValidationIssue[]) {
    const summary = issues.map((issue) => `${issue.field}:${issue.code}`).join(', ');
    super('VALIDATION', `入力が制約を満たしません (${summary})`);
    this.issues = issues;
  }
}

/** 枠の位置を「ラウンド R・コート C・位置 P」の形にする。 */
function describeRef(ref: SlotRef): string {
  return `ラウンド${ref.round.value}・コート${ref.court.letter}・位置${ref.position.index}`;
}

/** 存在しないラウンド・コートの枠を指定した。 */
export class SlotNotFoundError extends DomainError {
  readonly ref: SlotRef;

  constructor(ref: SlotRef) {
    super('SLOT_NOT_FOUND', `指定された枠が存在しません (${describeRef(ref)})`);
    this.ref = ref;
  }
}

/** OPENでない枠へ休憩者を割り当てようとした。 */
export class SlotNotOpenError extends DomainError {
  readonly ref: SlotRef;

  constructor(ref: SlotRef) {
    super('SLOT_NOT_OPEN', `指定された枠はOPENではありません (${describeRef(ref)})`);
    this.ref = ref;
  }
}

/** 休憩者でない名前をOPEN枠へ割り当てようとした。 */
export class NotRestPlayerError extends DomainError {
  readonly ref: SlotRef;
  readonly playerName: PlayerName;

  constructor(ref: SlotRef, playerName: PlayerName) {
    super('NOT_REST_PLAYER', `${playerName.value} は指定ラウンドの休憩者ではありません (${describeRef(ref)})`);
    this.ref = ref;
    this.playerName = playerName;
  }
}

/** 使用中のコートより小さいコート数へ変更しようとした。 */
export class CourtInUseError extends DomainError {
  readonly highestUsedCourt: CourtId;

  constructor(highestUsedCourt: CourtId) {
    super('COURT_IN_USE', `コート${highestUsedCourt.letter}が試合表で使用中のため、コート数を減らせません`);
    this.highestUsedCourt = highestUsedCourt;
  }
}

/** 現在ラウンドを範囲外（未開始〜最終ラウンド以外）へ切り替えようとした。 */
export class RoundOutOfRangeError extends DomainError {
  readonly target: number;
  /** 最終ラウンド。未開始側（前へ戻れない）の場合など、上限が関係しないときは null。 */
  readonly roundCount: number | null;

  constructor(target: number, roundCount: number | null) {
    const range = roundCount === null ? '' : `（最終ラウンド: ${roundCount}）`;
    super('ROUND_OUT_OF_RANGE', `ラウンド ${target} は範囲外です${range}`);
    this.target = target;
    this.roundCount = roundCount;
  }
}
