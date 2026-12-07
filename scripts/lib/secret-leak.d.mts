export const MIN_VALUE_LENGTH: number;
/** 照合する形（値そのもの＋エンコード変形）。値が短すぎれば RangeError。 */
export function buildVariants(value: string): string[];
/** 形のどれかが現れる行の番号（1始まり）。 */
export function findLeakLines(text: string, variants: readonly string[]): number[];
export interface HistoryFinding {
  readonly commit: string;
  readonly file: string;
  readonly line: number;
}
/** `git log --all -p` の出力を塊で受けて照合する。 */
export class GitLogScanner {
  constructor(variants: readonly string[]);
  feed(chunk: string): void;
  finish(): HistoryFinding[];
}