import { DomainValidationError } from '@/domain/errors/domain-errors';
import type { Gender } from '@/domain/practice/gender';
import { MatchResult } from '@/domain/practice/match-result';
import type { MatchupKind } from '@/domain/practice/matchup-kind';
import { MatchupRules } from '@/domain/practice/matchup-rules';
import { legacyMemberId } from '@/domain/practice/legacy-member-id';
import { MemberId } from '@/domain/practice/member-id';
import { MemberSettingsBook } from '@/domain/practice/member-settings';
import type { PairKind } from '@/domain/practice/pair-kind';
import type { PracticeErrorCode, PracticeResult } from '@/domain/practice/practice-error';
import type { PracticeDate } from '@/domain/practice/practice-date';
import { PracticeMatch } from '@/domain/practice/practice-match';
import { PracticeMember } from '@/domain/practice/practice-member';
import { PracticeRound } from '@/domain/practice/practice-round';
import { PracticeRoster } from '@/domain/practice/practice-roster';
import type { PracticeSessionId } from '@/domain/practice/practice-session-id';
import type { PracticeSessionName } from '@/domain/practice/practice-session-name';
import type { PracticeSessionSummary } from '@/domain/practice/practice-session-summary';
import type { RoundPlan } from '@/domain/practice/round-plan';
import type { ScoredMatchRecord } from '@/domain/practice/scored-match-record';

/** 練習会の作成・引き継ぎに必要な情報。 */
export interface PracticeSessionInput {
  readonly id: PracticeSessionId;
  readonly name: PracticeSessionName;
  readonly date: PracticeDate;
}

/** 練習会を作る部品（保存形式からの復元用）。 */
export interface PracticeSessionParts extends PracticeSessionInput {
  readonly roster: PracticeRoster;
  readonly participants: readonly MemberId[];
  readonly courtCount: number;
  readonly matchupRules: MatchupRules;
  readonly settings: MemberSettingsBook;
  readonly rounds: readonly PracticeRound[];
}

/** 名簿の一括追加の結果。 */
export interface BulkAddResult {
  readonly session: PracticeSession;
  readonly added: number;
  readonly skipped: number;
}

/** 失敗の結果を作る。 */
function fail(code: PracticeErrorCode): PracticeResult<never> {
  return { ok: false, error: { code } };
}

/** 1人を別の1人に差し替える（2人の入れ替え用）。 */
function swapped(id: MemberId, a: MemberId, b: MemberId): MemberId {
  if (id.equals(a)) {
    return b;
  }
  return id.equals(b) ? a : id;
}

/**
 * 1つの練習会（集約）。更新は常に新しいインスタンスを返し（不変）、入力の誤りは例外でなく `PracticeResult` で返す。
 * 不変条件: ラウンド番号は1から連番。ラウンド内の人はそのラウンドの `participants` の部分集合。
 * 設定が参照する ID は名簿に存在する。名簿の `active` は100名以内。
 */
export class PracticeSession {
  /** コート数の初期値。 */
  static readonly DEFAULT_COURT_COUNT = 2;
  /** コート数の上限（`pairing-limits.ts` の `MAX_COURT_COUNT` と同じ値。集約がペア決めを import しないため、ここにも持つ）。 */
  static readonly MAX_COURT_COUNT = 25;
  /** 1つの練習会で作れるラウンドの上限。 */
  static readonly MAX_ROUNDS = 100;

  private constructor(
    readonly id: PracticeSessionId,
    readonly name: PracticeSessionName,
    readonly date: PracticeDate,
    readonly roster: PracticeRoster,
    /** 名簿の `active` の部分集合（名簿の追加順）。 */
    readonly participants: readonly MemberId[],
    readonly courtCount: number,
    readonly matchupRules: MatchupRules,
    readonly settings: MemberSettingsBook,
    readonly rounds: readonly PracticeRound[],
  ) {}

