import type { Roster } from '@/domain/event/roster';
import { CourtInUseError, DomainValidationError, RoundOutOfRangeError } from '@/domain/errors/domain-errors';
import type { EventId } from '@/domain/names/event-id';
import type { EventName } from '@/domain/names/event-name';
import type { PlayerName } from '@/domain/names/player-name';
import type { TeamNames } from '@/domain/names/team-names';
import type { CourtId } from '@/domain/schedule/court-id';
import type { CurrentRound } from '@/domain/schedule/current-round';
import type { EventSettings } from '@/domain/schedule/event-settings';
import type { ValidationIssue } from '@/domain/common/validation-issue';

/** 永続化された状態から Event を再構成するための値。 */
export interface EventProps {
  readonly id: EventId;
  readonly name: EventName;
  readonly teamNames: TeamNames;
  readonly settings: EventSettings;
  readonly roster: Roster;
  readonly currentRound: CurrentRound;
  /** サーバー採番の版数（変更検知用）。 */
  readonly revision: number;
  /** イベントのいずれかの変更時刻（サーバー採番）。 */
  readonly updatedAt: Date;
  /** 試合表の最終更新時刻。試合表が未取込なら null。 */
  readonly matchTableUpdatedAt: Date | null;
}

/** 日時が有効（NaN でない）か。 */
function isValidDate(date: Date): boolean {
  return !Number.isNaN(date.getTime());
}

/** 再構成する値の不整合を調べる。 */
function findPropsIssues(props: EventProps): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if (!Number.isInteger(props.revision) || props.revision < 0) {
    issues.push({ field: 'revision', code: 'OUT_OF_RANGE', params: { min: 0 } });
  }
  if (!isValidDate(props.updatedAt)) {
    issues.push({ field: 'updatedAt', code: 'INVALID_FORMAT' });
  }
  if (props.matchTableUpdatedAt !== null && !isValidDate(props.matchTableUpdatedAt)) {
    issues.push({ field: 'matchTableUpdatedAt', code: 'INVALID_FORMAT' });
  }
  return issues;
}

/**
 * イベント（交流戦1回分）の集約ルート。識別・名称・チーム名・設定・名簿・現在ラウンドを持ち、変更ルールを検証する。
 * revision・updatedAt・matchTableUpdatedAt はサーバーが進めるため、更新操作では変更しない。
 */
export class Event {
  private constructor(private readonly props: EventProps) {}

  /**
   * 永続化された状態から再構成する（リポジトリ専用）。
   * @throws {DomainValidationError} 版数・日時が不正なとき
   */
  static restore(props: EventProps): Event {
    const issues = findPropsIssues(props);
    if (issues.length > 0) {
      throw new DomainValidationError(issues);
    }
    return new Event(props);
  }

  get id(): EventId {
    return this.props.id;
  }

  get name(): EventName {
    return this.props.name;
  }

  get teamNames(): TeamNames {
    return this.props.teamNames;
  }

  get settings(): EventSettings {
    return this.props.settings;
  }

  get roster(): Roster {
    return this.props.roster;
  }

  get currentRound(): CurrentRound {
    return this.props.currentRound;
  }

  get revision(): number {
    return this.props.revision;
  }

  get updatedAt(): Date {
    return this.props.updatedAt;
  }

  get matchTableUpdatedAt(): Date | null {
    return this.props.matchTableUpdatedAt;
  }

  /** イベント名を変更した新しい Event を返す。 */
  rename(name: EventName): Event {
    return new Event({ ...this.props, name });
  }

  /** チーム名を変更した新しい Event を返す。 */
  changeTeamNames(teamNames: TeamNames): Event {
    return new Event({ ...this.props, teamNames });
  }

  /**
   * 設定を変更した新しい Event を返す。
   * @param highestUsedCourt 試合表で使用中の最大コート（試合表が無ければ null）
   * @throws {CourtInUseError} 使用中のコートが新しいコート数に収まらないとき
   */
  changeSettings(settings: EventSettings, highestUsedCourt: CourtId | null): Event {
    if (highestUsedCourt !== null && !highestUsedCourt.isWithin(settings.courtCount)) {
      throw new CourtInUseError(highestUsedCourt);
    }
    return new Event({ ...this.props, settings });
  }

  /** 名簿（欠席者の記録を含む）を置き換えた新しい Event を返す。 */
  replaceRoster(roster: Roster): Event {
    return new Event({ ...this.props, roster });
  }

  /**
   * 現在ラウンドを切り替えた新しい Event を返す。範囲は 未開始〜roundCount。
   * @throws {RoundOutOfRangeError} target が roundCount を超えるとき
   */
  switchRound(target: CurrentRound, roundCount: number): Event {
    if (target.toInt() > roundCount) {
      throw new RoundOutOfRangeError(target.toInt(), roundCount);
    }
    return new Event({ ...this.props, currentRound: target });
  }

  /**
   * 次のラウンドへ進めた新しい Event を返す。
   * @throws {RoundOutOfRangeError} すでに最終ラウンドのとき
   */
  nextRound(roundCount: number): Event {
    return new Event({ ...this.props, currentRound: this.props.currentRound.next(roundCount) });
  }

  /**
   * 前のラウンド（または未開始）へ戻した新しい Event を返す。
   * @throws {RoundOutOfRangeError} すでに未開始のとき
   */
  previousRound(): Event {
    return new Event({ ...this.props, currentRound: this.props.currentRound.previous() });
  }

  /** 名簿に含まれるか（警告判定用）。欠席者も名簿の一員として含む。 */
  isRosterMember(name: PlayerName): boolean {
    return this.props.roster.contains(name);
  }
}
