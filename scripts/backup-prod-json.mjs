/**
 * 本番の切替前バックアップ（読み取り専用。秘密ファイルとして扱う）。
 * 設計: changes/202612071524-team-mode-redesign/delta-design-release.md 3章・手順2。
 *
 * 目的: 切替（マイグレーション適用）の前に、本番の全データを一時フォルダの JSON に保存する。
 *       ①rest.json: REST（公開キー）で読める表（events・roster_members・matches・app_state・practice_sessions）
 *       ②db.json: DB 接続で読む public の全テーブルの全行と、private.admin_pin のハッシュ行
 * 入力（環境変数。値は出力しない）: PROD_DB_URL・SUPABASE_URL・SUPABASE_PUBLISHABLE_KEY。任意: BACKUP_OUT_DIR（Temp 配下のみ）。
 * 出力: 保存先のフォルダと表ごとの件数だけ。ファイルはハッシュを含むため、コミット・共有・貼り付けをしない。
 *       切替の確認（手順6）が終わったらフォルダごと削除する。
 * 終了コード: 成功 0、失敗 1。read only のトランザクションで SELECT だけを行う。
 */
import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createClient } from '@supabase/supabase-js';
import pg from 'pg';
import { BackupConfigError, PRIVATE_TABLES, REST_TABLES, countLines, quoteIdent, readBackupConfig } from './lib/prod-backup.mjs';
import { redactConnection } from './lib/redact-connection.mjs';
import { tlsOption } from './lib/tls-option.mjs';

const REQUEST_TIMEOUT_MS = 30_000;
const PAGE_SIZE = 1000;

/** 失敗。メッセージには手順名と結果コードだけを入れる。 */
class BackupError extends Error {}

/** REST で1つの表の全行を読む（ページ送り）。 */
async function readRestTable(client, table) {
  const rows = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const page = await client.from(table).select('*').range(from, from + PAGE_SIZE - 1).abortSignal(AbortSignal.timeout(REQUEST_TIMEOUT_MS));
    if (page.error !== null) throw new BackupError(`REST ${table} の取得に失敗しました（code=${page.error.code ?? '不明'}）`);
    rows.push(...page.data);
    if (page.data.length < PAGE_SIZE) return rows;
  }
}

/** DB 接続で public の全テーブルと private の対象表の全行を読む。read only のトランザクション。 */
async function readDatabase(config, env) {
  const client = new pg.Client({ connectionString: config.dbUrl, ssl: tlsOption(config.dbUrl, env) });
  await client.connect();
  try {
    await client.query('begin read only');
    const listed = await client.query(
      "select table_name from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' order by table_name",
    );
    const result = {};
    for (const { table_name: name } of listed.rows) {
      result[`public.${name}`] = (await client.query(`select * from public.${quoteIdent(name)}`)).rows;
    }
    for (const name of PRIVATE_TABLES) {
      result[`private.${name}`] = (await client.query(`select * from private.${quoteIdent(name)}`)).rows;
    }
    await client.query('rollback');
    return result;
  } finally {
    await client.end();
  }
}

/** 秘密ファイルとして書く（所有者だけ読める権限を試みる）。 */
function writeSecret(path, value) {
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 });
  try {
    chmodSync(path, 0o600);
  } catch {
    // Windows など権限を変えられない環境では何もしない
  }
}

/** @param {Record<string, string | undefined>} env */
async function main(env) {
  let config = null;
  try {
    config = readBackupConfig(env, tmpdir(), new Date());
    const rest = {};
    const restClient = createClient(config.restUrl, config.restKey, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
    for (const table of REST_TABLES) rest[table] = await readRestTable(restClient, table);
    const database = await readDatabase(config, env);
    mkdirSync(config.outDir, { recursive: true });
    writeSecret(join(config.outDir, 'rest.json'), { takenAt: new Date().toISOString(), tables: rest });
    writeSecret(join(config.outDir, 'db.json'), { takenAt: new Date().toISOString(), tables: database });
    console.log(`保存しました（秘密ファイル。コミット・共有しない）: ${config.outDir}`);
    for (const line of [...countLines(rest).map((l) => `rest.${l}`), ...countLines(database).map((l) => `db.${l}`)]) console.log(line);
    return 0;
  } catch (error) {
    if (error instanceof BackupConfigError || error instanceof BackupError) {
      console.error(error.message);
    } else {
      // 接続文字列（パスワード）が例外メッセージに入る場合があるため、伏字にしてから名前だけを出す
      const name = error instanceof Error ? error.name : typeof error;
      const code = typeof error?.code === 'string' ? `（code=${error.code}）` : '';
      const text = redactConnection(`想定外のエラーが発生しました（${name}）${code}`, config?.dbUrl ?? 'postgresql://invalid');
      console.error(text);
    }
    return 1;
  }
}

process.exitCode = await main(process.env);