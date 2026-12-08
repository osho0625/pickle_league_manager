import type { PracticeChange } from '@/application/admin/ports/practice-change';
import type { Gender } from '@/domain/practice/gender';
import { MatchResult } from '@/domain/practice/match-result';
import { MatchupRules } from '@/domain/practice/matchup-rules';
import { MATCHUP_KINDS } from '@/domain/practice/matchup-kind';
import type { MatchupKind } from '@/domain/practice/matchup-kind';
import { MemberId } from '@/domain/practice/member-id';
import type { MemberSetting } from '@/domain/practice/member-settings';
import { PAIR_KINDS } from '@/domain/practice/pair-kind';
import type { PairKind } from '@/domain/practice/pair-kind';
import { PlayDate } from '@/domain/practice/play-date';
import { PracticeMatch } from '@/domain/practice/practice-match';
import { PracticeRecord } from '@/domain/practice/practice-record';
import type { RecordImportEntry } from '@/domain/practice/practice-record';
import { PracticeRound } from '@/domain/practice/practice-round';

type Args = Readonly<Record<string, unknown>>;

const GENDERS: readonly Gender[] = ['MALE', 'FEMALE', 'UNSET'];

function text(value: unknown): string {
  if (typeof value !== 'string') {
    throw new Error('引数の形式が正しくありません');
  }
  return value;
}

function idsOf(value: unknown): MemberId[] {
  return Array.isArray(value) ? value.map((v) => MemberId.of(text(v))) : [];
}

function genderOf(value: unknown): Gender {
  return GENDERS.find((g) => g === value) ?? 'UNSET';
}

function resultOf(a: unknown, b: unknown): MatchResult {
  if (typeof a !== 'number' || typeof b !== 'number') {
    return MatchResult.none();
  }
  const scored = MatchResult.scored(a, b);
  return scored.ok ? scored.value : MatchResult.none();
}

function upsertMember(record: PracticeRecord, args: Args): PracticeRecord {
  const id = MemberId.of(text(args['memberId']));
  const name = text(args['name']);
  const gender = genderOf(args['gender']);
  const base = record.roster.find(id) === undefined ? record.addMember(name, gender, id) : record.modifyMember(id, name, gender);
  if (!base.ok) {
    return record;
  }
  const joined = base.value.setParticipation(id, args['participating'] === true);
  return joined.ok ? joined.value : base.value;
}

function importMembers(record: PracticeRecord, args: Args): PracticeRecord {
  const raw = Array.isArray(args['members']) ? (args['members'] as readonly Args[]) : [];
  const entries: RecordImportEntry[] = raw.map((m) => ({ id: MemberId.of(text(m['memberId'])), name: text(m['name']), gender: genderOf(m['gender']) }));
  return record.importMembers(entries).record;
}

function memberSettings(record: PracticeRecord, args: Args): PracticeRecord {
  const fixed = args['fixedPartner'];
  const kinds = Array.isArray(args['allowedPairKinds']) ? (args['allowedPairKinds'] as unknown[]).filter((k): k is PairKind => PAIR_KINDS.includes(k as PairKind)) : [];
  const setting: MemberSetting = {
    allowedPairKinds: kinds,
    avoidPair: idsOf(args['avoidPair']),
    avoidOpponent: idsOf(args['avoidOpponent']),
    fixedPartner: typeof fixed === 'string' ? MemberId.of(fixed) : null,
  };
  const result = record.setMemberSetting(MemberId.of(text(args['memberId'])), setting);
  return result.ok ? result.value : record;
}

function matchups(record: PracticeRecord, args: Args): PracticeRecord {
  const allowed = (typeof args['allowed'] === 'object' && args['allowed'] !== null ? args['allowed'] : {}) as Readonly<Record<string, unknown>>;
  const table = Object.fromEntries(MATCHUP_KINDS.map((kind) => [kind, allowed[kind] !== false])) as Record<MatchupKind, boolean>;
  return record.setMatchups(MatchupRules.restore(table));
}

