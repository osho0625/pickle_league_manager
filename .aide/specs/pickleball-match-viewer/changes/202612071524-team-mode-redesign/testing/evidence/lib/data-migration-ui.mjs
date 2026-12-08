// データ移行・自動検査（CLI実行）の補助部品。
// - 移行後の kpc-yokohama の状態を CI のローカルDBへ模擬投入する（実際の移行は scripts/rehearse-migration.mjs が検証する。後述の注意を参照）。
// - リポジトリのコマンド（npm run check:dist など）を子プロセスで実行して合否を記録する。値（PIN）は出力から伏せ字にする。
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { EVIDENCE_DIR, redact } from './harness.mjs';
import { connect } from './seed.mjs';

export const KPC_TEAM = 'kpc-yokohama';
export const KPC_EVENT_ID = '00000000-0000-4000-8000-00000000ee01';
/** 移行リハーサルの本番相当シード（supabase/tests/rehearsal/prod-like-seed.sql）と同じ内容: [ラウンド, コート, 4つの名前（OPEN は null）]。 */
export const KPC_MATCHES = [
  [1, 'A', ['山田', '佐藤', '田中', '伊藤']],
  [1, 'B', ['鈴木', '高橋', '渡辺', '中村']],
  [2, 'A', ['山田', '鈴木', '田中', '渡辺']],
  [2, 'B', ['佐藤', '高橋', '伊藤', '中村']],
  [3, 'A', ['山田', '佐藤', '田中', '伊藤']],
  [3, 'B', ['鈴木', null, '渡辺', '中村']],
];
export const KPC_ROSTER = [
  [1, ['山田', '佐藤', '鈴木', '高橋']],
  [2, ['田中', '伊藤', '渡辺', '中村']],
];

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
export function runCli(command, args, { env = {}, timeoutMs = 600000 } = {}) {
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
 * 移行後の kpc-yokohama の状態を模擬する（CI の `supabase db reset` は空のDBに全マイグレーションを適用するため、
 * kpc-yokohama は表示名「KPC」・モード match・イベント0件で作られている）。そこへ大会「テスト」一式を新スキーマ（events.team_id つき）で入れ、
 * 現在イベントにする。これは移行の再現ではなく「移行後の見え方」の確認用。移行そのものは scripts/rehearse-migration.mjs（DBを作り直すため別手順）。
 */
export async function seedKpcAfterMigration() {
  const client = await connect();
  try {
    const team = await client.query('select display_name from public.teams where id = $1', [KPC_TEAM]);
    if (team.rowCount === 0) {
      throw new Error('チーム kpc-yokohama がありません（マイグレーションが適用されていません）');
    }
    await client.query('begin');
    try {
      await client.query('delete from public.events where id = $1', [KPC_EVENT_ID]);
      await client.query(
        `insert into public.events (id, name, team1_name, team2_name, court_count, round_count, current_round, team_id)
         values ($1, 'テスト', 'チームA', 'チームB', 2, 3, 2, $2)`,
        [KPC_EVENT_ID, KPC_TEAM],
      );
      for (const [teamNo, names] of KPC_ROSTER) {
        for (const [position, name] of names.entries()) {
          const absentFrom = name === '高橋' ? 3 : null;
          await client.query(
            'insert into public.roster_members (event_id, team, position, name, absent_from_round) values ($1, $2, $3, $4, $5)',
            [KPC_EVENT_ID, teamNo, position, name, absentFrom],
          );
        }
      }
      for (const [round, court, names] of KPC_MATCHES) {
        await client.query(
          'insert into public.matches (event_id, round, court, slot_p1a, slot_p1b, slot_p2a, slot_p2b) values ($1, $2, $3, $4, $5, $6, $7)',
          [KPC_EVENT_ID, round, court, ...names],
        );
      }
      await client.query(
        "update public.app_state set current_event_id = $1, mode = 'match', revision = revision + 1, updated_at = now() where team_id = $2",
        [KPC_EVENT_ID, KPC_TEAM],
      );
      await client.query('commit');
    } catch (error) {
      await client.query('rollback').catch(() => undefined);
      throw error;
    }
    return { displayName: team.rows[0].display_name };
  } finally {
    await client.end();
  }
}

/** 模擬投入した大会を片づける（現在イベントは外れ、モードは match に戻す）。 */
export async function cleanupKpc() {
  const client = await connect();
  try {
    await client.query('delete from public.events where id = $1', [KPC_EVENT_ID]);
    await client.query("update public.app_state set mode = 'match', revision = revision + 1, updated_at = now() where team_id = $1", [KPC_TEAM]);
  } finally {
    await client.end();
  }
}

/** kpc-yokohama の表示名（DB の補助確認）。 */
export async function kpcDisplayName() {
  const client = await connect();
  try {
    const result = await client.query('select display_name from public.teams where id = $1', [KPC_TEAM]);
    return result.rows[0]?.display_name ?? null;
  } finally {
    await client.end();
  }
}

/** ページの背景色（body・html）と、color-scheme の効きを調べる。 */
export async function backgrounds(page) {
  return page.evaluate(() => ({
    body: getComputedStyle(document.body).backgroundColor,
    html: getComputedStyle(document.documentElement).backgroundColor,
  }));
}

export const WHITE = 'rgb(255, 255, 255)';
/** 設計のカード・ダイアログの面（--surface #F3F5F8。gui-design.md 4.2）。 */
export const SURFACE = 'rgb(243, 245, 248)';

/**
 * pgTAP（npm run test:db）は「空のDB」を前提に、開発者PIN未設定（12番）と kpc-yokohama の運営PIN未設定（10番）を検査する。
 * 動作確認試験の準備が DB に残した値を外す（試験用チーム・大会は pgTAP に影響しない）。実行後は呼び出し側で開発者PINを戻す。
 */
export async function clearDbTestResidue() {
  const client = await connect();
  try {
    await client.query('begin');
    await client.query('delete from private.dev_pin');
    await client.query('delete from private.admin_token where team_id = $1', [KPC_TEAM]);
    await client.query('delete from private.team_pin where team_id = $1', [KPC_TEAM]);
    await client.query('commit');
  } catch (error) {
    await client.query('rollback').catch(() => undefined);
    throw error;
  } finally {
    await client.end();
  }
}
