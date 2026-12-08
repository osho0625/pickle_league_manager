import type { Gender } from '@/domain/practice/gender';
import { MatchResult } from '@/domain/practice/match-result';
import { MatchupRules } from '@/domain/practice/matchup-rules';
import type { MatchupKind } from '@/domain/practice/matchup-kind';
import { MemberId } from '@/domain/practice/member-id';
import { MemberSettingsBook } from '@/domain/practice/member-settings';
import type { MemberSetting } from '@/domain/practice/member-settings';
import type { PlayDate } from '@/domain/practice/play-date';
import type { PracticeResult } from '@/domain/practice/practice-error';
import { PracticeMatch } from '@/domain/practice/practice-match';
import { PracticeRound } from '@/domain/practice/practice-round';
import { PracticeRoundNumber } from '@/domain/practice/practice-round-number';
import { PracticeRoster } from '@/domain/practice/practice-roster';
import { PracticeStandings } from '@/domain/practice/practice-standings';
import type { PlayerStanding } from '@/domain/practice/practice-standings';
import type { RoundPlan } from '@/domain/practice/round-plan';
import type { ScoredMatchRecord } from '@/domain/practice/scored-match-record';

/** 名簿取込の1人分（新しい人の ID は呼び出し側が作る）。 */
export interface RecordImportEntry {
  readonly id: MemberId;
  readonly name: string;
  readonly gender: Gender;
}

/** 名簿取込の結果。 */
export interface RecordImportResult {
  readonly record: PracticeRecord;
  /** 追加した人数。 */
  readonly added: number;
  /** すでにいる（名前の完全一致）・100名超のため追加しなかった人数。 */
  readonly skipped: number;
}

/** 1ラウンドの試合数の上限。 */
const MAX_MATCHES_PER_ROUND = 25;
/** ペア決めに必要な参加者の最少人数。 */
const MIN_PARTICIPANTS = 4;
/** 名簿にも名前の控えにもいない人の表示（ID は出さない）。 */
export const REMOVED_MEMBER_NAME = '（削除した人）';

function fail<T>(code: 'NOT_ENOUGH_PARTICIPANTS' | 'COURT_COUNT_INVALID' | 'ROUND_LIMIT' | 'NO_ROUND' | 'MATCH_NOT_FOUND' | 'SWAP_INVALID'): PracticeResult<T> {
  return { ok: false, error: { code } };
}

/** 2人を入れ替える。 */
function swapped(id: MemberId, a: MemberId, b: MemberId): MemberId {
  if (id.equals(a)) {
    return b;
  }
  return id.equals(b) ? a : id;
}

/**
 * チームごとに1つの連続した練習の記録（集約）。チームIDは持たない。更新は新しいインスタンスを返す。
 * `rounds` は今日（JST）のラウンドだけ（過去日は持たない）。副作用・時刻・乱数は持たず、ID と日付は引数で受ける。
 * `formerNames` は、名簿から削除した人（ラウンドには ID が残る）の ID.value → 名前の控え。サーバーの試合の名前のスナップショットに当たる。
 */
export class PracticeRecord {
  private constructor(
    readonly roster: PracticeRoster,
    readonly matchups: MatchupRules,
    readonly settings: MemberSettingsBook,
    readonly rounds: readonly PracticeRound[],
    readonly formerNames: ReadonlyMap<string, string>,
  ) {}

  /** 何もない記録（名簿なし・ラウンドなし）。 */
  static empty(): PracticeRecord {
    return new PracticeRecord(PracticeRoster.empty(), MatchupRules.allAllowed(), MemberSettingsBook.empty(), [], new Map());
  }

  /**
   * 保存された状態から復元する。整合の検証は呼び出し側が済ませている前提。
   * @param parts 名簿・対戦の規則・人ごとの設定・今日のラウンド・名簿にいない人の名前の控え（省略時は空）
   */
  static restore(parts: {
    readonly roster: PracticeRoster;
    readonly matchups: MatchupRules;
    readonly settings: MemberSettingsBook;
    readonly rounds: readonly PracticeRound[];
    readonly formerNames?: ReadonlyMap<string, string>;
  }): PracticeRecord {
    return new PracticeRecord(parts.roster, parts.matchups, parts.settings, [...parts.rounds], new Map(parts.formerNames ?? []));
  }

