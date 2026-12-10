// 試験用チームの DB 準備と、リポジトリのコマンド実行（CLI）の補助部品。接続先がローカルでなければ何もしない（seed.mjs の connect と同じ）。
// PIN はここでは扱わない。
import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { EVIDENCE_DIR, redact } from './harness.mjs';
import { connect } from './seed.mjs';

const MATCH_NAMES = ['山田', '佐藤', '田中', '伊藤', '鈴木', '高橋', '渡辺', '中村'];

/** チームの表示モードを直接書き換える（unselected / practice / match）。移行済みチーム（交流戦を選択済み）の再現に使う。 */
export async function setMode(teamId, mode) {
  const client = await connect();
  try {
    await client.query('update public.app_state set mode = $1, revision = revision + 1, updated_at = now() where team_id = $2', [mode, teamId]);
  } finally {
    await client.end();
  }
}

/** チームの現在の表示モード。 */
export async function readMode(teamId) {
  const client = await connect();
  try {
    const result = await client.query('select mode from public.app_state where team_id = $1', [teamId]);
    return result.rows[0]?.mode ?? null;
  } finally {
    await client.end();
  }
}

/**
 * 交流戦のイベント（2ラウンド×2コートの試合表つき）を1つ作り、現在イベントにして、モードを match にする。
 * 移行後の kpc-yokohama の見え方（data-migration-ui.mjs の seedKpcAfterMigration と同じ形）を試験用チームに再現する。
 */
export async function seedMatchEvent(teamId, eventName = '証跡イベント') {
  const eventId = randomUUID();
  const client = await connect();
  try {
    await client.query('begin');
    await client.query(
      `insert into public.events (id, name, team1_name, team2_name, court_count, round_count, current_round, team_id)
       values ($1, $2, 'チームA', 'チームB', 2, 2, 1, $3)`,
      [eventId, eventName, teamId],
    );
    for (const [teamNo, names] of [[1, MATCH_NAMES.slice(0, 4)], [2, MATCH_NAMES.slice(4)]]) {
      for (const [position, name] of names.entries()) {
        await client.query('insert into public.roster_members (event_id, team, position, name, absent_from_round) values ($1, $2, $3, $4, null)', [eventId, teamNo, position, name]);
      }
    }
    const rows = [
      [1, 'A', ['山田', '佐藤', '鈴木', '高橋']],
      [1, 'B', ['田中', '伊藤', '渡辺', '中村']],
      [2, 'A', ['山田', '田中', '鈴木', '渡辺']],
      [2, 'B', ['佐藤', '伊藤', '高橋', '中村']],
    ];
    for (const [round, court, names] of rows) {
      await client.query('insert into public.matches (event_id, round, court, slot_p1a, slot_p1b, slot_p2a, slot_p2b) values ($1, $2, $3, $4, $5, $6, $7)', [eventId, round, court, ...names]);
    }
    await client.query("update public.app_state set current_event_id = $1, mode = 'match', revision = revision + 1, updated_at = now() where team_id = $2", [eventId, teamId]);
    await client.query('commit');
  } catch (error) {
    await client.query('rollback').catch(() => undefined);
    throw error;
  } finally {
    await client.end();
  }
  return { eventId, eventName };
}

/** チームの練習の記録（試合）の件数。 */
export async function countPracticeMatches(teamId) {
  const client = await connect();
  try {
    const result = await client.query('select count(*)::int as n from public.practice_matches where team_id = $1', [teamId]);
    return result.rows[0].n;
  } catch {
    return null;
  } finally {
    await client.end();
  }
}

/** リポジトリのルート（package.json と scripts/check-dist.mjs がある祖先フォルダ）。 */
export function repoRoot() {
  let dir = EVIDENCE_DIR;
  for (let i = 0; i < 12; i += 1) {
    if (existsSync(join(dir, 'package.json')) && existsSync(join(dir, 'scripts', 'check-dist.mjs'))) {
      return dir;
    }
    dir = dirname(dir);
  }
  throw new Error('リポジトリのルートを見つけられませんでした');
}

/**
 * コマンドを実行して終了コードと出力の末尾（伏せ字済み）を返す。例外は投げない。
 * @param {string} command 実行ファイル（npm など）
 * @param {string[]} args 固定の引数（PIN などの値を含めない）
 */
export function runCli(command, args, { env = {}, timeoutMs = 900000 } = {}) {
  return new Promise((resolve) => {
    const isWindows = process.platform === 'win32';
    const child = spawn(isWindows && command === 'npm' ? 'npm.cmd' : command, args, {
      cwd: repoRoot(),
      env: { ...process.env, ...env },
      shell: isWindows,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let output = '';
    const collect = (chunk) => {
      output += chunk.toString();
      if (output.length > 400000) {
        output = output.slice(-200000);
      }
    };
    child.stdout.on('data', collect);
    child.stderr.on('data', collect);
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGKILL');
    }, timeoutMs);
    child.on('error', (error) => {
      clearTimeout(timer);
      resolve({ code: -1, timedOut, tail: [redact(`実行できませんでした: ${error.message}`)], all: '' });
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      const lines = redact(output).split(/\r?\n/).map((line) => line.trimEnd()).filter((line) => line !== '');
      resolve({ code: code ?? -1, timedOut, tail: lines.slice(-12), all: redact(output) });
    });
  });
}

/**
 * pgTAP（npm run test:db）は「空のDB」を前提に、開発者PIN未設定と kpc-yokohama の運営PIN未設定を検査する。
 * 動作確認試験の準備が DB に残した値を外す（試験用チームは pgTAP に影響しない）。実行後は呼び出し側で開発者PINを戻す。
 */
export async function clearDbTestResidue() {
  const client = await connect();
  try {
    await client.query('begin');
    await client.query('delete from private.dev_pin');
    await client.query("delete from private.admin_token where team_id = 'kpc-yokohama'");
    await client.query("delete from private.team_pin where team_id = 'kpc-yokohama'");
    await client.query('commit');
  } catch (error) {
    await client.query('rollback').catch(() => undefined);
    throw error;
  } finally {
    await client.end();
  }
}
