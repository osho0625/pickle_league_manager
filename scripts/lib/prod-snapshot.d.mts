export interface MatchSummary {
  readonly round: number;
  readonly court: string;
  readonly slots: readonly (string | null)[];
}
export interface SnapshotSummary {
  readonly eventId: string;
  readonly eventName: string;
  readonly roundCount: number;
  readonly courtCount: number;
  readonly currentRound: number;
  readonly rosterCount: number;
  readonly matches: readonly MatchSummary[];
}
export const SUMMARY_FIELDS: readonly (keyof SnapshotSummary)[];
/** get_snapshot の戻りを要約にする。形が合わなければ TypeError。 */
export function summarizeSnapshot(snapshot: unknown): SnapshotSummary;
/** 異なる項目名を返す（値は返さない）。空なら一致。 */
export function compareSummaries(before: SnapshotSummary, after: SnapshotSummary): string[];/** 保存した要約の形が正しいか。 */
export function isSummary(value: unknown): value is SnapshotSummary;