  /**
   * 表示用の名前。名簿にいればその名前、いなければ名前の控え、どちらも無ければ「（削除した人）」。例外は投げない。
   * @param id 人の ID
   */
  displayNameOf(id: MemberId): string {
    return this.roster.find(id)?.name.value ?? this.formerNames.get(id.value) ?? REMOVED_MEMBER_NAME;
  }

  /**
   * 人を追加する（不参加で入る）。
   * @returns 失敗は `NAME_*`・`NAME_DUPLICATE`・`ROSTER_FULL`
   */
  addMember(name: string, gender: Gender, id: MemberId): PracticeResult<PracticeRecord> {
    const added = this.roster.addWithId(id, name, gender);
    return added.ok ? { ok: true, value: this.with({ roster: added.value.roster }) } : added;
  }

  /**
   * 名前・性別を直す。名前が変わっても ID は同じで、試合・休みは ID で持つため同じ人として扱う。
   * @returns 失敗は `MEMBER_NOT_FOUND`・`NAME_*`・`NAME_DUPLICATE`
   */
  modifyMember(id: MemberId, name: string, gender: Gender): PracticeResult<PracticeRecord> {
    const renamed = this.roster.rename(id, name);
    if (!renamed.ok) {
      return renamed;
    }
    const changed = renamed.value.changeGender(id, gender);
    return changed.ok ? { ok: true, value: this.with({ roster: changed.value }) } : changed;
  }

  /**
   * 人を行ごと削除する。その人の設定と、他の人の設定にある参照も消す。過去・今日の試合には ID が残り、
   * ラウンドにいた人の名前は `formerNames` に控える（表示・成績・サーバーへの送信に使う）。
   * @returns 失敗は `MEMBER_NOT_FOUND`
   */
  removeMember(id: MemberId): PracticeResult<PracticeRecord> {
    const removed = this.roster.removeRow(id);
    if (!removed.ok) {
      return removed;
    }
    const name = this.roster.nameOf(id);
    const inRound = this.rounds.some((round) => round.participants.some((participant) => participant.equals(id)));
    const formerNames = inRound ? new Map(this.formerNames).set(id.value, name) : this.formerNames;
    return { ok: true, value: this.with({ roster: removed.value, settings: this.settings.dropMember(id), formerNames }) };
  }

  /**
   * 新しい人だけ追加する（不参加）。すでにいる人（名前の完全一致）は変えず、100名超は追加せず、どちらも `skipped` に数える。
   * @param entries 取り込む人
   */
  importMembers(entries: readonly RecordImportEntry[]): RecordImportResult {
    let roster = this.roster;
    let added = 0;
    for (const entry of entries) {
      const result = roster.addWithId(entry.id, entry.name, entry.gender);
      if (result.ok) {
        roster = result.value.roster;
        added += 1;
      }
    }
    return { record: this.with({ roster }), added, skipped: entries.length - added };
  }

  /**
   * 参加状態を変える（冪等）。作成済みのラウンド・結果・設定は変えない。
   * @returns 失敗は `MEMBER_NOT_FOUND`
   */
  setParticipation(id: MemberId, participating: boolean): PracticeResult<PracticeRecord> {
    const roster = this.roster.setParticipation(id, participating);
    return roster.ok ? { ok: true, value: this.with({ roster: roster.value }) } : roster;
  }

  /** 全員の参加状態を変える（状態が変わる人だけ。作成済みのラウンド・設定は変えない）。 */
  setAllParticipation(participating: boolean): PracticeRecord {
    return this.with({ roster: this.roster.setAllParticipation(participating) });
  }

  /**
   * 人ごとの設定を差し替える（不参加の人の設定も受け付ける）。
   * @returns 失敗は `MEMBER_NOT_FOUND`・`SELF_REFERENCE`・`FIXED_AND_AVOID_PAIR`・`FIXED_PARTNER_TAKEN`
   */
  setMemberSetting(id: MemberId, setting: MemberSetting): PracticeResult<PracticeRecord> {
    if (this.roster.find(id) === undefined) {
      return { ok: false, error: { code: 'MEMBER_NOT_FOUND' } };
    }
    const settings = this.settings.withSetting(id, setting);
    return settings.ok ? { ok: true, value: this.with({ settings: settings.value }) } : settings;
  }

