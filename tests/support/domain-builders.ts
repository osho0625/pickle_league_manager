import { AbsentEntry } from '@/domain/event/absent-entry';
import { Event, type EventProps } from '@/domain/event/event';
import { EventSnapshot } from '@/domain/event/event-snapshot';
import { Roster } from '@/domain/event/roster';
import { Match } from '@/domain/match-table/match';
import { MatchTable } from '@/domain/match-table/match-table';
import { Pair } from '@/domain/match-table/pair';
import { Slot } from '@/domain/match-table/slot';
import { SlotPosition } from '@/domain/match-table/slot-position';
import { SlotRef } from '@/domain/match-table/slot-ref';
import { EventId } from '@/domain/names/event-id';
import { EventName } from '@/domain/names/event-name';
import { PlayerName } from '@/domain/names/player-name';
import { TeamName } from '@/domain/names/team-name';
import { TeamNames } from '@/domain/names/team-names';
import { CourtId } from '@/domain/schedule/court-id';
import { CurrentRound } from '@/domain/schedule/current-round';
import { EventSettings } from '@/domain/schedule/event-settings';
import { RoundNumber } from '@/domain/schedule/round-number';

/**
 * テスト用のビルダー。モック・ダミーではなく、実クラスで試合表・イベントを組み立てる。
 */

export const EVENT_ID = EventId.of('11111111-1111-4111-8111-111111111111');

/** 試合の指定: [ラウンド, コート, ペア1の2名, ペア2の2名]。名前 `OPEN` はOPEN枠。 */
export type MatchSpec = readonly [round: number, court: string, pair1: readonly [string, string], pair2: readonly [string, string]];

/** 3ラウンド×2コートの標準的な試合表（R2のコートBペア2の2枠目がOPEN）。 */
export const SAMPLE_SPECS: readonly MatchSpec[] = [
  [1, 'A', ['山田', '佐藤'], ['鈴木', '高橋']],
  [1, 'B', ['田中', '伊藤'], ['渡辺', '中村']],
  [2, 'A', ['山田', '鈴木'], ['田中', '渡辺']],
  [2, 'B', ['佐藤', '高橋'], ['伊藤', 'OPEN']],
  [3, 'A', ['山田', '伊藤'], ['佐藤', '中村']],
  [3, 'B', ['鈴木', '田中'], ['高橋', '渡辺']],
];

/** 標準の名簿（保存順）。小林は試合表に登場しない。 */
export const SAMPLE_ROSTER_NAMES: readonly string[] = ['山田', '佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '中村', '小林'];

/** 欠席者の指定: [名前, 欠席が始まるラウンド]。 */
export type AbsentSpec = readonly [name: string, fromRound: number];

export function name(raw: string): PlayerName {
  return PlayerName.of(raw);
}

export function slotOf(text: string): Slot {
  return PlayerName.isOpenToken(text) ? Slot.open() : Slot.named(PlayerName.of(text));
}

/** 名簿（1つの一覧）と欠席者（省略可）から `Roster` を組み立てる。 */
export function buildRoster(members: readonly string[], absent: readonly AbsentSpec[] = []): Roster {
  return Roster.of(
    members.map((raw) => PlayerName.of(raw)),
    absent.map(([raw, fromRound]) => AbsentEntry.of(PlayerName.of(raw), RoundNumber.of(fromRound))),
  );
}

export function sampleRoster(): Roster {
  return buildRoster(SAMPLE_ROSTER_NAMES);
}

export function buildMatch(spec: MatchSpec): Match {
  const [round, court, pair1, pair2] = spec;
  return Match.of(
    RoundNumber.of(round),
    CourtId.of(court),
    Pair.of(slotOf(pair1[0]), slotOf(pair1[1])),
    Pair.of(slotOf(pair2[0]), slotOf(pair2[1])),
  );
}

export function buildMatchTable(specs: readonly MatchSpec[] = SAMPLE_SPECS, eventId: EventId = EVENT_ID): MatchTable {
  return MatchTable.create(eventId, specs.map((spec) => buildMatch(spec)));
}

export function ref(round: number, court: string, position: number): SlotRef {
  return SlotRef.of(RoundNumber.of(round), CourtId.of(court), SlotPosition.of(position));
}

export function buildEvent(overrides: Partial<EventProps> = {}): Event {
  return Event.restore({
    id: EVENT_ID,
    name: EventName.of('交流戦'),
    teamNames: TeamNames.of(TeamName.of('赤'), TeamName.of('白')),
    settings: EventSettings.DEFAULT,
    roster: Roster.EMPTY,
    currentRound: CurrentRound.NOT_STARTED,
    revision: 1,
    updatedAt: new Date('2026-11-30T10:00:00.000Z'),
    matchTableUpdatedAt: null,
    ...overrides,
  });
}

/** 標準の試合表と名簿を持つスナップショット。`currentRound` は 0=未開始。 */
export function buildSnapshot(options: { currentRound?: number; specs?: readonly MatchSpec[] | null; roster?: Roster } = {}): EventSnapshot {
  const specs = options.specs === undefined ? SAMPLE_SPECS : options.specs;
  const table = specs === null ? null : buildMatchTable(specs);
  const event = buildEvent({
    roster: options.roster ?? sampleRoster(),
    currentRound: CurrentRound.of(options.currentRound ?? 0, table === null ? 0 : table.roundCount()),
    matchTableUpdatedAt: table === null ? null : new Date('2026-11-30T10:05:00.000Z'),
  });
  return EventSnapshot.of(event, table);
}
