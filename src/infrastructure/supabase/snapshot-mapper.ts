import { AbsentEntry } from '@/domain/event/absent-entry';
import { Event } from '@/domain/event/event';
import { EventSnapshot } from '@/domain/event/event-snapshot';
import type { EventSummary } from '@/domain/event/event-summary';
import { Roster } from '@/domain/event/roster';
import { DataAccessError } from '@/domain/errors/data-access-error';
import { Match } from '@/domain/match-table/match';
import { MatchTable } from '@/domain/match-table/match-table';
import { Pair } from '@/domain/match-table/pair';
import { Slot } from '@/domain/match-table/slot';
import { EventId } from '@/domain/names/event-id';
import { EventName } from '@/domain/names/event-name';
import { PlayerName } from '@/domain/names/player-name';
import { TeamName } from '@/domain/names/team-name';
import { TeamNames } from '@/domain/names/team-names';
import { CourtId } from '@/domain/schedule/court-id';
import { CurrentRound } from '@/domain/schedule/current-round';
import { EventSettings } from '@/domain/schedule/event-settings';
import { RoundNumber } from '@/domain/schedule/round-number';
import { TimeOfDay } from '@/domain/schedule/time-of-day';
import {
  asArray,
  asDate,
  asInteger,
  asNullableDate,
  asNullableString,
  asRecord,
  asString,
  FormatError,
  type JsonRecord,
} from './json-reader';

/** クライアントが対応する `get_snapshot` の契約バージョン（infra-interface-design.md 2.5）。 */
const SUPPORTED_API_VERSION = 1;
/** 1試合の枠数（ペア1の2人＋ペア2の2人）。 */
const SLOTS_PER_MATCH = 4;
/** 利用者へ見せる汎用文言（内部の項目名は含めない）。 */
const FORMAT_ERROR_MESSAGE = '取得したデータの形式が正しくありません。';

/** 変換中に起きた例外を、原因付きの `DataAccessError(Unexpected)` にそろえる。 */
function toDataAccessError(cause: unknown): DataAccessError {
  return cause instanceof DataAccessError ? cause : new DataAccessError('Unexpected', FORMAT_ERROR_MESSAGE, cause);
}

/** 契約の外枠（api_version）を確認し、トップレベルのオブジェクトを返す。 */
function readEnvelope(json: unknown): JsonRecord {
  const root = asRecord(json, 'snapshot');
  const version = asInteger(root['api_version'], 'api_version');
  if (version !== SUPPORTED_API_VERSION) {
    throw new FormatError(`api_version が想定（${SUPPORTED_API_VERSION}）と異なります`);
  }
  return root;
}

/** `slots` の1要素（名前または null=OPEN）を枠にする。 */
function toSlot(value: unknown, path: string): Slot {
  const name = asNullableString(value, path);
  return name === null ? Slot.open() : Slot.named(PlayerName.of(name));
}

/** `matches` の1要素を試合にする。`slots` は [ペア1の1人目, ペア1の2人目, ペア2の1人目, ペア2の2人目]。 */
function toMatch(value: unknown, index: number): Match {
  const path = `matches[${index}]`;
  const record = asRecord(value, path);
  const slots = asArray(record['slots'], `${path}.slots`);
  if (slots.length !== SLOTS_PER_MATCH) {
    throw new FormatError(`${path}.slots の長さが ${SLOTS_PER_MATCH} ではありません`);
  }
  const [p1a, p1b, p2a, p2b] = slots.map((slot, position) => toSlot(slot, `${path}.slots[${position}]`));
  return Match.of(
    RoundNumber.of(asInteger(record['round'], `${path}.round`)),
    CourtId.of(asString(record['court'], `${path}.court`)),
    Pair.of(p1a, p1b),
    Pair.of(p2a, p2b),
  );
}

/** `matches` 配列から試合表を作る。空配列なら試合表なし（null）。 */
function toMatchTableOf(eventId: EventId, matchesValue: unknown): MatchTable | null {
  const matches = asArray(matchesValue, 'matches').map((match, index) => toMatch(match, index));
  return matches.length === 0 ? null : MatchTable.create(eventId, matches);
}

/** `absent` の1要素（`{name, from_round}`）を欠席者にする。 */
function toAbsentEntry(value: unknown, index: number): AbsentEntry {
  const path = `roster.absent[${index}]`;
  const record = asRecord(value, path);
  return AbsentEntry.of(
    PlayerName.of(asString(record['name'], `${path}.name`)),
    RoundNumber.of(asInteger(record['from_round'], `${path}.from_round`)),
  );
}

/**
 * `roster` から名簿を作る。`members`（全員。保存順）があれば `absent` とともに読み、
 * 無ければ旧形（`team1`・`team2`）を1つの一覧にして欠席者なしで読む。
 */
