export const REST_TABLES: readonly string[];
export const PRIVATE_TABLES: readonly string[];
export const REQUIRED_VARIABLES: readonly string[];
export class BackupConfigError extends Error {}
export interface BackupConfig {
  readonly dbUrl: string;
  readonly restUrl: string;
  readonly restKey: string;
  readonly outDir: string;
}
/** 出力先が一時フォルダ配下（一時フォルダそのものは除く）か。 */
export function isUnderTemp(target: string, tempRoot: string): boolean;
/** 環境変数を検査して設定にする。値は例外メッセージに含めない。 */
export function readBackupConfig(env: Record<string, string | undefined>, tempRoot: string, now: Date): BackupConfig;
/** 識別子を SQL 用に二重引用符で囲む。 */
export function quoteIdent(name: string): string;
/** 「表名: 件数」の行（値は含めない）。 */
export function countLines(tables: Record<string, readonly unknown[]>): string[];