import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DataAccessError } from '@/domain/errors/data-access-error';
import { EventId } from '@/domain/names/event-id';
import { PlayerName } from '@/domain/names/player-name';
import { CourtId } from '@/domain/schedule/court-id';
import { RoundNumber } from '@/domain/schedule/round-number';
import { SnapshotMapper } from '@/infrastructure/supabase/snapshot-mapper';

// 契約外の壊れた JSON を意図的に作るため、任意の形を許す型にする（試験専用）。
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = Record<string, any>;

/** get_snapshot の契約どおりの JSON（tests/fixtures/get-snapshot.json）。呼ぶたびに新しい複製を返す。 */
function fixture(): Json {
  return JSON.parse(readFileSync(new URL('../../fixtures/get-snapshot.json', import.meta.url), 'utf-8')) as Json;
}

const mapper = new SnapshotMapper();
const EVENT_ID = '3f2b6f2e-0000-4000-8000-000000000001';

function expectUnexpected(action: () => unknown): DataAccessError {
  try {
    action();
  } catch (error) {
    expect(error).toBeInstanceOf(DataAccessError);
    expect((error as DataAccessError).kind).toBe('Unexpected');
    return error as DataAccessError;
  }
  throw new Error('例外が送出されませんでした');
}

type Mutation<T> = (target: T) => void;
/** 契約に反する JSON の作り方（表示名, 壊し方）。 */
const INVALID_SNAPSHOT_MUTATIONS: ReadonlyArray<readonly [string, Mutation<Json>]> = [
    ['event.id', (j: Json) => void (j['event'].id = 123)],
    ['event.name', (j: Json) => delete j['event'].name],
    ['event.revision（小数）', (j: Json) => void (j['event'].revision = 1.5)],
    ['event.revision（文字列）', (j: Json) => void (j['event'].revision = '27')],
    ['event.updated_at（日時でない）', (j: Json) => void (j['event'].updated_at = 'yesterday')],
    ['event.matches_updated_at（数値）', (j: Json) => void (j['event'].matches_updated_at = 5)],
    ['event.start_time（形式不正）', (j: Json) => void (j['event'].start_time = '25:99:00')],
    ['event.court_count（範囲外）', (j: Json) => void (j['event'].court_count = 7)],
    ['event.match_minutes（範囲外）', (j: Json) => void (j['event'].match_minutes = 0)],
    ['event.team1_name（空）', (j: Json) => void (j['event'].team1_name = '')],
    ['event欠落', (j: Json) => delete j['event']],
    ['roster欠落', (j: Json) => delete j['roster']],
    ['roster.members（配列でない）', (j: Json) => void (j['roster'].members = 'x')],
    ['roster.membersに数値', (j: Json) => void (j['roster'].members = [1])],
    ['roster.members重複', (j: Json) => void (j['roster'].members = ['山田', '山田'])],
    ['roster.absent（配列でない）', (j: Json) => void (j['roster'].absent = 'x')],
    ['roster.absent[0]（null）', (j: Json) => void (j['roster'].absent = [null])],
    ['roster.absentの名前がmembersに無い', (j: Json) => void (j['roster'].absent = [{ name: '存在しない', from_round: 2 }])],
    ['roster.absentの名前が重複', (j: Json) => void (j['roster'].absent = [{ name: '山田', from_round: 2 }, { name: '山田', from_round: 3 }])],
    ['roster.absent.from_round（0）', (j: Json) => void (j['roster'].absent = [{ name: '山田', from_round: 0 }])],
    ['roster.absent.from_round（31）', (j: Json) => void (j['roster'].absent = [{ name: '山田', from_round: 31 }])],
    ['roster.absent.from_round（小数）', (j: Json) => void (j['roster'].absent = [{ name: '山田', from_round: 1.5 }])],
    ['roster.absent.from_round（文字列）', (j: Json) => void (j['roster'].absent = [{ name: '山田', from_round: '2' }])],
    ['roster.absent.name（数値）', (j: Json) => void (j['roster'].absent = [{ name: 1, from_round: 2 }])],
    ['旧形 roster.team1（配列でない）', (j: Json) => void (delete j['roster'].members, delete j['roster'].absent, j['roster'].team1 = 'x')],
    ['旧形 roster.team2に数値', (j: Json) => void (delete j['roster'].members, delete j['roster'].absent, j['roster'].team2 = [1])],
    ['旧形 roster重複', (j: Json) => void (delete j['roster'].members, delete j['roster'].absent, j['roster'].team1 = ['山田', '山田'])],
    ['matches（配列でない）', (j: Json) => void (j['matches'] = {})],
    ['matches[0].slots（長さ3）', (j: Json) => void (j['matches'][0].slots = ['a', 'b', 'c'])],
    ['matches[0].slots（長さ5）', (j: Json) => void (j['matches'][0].slots = ['a', 'b', 'c', 'd', 'e'])],
    ['matches[0].slots（数値要素）', (j: Json) => void (j['matches'][0].slots = ['a', 'b', 'c', 5])],
    ['matches[0].round（0）', (j: Json) => void (j['matches'][0].round = 0)],
    ['matches[0].round（31）', (j: Json) => void (j['matches'][0].round = 31)],
    ['matches[0].court（G）', (j: Json) => void (j['matches'][0].court = 'G')],
    ['matches[0].court（数値）', (j: Json) => void (j['matches'][0].court = 1)],
    ['matches[0]（null）', (j: Json) => void (j['matches'][0] = null)],
    ['ラウンド欠番', (j: Json) => void (j['matches'] = j['matches'].filter((m: Json) => m.round !== 2))],
    ['同一ラウンドのコート重複', (j: Json) => void (j['matches'][1].court = 'A')],
];