function toRoster(value: unknown): Roster {
  const roster = asRecord(value, 'roster');
  const namesOf = (key: string): PlayerName[] =>
    asArray(roster[key], `roster.${key}`).map((name, index) => PlayerName.of(asString(name, `roster.${key}[${index}]`)));
  if (roster['members'] === undefined) {
    return Roster.fromStoredTeams(namesOf('team1'), namesOf('team2'));
  }
  const absent = roster['absent'] === undefined ? [] : asArray(roster['absent'], 'roster.absent').map(toAbsentEntry);
  return Roster.of(namesOf('members'), absent);
}

/** `event` から時刻設定を作る。`start_time` は `HH:MM:SS`。 */
function toSettings(event: JsonRecord): EventSettings {
  const time = TimeOfDay.parse(asString(event['start_time'], 'event.start_time'));
  if (!time.ok) {
    throw new FormatError('event.start_time の形式が正しくありません');
  }
  return EventSettings.of(
    time.value,
    asInteger(event['match_minutes'], 'event.match_minutes'),
    asInteger(event['court_count'], 'event.court_count'),
  );
}

/** `event` 項目からイベントを再構成する。 */
function toEvent(event: JsonRecord, roster: Roster): Event {
  return Event.restore({
    id: EventId.of(asString(event['id'], 'event.id')),
    name: EventName.of(asString(event['name'], 'event.name')),
    teamNames: TeamNames.of(
      TeamName.of(asString(event['team1_name'], 'event.team1_name')),
      TeamName.of(asString(event['team2_name'], 'event.team2_name')),
    ),
    settings: toSettings(event),
    roster,
    currentRound: CurrentRound.of(
      asInteger(event['current_round'], 'event.current_round'),
      asInteger(event['round_count'], 'event.round_count'),
    ),
    revision: asInteger(event['revision'], 'event.revision'),
    updatedAt: asDate(event['updated_at'], 'event.updated_at'),
    matchTableUpdatedAt: asNullableDate(event['matches_updated_at'], 'event.matches_updated_at'),
  });
}

/** 一覧の1行を要約にする。 */
function toSummary(value: unknown, index: number, currentEventId: string | null): EventSummary {
  const path = `rows[${index}]`;
  const row = asRecord(value, path);
  const id = asString(row['id'], `${path}.id`);
  return {
    id: EventId.of(id),
    name: EventName.of(asString(row['name'], `${path}.name`)),
    updatedAt: asDate(row['updated_at'], `${path}.updated_at`),
    matchTableUpdatedAt: asNullableDate(row['matches_updated_at'], `${path}.matches_updated_at`),
    roundCount: asInteger(row['round_count'], `${path}.round_count`),
    isCurrent: id === currentEventId,
  };
}

/**
 * Supabase の応答（`get_snapshot` の JSON・一覧行）をドメインオブジェクトへ変換・検証する（純粋）。
 * 形式不正・ドメイン不整合は、原因付きの `DataAccessError(kind: 'Unexpected')` で報告する。
 */
export class SnapshotMapper {
  /**
   * `get_snapshot` の JSON をスナップショットに変換する。
   * @param json `get_snapshot` の戻り値（契約は infra-interface-design.md 2.5）
   * @returns イベントが無ければ null。試合配列が空なら `matchTable` が null のスナップショット
   * @throws {DataAccessError} 形式不正・api_version 不一致・ドメイン不整合（kind: Unexpected）
   */
  toSnapshot(json: unknown): EventSnapshot | null {
    try {
      const root = readEnvelope(json);
      if (root['event'] === null) {
        return null;
      }
      const event = toEvent(asRecord(root['event'], 'event'), toRoster(root['roster']));
      return EventSnapshot.of(event, toMatchTableOf(event.id, root['matches']));
    } catch (cause) {
      throw toDataAccessError(cause);
    }
  }

  /**
   * `get_snapshot` の JSON から試合表だけを取り出す。
   * @param json `get_snapshot` の戻り値
   * @returns イベントが無い、または試合が空なら null
   * @throws {DataAccessError} 形式不正・不整合（kind: Unexpected）
   */
  toMatchTable(json: unknown): MatchTable | null {
    try {
      const root = readEnvelope(json);
      if (root['event'] === null) {
        return null;
      }
      const eventId = EventId.of(asString(asRecord(root['event'], 'event')['id'], 'event.id'));
      return toMatchTableOf(eventId, root['matches']);
    } catch (cause) {
      throw toDataAccessError(cause);
    }
  }

  /**
   * イベント一覧の行を要約に変換する（行の順序は保つ）。
   * @param rows `events` の行（id・name・updated_at・matches_updated_at・round_count）
   * @param currentEventId 現在イベントの ID。未選択なら null
   * @returns 現在イベントに `isCurrent=true` を付けた要約
   * @throws {DataAccessError} 形式不正・不整合（kind: Unexpected）
   */
  toSummaries(rows: unknown, currentEventId: string | null): EventSummary[] {
    try {
      return asArray(rows, 'rows').map((row, index) => toSummary(row, index, currentEventId));
    } catch (cause) {
      throw toDataAccessError(cause);
    }
  }
}
