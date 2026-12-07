import type { Result } from '@/domain/common/result';
import type { Gender } from '@/domain/practice/gender';
import { MATCHUP_KINDS } from '@/domain/practice/matchup-kind';
import type { MatchupKind } from '@/domain/practice/matchup-kind';
import { MatchupRules } from '@/domain/practice/matchup-rules';
import { legacyMemberId, legacyMemberNumber } from '@/domain/practice/legacy-member-id';
import type { MemberId } from '@/domain/practice/member-id';
import { MemberSettingsBook } from '@/domain/practice/member-settings';
import type { MemberSetting } from '@/domain/practice/member-settings';
import { PAIR_KINDS } from '@/domain/practice/pair-kind';
import type { PairKind } from '@/domain/practice/pair-kind';
import { PracticeDate } from '@/domain/practice/practice-date';
import { PracticeMemberName } from '@/domain/practice/practice-member-name';
import { PracticeMember } from '@/domain/practice/practice-member';
import { PracticeRoster } from '@/domain/practice/practice-roster';
import { PracticeSession } from '@/domain/practice/practice-session';
import { PracticeSessionId } from '@/domain/practice/practice-session-id';
import { PracticeSessionName } from '@/domain/practice/practice-session-name';
import { JsonFailure, asInt, asList, asObject, bad, guarded, idList, memberRef, readRound, unwrapName } from '@/domain/practice/practice-session-json-reader';
import type { KnownIds, PracticeJsonIssue } from '@/domain/practice/practice-session-json-reader';

export type { PracticeJsonIssue } from '@/domain/practice/practice-session-json-reader';

/** 旧保存形式の連番に直す（旧練習会の ID は必ず連番由来）。 */
function num(id: MemberId): number {
  return legacyMemberNumber(id) ?? 0;
}
/** 保存形式の版数。 */
const SCHEMA_VERSION = 1;
const GENDER_TO_TOKEN: Readonly<Record<Gender, string>> = { MALE: 'M', FEMALE: 'F', UNSET: 'U' };
const TOKEN_TO_GENDER: Readonly<Record<string, Gender>> = { M: 'MALE', F: 'FEMALE', U: 'UNSET' };

/** 保存形式の JSON 値（`JSON.stringify` できる形）。 */
export type PracticeSessionJsonValue = Readonly<Record<string, unknown>>;



function readMembers(value: unknown): PracticeMember[] {
  const members = asList(value, 'members', PracticeRoster.MAX_TOTAL).map((item, i) => {
    const path = `members[${i}]`;
    const raw = asObject(item, path);
    const id = legacyMemberId(asInt(raw.id, `${path}.id`, 1, Number.MAX_SAFE_INTEGER));
    const gender = typeof raw.gender === 'string' ? TOKEN_TO_GENDER[raw.gender] : undefined;
    if (gender === undefined || typeof raw.active !== 'boolean') {
      return bad(path);
    }
    const name = unwrapName(PracticeMemberName.parse(typeof raw.name === 'string' ? raw.name : ''), `${path}.name`);
    const member = PracticeMember.of(id, name, gender);
    return raw.active ? member : member.withActive(false);
  });
  if (new Set(members.map((m) => m.id.value)).size !== members.length) {
    return bad('members', 'DUPLICATE');
  }
  return members.filter((m) => m.active).length > PracticeRoster.MAX_ACTIVE ? bad('members', 'RANGE') : members;
}

function readRules(value: unknown): MatchupRules {
  const raw = asObject(value, 'matchupRules');
  const record = {} as Record<MatchupKind, boolean>;
  for (const kind of MATCHUP_KINDS) {
    const flag = raw[kind];
    record[kind] = typeof flag === 'boolean' ? flag : bad(`matchupRules.${kind}`);
  }
  return MatchupRules.restore(record);
}

function readSettings(value: unknown, known: KnownIds): MemberSettingsBook {
  const seen = new Set<string>();
  const entries = asList(value, 'memberSettings', known.size).map((item, i) => {
    const path = `memberSettings[${i}]`;
    const raw = asObject(item, path);
    const id = memberRef(raw.id, `${path}.id`, known);
    if (seen.has(id.value)) {
      return bad(path, 'DUPLICATE');
    }
    seen.add(id.value);
    const kinds = asList(raw.pairKinds, `${path}.pairKinds`, PAIR_KINDS.length);
    if (!kinds.every((kind) => PAIR_KINDS.includes(kind as PairKind))) {
      return bad(`${path}.pairKinds`);
    }
    const setting: MemberSetting = {
      allowedPairKinds: PAIR_KINDS.filter((kind) => kinds.includes(kind)),
      avoidPair: idList(raw.avoidPair, `${path}.avoidPair`, known, known.size),
      avoidOpponent: idList(raw.avoidOpponent, `${path}.avoidOpponent`, known, known.size),
      fixedPartner: raw.fixedPartner === null ? null : memberRef(raw.fixedPartner, `${path}.fixedPartner`, known),
    };
    return { id, setting };
  });
  return MemberSettingsBook.restore(entries);
}

