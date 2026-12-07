/** 前後ボタン・戻るボタン1つの動作。 */
export interface RoundMove {
  /** 押したあとに表示するラウンド（1〜ラウンド数）。 */
  readonly round: number;
  /** 押したあとに固定表示として覚える値。移動先が基準ラウンドのときは null（固定を解除して追従に戻す）。 */
  readonly pin: number | null;
}

/** 表示ラウンドと、操作の移動先。 */
export interface RoundNavigation {
  readonly displayRound: number;
  readonly baseRound: number;
  readonly roundCount: number;
  /** 表示ラウンドが基準ラウンドか。 */
  readonly isBase: boolean;
  /** ← の移動先。表示ラウンドが先頭（ラウンド1）なら null。 */
  readonly previous: RoundMove | null;
  /** → の移動先。表示ラウンドが最後なら null。 */
  readonly next: RoundMove | null;
  /** 基準へ戻る操作。基準を表示しているときは null。 */
  readonly back: RoundMove | null;
}

/** ラウンドを持つ画面（固定表示の対象）。ViewerRoute から練習など、ラウンドを持たない画面を除いたもの。 */
export type RoundScreen = 'home' | 'round';

/** 画面ごとの固定表示（null は固定なし）。キーは RoundScreen と同じ。 */
export interface PinnedRounds {
  readonly home: number | null;
  readonly round: number | null;
}

/** どの画面も固定表示をしていない状態。 */
export const NO_PINNED_ROUNDS: PinnedRounds = Object.freeze({ home: null, round: null });

/** 値を 1〜roundCount の範囲に丸める。 */
function clamp(value: number, roundCount: number): number {
  return Math.min(Math.max(value, 1), roundCount);
}

/**
 * 基準ラウンドと固定表示から、表示ラウンドと前後・戻るボタンの動作を決める。
 * @param input.baseRound 基準ラウンド（画面ごとの決め方で呼び出し側が求める）
 * @param input.pinnedRound 固定表示のラウンド（固定なしは null）
 * @param input.roundCount 試合表のラウンド数（1以上）
 * @returns 表示ラウンドと各ボタンの移動先
 * @throws RangeError roundCount が1以上の整数でない、baseRound・pinnedRound が整数でないとき
 */
export function resolveRoundNavigation(input: {
  baseRound: number;
  pinnedRound: number | null;
  roundCount: number;
}): RoundNavigation {
  const { roundCount } = input;
  if (!Number.isInteger(roundCount) || roundCount < 1) {
    throw new RangeError(`roundCount は1以上の整数にしてください: ${roundCount}`);
  }
  if (!Number.isInteger(input.baseRound)) {
    throw new RangeError(`baseRound は整数にしてください: ${input.baseRound}`);
  }
  if (input.pinnedRound !== null && !Number.isInteger(input.pinnedRound)) {
    throw new RangeError(`pinnedRound は整数か null にしてください: ${input.pinnedRound}`);
  }
  const base = clamp(input.baseRound, roundCount);
  const pinned = input.pinnedRound === null ? null : clamp(input.pinnedRound, roundCount);
  const displayRound = pinned ?? base;
  const isBase = displayRound === base;
  const moveTo = (round: number): RoundMove => ({ round, pin: round === base ? null : round });
  return {
    displayRound,
    baseRound: base,
    roundCount,
    isBase,
    previous: displayRound > 1 ? moveTo(displayRound - 1) : null,
    next: displayRound < roundCount ? moveTo(displayRound + 1) : null,
    back: isBase ? null : { round: base, pin: null },
  };
}

/**
 * 固定表示を「持ち越してよい値」にする。基準と同じになった固定は解除（null）し、範囲外は端に丸める。
 * @param input.baseRound 基準ラウンド（表示できる基準が無いときは null）
 * @param input.pinnedRound 固定表示のラウンド（固定なしは null）
 * @param input.roundCount 試合表のラウンド数
 * @returns 持ち越す固定表示。持ち越さないときは null（不正な入力も null）
 */
export function settlePinnedRound(input: {
  baseRound: number | null;
  pinnedRound: number | null;
  roundCount: number;
}): number | null {
  const { baseRound, pinnedRound, roundCount } = input;
  if (pinnedRound === null || baseRound === null || roundCount < 1 || !Number.isInteger(pinnedRound)) {
    return null;
  }
  const pinned = clamp(pinnedRound, roundCount);
  return pinned === clamp(baseRound, roundCount) ? null : pinned;
}
