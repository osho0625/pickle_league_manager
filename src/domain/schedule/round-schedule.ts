import { DomainValidationError } from '@/domain/errors/domain-errors';
import { RoundNumber } from '@/domain/schedule/round-number';
import type { EventSettings } from '@/domain/schedule/event-settings';
import type { TimeOfDay } from '@/domain/schedule/time-of-day';

/** ラウンドの開始時刻の算出（開始時刻 + (ラウンド−1) × 試合の長さ）。純粋な計算。 */
export class RoundSchedule {
  private constructor(private readonly settings: EventSettings) {}

  /** 試合設定から生成する。 */
  static of(settings: EventSettings): RoundSchedule {
    return new RoundSchedule(settings);
  }

  /** 指定ラウンドの開始時刻。24時間で折り返す。 */
  startTimeOf(round: RoundNumber): TimeOfDay {
    return this.settings.startTime.plusMinutes((round.value - 1) * this.settings.matchMinutes);
  }

  /**
   * 1〜roundCount ラウンドの開始時刻を順に返す（設定画面の時刻プレビュー用）。
   * @param roundCount ラウンド数（0〜30。0 なら空）
   * @throws {DomainValidationError} 0〜30の整数でないとき
   */
  timesFor(roundCount: number): TimeOfDay[] {
    if (!Number.isInteger(roundCount) || roundCount < 0) {
      throw new DomainValidationError([{ field: 'roundCount', code: 'OUT_OF_RANGE', params: { min: 0, max: RoundNumber.MAX } }]);
    }
    const times: TimeOfDay[] = [];
    for (let n = 1; n <= roundCount; n += 1) {
      times.push(this.startTimeOf(RoundNumber.of(n)));
    }
    return times;
  }
}
