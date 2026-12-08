/**
 * リリース前の秘密混入検査（ローカル実行のみ。CI には組み込まない）。
 * 設計: changes/202612071524-team-mode-redesign/delta-design-release.md 3章（check-secret-leak.mjs。AC-085・098）。
 *
 * 目的: 開発者 PIN・運営 PIN の平文（とそのエンコード変形）が、配信物・リポジトリ・全履歴・ビルドログに含まれないことを確かめる。
 * 入力（環境変数。**値をコマンドライン引数に載せない**。値は表示・保存しない）:
 *   DEV_PIN_VALUE・ADMIN_PIN_VALUE（任意の1つ以上。8文字未満は誤検出防止のため拒否）。
 * 走査対象: (1) dist/（既定。--dist で変更） (2) git ls-files -co --exclude-standard（追跡＋未追跡で除外されていないファイル）
 *   (3) git log --all -p（全履歴・全ブランチの差分を、子プロセスの標準出力をストリームで受けて自前で照合する）
 *   (4) ビルドログ（既定は一時フォルダの build-log.txt。--build-log で変更。`npm run build` の出力を保存したもの）。
 * 照合する形: 値そのもの＋JSON の文字列エスケープ・SQL の `''` 二重化・URL エンコード・Base64（base64url を含む）。
 * 出力: 見つかったファイルのパスと行番号（履歴ではコミットの短縮ハッシュ・パス・行番号）だけ。値は出さない。
 * git へ渡す引数は固定で、値を含まない（`git log --all -S<値>` は値が引数に載るため使わない）。
 * 終了コード: 混入なし 0、混入あり 1、入力の誤り・実行の失敗 2。
 * 使い方: node scripts/check-secret-leak.mjs [--dist <dir>] [--build-log <file>]
 */
import { spawn } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { GitLogScanner, MIN_VALUE_LENGTH, buildVariants, findLeakLines } from './lib/secret-leak.mjs';
const VARIABLES = ['DEV_PIN_VALUE', 'ADMIN_PIN_VALUE'];
const BUILD_LOG_NAME = 'build-log.txt';
/** 入力の誤り（終了コード2）。メッセージには変数名だけを入れる。 */
class UsageError extends Error {}
/**
 * 環境変数から検査する値を集める。
 * @param {Record<string, string | undefined>} env
 * @returns {string[]} 照合する形（重複なし）
 */
function readVariants(env) {
  const set = VARIABLES.filter((name) => (env[name] ?? '') !== '');
  if (set.length === 0) {
    throw new UsageError(`環境変数が足りません（${VARIABLES.join('・')} のうち1つ以上を設定）`);
  }
  const variants = new Set();
  for (const name of set) {
    if (env[name].length < MIN_VALUE_LENGTH) {
      throw new UsageError(`${name} が短すぎます（${MIN_VALUE_LENGTH}文字以上。誤検出を防ぐため検査を拒否しました）`);
    }
    for (const variant of buildVariants(env[name])) variants.add(variant);
  }
  return [...variants];
}
/**
 * @param {string[]} args
 * @returns {{ dist: string, buildLog: string }}
 */
function readOptions(args) {
  const options = { dist: 'dist', buildLog: join(tmpdir(), BUILD_LOG_NAME) };
  for (let index = 0; index < args.length; index += 2) {
    const name = args[index];
    const value = args[index + 1];
    if ((name !== '--dist' && name !== '--build-log') || value === undefined || value === '') {
      throw new UsageError('引数は --dist <dir>・--build-log <file> だけです（値の指定は不要です）');
    }
    if (name === '--dist') options.dist = value;
    else options.buildLog = value;
  }
  return options;
}
/** @param {string} dir @returns {string[]} */
function listFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? listFiles(path) : [path];
  });
}
/**
 * ファイルの一覧を読んで照合する。
 * @param {string[]} paths
 * @param {string} base 表示するパスの基準
 * @param {string[]} variants
 * @returns {string[]} 「パス:行」の一覧
 */
