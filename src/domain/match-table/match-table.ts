import type { ValidationIssue } from '@/domain/common/validation-issue';
import type { Roster } from '@/domain/event/roster';
import {
  DomainValidationError,
  NotRestPlayerError,
  SlotNotFoundError,
  SlotNotOpenError,
} from '@/domain/errors/domain-errors';
import { Slot } from '@/domain/match-table/slot';
import type { Match } from '@/domain/match-table/match';
import { SlotPosition } from '@/domain/match-table/slot-position';
import { SlotRef } from '@/domain/match-table/slot-ref';
import type { EventId } from '@/domain/names/event-id';
import type { PlayerName } from '@/domain/names/player-name';
import type { CourtId } from '@/domain/schedule/court-id';
import { RoundNumber } from '@/domain/schedule/round-number';

/** 枠を走査する位置の順（ペア1の1人目→2人目→ペア2の1人目→2人目）。 */
const POSITIONS: readonly SlotPosition[] = [
  SlotPosition.PAIR1_FIRST,
  SlotPosition.PAIR1_SECOND,
  SlotPosition.PAIR2_FIRST,
  SlotPosition.PAIR2_SECOND,
];

/** ラウンド昇順・コート昇順の比較。 */
function compareMatches(a: Match, b: Match): number {
  return a.round.compareTo(b.round) || a.court.compareTo(b.court);
}

/** 名前を重複なく（最初の出現順に）集める。 */
function uniqueNames(names: readonly PlayerName[]): PlayerName[] {
  const unique = new Map<string, PlayerName>();
  for (const name of names) {
    if (!unique.has(name.key)) {
      unique.set(name.key, name);
    }
  }
  return [...unique.values()];
}

/** 試合の並びが不変条件（0件でない・ラウンドが1から連続・同一ラウンドでコート重複なし）を満たすか調べる。 */
function findMatchIssues(matches: readonly Match[]): ValidationIssue[] {
  if (matches.length === 0) {
    return [{ field: 'matches', code: 'REQUIRED' }];
  }
  const issues: ValidationIssue[] = [];
  const seen = new Set<string>();
  for (const match of matches) {
    const key = `${match.round.value}-${match.court.letter}`;
    if (seen.has(key)) {
      issues.push({ field: 'matches', code: 'DUPLICATE', params: { round: match.round.value, court: match.court.letter } });
    }
    seen.add(key);
  }
  const maxRound = Math.max(...matches.map((match) => match.round.value));
  for (let round = 1; round <= maxRound; round += 1) {
    if (!matches.some((match) => match.round.value === round)) {
      issues.push({ field: 'matches', code: 'OUT_OF_RANGE', params: { missingRound: round } });
    }
  }
  return issues;
}

/** 1イベントの全試合の集約ルート。枠の編集ルール・休憩者の算出・出場者の問い合わせを提供する。 */
export class MatchTable {
  private constructor(
    readonly eventId: EventId,
    /** ラウンド昇順・コートA〜F昇順に整列した試合。 */
    readonly matches: readonly Match[],
  ) {}

  /**
   * 不変条件を検証して生成する。
   * @param matches 試合（順不同でよい）
   * @throws {DomainValidationError} 0件、ラウンドが1から連続でない（30超はRoundNumberの時点で不可）、同一ラウンドのコート重複
   */
  static create(eventId: EventId, matches: readonly Match[]): MatchTable {
    const issues = findMatchIssues(matches);
    if (issues.length > 0) {
      throw new DomainValidationError(issues);
    }
    return new MatchTable(eventId, [...matches].sort(compareMatches));
  }

  /** 最大ラウンド番号（ラウンド数）。 */
  roundCount(): number {
    return Math.max(...this.matches.map((match) => match.round.value));
  }

  /** そのラウンドの試合（コート順）。 */
  matchesOf(round: RoundNumber): Match[] {
    return this.matches.filter((match) => match.round.equals(round));
  }

  /** 使用中の最大コート。試合が無ければ null。 */
  highestUsedCourt(): CourtId | null {
    return this.matches.reduce<CourtId | null>(
      (highest, match) => (highest === null || match.court.compareTo(highest) > 0 ? match.court : highest),
      null,
    );
  }

  /** そのラウンドの出場者（OPENに割り当てた名前を含む。重複除去）。 */
  participantsOf(round: RoundNumber): PlayerName[] {
    return uniqueNames(this.matchesOf(round).flatMap((match) => match.participants()));
  }

  /** 休憩者＝そのラウンドで欠席でない名簿の全員−そのラウンドの出場者（名簿順）。保存しない算出値。 */
  restPlayersOf(round: RoundNumber, roster: Roster): PlayerName[] {
    const playing = this.participantsOf(round);
    return roster.activeAt(round).filter((name) => !playing.some((player) => player.equals(name)));
  }

  /** 試合表のいずれかの枠に名前があるか。 */
  appears(name: PlayerName): boolean {
    return this.matches.some((match) => match.includes(name));
  }

  /** 名前が入っている枠をすべて返す（ラウンド・コート・位置の昇順）。無ければ空配列。 */
  slotRefsOf(name: PlayerName): SlotRef[] {
    return this.matches.flatMap((match) =>
      POSITIONS.filter((position) => match.slotAt(position).name()?.equals(name) === true).map((position) =>
        SlotRef.of(match.round, match.court, position),
      ),
    );
  }

  /**
   * 枠を返す。
   * @throws {SlotNotFoundError} 該当するラウンド・コートの試合が無いとき
   */
  slotAt(ref: SlotRef): Slot {
    return this.findMatch(ref).slotAt(ref.position);
  }

  /**
   * 枠の名前を変更する（名前あり・OPENのどちらの枠でも可）。名簿外の名前の警告は呼び出し側で行う。
   * @throws {SlotNotFoundError} 該当する枠が無いとき
   */
  renameSlot(ref: SlotRef, name: PlayerName): MatchTable {
    return this.replaceSlot(ref, Slot.named(name));
  }

  /**
   * 枠をOPENにする。すでにOPENなら同じ内容を返す（冪等）。
   * @throws {SlotNotFoundError} 該当する枠が無いとき
   */
  openSlot(ref: SlotRef): MatchTable {
    return this.replaceSlot(ref, Slot.open());
  }

  /**
   * OPEN枠に休憩者を割り当てる。割当後はそのラウンドの出場者として扱われる。
   * @throws {SlotNotFoundError} 該当する枠が無いとき
   * @throws {SlotNotOpenError} 枠がOPENでないとき
   * @throws {NotRestPlayerError} 名前がそのラウンドの休憩者でないとき（そのラウンドで欠席の人を含む）
   */
  assignRestPlayer(ref: SlotRef, name: PlayerName, roster: Roster): MatchTable {
    if (!this.slotAt(ref).isOpen()) {
      throw new SlotNotOpenError(ref);
    }
    if (!this.restPlayersOf(ref.round, roster).some((rest) => rest.equals(name))) {
      throw new NotRestPlayerError(ref, name);
    }
    return this.replaceSlot(ref, Slot.named(name));
  }

  private findMatch(ref: SlotRef): Match {
    const found = this.matches.find((match) => match.round.equals(ref.round) && match.court.compareTo(ref.court) === 0);
    if (found === undefined) {
      throw new SlotNotFoundError(ref);
    }
    return found;
  }

  private replaceSlot(ref: SlotRef, slot: Slot): MatchTable {
    const target = this.findMatch(ref);
    const replaced = target.withSlot(ref.position, slot);
    return new MatchTable(
      this.eventId,
      this.matches.map((match) => (match === target ? replaced : match)),
    );
  }
}
