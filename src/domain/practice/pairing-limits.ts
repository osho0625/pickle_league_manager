/**
 * ペア決めの探索の上限と重み。1か所に置き、試験が同じ値を参照する。
 * 時間をドメインで読めないため、探索は回数で区切る。
 */

/** 配置の総数がこの数以下なら、すべて調べる（条件を満たす配置があれば必ず見つける保証の範囲）。 */
export const EXHAUSTIVE_LIMIT = 200_000;

/** 全探索できないときの、乱数による初期配置の数。 */
export const HILL_CLIMB_RESTARTS = 10;

/** 初期配置ごとの改善の試行回数（合計の評価回数の上限は RESTARTS × STEPS = 25,000）。 */
export const HILL_CLIMB_STEPS = 2_500;

/** 過去に同じペアだった組が再びペアになるとき、1回の繰り返しにつき加える費用（AC-081）。 */
export const PAIR_REPEAT_WEIGHT = 8;

/** 過去に対戦した2人が再び敵側になるとき、1回の繰り返しにつき加える費用。 */
export const OPPONENT_REPEAT_WEIGHT = 1;

/** コート数の上限（名簿100名の実質上限）。 */
export const MAX_COURT_COUNT = 25;