  /**
   * 新しい練習会を作る。空の名簿・参加者なし・コート数2・対戦種類すべて許可・ラウンドなし（AC-082）。
   * @param input ID・名前・日付
   */
  static create(input: PracticeSessionInput): PracticeSession {
    return new PracticeSession(
      input.id,
      input.name,
      input.date,
      PracticeRoster.empty(),
      [],
      PracticeSession.DEFAULT_COURT_COUNT,
      MatchupRules.allAllowed(),
      MemberSettingsBook.empty(),
      [],
    );
  }

  /**
   * 保存形式から復元する。整合の検証は `PracticeSessionJson` が済ませている前提。
   * @param parts 練習会の部品
   */
  static restore(parts: PracticeSessionParts): PracticeSession {
    return new PracticeSession(
      parts.id,
      parts.name,
      parts.date,
      parts.roster,
      [...parts.participants],
      parts.courtCount,
      parts.matchupRules,
      parts.settings,
      [...parts.rounds],
    );
  }

  /**
   * 「新しい練習会を始める」で名簿を引き継ぐ。名簿に残っている人の名前・性別だけを、新しい ID（1から）で引き継ぐ。
   * 参加者・設定・ラウンドは空（AC-111）。
   * @param input 新しい練習会の ID・名前・日付
   */
  carryRosterTo(input: PracticeSessionInput): PracticeSession {
    const members = this.roster.active().map((member, index) => PracticeMember.of(legacyMemberId(index + 1), member.name, member.gender));
    const carried = PracticeSession.create(input);
    return new PracticeSession(
      carried.id,
      carried.name,
      carried.date,
      PracticeRoster.restore(members, members.length + 1),
      [],
      carried.courtCount,
      carried.matchupRules,
      carried.settings,
      [],
    );
  }

  /** 名前を変えた練習会を返す（ID は変わらない。AC-107・109）。 */
  withName(name: PracticeSessionName): PracticeSession {
    return this.copy({ name });
  }

  /** 日付を変えた練習会を返す（ID は変わらない。AC-108・109）。 */
  withDate(date: PracticeDate): PracticeSession {
    return this.copy({ date });
  }

  /**
   * 名簿に人を追加する。追加した人は参加者にならない。
   * @returns 失敗は `NAME_*`・`NAME_DUPLICATE`・`ROSTER_FULL`
   */
  addMember(name: string, gender: Gender): PracticeResult<PracticeSession> {
    const added = this.roster.add(name, gender);
    return added.ok ? { ok: true, value: this.copy({ roster: added.value.roster }) } : added;
  }

  /**
   * CSV などの一括追加。1人ずつ試し、追加できなかった人は飛ばして数える（AC-073）。途中の失敗で止まらない。
   * @param entries 追加する名前と性別
   */
  addMembers(entries: ReadonlyArray<{ readonly name: string; readonly gender: Gender }>): BulkAddResult {
    let roster = this.roster;
    let added = 0;
    for (const entry of entries) {
      const result = roster.add(entry.name, entry.gender);
      if (result.ok) {
        roster = result.value.roster;
        added += 1;
      }
    }
    return { session: this.copy({ roster }), added, skipped: entries.length - added };
  }

  /** 名簿の人の名前を直す（AC-075）。 */
  renameMember(id: MemberId, name: string): PracticeResult<PracticeSession> {
    const renamed = this.roster.rename(id, name);
    return renamed.ok ? { ok: true, value: this.copy({ roster: renamed.value }) } : renamed;
  }

  /** 名簿の人の性別を直す（AC-075）。 */
  changeGender(id: MemberId, gender: Gender): PracticeResult<PracticeSession> {
    const changed = this.roster.changeGender(id, gender);
    return changed.ok ? { ok: true, value: this.copy({ roster: changed.value }) } : changed;
  }

  /** 名簿から外す。参加者・設定からも外す。作成済みのラウンドは変えない（AC-076）。 */
  removeMember(id: MemberId): PracticeResult<PracticeSession> {
    const removed = this.roster.remove(id);
    if (!removed.ok) {
      return removed;
    }
    return {
      ok: true,
      value: this.copy({
        roster: removed.value,
        participants: this.participants.filter((participant) => !participant.equals(id)),
        settings: this.settings.dropMember(id),
      }),
    };
  }