function build(value: unknown): PracticeSession {
  const raw = asObject(value, '$');
  if (raw.schemaVersion !== SCHEMA_VERSION) {
    return bad('schemaVersion', 'VERSION');
  }
  const members = readMembers(raw.members);
  const known: KnownIds = new Set(members.map((m) => m.id.value));
  const activeIds: KnownIds = new Set(members.filter((m) => m.active).map((m) => m.id.value));
  const nextId = asInt(raw.nextMemberId, 'nextMemberId', 1, Number.MAX_SAFE_INTEGER);
  if (members.some((m) => num(m.id) >= nextId)) {
    return bad('nextMemberId', 'RANGE');
  }
  const participantIds = new Set(idList(raw.participants, 'participants', activeIds, activeIds.size).map((id) => id.value));
  const rounds = asList(raw.rounds, 'rounds', PracticeSession.MAX_ROUNDS).map((item, i) => readRound(item, i, known));
  return PracticeSession.restore({
    id: guarded('id', () => PracticeSessionId.of(typeof raw.id === 'string' ? raw.id : '')),
    name: unwrapName(PracticeSessionName.parse(typeof raw.name === 'string' ? raw.name : ''), 'name'),
    date: unwrapName(PracticeDate.parse(typeof raw.date === 'string' ? raw.date : ''), 'date'),
    roster: guarded('members', () => PracticeRoster.restore(members, nextId)),
    participants: members.filter((m) => participantIds.has(m.id.value)).map((m) => m.id),
    courtCount: asInt(raw.courtCount, 'courtCount', 1, PracticeSession.MAX_COURT_COUNT),
    matchupRules: readRules(raw.matchupRules),
    settings: readSettings(raw.memberSettings, known),
    rounds,
  });
}

/** 練習会の保存形式（版数つき JSON）との変換。ローカル保存・アップロード・DB 読み取りで同じ形式を使う。 */
export const PracticeSessionJson = {
  /** 保存形式の値にする。`memberSettings` は既定値と異なる人だけを出す。 */
  toJson(session: PracticeSession): PracticeSessionJsonValue {
    return {
      schemaVersion: SCHEMA_VERSION,
      id: session.id.value,
      name: session.name.value,
      date: session.date.value,
      courtCount: session.courtCount,
      members: session.roster.members.map((m) => ({ id: num(m.id), name: m.name.value, gender: GENDER_TO_TOKEN[m.gender], active: m.active })),
      nextMemberId: session.roster.nextId,
      participants: session.participants.map(num),
      matchupRules: session.matchupRules.toRecord(),
      memberSettings: session.settings.entries().map(({ id, setting }) => ({
        id: num(id),
        pairKinds: setting.allowedPairKinds,
        avoidPair: setting.avoidPair.map(num),
        avoidOpponent: setting.avoidOpponent.map(num),
        fixedPartner: setting.fixedPartner === null ? null : num(setting.fixedPartner),
      })),
      rounds: session.rounds.map((round) => ({
        number: round.number,
        participants: round.participants.map(num),
        resting: round.resting.map(num),
        matches: round.matches.map((m) => ({
          court: m.courtNumber,
          a: m.pairA.map(num),
          b: m.pairB.map(num),
          scoreA: m.score.a?.value ?? null,
          scoreB: m.score.b?.value ?? null,
        })),
      })),
    };
  },

  /** 保存形式の文字列（`JSON.stringify`）にする。 */
  toText(session: PracticeSession): string {
    return JSON.stringify(PracticeSessionJson.toJson(session));
  },

  /** 保存形式の値から練習会を復元する。未知のキーは無視する。失敗は場所と種類だけを返す。 */
  fromJson(value: unknown): Result<PracticeSession, PracticeJsonIssue> {
    try {
      return { ok: true, value: build(value) };
    } catch (error) {
      if (error instanceof JsonFailure) {
        return { ok: false, error: error.issue };
      }
      throw error;
    }
  },

  /** 保存形式の文字列から練習会を復元する。JSON として読めなければ `FORMAT`。 */
  parseText(text: string): Result<PracticeSession, PracticeJsonIssue> {
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      return { ok: false, error: { path: '$', code: 'FORMAT' } };
    }
    return PracticeSessionJson.fromJson(parsed);
  },
} as const;
