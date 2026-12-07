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
export const ADMIN_FORBIDDEN_CONTENT: readonly RuleDefinition[];
export const ADMIN_FORBIDDEN_SOURCES: readonly RuleDefinition[];
export const DEV_FORBIDDEN_CONTENT: readonly RuleDefinition[];
export const DEV_FORBIDDEN_SOURCES: readonly RuleDefinition[];
export interface BundleRules {
  readonly contents: readonly RuleDefinition[];
  readonly sources: readonly RuleDefinition[];
}
/** 3つのページ（閲覧・運営・開発者）の起点キーと禁止の規則。 */
export const BUNDLE_RULES: {
  readonly viewer: BundleRules & { readonly entryKey: string };
  readonly admin: BundleRules & { readonly entryKey: string };
  readonly dev: BundleRules & { readonly entryKey: string };
};

export function scanForbiddenPatterns(files: readonly { path: string; text: string }[]): Finding[];

export function collectStaticClosure(
  manifest: Manifest,
  entryKey: string,
): { key: string; file: string; src: string }[];

export function checkBundle(
  manifest: Manifest,
  readChunk: (file: string) => string,
  entryKey: string,
  rules: BundleRules,
): Finding[];
export function checkAdminBundle(manifest: Manifest, readChunk: (file: string) => string): Finding[];
export function checkDevBundle(manifest: Manifest, readChunk: (file: string) => string): Finding[];
/** dist の全ファイルの相対パスから、ソースマップ（*.map）を指摘する。 */
export function checkNoSourceMaps(paths: readonly string[]): Finding[];
export function checkViewerBundle(
  manifest: Manifest,
  readChunk: (file: string) => string,
  entryKey?: string,
): Finding[];

/** vite.config.ts の base と同じ公開パス。 */
export const DIST_BASE: string;
/** アイコン1枚の容量の上限（バイト）。 */
export const ICON_MAX_BYTES: number;
/** アイコン全体の容量の上限（バイト）。 */
export const ICON_TOTAL_MAX_BYTES: number;

export interface IconFileInfo {
  readonly exists: boolean;
  readonly bytes: number;
}

export function checkIconLinks(
  pages: readonly { path: string; text: string }[],
  fileInfo: (distPath: string) => IconFileInfo,
  base?: string,
): Finding[];
