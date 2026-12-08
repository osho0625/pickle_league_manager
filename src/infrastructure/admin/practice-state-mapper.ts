import type { PracticeState } from '@/application/admin/ports/practice-state-reader';
import type { Gender } from '@/domain/practice/gender';
import { MatchResult } from '@/domain/practice/match-result';
import { MatchupRules } from '@/domain/practice/matchup-rules';
import { MATCHUP_KINDS } from '@/domain/practice/matchup-kind';
import { MemberId } from '@/domain/practice/member-id';
import type { MemberSetting, MemberSettingEntry } from '@/domain/practice/member-settings';
import { MemberSettingsBook } from '@/domain/practice/member-settings';
import type { PairKind } from '@/domain/practice/pair-kind';
import { PAIR_KINDS } from '@/domain/practice/pair-kind';
import { Participation } from '@/domain/practice/participation';
import { PlayDate } from '@/domain/practice/play-date';
import { PracticeMatch } from '@/domain/practice/practice-match';
import { PracticeMember } from '@/domain/practice/practice-member';
import { PracticeMemberName } from '@/domain/practice/practice-member-name';
import { PracticeRecord } from '@/domain/practice/practice-record';
import { PracticeRoster } from '@/domain/practice/practice-roster';
import { PracticeRound } from '@/domain/practice/practice-round';
import type { PlayerStanding } from '@/domain/practice/practice-standings';

type Json = Readonly<Record<string, unknown>>;

const GENDER_OF_CODE: Readonly<Record<string, Gender>> = { M: 'MALE', F: 'FEMALE', U: 'UNSET' };

function fail(what: string): never {
  throw new Error(`practice_get_state の戻り（${what}）の形式が正しくありません`);
}

function obj(value: unknown, what: string): Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Json) : fail(what);
}

function arr(value: unknown, what: string): readonly unknown[] {
  return Array.isArray(value) ? (value as unknown[]) : fail(what);
}

function str(value: unknown, what: string): string {
  return typeof value === 'string' ? value : fail(what);
}

function int(value: unknown, what: string): number {
  return typeof value === 'number' && Number.isInteger(value) ? value : fail(what);
}

function ids(value: unknown, what: string): MemberId[] {
  return arr(value, what).map((v) => MemberId.of(str(v, what)));
}

function settingOf(raw: unknown): MemberSetting {
  const s = obj(raw, 'settings');
  const kinds = arr(s['allowed_pair_kinds'], 'allowed_pair_kinds').filter((k): k is PairKind => PAIR_KINDS.includes(k as PairKind));
  const fixed = s['fixed_partner'];
  return {
    allowedPairKinds: kinds,
    avoidPair: ids(s['avoid_partners'], 'avoid_partners'),
    avoidOpponent: ids(s['avoid_opponents'], 'avoid_opponents'),
    fixedPartner: typeof fixed === 'string' ? MemberId.of(fixed) : null,
  };
}

/** FNV-1a（32bit）。名前から ID を決めるための簡易ハッシュ（暗号用途ではない）。 */
function fnv1a(text: string, seed: number): number {
  let hash = seed;
  for (const char of text) {
    hash = Math.imul(hash ^ (char.codePointAt(0) ?? 0), 0x01000193) >>> 0;
  }
  return hash;
}

/** 名簿にいない人（試合の名前の控えだけが残る人）の ID。同じ名前なら読み込みのたびに同じ値。先頭を ffffffff で固定し、サーバーが振る行 ID と区別する。 */
function departedIdOf(name: string): MemberId {
  const a = fnv1a(name, 0x811c9dc5).toString(16).padStart(8, '0');
  const b = fnv1a(name, 0x9747b28c).toString(16).padStart(8, '0');
  return MemberId.of(`ffffffff-${a.slice(0, 4)}-4${a.slice(4, 7)}-8${b.slice(0, 3)}-${b.slice(3)}${a.slice(7)}000000`);
}

function scoreOf(match: Json): MatchResult {
  const a = match['score1'];
  const b = match['score2'];
  if (typeof a !== 'number' || typeof b !== 'number') {
    return MatchResult.none();
  }
  const result = MatchResult.scored(a, b);
  return result.ok ? result.value : MatchResult.none();
}

/** サーバーの `practice_get_state` の戻り（成功エンベロープ）を PracticeState にする。形が違えば例外。 */
export function mapPracticeState(envelope: Json): PracticeState {
  const members = arr(envelope['members'], 'members').map((raw) => obj(raw, 'member'));
  const roster = PracticeRoster.restore(
    members.map((m) =>
      PracticeMember.of(
        MemberId.of(str(m['id'], 'id')),
        PracticeMemberName.of(str(m['name'], 'name')),
        GENDER_OF_CODE[str(m['gender'], 'gender')] ?? 'UNSET',
        Participation.fromBoolean(m['participating'] === true),
      ),
    ),
  );
  const idOfName = new Map(roster.members.map((m) => [m.name.value, m.id] as const));
  // 名簿にいない名前（削除した人。サーバーは試合に名前のスナップショットだけを持つ）は、名前から決まる ID を割り当てて名前の控えに入れる。
  const formerNames = new Map<string, string>();
  const idOf = (raw: unknown): MemberId => {
    const name = str(raw, 'name');
    const known = idOfName.get(name);
    if (known !== undefined) {
      return known;
    }
    const departed = departedIdOf(name);
    idOfName.set(name, departed);
    formerNames.set(departed.value, name);
    return departed;
  };
  const entries: MemberSettingEntry[] = members.map((m) => ({ id: MemberId.of(str(m['id'], 'id')), setting: settingOf(m['settings']) }));
  const matchups = obj(envelope['matchups'], 'matchups');
  const rules = MatchupRules.restore(Object.fromEntries(MATCHUP_KINDS.map((k) => [k, matchups[k] !== false])) as Record<(typeof MATCHUP_KINDS)[number], boolean>);
  const today = PlayDate.of(str(envelope['today'], 'today'));
  const rounds = arr(envelope['today_rounds'], 'today_rounds').map((raw) => {
    const round = obj(raw, 'round');
    const matches = arr(round['matches'], 'matches').map((m) => {
      const item = obj(m, 'match');
      return PracticeMatch.of(
        int(item['court'], 'court'),
        [idOf(item['p1a']), idOf(item['p1b'])],
        [idOf(item['p2a']), idOf(item['p2b'])],
        scoreOf(item),
        str(item['id'], 'id'),
      );
    });
    const resting = arr(round['rest_names'], 'rest_names').map(idOf);
    const participants = [...matches.flatMap((m) => m.members()), ...resting];
    return PracticeRound.of(int(round['round_no'], 'round_no'), participants, matches, resting, today);
  });
  const standings: PlayerStanding[] = arr(envelope['standings'], 'standings').map((raw) => {
    const s = obj(raw, 'standing');
    const pointsFor = int(s['points_for'], 'points_for');
    const pointsAgainst = int(s['points_against'], 'points_against');
    return {
      name: str(s['name'], 'name'),
      wins: int(s['wins'], 'wins'),
      losses: int(s['losses'], 'losses'),
      draws: int(s['draws'], 'draws'),
      pointsFor,
      pointsAgainst,
      pointDiff: pointsFor - pointsAgainst,
    };
  });
  return {
    record: PracticeRecord.restore({ roster, matchups: rules, settings: MemberSettingsBook.restore(entries), rounds, formerNames }),
    standings,
  };
}
