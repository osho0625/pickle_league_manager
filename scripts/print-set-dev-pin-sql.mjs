/**
 * PIN を投入・再設定する SQL を標準出力に1行だけ出す（手元で実行し、SQL Editor へ貼る）。
 * 平文の PIN は DB・ログ・標準出力のどこにも出さない。ファイル書き込み・ネットワーク通信はしない。CI から呼ばない。
 * 使い方:
 *   開発者 PIN: 環境変数 DEV_PIN_VALUE を設定し  node scripts/print-set-dev-pin-sql.mjs
 *   運営 PIN  : 環境変数 ADMIN_PIN_VALUE を設定し node scripts/print-set-dev-pin-sql.mjs --operator <チームID>
 * 設計: delta-design-release.md 3章・7章。
 */
import { buildSetDevPinSql, buildSetTeamPinSql, hashPin, pinIssue } from './lib/hash-pin.mjs';

/**
 * 引数と環境変数から SQL を作る。
 * @param {readonly string[]} args コマンドライン引数（node とスクリプト名を除く）
 * @param {Record<string, string | undefined>} env 環境変数
 * @returns {string} 出力する SQL（1行）
 */
export function buildSql(args, env) {
  const operatorIndex = args.indexOf('--operator');
  if (operatorIndex === -1) {
    return buildSetDevPinSql(hashPin(requirePin(env.DEV_PIN_VALUE, 'DEV_PIN_VALUE')));
  }
  const teamId = args[operatorIndex + 1];
  if (teamId === undefined) {
    throw new Error('--operator にはチームIDを指定してください');
  }
  return buildSetTeamPinSql(teamId, hashPin(requirePin(env.ADMIN_PIN_VALUE, 'ADMIN_PIN_VALUE')));
}

function requirePin(value, name) {
  const issue = pinIssue(value);
  if (issue !== null) {
    throw new Error(`環境変数 ${name} が未設定、または形式が不正です (${issue})`);
  }
  return value;
}

if (process.argv[1]?.endsWith('print-set-dev-pin-sql.mjs')) {
  try {
    console.log(buildSql(process.argv.slice(2), process.env));
  } catch (error) {
    console.error(error instanceof Error ? error.message : '失敗しました');
    process.exitCode = 1;
  }
}
