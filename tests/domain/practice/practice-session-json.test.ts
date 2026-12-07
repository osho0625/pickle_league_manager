import { describe, expect, it } from 'vitest';
import type { MemberId } from '@/domain/practice/member-id';
import { PracticeDate } from '@/domain/practice/practice-date';
import type { PracticeResult } from '@/domain/practice/practice-error';
import { PracticeSession } from '@/domain/practice/practice-session';
import { PracticeSessionId } from '@/domain/practice/practice-session-id';
import { PracticeSessionJson } from '@/domain/practice/practice-session-json';
import { PracticeSessionName } from '@/domain/practice/practice-session-name';
import { memberIdOf, memberNumberOf } from '../../support/member-ids';

const ID = '11111111-1111-4111-8111-111111111111';
const m = (n: number): MemberId => memberIdOf(n);

function unwrap<T>(result: PracticeResult<T>): T {
  if (!result.ok) {
    throw new Error(`操作が失敗: ${result.error.code}`);
  }
  return result.value;
}

/** 名簿6人（うち1人削除済み）・設定・1ラウンド・点数ありの練習会。 */
function richSession(): PracticeSession {
  let s = PracticeSession.create({ id: PracticeSessionId.of(ID), name: PracticeSessionName.of('土曜練習'), date: PracticeDate.of('2026-12-05') });
  for (const [name, gender] of [['山口', 'MALE'], ['田中', 'MALE'], ['佐藤', 'FEMALE'], ['鈴木', 'FEMALE'], ['高橋', 'UNSET'], ['伊藤', 'MALE']] as const) {
    s = unwrap(s.addMember(name, gender));
  }
  s = unwrap(s.removeMember(m(6)));
  s = unwrap(s.withParticipants([m(1), m(2), m(3), m(4), m(5)]));
  s = unwrap(s.withCourtCount(3));
  s = s.withMatchupAllowed('MM_FF', false).withPairKindAllowed(m(1), 'FF', false);
  s = unwrap(s.withAvoidPair(m(1), m(3), true));
  s = unwrap(s.withAvoidOpponent(m(2), m(4), true));
  s = unwrap(s.withFixedPartner(m(2), m(5)));
  s = unwrap(s.appendRound({ matches: [{ pairA: [m(1), m(2)], pairB: [m(3), m(4)] }], resting: [m(5)] }));
  s = unwrap(s.recordScore(1, 1, 'A', 11));
  return unwrap(s.recordScore(1, 1, 'B', 7));
}

function mutated(change: (json: Record<string, unknown>) => void): unknown {
  const json = JSON.parse(PracticeSessionJson.toText(richSession())) as Record<string, unknown>;
  change(json);
  return json;
}

describe('PracticeSessionJson.toJson / fromJson', () => {
  it('toJson_thenFromJson_restoresEveryField', () => {
    const original = richSession();
    const result = PracticeSessionJson.fromJson(PracticeSessionJson.toJson(original));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(PracticeSessionJson.toJson(result.value)).toEqual(PracticeSessionJson.toJson(original));
      expect(result.value.roster.members.map((x) => [memberNumberOf(x.id), x.name.value, x.gender, x.active])).toEqual([
        [1, '山口', 'MALE', true], [2, '田中', 'MALE', true], [3, '佐藤', 'FEMALE', true],
        [4, '鈴木', 'FEMALE', true], [5, '高橋', 'UNSET', true], [6, '伊藤', 'MALE', false],
      ]);
      expect(result.value.courtCount).toBe(3);
      expect(result.value.matchupRules.isAllowed('MM_FF')).toBe(false);
      expect(result.value.settings.get(m(2)).fixedPartner?.value).toBe(m(5).value);
      expect(result.value.rounds[0]?.matches[0]?.result.a).toBe(11);
      expect(result.value.rounds[0]?.matches[0]?.result.b).toBe(7);
    }
  });

  it('toJson_withDefaultSettings_omitsThemFromMemberSettings', () => {
    const json = PracticeSessionJson.toJson(richSession()) as { memberSettings: { id: number }[] };
    expect(json.memberSettings.map((e) => e.id)).toEqual([1, 2, 3, 4, 5]);
    const empty = PracticeSessionJson.toJson(PracticeSession.create({ id: PracticeSessionId.of(ID), name: PracticeSessionName.of('練習'), date: PracticeDate.of('2026-12-05') })) as { memberSettings: unknown[]; schemaVersion: number };
    expect(empty.memberSettings).toEqual([]);
    expect(empty.schemaVersion).toBe(1);
  });

  it('fromJson_withUnknownKeys_ignoresThem', () => {
    const result = PracticeSessionJson.fromJson(mutated((j) => { j.future = { a: 1 }; (j.members as Record<string, unknown>[])[0]!.extra = true; }));
    expect(result.ok).toBe(true);
  });

  it('fromJson_withOneSideScoreMissing_restoresMissingSideAsZero', () => {
    const result = PracticeSessionJson.fromJson(mutated((j) => { ((j.rounds as { matches: Record<string, unknown>[] }[])[0]!.matches[0]!).scoreB = null; }));
    expect(result.ok && result.value.rounds[0]?.matches[0]?.result.b).toBe(0);
  });
});

