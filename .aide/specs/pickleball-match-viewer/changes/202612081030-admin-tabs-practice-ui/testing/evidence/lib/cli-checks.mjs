// 自動検査（CLI 実行）の記録部品。コマンドを実行し、終了コードと出力の末尾（伏せ字済み）を確認内容に残して合否を判定する。
import { runCli } from './db.mjs';

/**
 * コマンドを実行して、終了コード 0 を合格として記録する。出力の値（PIN・キー）は harness の伏せ字を通る。
 * @param it  rec.item のコールバック引数
 * @param label 記録に出す手段の説明
 * @param command 実行ファイル（npm / npx など）
 * @param args 固定の引数
 */
export async function expectCliPass(it, label, command, args, options = {}) {
  const run = await runCli(command, args, options);
  it.observe(`手段: CLI実行。${label}: 終了コード ${run.code}${run.timedOut ? '（時間切れ）' : ''}。末尾: ${run.tail.slice(-4).join(' | ')}`);
  it.check(run.code === 0, `${label} が成功した`);
  return run;
}

/** vitest の project とファイル名の絞り込みで実行するコマンドの引数。`npm run <script> -- <filter>` の形。 */
export const vitestUnit = (...filters) => ['test', '--', ...filters];
export const vitestBrowser = (...filters) => ['run', 'test:browser', '--', ...filters];