  /**
   * 参加者を決め直す。全員が名簿に残っていること。重複は除き、名簿の追加順に並べる。
   * @returns 失敗は `MEMBER_NOT_FOUND`
   */
  withParticipants(ids: readonly MemberId[]): PracticeResult<PracticeSession> {
    if (ids.some((id) => !this.isActive(id))) {
      return fail('MEMBER_NOT_FOUND');
    }
    const wanted = new Set(ids.map((id) => id.value));
    return { ok: true, value: this.copy({ participants: this.orderedParticipants(wanted) }) };
  }

  /**
   * 参加者を1人加える。作成済みのラウンドと点数は変えない（AC-018）。
   * @returns 失敗は `MEMBER_NOT_FOUND`・`ALREADY_PARTICIPANT`
   */
  addParticipant(id: MemberId): PracticeResult<PracticeSession> {
    if (!this.isActive(id)) {
      return fail('MEMBER_NOT_FOUND');
    }
    if (this.isParticipant(id)) {
      return fail('ALREADY_PARTICIPANT');
    }
    const wanted = new Set([...this.participants.map((participant) => participant.value), id.value]);
    return { ok: true, value: this.copy({ participants: this.orderedParticipants(wanted) }) };
  }

  /**
   * 参加者を1人外す。作成済みのラウンドと点数は変えない（AC-018）。
   * @returns 失敗は `NOT_PARTICIPANT`
   */
  removeParticipant(id: MemberId): PracticeResult<PracticeSession> {
    if (!this.isParticipant(id)) {
      return fail('NOT_PARTICIPANT');
    }
    return { ok: true, value: this.copy({ participants: this.participants.filter((participant) => !participant.equals(id)) }) };
  }

  /**
   * コート数を変える（1〜25の整数）。
   * @returns 失敗は `COURT_COUNT_INVALID`
   */
  withCourtCount(n: number): PracticeResult<PracticeSession> {
    if (!Number.isInteger(n) || n < 1 || n > PracticeSession.MAX_COURT_COUNT) {
      return fail('COURT_COUNT_INVALID');
    }
    return { ok: true, value: this.copy({ courtCount: n }) };
  }

  /** 対戦の種類の許可を変える（試合全体の設定。AC-024）。 */
  withMatchupAllowed(kind: MatchupKind, allowed: boolean): PracticeSession {
    return this.copy({ matchupRules: this.matchupRules.with(kind, allowed) });
  }

  /** 人が入ってよいペアの種類を変える（AC-028）。名簿に残っていない人なら変更しない。 */
  withPairKindAllowed(id: MemberId, kind: PairKind, allowed: boolean): PracticeSession {
    if (!this.isActive(id)) {
      return this;
    }
    return this.copy({ settings: this.settings.withPairKindAllowed(id, kind, allowed) });
  }

  /**
   * 2人を「ペアにしない」にする・戻す（お互いに効く。AC-030）。
   * @returns 失敗は `MEMBER_NOT_FOUND`・`SELF_REFERENCE`・`FIXED_AND_AVOID_PAIR`
   */
  withAvoidPair(a: MemberId, b: MemberId, on: boolean): PracticeResult<PracticeSession> {
    return this.updateSettings([a, b], () => this.settings.withAvoidPair(a, b, on));
  }

  /**
   * 2人を「対戦させない」にする・戻す（お互いに効く。AC-031）。
   * @returns 失敗は `MEMBER_NOT_FOUND`・`SELF_REFERENCE`
   */
  withAvoidOpponent(a: MemberId, b: MemberId, on: boolean): PracticeResult<PracticeSession> {
    return this.updateSettings([a, b], () => this.settings.withAvoidOpponent(a, b, on));
  }

  /**
   * 固定ペアを設定する。`b` が null なら解除する（AC-032）。
   * @returns 失敗は `MEMBER_NOT_FOUND`・`SELF_REFERENCE`・`FIXED_PARTNER_TAKEN`・`FIXED_AND_AVOID_PAIR`
   */
  withFixedPartner(a: MemberId, b: MemberId | null): PracticeResult<PracticeSession> {
    return this.updateSettings(b === null ? [a] : [a, b], () => this.settings.withFixedPartner(a, b));
  }