  /** 対戦の規則を差し替える。 */
  setMatchups(rules: MatchupRules): PracticeRecord {
    return this.with({ matchups: rules });
  }

  /** 1種類の対戦の規則を変える。 */
  setMatchup(kind: MatchupKind, allowed: boolean): PracticeRecord {
    return this.with({ matchups: this.matchups.with(kind, allowed) });
  }

  /**
   * 今日の次のラウンドを追加する。番号は今日のラウンドの最大＋1。
   * @param plan ペア決めの結果
   * @param today 今日（JST）
   * @param courtCount コート数（1以上の整数）
   * @param matchIds 試合の ID（`plan.matches` と同じ数。呼び出し側が `newId()` で作る）
   * @returns 失敗は `COURT_COUNT_INVALID`・`NOT_ENOUGH_PARTICIPANTS`（参加者が4人未満）・`ROUND_LIMIT`
   */
  appendRound(plan: RoundPlan, today: PlayDate, courtCount: number, matchIds: readonly string[]): PracticeResult<PracticeRecord> {
    if (!Number.isInteger(courtCount) || courtCount < 1) {
      return fail('COURT_COUNT_INVALID');
    }
    const participants = this.roster.participants().map((member) => member.id);
    if (participants.length < MIN_PARTICIPANTS) {
      return fail('NOT_ENOUGH_PARTICIPANTS');
    }
    const number = PracticeRoundNumber.next(this.roundsOf(today).map((round) => round.roundNumber));
    if (!number.ok || plan.matches.length > MAX_MATCHES_PER_ROUND) {
      return fail('ROUND_LIMIT');
    }
    const round = PracticeRound.of(number.value.value, participants, this.toMatches(plan, matchIds), plan.resting, today);
    return { ok: true, value: this.with({ rounds: [...this.rounds, round] }) };
  }

  /**
   * 今日の最新ラウンドを作り直す。結果は `None` に戻る。番号・日付は変わらない。
   * 参加者は変わらないが、名簿から削除した人は外す（ペア決めの入力にも入らない。`plan` はその前提で作る）。
   * @returns 失敗は `NO_ROUND`
   */
  replaceLatestRound(plan: RoundPlan, matchIds: readonly string[]): PracticeResult<PracticeRecord> {
    const latest = this.rounds[this.rounds.length - 1];
    if (latest === undefined) {
      return fail('NO_ROUND');
    }
    const participants = latest.participants.filter((id) => this.roster.find(id) !== undefined);
    const next = PracticeRound.of(latest.number, participants, this.toMatches(plan, matchIds), plan.resting, latest.playDate);
    return { ok: true, value: this.with({ rounds: [...this.rounds.slice(0, -1), next] }) };
  }

  /**
   * 最新ラウンドで2人を入れ替える（休みの人との入れ替えも可）。顔ぶれが変わった試合の結果は `None` に戻し、変わらない試合は残す。
   * @returns 失敗は `NO_ROUND`・`SWAP_INVALID`（同じ人・参加者でない人・休み同士）
   */
  swapInLatestRound(a: MemberId, b: MemberId): PracticeResult<PracticeRecord> {
    const latest = this.rounds[this.rounds.length - 1];
    if (latest === undefined) {
      return fail('NO_ROUND');
    }
    const inRound = (id: MemberId): boolean => latest.participants.some((participant) => participant.equals(id));
    const resting = (id: MemberId): boolean => latest.resting.some((rest) => rest.equals(id));
    if (a.equals(b) || !inRound(a) || !inRound(b) || (resting(a) && resting(b))) {
      return fail('SWAP_INVALID');
    }
    const matches = latest.matches.map((match) => {
      if (!match.has(a) && !match.has(b)) {
        return match;
      }
      const pairA = [swapped(match.pairA[0], a, b), swapped(match.pairA[1], a, b)] as const;
      const pairB = [swapped(match.pairB[0], a, b), swapped(match.pairB[1], a, b)] as const;
      const moved = PracticeMatch.of(match.courtNumber, pairA, pairB, match.result, match.id);
      return moved.sameLineupAs(match) ? moved : moved.withResult(MatchResult.none());
    });
    const next = latest.withMatches(matches, latest.resting.map((id) => swapped(id, a, b)));
    return { ok: true, value: this.with({ rounds: [...this.rounds.slice(0, -1), next] }) };
  }