function saveRound(record: PracticeRecord, args: Args): PracticeRecord {
  const idOfName = new Map<string, MemberId>([...record.formerNames].map(([id, name]) => [name, MemberId.of(id)] as const));
  for (const member of record.roster.members) {
    idOfName.set(member.name.value, member.id);
  }
  const idOf = (name: unknown): MemberId => {
    const id = idOfName.get(text(name));
    if (id === undefined) {
      throw new Error('名簿にいない名前');
    }
    return id;
  };
  const rawMatches = Array.isArray(args['matches']) ? (args['matches'] as readonly Args[]) : [];
  const matches = rawMatches.map((m) =>
    PracticeMatch.of(
      Number(m['court']),
      [idOf(m['p1a']), idOf(m['p1b'])],
      [idOf(m['p2a']), idOf(m['p2b'])],
      resultOf(m['score1'], m['score2']),
      text(m['id']),
    ),
  );
  const resting = (Array.isArray(args['restNames']) ? (args['restNames'] as unknown[]) : []).map(idOf);
  const playDate = typeof args['playDate'] === 'string' ? PlayDate.of(args['playDate']) : null;
  const roundNo = Number(args['roundNo']);
  const round = PracticeRound.of(roundNo, [...matches.flatMap((m) => m.members()), ...resting], matches, resting, playDate);
  const sameKey = (r: PracticeRound): boolean => r.number === roundNo && (r.playDate?.value ?? null) === (playDate?.value ?? null);
  const rounds = record.rounds.some(sameKey) ? record.rounds.map((r) => (sameKey(r) ? round : r)) : [...record.rounds, round];
  return PracticeRecord.restore({ roster: record.roster, matchups: record.matchups, settings: record.settings, rounds, formerNames: record.formerNames });
}

function applyOne(record: PracticeRecord, change: PracticeChange): PracticeRecord {
  const args = change.args;
  switch (change.rpc) {
    case 'upsertMember':
      return upsertMember(record, args);
    case 'importMembers':
      return importMembers(record, args);
    case 'deleteMember': {
      const removed = record.removeMember(MemberId.of(text(args['memberId'])));
      return removed.ok ? removed.value : record;
    }
    case 'setParticipation': {
      const joined = record.setParticipation(MemberId.of(text(args['memberId'])), args['participating'] === true);
      return joined.ok ? joined.value : record;
    }
    case 'setAllParticipation':
      return record.setAllParticipation(args['participating'] === true);
    case 'setMemberSettings':
      return memberSettings(record, args);
    case 'setMatchups':
      return matchups(record, args);
    case 'saveRound':
      return saveRound(record, args);
    case 'setResult': {
      const a = args['score1'];
      const b = args['score2'];
      const result = typeof a === 'number' && typeof b === 'number' ? record.recordResult(text(args['matchId']), a, b) : record.clearResult(text(args['matchId']));
      return result.ok ? result.value : record;
    }
    case 'clearResult': {
      const result = record.clearResult(text(args['matchId']));
      return result.ok ? result.value : record;
    }
  }
}

/**
 * サーバーの状態（または端末に残した直近の状態）の上に、未送信キューの変更を順に重ねた記録を返す。
 * 重ねられない変更（対象がすでにない・形式が合わない・記録が変わらない）は飛ばし、件数に数える。
 * サーバーが受けたときと同じ結果になる変更だけを重ねる。
 * @param base 土台の記録
 * @param changes 未送信の変更（キューの順）
 * @returns 重ねた後の記録と、飛ばした件数
 */
export function replayChanges(base: PracticeRecord, changes: readonly PracticeChange[]): { readonly record: PracticeRecord; readonly skipped: number } {
  let record = base;
  let skipped = 0;
  for (const change of changes) {
    try {
      const next = applyOne(record, change);
      if (next === record) {
        skipped += 1;
      }
      record = next;
    } catch {
      skipped += 1;
    }
  }
  return { record, skipped };
}
