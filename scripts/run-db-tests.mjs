/**
 * pgTAP テストの実行スクリプト（`npm run test:db` から呼ばれる）。
 *
 * `supabase test db` は Docker（ローカルの Supabase）が必須で、Docker を使えない PC では実行できない。
 * その代替として、試験用 Supabase プロジェクトの実DBに直接つなぎ、
 * supabase/tests/database/*.test.sql を1ファイルずつ実行して TAP 出力を判定する。
 *
 * - 接続文字列は環境変数 SUPABASE_TEST_DB_URL で受け取る（このファイルに秘密を持たない）。
 * - 各テストファイルは begin ... rollback で完結させる。万一途中で失敗しても、
 *   ここで必ず rollback を発行するため、試験用DBにデータは残らない。
 * - 前提: 試験用DBに pgTAP 拡張が入っていること（本番には入れない。
 *   マイグレーションではなく試験用DBの準備として一度だけ `create extension pgtap with schema extensions;`）。
 * - 使い方: `npm run test:db`（全部）／`npm run test:db -- 03`（ファイル名に 03 を含むものだけ）
 */
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { redactConnection } from './lib/redact-connection.mjs';
import { tlsOption } from './lib/tls-option.mjs';
import { judgeTap, parseTap } from './lib/tap-parser.mjs';

const TEST_DIR = fileURLToPath(new URL('../supabase/tests/database/', import.meta.url));
const TEST_FILE_PATTERN = /\.test\.sql$/;
const EXIT_OK = 0;
const EXIT_FAILED = 1;
const EXIT_NOT_CONFIGURED = 2;

/**
 * 複数文のクエリ結果から、1列だけの文字列行（TAP の行）を集める。
 * @param {pg.QueryResult | pg.QueryResult[]} result クエリ結果（複数文なら配列）
 * @returns {string[]}
 */
function collectTapLines(result) {
  const results = Array.isArray(result) ? result : [result];
  const lines = [];
  for (const one of results) {
    if (one.fields.length !== 1) continue;
    for (const row of one.rows) {
      const value = Object.values(row)[0];
      if (typeof value === 'string') lines.push(...value.split('\n'));
    }
  }
  return lines;
}

/**
 * 1つのテストファイルを実行して合否を返す。
 * @param {pg.Client} client 接続済みのクライアント
 * @param {string} sql テストファイルの内容
 * @returns {Promise<{ passed: boolean, total: number, messages: string[] }>}
 */
async function runOne(client, sql) {
  try {
    const result = await client.query(sql);
    const parsed = parseTap(collectTapLines(result));
    const judgement = judgeTap(parsed);
    const messages = [...judgement.problems];
    for (const r of parsed.results.filter((x) => !x.ok)) {
      messages.push(`not ok ${r.number} - ${r.description}`);
    }
    if (!judgement.passed) messages.push(...parsed.diagnostics);
    return { passed: judgement.passed, total: judgement.total, messages };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { passed: false, total: 0, messages: [`SQL の実行に失敗しました: ${message}`] };
  } finally {
    // テストが途中で止まっても、試験用DBにデータを残さない。
    await client.query('rollback').catch(() => undefined);
  }
}

/**
 * 全テストファイルを実行する。
 * @returns {Promise<number>} 終了コード
 */
async function main() {
  const connectionString = process.env.SUPABASE_TEST_DB_URL;
  if (!connectionString) {
    console.error('環境変数 SUPABASE_TEST_DB_URL（試験用DBの接続文字列）が未設定です。');
    return EXIT_NOT_CONFIGURED;
  }
  const filter = process.argv[2] ?? '';
  const files = (await readdir(TEST_DIR)).filter((name) => TEST_FILE_PATTERN.test(name) && name.includes(filter)).sort();
  if (files.length === 0) {
    console.error(`テストファイルが見つかりません（${TEST_DIR}、絞り込み: "${filter}"）。`);
    return EXIT_FAILED;
  }

  const client = new pg.Client({ connectionString, ssl: tlsOption(connectionString, process.env) });
  try {
    await client.connect();
    const pgtap = await client.query("select 1 from pg_extension where extname = 'pgtap'");
    if (pgtap.rowCount === 0) {
      console.error('試験用DBに pgTAP 拡張がありません。試験用DBの準備として一度だけ次を実行してください: create extension if not exists pgtap with schema extensions;');
      return EXIT_NOT_CONFIGURED;
    }
    let failedFiles = 0;
    let totalTests = 0;
    for (const file of files) {
      const outcome = await runOne(client, await readFile(`${TEST_DIR}${file}`, 'utf8'));
      totalTests += outcome.total;
      console.log(`${outcome.passed ? 'PASS' : 'FAIL'} ${file} (${outcome.total} tests)`);
      if (!outcome.passed) {
        failedFiles += 1;
        for (const message of outcome.messages) console.log(`  ${redactConnection(message, connectionString)}`);
      }
    }
    console.log(`\n${files.length} files, ${totalTests} tests, ${failedFiles} failed files`);
    return failedFiles === 0 ? EXIT_OK : EXIT_FAILED;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`試験用DBへの接続または実行に失敗しました: ${redactConnection(message, connectionString)}`);
    return EXIT_FAILED;
  } finally {
    await client.end().catch(() => undefined);
  }
}

process.exitCode = await main();