  /**
   * 試合の結果を入力する（今日のラウンドの試合。点数は 0〜30 の整数）。
   * @returns 失敗は `MATCH_NOT_FOUND`・`RESULT_OUT_OF_RANGE`
   */
  recordResult(matchId: string, a: number, b: number): PracticeResult<PracticeRecord> {
    const result = MatchResult.scored(a, b);
    return result.ok ? this.replaceResult(matchId, result.value) : result;
  }

  /**
   * 試合の結果を消す（結果なしに戻す）。
   * @returns 失敗は `MATCH_NOT_FOUND`
   */
  clearResult(matchId: string): PracticeResult<PracticeRecord> {
    return this.replaceResult(matchId, MatchResult.none());
  }

  /** 試合をすべて消す（今日のラウンドを空にする）。名簿・設定・対戦の規則は残す。 */
  clearAllMatches(): PracticeRecord {
    return this.with({ rounds: [] });
  }

  /** 今日のラウンドのうち最新のもの。なければ null。 */
  todayRound(today: PlayDate): PracticeRound | null {
    const rounds = this.roundsOf(today);
    return rounds[rounds.length - 1] ?? null;
  }

  /** 今日（`playDate == today`）のラウンド。 */
  roundsOf(today: PlayDate): readonly PracticeRound[] {
    return this.rounds.filter((round) => round.playDate?.equals(today) === true);
  }

  /** 手元の結果ありの試合から数えた成績（引き分けを含む）。全期間はサーバー集計。 */
  standings(): readonly PlayerStanding[] {
    return PracticeStandings.of(this.scoredRecords()).rows;
  }

  /** 結果ありの試合の記録（ラウンド順・コート順）。名簿にいない人は名前の控えで、控えも無ければ「（削除した人）」で出す。 */
  scoredRecords(): readonly ScoredMatchRecord[] {
    const nameOf = (id: MemberId): string => this.displayNameOf(id);
    return this.rounds.flatMap((round) =>
      round.matches.flatMap((match): ScoredMatchRecord[] => {
        const { a, b } = match.result;
        if (a === null || b === null) {
          return [];
        }
        const names = [nameOf(match.pairA[0]), nameOf(match.pairA[1]), nameOf(match.pairB[0]), nameOf(match.pairB[1])] as const;
        return [{ names, scoreA: a, scoreB: b }];
      }),
    );
  }

  private toMatches(plan: RoundPlan, matchIds: readonly string[]): PracticeMatch[] {
    return plan.matches.map((match, index) =>
      PracticeMatch.of(index + 1, [match.pairA[0], match.pairA[1]], [match.pairB[0], match.pairB[1]], MatchResult.none(), matchIds[index] ?? null),
    );
  }

  private replaceResult(matchId: string, result: MatchResult): PracticeResult<PracticeRecord> {
    const round = this.rounds.find((candidate) => candidate.matchById(matchId) !== undefined);
    const match = round?.matchById(matchId);
    if (round === undefined || match === undefined) {
      return fail('MATCH_NOT_FOUND');
    }
    const updated = round.withMatches(
      round.matches.map((candidate) => (candidate === match ? match.withResult(result) : candidate)),
      round.resting,
    );
    return { ok: true, value: this.with({ rounds: this.rounds.map((candidate) => (candidate === round ? updated : candidate)) }) };
  }

  private with(
    changes: Partial<{ roster: PracticeRoster; matchups: MatchupRules; settings: MemberSettingsBook; rounds: readonly PracticeRound[]; formerNames: ReadonlyMap<string, string> }>,
  ): PracticeRecord {
    return new PracticeRecord(
      changes.roster ?? this.roster,
      changes.matchups ?? this.matchups,
      changes.settings ?? this.settings,
      changes.rounds ?? this.rounds,
      changes.formerNames ?? this.formerNames,
    );
  }
}
