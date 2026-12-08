import { DomainValidationError } from '@/domain/errors/domain-errors';
import type { MemberId } from '@/domain/practice/member-id';
import type { PlayDate } from '@/domain/practice/play-date';
import type { PracticeMatch } from '@/domain/practice/practice-match';
import { PracticeRoundNumber } from '@/domain/practice/practice-round-number';

/** 人の ID の集合（数値で比べる）。 */
function toValueSet(ids: readonly MemberId[]): Set<string> {
  return new Set(ids.map((id) => id.value));
}

/**
 * 練習の1ラウンド（その時点の参加者・各コートの試合・休みの人）。更新は新しいインスタンスを返す。
 * `playDate` はラウンドの日付（JST。旧練習会〔T-138 で削除〕のラウンドは null）。
 */
export class PracticeRound {
  private constructor(
    readonly number: number,
    readonly participants: readonly MemberId[],
    readonly matches: readonly PracticeMatch[],
    readonly resting: readonly MemberId[],
    readonly playDate: PlayDate | null,
  ) {}

  /**
   * 検証して生成する。試合の人は参加者に含まれ、試合の人どうしは重複せず、休みは「参加者のうち試合に出ない人」と一致すること。
   * @param number ラウンド番号（1以上の整数）
   * @param participants このラウンドの参加者
   * @param matches 各コートの試合
   * @param resting 休みの人
   * @param playDate ラウンドの日付（省略時は null）
   * @throws {DomainValidationError} 上の条件に反するとき
   */
  static of(
    number: number,
    participants: readonly MemberId[],
    matches: readonly PracticeMatch[],
    resting: readonly MemberId[],
    playDate: PlayDate | null = null,
  ): PracticeRound {
    if (!Number.isInteger(number) || number < 1) {
      throw new DomainValidationError([{ field: 'roundNumber', code: 'OUT_OF_RANGE', params: { min: 1 } }]);
    }
    PracticeRound.assertConsistent(participants, matches, resting);
    return new PracticeRound(number, [...participants], [...matches], [...resting], playDate);
  }

  /** 練習のラウンド番号（1〜200）。 */
  get roundNumber(): PracticeRoundNumber {
    return PracticeRoundNumber.of(this.number);
  }

  /** 試合に出ている人（試合の並び順・A1,A2,B1,B2 の順）。 */
  playing(): readonly MemberId[] {
    return this.matches.flatMap((match) => match.members());
  }

  /**
   * 試合と休みを差し替えた新しいラウンドを返す。番号と参加者は変わらない。
   * @throws {DomainValidationError} 差し替え後が整合しないとき
   */
  withMatches(matches: readonly PracticeMatch[], resting: readonly MemberId[]): PracticeRound {
    return PracticeRound.of(this.number, this.participants, matches, resting, this.playDate);
  }

  /** 試合の ID で探す。なければ undefined。 */
  matchById(matchId: string): PracticeMatch | undefined {
    return this.matches.find((match) => match.id === matchId);
  }

  /** コート番号の試合を返す。なければ undefined。 */
  matchAt(courtNumber: number): PracticeMatch | undefined {
    return this.matches.find((match) => match.courtNumber === courtNumber);
  }

  private static assertConsistent(
    participants: readonly MemberId[],
    matches: readonly PracticeMatch[],
    resting: readonly MemberId[],
  ): void {
    const participantSet = toValueSet(participants);
    const playing = matches.flatMap((match) => match.members().map((id) => id.value));
    const playingSet = new Set(playing);
    const restingSet = toValueSet(resting);
    const valid =
      participantSet.size === participants.length &&
      playingSet.size === playing.length &&
      restingSet.size === resting.length &&
      playing.every((value) => participantSet.has(value)) &&
      resting.every((id) => participantSet.has(id.value) && !playingSet.has(id.value)) &&
      participants.every((id) => playingSet.has(id.value) || restingSet.has(id.value));
    if (!valid) {
      throw new DomainValidationError([{ field: 'round', code: 'DUPLICATE' }]);
    }
  }
}