function scanFiles(paths, base, variants) {
  const found = [];
  for (const path of paths) {
    let text;
    try {
      if (!statSync(path).isFile()) continue;
      text = readFileSync(path, 'utf8');
    } catch {
      continue;
    }
    const shown = relative(base, path).replaceAll('\\', '/');
    for (const line of findLeakLines(text, variants)) found.push(`${shown}:${line}`);
  }
  return found;
}
/**
 * git を固定の引数で実行し、標準出力を塊で渡す。値は引数に載せない。
 * @param {string[]} args
 * @param {(chunk: string) => void} onChunk
 * @returns {Promise<void>}
 */
function runGit(args, onChunk) {
  return new Promise((resolvePromise, reject) => {
    const child = spawn('git', args, { stdio: ['ignore', 'pipe', 'pipe'] });
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', onChunk);
    let stderr = '';
    child.stderr.on('data', (chunk) => {
      stderr += String(chunk).slice(0, 200);
    });
    child.on('error', () => reject(new Error('git を実行できませんでした')));
    child.on('close', (code) => (code === 0 ? resolvePromise() : reject(new Error(`git が失敗しました（code=${code}）: ${stderr.split('\n')[0]}`))));
  });
}
/** 追跡＋未追跡（除外されていない）ファイルの一覧。 */
async function listRepositoryFiles() {
  let output = '';
  await runGit(['ls-files', '-co', '--exclude-standard', '-z'], (chunk) => {
    output += chunk;
  });
  return output.split('\0').filter((path) => path !== '');
}
/** 全履歴・全ブランチの差分を、ストリームで照合する。 */
async function scanHistory(variants) {
  const scanner = new GitLogScanner(variants);
  await runGit(['-c', 'core.quotepath=off', 'log', '--all', '-p', '--no-color', '--no-ext-diff', '--format=commit %H%n%B'], (chunk) => scanner.feed(chunk));
  return scanner.finish().map((f) => `${f.commit}:${f.file}:${f.line}`);
}
/**
 * 検査を実行する。
 * @param {Record<string, string | undefined>} env
 * @param {string[]} args
 * @returns {Promise<number>} 終了コード
 */
async function main(env, args) {
  let variants;
  let options;
  try {
    variants = readVariants(env);
    options = readOptions(args);
  } catch (error) {
    console.error(error instanceof UsageError ? error.message : '入力を検証できませんでした');
    return 2;
  }
  const sections = [];
  const notChecked = [];
  const distDir = resolve(options.dist);
  if (existsSync(distDir) && statSync(distDir).isDirectory()) {
    sections.push({ label: `配信物（${options.dist}）`, found: scanFiles(listFiles(distDir), distDir, variants) });
  } else {
    notChecked.push(`配信物（${options.dist} がありません。先に npm run build を実行してください）`);
  }
  try {
    sections.push({ label: 'リポジトリのファイル（追跡＋未追跡）', found: scanFiles(await listRepositoryFiles(), process.cwd(), variants) });
    sections.push({ label: 'git の全履歴（git log --all -p）', found: await scanHistory(variants) });
  } catch (error) {
    console.error(`検査を実行できませんでした: ${error instanceof Error ? error.message : 'git の実行に失敗'}`);
    return 2;
  }
  if (existsSync(options.buildLog)) {
    sections.push({ label: 'ビルドログ', found: scanFiles([resolve(options.buildLog)], dirname(resolve(options.buildLog)), variants) });
  } else {
    notChecked.push(`ビルドログ（${options.buildLog} がありません）`);
  }
  let total = 0;
  for (const { label, found } of sections) {
    total += found.length;
    console.log(`[${found.length === 0 ? 'OK' : 'NG'}] ${label}${found.length === 0 ? '' : `: ${found.length}件`}`);
    for (const place of found) console.log(`  ${place}`);
  }
  for (const item of notChecked) console.log(`[未検査] ${item}`);
  if (total > 0) {
    console.error(`check-secret-leak 失敗: ${total}件。値は表示しません。見つかった場所の値を取り除き、DB を適用する前にここで止めてください`);
    return 1;
  }
  console.log(notChecked.length > 0 ? 'check-secret-leak: 検査した範囲に混入はありません（未検査あり）' : 'check-secret-leak 成功: 混入なし');
  return 0;
}
process.exitCode = await main(process.env, process.argv.slice(2));