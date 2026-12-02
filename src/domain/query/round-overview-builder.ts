import type { EventSnapshot } from '@/domain/event/event-snapshot';
import { RoundOutOfRangeError } from '@/domain/errors/domain-errors';
import type { RoundOverview } from '@/domain/query/round-overview';
import { RoundNumber } from '@/domain/schedule/round-number';

/** 全ラウンド・全コートの表示用データを組み立てるドメインサービス（状態を持たない）。 */
export class RoundOverviewBuilder {
  /**
   * 全ラウンドの表示用データを作る。試合表が無ければ空配列。
   * @param snapshot 同一時点で読み取ったイベントと試合表
   * @returns ラウンド順の表示用データ
   */
  build(snapshot: EventSnapshot): RoundOverview[] {
    return Array.from({ length: snapshot.roundCount() }, (_, index) => this.buildRound(snapshot, RoundNumber.of(index + 1)));
  }

  /**
   * 1ラウンド分の表示用データを作る。
   * @throws {RoundOutOfRangeError} ラウンドが試合表の範囲外（試合表が無い場合を含む）のとき
   */
  buildRound(snapshot: EventSnapshot, round: RoundNumber): RoundOverview {
    const table = snapshot.matchTable;
    if (table === null || round.value > snapshot.roundCount()) {
      throw new RoundOutOfRangeError(round.value, snapshot.roundCount());
    }
    return {
      round,
      startTime: snapshot.schedule().startTimeOf(round),
      isCurrent: snapshot.event.currentRound.toInt() === round.value,
      matches: table.matchesOf(round).map((match) => ({
        court: match.court,
        pair1: match.pair1.slots(),
        pair2: match.pair2.slots(),
      })),
      restPlayers: snapshot.restPlayersOf(round),
    };
  }
}
