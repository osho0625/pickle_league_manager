import { AdminOperationError, fromDataAccessError, fromDomainError } from '@/application/admin/admin-operation-error';
import type { AuthorizedCommandExecutor } from '@/application/admin/authorized-command-executor';
import type { AdminCommandGateway } from '@/application/admin/ports/admin-command-gateway';
import type { ValidationIssue } from '@/domain/common/validation-issue';
import type { Event } from '@/domain/event/event';
import type { EventSnapshot } from '@/domain/event/event-snapshot';
import type { EventSummary } from '@/domain/event/event-summary';
import { Roster } from '@/domain/event/roster';
import { CourtInUseError } from '@/domain/errors/domain-errors';
import type { EventId } from '@/domain/names/event-id';
import { EventName } from '@/domain/names/event-name';
import type { PlayerName } from '@/domain/names/player-name';
import { TeamName } from '@/domain/names/team-name';
import { TeamNames } from '@/domain/names/team-names';
import type { EventRepository } from '@/domain/ports/event-repository';
import { CourtId } from '@/domain/schedule/court-id';
import { EventSettings } from '@/domain/schedule/event-settings';
import { RoundNumber } from '@/domain/schedule/round-number';
import { RoundSchedule } from '@/domain/schedule/round-schedule';
import type { Logger } from '@/shared/logger';

/** 設定画面の入力（すべて文字列。検証はサービスが行う）。 */
export interface SettingsDraft {
  readonly eventName: string;
  readonly team1Name: string;
  readonly team2Name: string;
  readonly startTime: string;
  readonly matchMinutes: string;
  readonly courtCount: string;
}

/** 名簿画面の入力（チームごとの1行1名のテキスト行）。 */
export interface RosterDraft {
  readonly team1Lines: readonly string[];
  readonly team2Lines: readonly string[];
}

/** 名簿保存の結果。保存後の名簿に無い、試合表上の名前（警告表示用）。 */
export interface SaveRosterOutcome {
  readonly missingFromRoster: readonly PlayerName[];
}

/** 時刻プレビューの結果。入力が不正なら欄ごとの指摘。 */
export type SchedulePreview = { readonly times: readonly string[] } | { readonly issues: readonly ValidationIssue[] };

/** 時刻プレビューに最低限表示するラウンド数（試合表が無い・短いとき）。 */
const MIN_PREVIEW_ROUNDS = 3;

/** プレビューの検証で使う、時刻・長さの検証に影響しないコート数。 */
const PREVIEW_COURT_COUNT = 1;

/** 設定の検証で、チーム名の指摘を欄の識別子へ付け替える。 */
function withField(issue: ValidationIssue, field: string): ValidationIssue {
  return { ...issue, field };
}

/** イベント作成・現在イベント選択・設定/名簿保存・一覧・過去イベント閲覧（UC-023〜027）。書き込みは1操作=1RPC。 */
export class EventAdminService {
  /**
   * @param eventRepository イベントの読み取り
   * @param gateway 運営操作のゲートウェイ
   * @param executor PIN付き実行器
   * @param logger ロガー
   */
  constructor(
    private readonly eventRepository: EventRepository,
    private readonly gateway: AdminCommandGateway,
    private readonly executor: AuthorizedCommandExecutor,
    private readonly logger: Logger,
  ) {}

  /**
   * イベントを作る。作っただけでは参加者の表示は変わらない（UC-025）。
   * `eventId` は作成ダイアログを開いたときに採番し、再試行でも同じ値を渡す（同じIDの再送は作成済みとして成功する）。
   * @param eventId 作成ごとに採番した識別子
   * @param rawName 入力されたイベント名
   * @returns 作成したイベントの識別子
   * @throws {AdminOperationError} 名前が不正（Validation）、保存失敗
   */
  async createEvent(eventId: EventId, rawName: string): Promise<EventId> {
    const parsed = EventName.parse(rawName);
    if (!parsed.ok) {
      throw new AdminOperationError('Validation', { issues: [parsed.error], code: 'VALIDATION' });
    }
    const name = parsed.value;
    await this.executor.run((pin) => this.gateway.createEvent(pin, eventId, name));
    this.logger.info('イベントを作成しました');
    return eventId;
  }

  /**
   * 現在イベント（参加者に表示するイベント）を選ぶ。確認はプレゼンテーション層のDLG-3。
   * @throws {AdminOperationError} 存在しないイベント（Conflict）、保存失敗
   */
  async setCurrentEvent(id: EventId): Promise<void> {
    await this.executor.run((pin) => this.gateway.setCurrentEvent(pin, id));
    this.logger.info('現在イベントを切り替えました');
  }

