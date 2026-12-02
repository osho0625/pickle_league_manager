import { DomainValidationError, RoundOutOfRangeError } from '@/domain/errors/domain-errors';
import { RoundNumber } from '@/domain/schedule/round-number';

const NOT_STARTED_VALUE = 0;

/** 現在ラウンド（「今ここ」）。0 は未開始、1〜最終ラウンドは進行中のラウンド。 */
export class CurrentRound {
  /** 未開始（まだどのラウンドも始まっていない）。 */
  static readonly NOT_STARTED = new CurrentRound(NOT_STARTED_VALUE);

  private constructor(private readonly value: number) {}

  /**
   * 検証して生成する。
   * @param n 0（未開始）または 1〜roundCount の整数
   * @param roundCount 最終ラウンド（試合表が空なら 0）
   * @throws {DomainValidationError} 整数でないとき、または負のとき
   * @throws {RoundOutOfRangeError} roundCount を超えるとき
   */
  static of(n: number, roundCount: number): CurrentRound {
    if (!Number.isInteger(n) || n < NOT_STARTED_VALUE) {
      throw new DomainValidationError([{ field: 'currentRound', code: 'OUT_OF_RANGE', params: { min: NOT_STARTED_VALUE } }]);
    }
    if (n > roundCount) {
      throw new RoundOutOfRangeError(n, roundCount);
    }
    return n === NOT_STARTED_VALUE ? CurrentRound.NOT_STARTED : new CurrentRound(n);
  }

  /** 未開始か。 */
  isNotStarted(): boolean {
    return this.value === NOT_STARTED_VALUE;
  }

  /** 進行中のラウンド番号。未開始なら null。 */
  roundNumber(): RoundNumber | null {
    return this.isNotStarted() ? null : RoundNumber.of(this.value);
  }

  /** DB保存用の整数（未開始は 0）。 */
  toInt(): number {
    return this.value;
  }

  /**
   * 次のラウンドへ進める。未開始の次は 1。
   * @throws {RoundOutOfRangeError} すでに最終ラウンドのとき（試合表が空のときも含む）
   */
  next(roundCount: number): CurrentRound {
    if (!this.canGoNext(roundCount)) {
      throw new RoundOutOfRangeError(this.value + 1, roundCount);
    }
    return new CurrentRound(this.value + 1);
  }

  /**
   * 前のラウンドへ戻す。1 の前は未開始。
   * @throws {RoundOutOfRangeError} すでに未開始のとき
   */
  previous(): CurrentRound {
    if (!this.canGoPrevious()) {
      throw new RoundOutOfRangeError(this.value - 1, null);
    }
    return this.value === 1 ? CurrentRound.NOT_STARTED : new CurrentRound(this.value - 1);
  }

  /** 次のラウンドへ進めるか。 */
  canGoNext(roundCount: number): boolean {
    return this.value < roundCount;
  }

  /** 前のラウンド（または未開始）へ戻せるか。 */
  canGoPrevious(): boolean {
    return this.value > NOT_STARTED_VALUE;
  }
}
