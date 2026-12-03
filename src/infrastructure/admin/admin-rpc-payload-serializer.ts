import type { Event } from '@/domain/event/event';
import type { Roster } from '@/domain/event/roster';
import type { Match } from '@/domain/match-table/match';
import type { MatchTable } from '@/domain/match-table/match-table';
import type { Slot } from '@/domain/match-table/slot';

/** 試合表置換RPC（`admin_replace_match_table`）の `p_matches` の1要素。 */
export interface MatchPayload {
  readonly round: number;
  readonly court: string;
  /** [ペア1の1人目, ペア1の2人目, ペア2の1人目, ペア2の2人目]。OPEN枠は null。 */
  readonly slots: readonly (string | null)[];
}

/** 欠席者1名（名前と欠席が始まるラウンド）。 */
export interface AbsentPayload {
  readonly name: string;
  readonly from_round: number;
}

/** 取込RPC（`admin_import_match_table`）の `p_roster`（名簿の復元用）。 */
export interface RosterPayload {
  readonly members: readonly string[];
  readonly absent: readonly AbsentPayload[];
}

/** 設定保存RPC（`admin_update_event_settings`）の、PINを除くフラットな引数。 */
export interface EventSettingsPayload {
  readonly p_event_id: string;
  readonly p_name: string;
  readonly p_team1_name: string;
  readonly p_team2_name: string;
  /** `HH:MM`。 */
  readonly p_start_time: string;
  readonly p_match_minutes: number;
  readonly p_court_count: number;
}

/** 枠を名前（OPENは null）にする。 */
function slotValue(slot: Slot): string | null {
  return slot.name()?.value ?? null;
}

/** 1試合を `p_matches` の1要素にする。 */
function matchPayload(match: Match): MatchPayload {
  return {
    round: match.round.value,
    court: match.court.letter,
    slots: [...match.pair1.slots(), ...match.pair2.slots()].map(slotValue),
  };
}

/**
 * ドメインオブジェクトをRPC引数のJSONへ変換する（純粋）。
 * 逆方向（DB→ドメイン）は共通インフラ層の `SnapshotMapper`。2つのJSON形式は往復で同じ試合表になる
 * （Undoの復元がこれに依存する。infra-interface-design.md 2.5・4.2）。
 */
export class AdminRpcPayloadSerializer {
  /**
   * 試合表を `p_matches` にする。
   * @param table 試合表
   * @returns ラウンド・コート順の配列。OPEN枠は null
   */
  matches(table: MatchTable): MatchPayload[] {
    return table.matches.map(matchPayload);
  }

  /**
   * 名簿と欠席者を `p_roster` にする。
   * @param roster 名簿
   * @returns 保存順の名前の配列と、欠席者（名前と開始ラウンド）の配列
   */
  roster(roster: Roster): RosterPayload {
    return {
      members: roster.members.map((name) => name.value),
      absent: roster.absent.map((entry) => ({ name: entry.name.value, from_round: entry.fromRound.value })),
    };
  }

  /**
   * イベントの名前・チーム名・設定を、設定保存RPCのフラットな引数にする。
   * @param event 保存するイベント（検証済みの値）
   */
  event(event: Event): EventSettingsPayload {
    return {
      p_event_id: event.id.value,
      p_name: event.name.value,
      p_team1_name: event.teamNames.team1.value,
      p_team2_name: event.teamNames.team2.value,
      p_start_time: event.settings.startTime.format(),
      p_match_minutes: event.settings.matchMinutes,
      p_court_count: event.settings.courtCount,
    };
  }
}