  /**
   * イベント名・チーム名・試合設定を検証して保存する。欄ごとの問題はすべて `issues` にまとめて返す（UC-033）。
   * 使用中のコートが新しいコート数に収まらないときは、`courtCount` 欄の指摘（`code: 'COURT_IN_USE'`）にする。
   * @param snapshot 編集対象イベントの現在のスナップショット
   * @param draft 設定画面の入力
   * @throws {AdminOperationError} 入力が不正・使用中コート超過（Validation）、保存失敗
   */
  async saveSettings(snapshot: EventSnapshot, draft: SettingsDraft): Promise<void> {
    const issues: ValidationIssue[] = [];
    const name = EventName.parse(draft.eventName);
    const team1 = TeamName.parse(draft.team1Name);
    const team2 = TeamName.parse(draft.team2Name);
    const settings = EventSettings.parse({ startTime: draft.startTime, matchMinutes: draft.matchMinutes, courtCount: draft.courtCount });
    if (!name.ok) {
      issues.push(name.error);
    }
    if (!team1.ok) {
      issues.push(withField(team1.error, 'team1Name'));
    }
    if (!team2.ok) {
      issues.push(withField(team2.error, 'team2Name'));
    }
    if (!settings.ok) {
      issues.push(...settings.error);
    }
    if (!name.ok || !team1.ok || !team2.ok || !settings.ok) {
      throw new AdminOperationError('Validation', { issues, code: 'VALIDATION' });
    }
    const updated = this.changeEvent(snapshot, name.value, TeamNames.of(team1.value, team2.value), settings.value);
    await this.executor.run((pin) => this.gateway.updateEventSettings(pin, updated));
    this.logger.info('イベントの設定を保存しました');
  }

  /**
   * 名簿（1行1名）を検証して保存する。保存後の名簿に無い試合表の名前は `missingFromRoster` で返す（警告表示用。保存は成功する。UC-024 AF-1）。
   * @param snapshot 編集対象イベントの現在のスナップショット
   * @param draft 名簿画面の入力
   * @throws {AdminOperationError} 名前の不正・重複・人数超過（Validation）、保存失敗
   */
  async saveRoster(snapshot: EventSnapshot, draft: RosterDraft): Promise<SaveRosterOutcome> {
    const parsed = Roster.parse(draft.team1Lines, draft.team2Lines);
    if (!parsed.ok) {
      throw new AdminOperationError('Validation', { issues: parsed.error, code: 'VALIDATION' });
    }
    const roster = parsed.value;
    const eventId = snapshot.event.id;
    await this.executor.run((pin) => this.gateway.replaceRoster(pin, eventId, roster));
    const missingFromRoster = snapshot.matchTable?.namesNotIn(roster) ?? [];
    this.logger.info(`名簿を保存しました（試合表にあって名簿にない名前${missingFromRoster.length}件）`);
    return { missingFromRoster };
  }

  /**
   * 設定画面の時刻プレビュー（開始時刻と試合の長さから各ラウンドの開始時刻を並べる）。保存しない。
   * @param draft 開始時刻（HH:MM）と試合の長さ（分）の入力
   * @param roundCount 試合表のラウンド数（少ないときは3ラウンド分を出す）
   * @returns `HH:MM` の並び。入力が不正なら欄ごとの指摘
   */
  previewSchedule(draft: { readonly startTime: string; readonly matchMinutes: string }, roundCount: number): SchedulePreview {
    const parsed = EventSettings.parse({ startTime: draft.startTime, matchMinutes: draft.matchMinutes, courtCount: PREVIEW_COURT_COUNT });
    if (!parsed.ok) {
      return { issues: parsed.error };
    }
    const rounds = Math.min(Math.max(roundCount, MIN_PREVIEW_ROUNDS), RoundNumber.MAX);
    return { times: RoundSchedule.of(parsed.value).timesFor(rounds).map((time) => time.format()) };
  }

  /**
   * 全イベントの一覧を読む（A-EVENTS）。
   * @throws {AdminOperationError} 読み取り失敗（Communication 等）
   */
  async listEvents(): Promise<EventSummary[]> {
    try {
      return await this.eventRepository.listSummaries();
    } catch (cause) {
      this.logger.error('イベント一覧を読み取れませんでした', cause);
      throw fromDataAccessError(cause);
    }
  }

  /**
   * 過去イベントを読み取り専用で表示するために読む（UC-027。運営ページ内のA-EVENTSから表示する）。
   * @returns 存在しなければ null
   * @throws {AdminOperationError} 読み取り失敗（Communication 等）
   */
  async loadForReview(id: EventId): Promise<EventSnapshot | null> {
    try {
      return await this.eventRepository.loadById(id);
    } catch (cause) {
      this.logger.error('イベントを読み取れませんでした', cause);
      throw fromDataAccessError(cause);
    }
  }

  /** 検証済みの値でイベントを更新する。使用中コートが新しいコート数に収まらないときは `courtCount` 欄の Validation にする。 */
  private changeEvent(snapshot: EventSnapshot, name: EventName, teamNames: TeamNames, settings: EventSettings): Event {
    const highestUsedCourt = snapshot.matchTable?.highestUsedCourt() ?? null;
    try {
      return snapshot.event.rename(name).changeTeamNames(teamNames).changeSettings(settings, highestUsedCourt);
    } catch (cause) {
      if (cause instanceof CourtInUseError) {
        const issue: ValidationIssue = {
          field: 'courtCount',
          code: 'OUT_OF_RANGE',
          params: { min: cause.highestUsedCourt.index + 1, max: CourtId.all().length },
        };
        throw new AdminOperationError('Validation', { issues: [issue], code: 'COURT_IN_USE', cause });
      }
      throw fromDomainError(cause);
    }
  }
}
