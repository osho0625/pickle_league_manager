import type { EventSnapshot } from '@/domain/event/event-snapshot';
import type { Match } from '@/domain/match-table/match';
import { SlotPosition } from '@/domain/match-table/slot-position';
import type { PlayerName } from '@/domain/names/player-name';
import type { NextMatchResult } from '@/domain/query/next-match-result';
import type { ParticipantRound } from '@/domain/query/participant-round';
import { RoundNumber } from '@/domain/schedule/round-number';

const POSITIONS = [
  SlotPosition.PAIR1_FIRST,
  SlotPosition.PAIR1_SECOND,
  SlotPosition.PAIR2_FIRST,
  SlotPosition.PAIR2_SECOND,
];

/** 名前のある試合と枠の位置を探す（同名が複数あれば最初のもの）。 */
function locate(matches: readonly Match[], name: PlayerName): { match: Match; position: SlotPosition } | undefined {
  for (const match of matches) {
    const position = POSITIONS.find((candidate) => match.slotAt(candidate).name()?.equals(name) === true);
    if (position !== undefined) {
      return { match, position };
    }
  }
  return undefined;
}
/** 次の試合・休憩・今日の終了・未登録を判定するドメインサービス（状態を持たない）。 */
export class NextMatchFinder {
  /**
   * 選んだ名前の現在の状態と、次の試合・この後の予定を判定する。
   * @param snapshot 同一時点で読み取ったイベントと試合表
   * @param name 判定する参加者の名前
   * @returns 判定結果（gui-design.md 2.2 の判定表）
   */
  find(snapshot: EventSnapshot, name: PlayerName): NextMatchResult {
    const table = snapshot.matchTable;
    if (table === null || !table.appears(name)) {
      return { status: 'NotInTable', current: null, next: null, base: null, upcoming: [] };
    }
    const roundCount = table.roundCount();
    const currentValue = snapshot.event.currentRound.toInt();
    const plays = (round: number): boolean =>
      table.participantsOf(RoundNumber.of(round)).some((participant) => participant.equals(name));
    const roundOf = (round: number): ParticipantRound => this.participantRound(snapshot, name, round, plays(round));
    const firstPlayAfter = (round: number): ParticipantRound | null => {
      for (let candidate = round + 1; candidate <= roundCount; candidate += 1) {
        if (plays(candidate)) {
          return roundOf(candidate);
        }
      }
      return null;
    };
    const rangeFrom = (first: number): ParticipantRound[] =>
      Array.from({ length: Math.max(roundCount - first + 1, 0) }, (_, offset) => roundOf(first + offset));

    if (currentValue === 0) {
      // 未開始: 基準は最初に出場するラウンド（出場が無ければラウンド1）。予定は基準より後だけ。
      const first = firstPlayAfter(0);
      const base = first ?? roundOf(1);
      return { status: 'Waiting', current: null, next: first, base, upcoming: rangeFrom(base.round.value + 1) };
    }
    const upcoming = rangeFrom(currentValue + 1);
    const current = roundOf(currentValue);
    const next = firstPlayAfter(currentValue);
    if (plays(currentValue)) {
      return { status: 'Playing', current, next, base: current, upcoming };
    }
    return { status: next === null ? 'Finished' : 'Resting', current, next, base: current, upcoming };
  }

  /**
   * 選んだ名前の、ラウンド1から最終ラウンドまでの予定をラウンド順に返す。
   * @param snapshot 同一時点で読み取ったイベントと試合表
   * @param name 予定を調べる参加者の名前
   * @returns 全ラウンドの予定。名前が試合表に無い・試合表が無いときは空
   */
  scheduleOf(snapshot: EventSnapshot, name: PlayerName): ParticipantRound[] {
    const table = snapshot.matchTable;
    if (table === null || !table.appears(name)) {
      return [];
    }
    return Array.from({ length: table.roundCount() }, (_, index) => {
      const round = index + 1;
      const plays = table.participantsOf(RoundNumber.of(round)).some((participant) => participant.equals(name));
      return this.participantRound(snapshot, name, round, plays);
    });
  }

  /** 1ラウンド分の予定（出場なら試合の詳細、欠席の記録があれば欠席、そうでなければ休憩）を組み立てる。 */
  private participantRound(snapshot: EventSnapshot, name: PlayerName, round: number, plays: boolean): ParticipantRound {
    const roundNumber = RoundNumber.of(round);
    const startTime = snapshot.schedule().startTimeOf(roundNumber);
    const found = plays ? locate(snapshot.matchTable?.matchesOf(roundNumber) ?? [], name) : undefined;
    if (found === undefined) {
      const absent = !plays && snapshot.event.roster.isAbsentAt(name, roundNumber);
      return { kind: absent ? 'Absent' : 'Rest', round: roundNumber, startTime };
    }
    const { match, position } = found;
    const otherPair = position.pairIndex() === 1 ? match.pair2 : match.pair1;
    return {
      kind: 'Match',
      round: roundNumber,
      startTime,
      court: match.court,
      partner: match.slotAt(position.partner()),
      opponents: otherPair.slots(),
    };
  }
}
