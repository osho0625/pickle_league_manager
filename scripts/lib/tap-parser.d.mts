export interface TapResult {
  number: number;
  ok: boolean;
  description: string;
  directive: 'SKIP' | 'TODO' | null;
}

export interface ParsedTap {
  plans: number[];
  results: TapResult[];
  diagnostics: string[];
}

export interface TapJudgement {
  passed: boolean;
  total: number;
  failed: number;
  problems: string[];
}

export function parseTap(lines: string[]): ParsedTap;
export function judgeTap(parsed: ParsedTap): TapJudgement;
