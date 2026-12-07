/**
 * 本番バックアップ（scripts/backup-prod-json.mjs）の純粋な部分。通信・ファイル書き込みはしない。
 * 設計: changes/202612071524-team-mode-redesign/delta-design-release.md 3章・手順2。
 */
import { relative, resolve, sep, isAbsolute } from 'node:path';

/** REST（公開キー）で読む表。旧スキーマの公開テーブル。 */
export const REST_TABLES = ['events', 'roster_members', 'matches', 'app_state', 'practice_sessions'];

/** DB 接続で追加に読む private の表（ハッシュ行を含むため秘密ファイル扱い）。 */
export const PRIVATE_TABLES = ['admin_pin'];

/** 必須の環境変数。 */
export const REQUIRED_VARIABLES = ['PROD_DB_URL', 'SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY'];

const SECRET_PREFIX = 'sb_secret_';
const SERVICE_ROLE = 'service_role';
const JWT_PART_COUNT = 3;

/** 設定の誤り。メッセージに値（接続文字列・キー）を含めない。 */
export class BackupConfigError extends Error {}

/** JWT 形式のキーの role を読む。読めなければ null。 */
function readJwtRole(key) {
  const parts = key.split('.');
  if (parts.length !== JWT_PART_COUNT) return null;
  try {
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    return typeof payload?.role === 'string' ? payload.role : null;
  } catch {
    return null;
  }
}

/**
 * 出力先が一時フォルダ配下（かつ一時フォルダそのものでない）か。リポジトリ内への書き出しを防ぐ。
 * @param {string} target 出力先
 * @param {string} tempRoot 一時フォルダ
 */
export function isUnderTemp(target, tempRoot) {
  const rel = relative(resolve(tempRoot), resolve(target));
  return rel !== '' && !rel.startsWith('..') && !isAbsolute(rel) && !rel.startsWith(sep);
}

/**
 * 環境変数を検査して設定にする。値は例外メッセージに含めない。
 * @param {Record<string, string | undefined>} env
 * @param {string} tempRoot 一時フォルダ
 * @param {Date} now 現在時刻（出力先の名前に使う）
 * @returns {{ dbUrl: string, restUrl: string, restKey: string, outDir: string }}
 */
export function readBackupConfig(env, tempRoot, now) {
  const missing = REQUIRED_VARIABLES.filter((name) => (env[name] ?? '') === '');
  if (missing.length > 0) throw new BackupConfigError(`環境変数が足りません: ${missing.join('、')}`);
  if (!env.SUPABASE_URL.startsWith('https://')) throw new BackupConfigError('SUPABASE_URL は https:// で始まる値にしてください');
  try {
    const protocol = new URL(env.PROD_DB_URL).protocol;
    if (protocol !== 'postgres:' && protocol !== 'postgresql:') throw new Error('protocol');
  } catch {
    throw new BackupConfigError('PROD_DB_URL は postgresql:// の接続文字列にしてください（値は表示しません）');
  }
  const key = env.SUPABASE_PUBLISHABLE_KEY;
  if (key.startsWith(SECRET_PREFIX) || readJwtRole(key) === SERVICE_ROLE) {
    throw new BackupConfigError('SUPABASE_PUBLISHABLE_KEY に秘密キーが設定されています。公開キーを使ってください（実行を中止しました）');
  }
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\..*$/, '').replace('T', '-');
  const outDir = (env.BACKUP_OUT_DIR ?? '') === '' ? resolve(tempRoot, `pp-prod-backup-${stamp}`) : resolve(env.BACKUP_OUT_DIR);
  if (!isUnderTemp(outDir, tempRoot)) throw new BackupConfigError('出力先は一時フォルダ（Temp）の配下にしてください（リポジトリ内には書き出しません）');
  return { dbUrl: env.PROD_DB_URL, restUrl: env.SUPABASE_URL, restKey: key, outDir };
}

/**
 * 識別子を SQL 用に二重引用符で囲む。
 * @param {string} name
 */
export function quoteIdent(name) {
  return `"${name.replaceAll('"', '""')}"`;
}

/**
 * 件数だけの要約を作る（標準出力用。値は含めない）。
 * @param {Record<string, readonly unknown[]>} tables 表名 → 行
 * @returns {string[]} 「表名: 件数」の行
 */
export function countLines(tables) {
  return Object.entries(tables).map(([name, rows]) => `${name}: ${rows.length}件`);
}