  /**
   * ペア決めの結果を新しいラウンドとして末尾に加える。ラウンドの参加者は呼び出し時点の参加者。
   * @returns 失敗は `ROUND_LIMIT`（100超）・`MEMBER_NOT_FOUND`（参加者でない人・重複・取りこぼし）
   */
  appendRound(plan: RoundPlan): PracticeResult<PracticeSession> {
    if (this.rounds.length >= PracticeSession.MAX_ROUNDS) {
      return fail('ROUND_LIMIT');
    }
    const built = PracticeSession.buildRound(this.rounds.length + 1, this.participants, plan);
    return built === null ? fail('MEMBER_NOT_FOUND') : { ok: true, value: this.copy({ rounds: [...this.rounds, built] }) };
  }

  /**
   * 最新のラウンドの試合・休みをペア決めの結果で置き換える（作り直し）。参加者は変えない。
   * そのラウンドの全試合の点数は未入力に戻る（AC-092）。
   * @returns 失敗は `NO_ROUND`・`MEMBER_NOT_FOUND`
   */
  replaceLatestRound(plan: RoundPlan): PracticeResult<PracticeSession> {
    const latest = this.latestRound();
    if (latest === undefined) {
      return fail('NO_ROUND');
    }
    const built = PracticeSession.buildRound(latest.number, latest.participants, plan);
    return built === null ? fail('MEMBER_NOT_FOUND') : { ok: true, value: this.copy({ rounds: [...this.rounds.slice(0, -1), built] }) };
  }

