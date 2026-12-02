export interface RuleDefinition {
  readonly id: string;
  readonly description: string;
  readonly pattern: RegExp;
}

export interface Finding {
  readonly file: string;
  readonly rule: string;
  readonly description: string;
  /** 1始まりの行番号。ファイル単位の指摘は 0。 */
  readonly line: number;
}

export interface ManifestChunk {
  readonly file: string;
  readonly src?: string;
  readonly imports?: readonly string[];
}

export type Manifest = Record<string, ManifestChunk>;

export const FORBIDDEN_RULES: readonly RuleDefinition[];
export const VIEWER_FORBIDDEN_CONTENT: readonly RuleDefinition[];
export const VIEWER_FORBIDDEN_SOURCES: readonly RuleDefinition[];

export function scanForbiddenPatterns(files: readonly { path: string; text: string }[]): Finding[];

export function collectStaticClosure(
  manifest: Manifest,
  entryKey: string,
): { key: string; file: string; src: string }[];

export function checkViewerBundle(
  manifest: Manifest,
  readChunk: (file: string) => string,
  entryKey?: string,
): Finding[];