describe('SnapshotMapper.toSnapshot', () => {
  it('toSnapshot_withTeamIdColumns_readsSameSnapshotAsWithout', () => {
    const plain = mapper.toSnapshot(fixture());
    const json = fixture();
    json['event'].team_id = 'team-a';
    json['team_id'] = 'team-a';
    const withTeam = mapper.toSnapshot(json);
    expect(withTeam?.event.id.value).toBe(plain?.event.id.value);
    expect(withTeam?.event.revision).toBe(plain?.event.revision);
  });
  it('toSnapshot_withContractFixture_mapsEventFields', () => {
    const snapshot = mapper.toSnapshot(fixture());
    expect(snapshot).not.toBeNull();
    const event = snapshot!.event;
    expect(event.id.value).toBe(EVENT_ID);
    expect(event.name.value).toBe('2026秋 交流戦');
    expect(event.teamNames.team1.value).toBe('BAY');
    expect(event.teamNames.team2.value).toBe('KPC');
    expect(event.settings.startTime.totalMinutes).toBe(19 * 60 + 25);
    expect(event.settings.matchMinutes).toBe(8);
    expect(event.settings.courtCount).toBe(2);
    expect(event.currentRound.toInt()).toBe(2);
    expect(event.revision).toBe(27);
    expect(event.updatedAt.toISOString()).toBe('2026-11-30T10:41:08.123Z');
    expect(event.matchTableUpdatedAt?.toISOString()).toBe('2026-11-30T10:12:00.000Z');
  });

  it('toSnapshot_withMembersAndAbsent_keepsRosterOrderAndAbsentEntries', () => {
    const roster = mapper.toSnapshot(fixture())!.event.roster;
    expect(roster.members.map((p) => p.value)).toEqual(['山田', '佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '中村', '小林']);
    expect(roster.absent.map((entry) => [entry.name.value, entry.fromRound.value])).toEqual([['小林', 3]]);
  });

  it('toSnapshot_withMembersAndNoAbsentKey_mapsToRosterWithoutAbsent', () => {
    const json = fixture();
    delete json['roster'].absent;
    const roster = mapper.toSnapshot(json)!.event.roster;
    expect(roster.size()).toBe(9);
    expect(roster.absent).toHaveLength(0);
  });

  it('toSnapshot_withMembersAndLegacyTeams_prefersMembers', () => {
    const json = fixture();
    json['roster'].team1 = ['旧甲'];
    json['roster'].team2 = ['旧乙'];
    expect(mapper.toSnapshot(json)!.event.roster.contains(PlayerName.of('山田'))).toBe(true);
    expect(mapper.toSnapshot(json)!.event.roster.contains(PlayerName.of('旧甲'))).toBe(false);
  });

  it('toSnapshot_withLegacyTeam1Team2Only_mapsToOneListWithoutAbsent', () => {
    const json = fixture();
    delete json['roster'].members;
    delete json['roster'].absent;
    const roster = mapper.toSnapshot(json)!.event.roster;
    expect(roster.members.map((p) => p.value)).toEqual(['山田', '佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '中村', '小林']);
    expect(roster.absent).toHaveLength(0);
  });

  it('toSnapshot_withAbsentFromRoundBoundaries_acceptsRound1AndRound30', () => {
    const json = fixture();
    json['roster'].absent = [{ name: '山田', from_round: 1 }, { name: '小林', from_round: 30 }];
    const roster = mapper.toSnapshot(json)!.event.roster;
    expect(roster.absentFromRoundOf(PlayerName.of('山田'))?.value).toBe(1);
    expect(roster.absentFromRoundOf(PlayerName.of('小林'))?.value).toBe(30);
  });

  it('toSnapshot_withContractFixture_buildsMatchTable', () => {
    const table = mapper.toSnapshot(fixture())!.matchTable!;
    expect(table.eventId.value).toBe(EVENT_ID);
    expect(table.roundCount()).toBe(3);
    expect(table.matches).toHaveLength(6);
    const second = table.matchesOf(RoundNumber.of(2)).find((m) => m.court.letter === 'B')!;
    expect(second.pair1.slots()[0].name()?.value).toBe('佐藤');
    expect(second.pair2.slots()[1].isOpen()).toBe(true);
  });

  it('toSnapshot_withNullSlot_mapsToOpenSlotAtThatPosition', () => {
    const table = mapper.toSnapshot(fixture())!.matchTable!;
    const match = table.matchesOf(RoundNumber.of(2)).find((m) => m.court.letter === 'B')!;
    expect(match.pair1.slots().map((s) => s.isOpen())).toEqual([false, false]);
    expect(match.pair2.slots().map((s) => s.isOpen())).toEqual([false, true]);
  });

  it('toSnapshot_withMatchesOutOfOrder_stillBuildsTable', () => {
    const json = fixture();
    json['matches'].reverse();
    expect(mapper.toSnapshot(json)!.matchTable!.roundCount()).toBe(3);
  });

  it('toSnapshot_withNullEvent_returnsNull', () => {
    const json = { api_version: 1, current_event_id: null, event: null, roster: { team1: [], team2: [] }, matches: [] };
    expect(mapper.toSnapshot(json)).toBeNull();
  });

  it('toSnapshot_withEmptyMatches_returnsSnapshotWithoutMatchTable', () => {
    const json = fixture();
    json['matches'] = [];
    json['event'].round_count = 0;
    json['event'].current_round = 0;
    json['event'].matches_updated_at = null;
    const snapshot = mapper.toSnapshot(json)!;
    expect(snapshot.matchTable).toBeNull();
    expect(snapshot.event.matchTableUpdatedAt).toBeNull();
    expect(snapshot.event.currentRound.isNotStarted()).toBe(true);
  });

  it('toSnapshot_withCurrentRoundZero_mapsToNotStarted', () => {
    const json = fixture();
    json['event'].current_round = 0;
    expect(mapper.toSnapshot(json)!.event.currentRound.isNotStarted()).toBe(true);
  });

  it('toSnapshot_withCurrentRoundEqualToRoundCount_isAccepted', () => {
    const json = fixture();
    json['event'].current_round = 3;
    expect(mapper.toSnapshot(json)!.event.currentRound.toInt()).toBe(3);
  });

  it('toSnapshot_withCurrentRoundAboveRoundCount_throwsUnexpectedKeepingCause', () => {
    const json = fixture();
    json['event'].current_round = 4;
    const error = expectUnexpected(() => mapper.toSnapshot(json));
    expect(error.cause).toBeInstanceOf(Error);
  });

  it('toSnapshot_withStartTimeWithoutSeconds_isAccepted', () => {
    const json = fixture();
    json['event'].start_time = '09:05';
    expect(mapper.toSnapshot(json)!.event.settings.startTime.totalMinutes).toBe(9 * 60 + 5);
  });

  it('toSnapshot_withApiVersionTwo_throwsUnexpected', () => {
    const json = fixture();
    json['api_version'] = 2;
    expectUnexpected(() => mapper.toSnapshot(json));
  });

  it('toSnapshot_withExtraUnknownFields_ignoresThem', () => {
    const json = fixture();
    json['future_field'] = { a: 1 };
    json['event'].future_flag = true;
    expect(mapper.toSnapshot(json)).not.toBeNull();
  });

  it.each([null, undefined, 'text', 42, [], true])('toSnapshot_withNonObjectRoot_throwsUnexpected(%s)', (value) => {
    expectUnexpected(() => mapper.toSnapshot(value));
  });

  it.each(INVALID_SNAPSHOT_MUTATIONS)('toSnapshot_withInvalid_%s_throwsUnexpected', (_label, mutate) => {
    const json = fixture();
    mutate(json);
    expectUnexpected(() => mapper.toSnapshot(json));
  });

  it('toSnapshot_withFormatError_messageHasNoInternalDetail', () => {
    const json = fixture();
    json['event'].revision = 'SECRET-VALUE-123';
    const error = expectUnexpected(() => mapper.toSnapshot(json));
    expect(error.message).not.toContain('SECRET-VALUE-123');
    expect(error.message).not.toContain('revision');
  });

  it('toSnapshot_withBoundaryRoundNumbers_acceptsRound30', () => {
    const json = fixture();
    json['matches'] = Array.from({ length: 30 }, (_, i) => ({ round: i + 1, court: 'A', slots: ['山田', '佐藤', '田中', '伊藤'] }));
    json['event'].round_count = 30;
    json['event'].current_round = 30;
    expect(mapper.toSnapshot(json)!.matchTable!.roundCount()).toBe(30);
  });
});

describe('SnapshotMapper.toMatchTable', () => {
  it('toMatchTable_withContractFixture_returnsSameTableAsSnapshot', () => {
    const table = mapper.toMatchTable(fixture())!;
    expect(table.eventId.equals(EventId.of(EVENT_ID))).toBe(true);
    expect(table.roundCount()).toBe(3);
    expect(table.highestUsedCourt()?.letter).toBe(CourtId.of('B').letter);
  });

  it('toMatchTable_withNullEvent_returnsNull', () => {
    const json = { api_version: 1, current_event_id: null, event: null, roster: { team1: [], team2: [] }, matches: [] };
    expect(mapper.toMatchTable(json)).toBeNull();
  });

  it('toMatchTable_withEmptyMatches_returnsNull', () => {
    const json = fixture();
    json['matches'] = [];
    expect(mapper.toMatchTable(json)).toBeNull();
  });

  it('toMatchTable_withApiVersionTwo_throwsUnexpected', () => {
    const json = fixture();
    json['api_version'] = 2;
    expectUnexpected(() => mapper.toMatchTable(json));
  });

  it('toMatchTable_withInvalidSlotsLength_throwsUnexpected', () => {
    const json = fixture();
    json['matches'][0].slots = ['a'];
    expectUnexpected(() => mapper.toMatchTable(json));
  });

  it.each([null, 'x', 7])('toMatchTable_withNonObjectRoot_throwsUnexpected(%s)', (value) => {
    expectUnexpected(() => mapper.toMatchTable(value));
  });

  it('toMatchTable_withEventIdNotString_throwsUnexpected', () => {
    const json = fixture();
    json['event'].id = null;
    expectUnexpected(() => mapper.toMatchTable(json));
  });
});

/** 一覧行を壊す方法（表示名, 壊し方）。 */
const INVALID_ROW_MUTATIONS: ReadonlyArray<readonly [string, Mutation<Json[]>]> = [
    ['id欠落', (r: Json[]) => delete r[0]!.id],
    ['nameが空', (r: Json[]) => void (r[0]!.name = '')],
    ['round_countが文字列', (r: Json[]) => void (r[0]!.round_count = '3')],
    ['updated_atが不正', (r: Json[]) => void (r[1]!.updated_at = 'x')],
    ['行がnull', (r: Json[]) => void (r[1] = null as never)],
];

describe('SnapshotMapper.toSummaries', () => {
  const rows = (): Json[] => [
    { id: EVENT_ID, name: '2026秋 交流戦', updated_at: '2026-11-30T10:41:08.123456+00:00', matches_updated_at: '2026-11-30T10:12:00+00:00', round_count: 3 },
    { id: '3f2b6f2e-0000-4000-8000-000000000002', name: '2026春 交流戦', updated_at: '2026-04-01T00:00:00+00:00', matches_updated_at: null, round_count: 0 },
  ];

  it('toSummaries_withCurrentEventId_marksOnlyThatEventAsCurrent', () => {
    const result = mapper.toSummaries(rows(), EVENT_ID);
    expect(result.map((s) => s.isCurrent)).toEqual([true, false]);
  });

  it('toSummaries_withNullCurrentEventId_marksNoneAsCurrent', () => {
    expect(mapper.toSummaries(rows(), null).every((s) => !s.isCurrent)).toBe(true);
  });

  it('toSummaries_withCurrentEventIdNotInRows_marksNoneAsCurrent', () => {
    expect(mapper.toSummaries(rows(), '3f2b6f2e-0000-4000-8000-0000000000ff').every((s) => !s.isCurrent)).toBe(true);
  });

  it('toSummaries_withRows_mapsFieldsAndKeepsOrder', () => {
    const result = mapper.toSummaries(rows(), null);
    expect(result.map((s) => s.name.value)).toEqual(['2026秋 交流戦', '2026春 交流戦']);
    expect(result[0]!.roundCount).toBe(3);
    expect(result[0]!.updatedAt.toISOString()).toBe('2026-11-30T10:41:08.123Z');
    expect(result[0]!.matchTableUpdatedAt?.toISOString()).toBe('2026-11-30T10:12:00.000Z');
    expect(result[1]!.matchTableUpdatedAt).toBeNull();
    expect(result[1]!.id.value).toBe('3f2b6f2e-0000-4000-8000-000000000002');
  });

  it('toSummaries_withEmptyArray_returnsEmptyArray', () => {
    expect(mapper.toSummaries([], EVENT_ID)).toEqual([]);
  });

  it.each([null, {}, 'x'])('toSummaries_withNonArray_throwsUnexpected(%s)', (value) => {
    expectUnexpected(() => mapper.toSummaries(value, null));
  });

  it.each(INVALID_ROW_MUTATIONS)('toSummaries_withInvalid_%s_throwsUnexpected', (_label, mutate) => {
    const data = rows();
    mutate(data);
    expectUnexpected(() => mapper.toSummaries(data, null));
  });
});