  /**
   * 最新のラウンドで2人を入れ替える（試合中どうし・休みと試合中。AC-037・038）。条件に反する入れ替えも受け付ける（AC-090）。
   * 顔ぶれ（ペアA・ペアBの組み合わせ）が変わった試合の点数は未入力に戻し、変わらない試合と過去のラウンドの点数は残す（AC-091）。
   * @returns 失敗は `NO_ROUND`・`SWAP_INVALID`（同じ人・参加者でない人・休み同士）
   */
  swapInLatestRound(a: MemberId, b: MemberId): PracticeResult<PracticeSession> {
    const latest = this.latestRound();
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
      const moved = PracticeMatch.of(match.courtNumber, pairA, pairB, match.result);
      return moved.sameLineupAs(match) ? moved : moved.withResult(MatchResult.none());
    });
    const next = latest.withMatches(matches, latest.resting.map((id) => swapped(id, a, b)));
    return { ok: true, value: this.copy({ rounds: [...this.rounds.slice(0, -1), next] }) };
  }

  /**
   * 試合の点数を増減する（過去のラウンドも修正できる。AC-040）。
   * @param roundNumber ラウンド番号
   * @param courtNumber コート番号
   * @param side 変える側
   * @param delta 増減する量
   * @returns 失敗は `MATCH_NOT_FOUND`
   */
  recordScore(roundNumber: number, courtNumber: number, side: 'A' | 'B', delta: number): PracticeResult<PracticeSession> {
    const match = this.rounds.find((candidate) => candidate.number === roundNumber)?.matchAt(courtNumber);
    if (match === undefined) {
      return fail('MATCH_NOT_FOUND');
    }
    const clamped = (n: number): number => Math.min(MatchResult.MAX, Math.max(MatchResult.MIN, n));
    const a = match.result.a ?? 0;
    const b = match.result.b ?? 0;
    return this.recordResult(roundNumber, courtNumber, side === 'A' ? clamped(a + delta) : a, side === 'B' ? clamped(b + delta) : b);
  }

  /**
   * 試合の結果（両ペアの点数）を入力する（過去のラウンドも修正できる）。半入力はなく、両方 0〜30 の整数で記録する。
   * @param roundNumber ラウンド番号
   * @param courtNumber コート番号
   * @param a ペアAの点数
   * @param b ペアBの点数
   * @returns 失敗は `MATCH_NOT_FOUND`・`RESULT_OUT_OF_RANGE`
   */
  recordResult(roundNumber: number, courtNumber: number, a: number, b: number): PracticeResult<PracticeSession> {
    const round = this.rounds.find((candidate) => candidate.number === roundNumber);
    const match = round?.matchAt(courtNumber);
    if (round === undefined || match === undefined) {
      return fail('MATCH_NOT_FOUND');
    }
    const result = MatchResult.scored(a, b);
    if (!result.ok) {
      return result;
    }
    const updated = round.withMatches(
      round.matches.map((candidate) => (candidate === match ? match.withResult(result.value) : candidate)),
      round.resting,
    );
    return { ok: true, value: this.copy({ rounds: this.rounds.map((candidate) => (candidate === round ? updated : candidate)) }) };
  }

  /** 最新のラウンド。まだ無ければ undefined。 */
  latestRound(): PracticeRound | undefined {
    return this.rounds[this.rounds.length - 1];
  }

  /** 参加者か。 */
  isParticipant(id: MemberId): boolean {
    return this.participants.some((participant) => participant.equals(id));
  }

  /**
   * 点数が両方入った試合の記録（ラウンド順・コート順）。名前は名簿の現在の名前で、削除済みの人の名前も出す。
   */
  scoredRecords(): readonly ScoredMatchRecord[] {
    return this.rounds.flatMap((round) =>
      round.matches.flatMap((match): ScoredMatchRecord[] => {
        const { a, b } = match.result;
        if (a === null || b === null) {
          return [];
        }
        const nameOf = (id: MemberId): string => this.roster.nameOf(id);
        const names = [nameOf(match.pairA[0]), nameOf(match.pairA[1]), nameOf(match.pairB[0]), nameOf(match.pairB[1])] as const;
        return [{ names, scoreA: a, scoreB: b }];
      }),
    );
  }

  /**
   * 一覧に出す要約を作る。
   * @param updatedAt 保存・アップロードの時刻（まだ無ければ null）
   */
  summarize(updatedAt: Date | null): PracticeSessionSummary {
    return {
      id: this.id,
      name: this.name,
      date: this.date,
      memberCount: this.roster.activeCount(),
      roundCount: this.rounds.length,
      scoredMatchCount: this.scoredRecords().length,
      updatedAt,
    };
  }

  /** 名簿に残っている人か。 */
  private isActive(id: MemberId): boolean {
    return this.roster.find(id)?.active === true;
  }

  /** 名簿の追加順に、指定の ID の人だけを並べる。 */
  private orderedParticipants(wanted: ReadonlySet<string>): readonly MemberId[] {
    return this.roster
      .active()
      .filter((member) => wanted.has(member.id.value))
      .map((member) => member.id);
  }

  /** 全員が名簿に残っていることを確かめてから設定を更新する。 */
  private updateSettings(
    ids: readonly MemberId[],
    update: () => PracticeResult<MemberSettingsBook>,
  ): PracticeResult<PracticeSession> {
    if (ids.some((id) => !this.isActive(id))) {
      return fail('MEMBER_NOT_FOUND');
    }
    const updated = update();
    return updated.ok ? { ok: true, value: this.copy({ settings: updated.value }) } : updated;
  }

  /** ペア決めの結果からラウンドを作る。人が参加者に含まれない・重複・取りこぼしがあれば null。 */
  private static buildRound(number: number, participants: readonly MemberId[], plan: RoundPlan): PracticeRound | null {
    try {
      const matches = plan.matches.map((planned, index) => PracticeMatch.of(index + 1, planned.pairA, planned.pairB));
      return PracticeRound.of(number, participants, matches, plan.resting);
    } catch (error) {
      if (error instanceof DomainValidationError) {
        return null;
      }
      throw error;
    }
  }

  /** 一部のフィールドだけを差し替えた新しい練習会。 */
  private copy(changes: Partial<PracticeSessionParts>): PracticeSession {
    return new PracticeSession(
      this.id,
      changes.name ?? this.name,
      changes.date ?? this.date,
      changes.roster ?? this.roster,
      changes.participants ?? this.participants,
      changes.courtCount ?? this.courtCount,
      changes.matchupRules ?? this.matchupRules,
      changes.settings ?? this.settings,
      changes.rounds ?? this.rounds,
    );
  }
}