/**
 * 点数が両方入った1試合の記録。成績の集計（`PracticeStandings`）の入力になる。
 * `names` は A1・A2・B1・B2 の順の、その時点の名前（削除済みの人の名前も含む）。
 */
export interface ScoredMatchRecord {
  readonly names: readonly [string, string, string, string];
  readonly scoreA: number;
  readonly scoreB: number;
}