describe('PracticeSessionJson.fromJson errors', () => {
  it.each([
    ['schemaVersion2', (j: Record<string, unknown>) => { j.schemaVersion = 2; }, 'schemaVersion', 'VERSION'],
    ['schemaVersionMissing', (j: Record<string, unknown>) => { delete j.schemaVersion; }, 'schemaVersion', 'VERSION'],
    ['idNotUuid', (j: Record<string, unknown>) => { j.id = 'abc'; }, 'id', 'FORMAT'],
    ['nameTooLong', (j: Record<string, unknown>) => { j.name = 'あ'.repeat(41); }, 'name', 'RANGE'],
    ['dateInvalid', (j: Record<string, unknown>) => { j.date = '2026-02-30'; }, 'date', 'FORMAT'],
    ['courtCountZero', (j: Record<string, unknown>) => { j.courtCount = 0; }, 'courtCount', 'RANGE'],
    ['courtCount26', (j: Record<string, unknown>) => { j.courtCount = 26; }, 'courtCount', 'RANGE'],
    ['courtCountNotInteger', (j: Record<string, unknown>) => { j.courtCount = 1.5; }, 'courtCount', 'FORMAT'],
    ['membersNotArray', (j: Record<string, unknown>) => { j.members = 'x'; }, 'members', 'FORMAT'],
    ['memberDuplicateId', (j: Record<string, unknown>) => { (j.members as { id: number }[])[1]!.id = 1; }, 'members', 'DUPLICATE'],
    ['memberBadGender', (j: Record<string, unknown>) => { (j.members as { gender: string }[])[0]!.gender = 'X'; }, 'members[0]', 'FORMAT'],
    ['memberNameTooLong', (j: Record<string, unknown>) => { (j.members as { name: string }[])[0]!.name = 'あ'.repeat(21); }, 'members[0].name', 'RANGE'],
    ['members301', (j: Record<string, unknown>) => { j.members = Array.from({ length: 301 }, (_, i) => ({ id: i + 1, name: `n${i}`, gender: 'U', active: false })); }, 'members', 'RANGE'],
    ['activeMembers101', (j: Record<string, unknown>) => { j.members = Array.from({ length: 101 }, (_, i) => ({ id: i + 1, name: `n${i}`, gender: 'U', active: true })); j.nextMemberId = 102; j.participants = []; j.memberSettings = []; j.rounds = []; }, 'members', 'RANGE'],
    ['nextIdNotAboveMembers', (j: Record<string, unknown>) => { j.nextMemberId = 6; }, 'nextMemberId', 'RANGE'],
    ['participantUnknown', (j: Record<string, unknown>) => { j.participants = [99]; }, 'participants[0]', 'REFERENCE'],
    ['participantRemovedMember', (j: Record<string, unknown>) => { j.participants = [6]; }, 'participants[0]', 'REFERENCE'],
    ['participantDuplicate', (j: Record<string, unknown>) => { j.participants = [1, 1]; }, 'participants', 'DUPLICATE'],
    ['matchupRuleMissing', (j: Record<string, unknown>) => { delete (j.matchupRules as Record<string, unknown>).MM_FF; }, 'matchupRules.MM_FF', 'FORMAT'],
    ['settingUnknownId', (j: Record<string, unknown>) => { (j.memberSettings as { id: number }[])[0]!.id = 99; }, 'memberSettings[0].id', 'REFERENCE'],
    ['settingDuplicateId', (j: Record<string, unknown>) => { (j.memberSettings as { id: number }[])[1]!.id = 1; }, 'memberSettings[1]', 'DUPLICATE'],
    ['settingBadPairKind', (j: Record<string, unknown>) => { (j.memberSettings as { pairKinds: string[] }[])[0]!.pairKinds = ['ZZ']; }, 'memberSettings[0].pairKinds', 'FORMAT'],
    ['settingPartnerUnknown', (j: Record<string, unknown>) => { (j.memberSettings as { fixedPartner: number | null }[])[1]!.fixedPartner = 99; }, 'memberSettings[1].fixedPartner', 'REFERENCE'],
    ['roundNumberSkipped', (j: Record<string, unknown>) => { (j.rounds as { number: number }[])[0]!.number = 2; }, 'rounds[0].number', 'RANGE'],
    ['rounds101', (j: Record<string, unknown>) => { j.rounds = Array.from({ length: 101 }, () => ({})); }, 'rounds', 'RANGE'],
    ['roundMemberUnknown', (j: Record<string, unknown>) => { (j.rounds as { participants: number[] }[])[0]!.participants = [1, 99]; }, 'rounds[0].participants[1]', 'REFERENCE'],
    ['matches26', (j: Record<string, unknown>) => { (j.rounds as { matches: unknown[] }[])[0]!.matches = Array.from({ length: 26 }, () => ({})); }, 'rounds[0].matches', 'RANGE'],
    ['scoreOver99', (j: Record<string, unknown>) => { (j.rounds as { matches: { scoreA: number }[] }[])[0]!.matches[0]!.scoreA = 100; }, 'rounds[0].matches[0].scoreA', 'RANGE'],
    ['scoreNegative', (j: Record<string, unknown>) => { (j.rounds as { matches: { scoreB: number }[] }[])[0]!.matches[0]!.scoreB = -1; }, 'rounds[0].matches[0].scoreB', 'RANGE'],
    ['matchDuplicateMember', (j: Record<string, unknown>) => { (j.rounds as { matches: { b: number[] }[] }[])[0]!.matches[0]!.b = [1, 4]; }, 'rounds[0].matches[0]', 'DUPLICATE'],
    ['matchMemberUnknown', (j: Record<string, unknown>) => { (j.rounds as { matches: { a: number[] }[] }[])[0]!.matches[0]!.a = [1, 99]; }, 'rounds[0].matches[0].a[1]', 'REFERENCE'],
    ['roundRestingMismatch', (j: Record<string, unknown>) => { (j.rounds as { resting: number[] }[])[0]!.resting = []; }, 'rounds[0]', 'DUPLICATE'],
  ])('fromJson_%s_failsWithPathAndCode', (_label, change, path, code) => {
    const result = PracticeSessionJson.fromJson(mutated(change));
    expect(result).toEqual({ ok: false, error: { path, code } });
  });

  it.each([null, 'text', 42, [], undefined])('fromJson_withNonObject_failsWithFormat', (value) => {
    expect(PracticeSessionJson.fromJson(value)).toEqual({ ok: false, error: { path: '$', code: 'FORMAT' } });
  });

  it('fromJson_error_doesNotContainMemberNames', () => {
    const result = PracticeSessionJson.fromJson(mutated((j) => { (j.members as { gender: string }[])[0]!.gender = 'X'; }));
    expect(JSON.stringify(result)).not.toContain('山口');
  });
});

describe('PracticeSessionJson.toText / parseText', () => {
  it('toText_thenParseText_roundTrips', () => {
    const original = richSession();
    const result = PracticeSessionJson.parseText(PracticeSessionJson.toText(original));
    expect(result.ok && PracticeSessionJson.toText(result.value)).toBe(PracticeSessionJson.toText(original));
  });

  it('parseText_withBrokenJson_failsWithFormat', () => {
    expect(PracticeSessionJson.parseText('{')).toEqual({ ok: false, error: { path: '$', code: 'FORMAT' } });
    expect(PracticeSessionJson.parseText('')).toEqual({ ok: false, error: { path: '$', code: 'FORMAT' } });
  });

  it('limits_matchDbChecks', () => {
    expect([PracticeSession.MAX_COURT_COUNT, PracticeSession.MAX_ROUNDS]).toEqual([25, 100]);
  });
});
