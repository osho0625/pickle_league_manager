// 動作確認試験の一括実行: 試験用チームを作り（seed）、evidence/<試験書ID>.mjs を順に実行し、results/summary.json を書く。
// 使い方（CI）: BASE_URL=http://127.0.0.1:4173 node <このファイル> [試験スクリプト名 ...]
//   --summary-only: seed も試験スクリプトも実行せず、results/ の JSON から summary.json を再集計するだけ（REG の後に実行する regression.mjs の結果を取り込む）。
// regression.mjs は REG（npm run）の後に yml が別ステップで実行する。画面操作が要る回帰の試験（regression-ui.mjs）は DB が空になる前のここで実行する。
// PIN は環境変数で子プロセスへ渡すだけで、ファイル・ログには出さない（子の出力も伏せ字にしてから表示する）。
import { spawn } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { EVIDENCE_DIR, RESULTS_DIR, record, redact, registerSecret } from './lib/harness.mjs';
import { fixturesToEnv, seedBase, seedLoginFixtures, toEnv } from './lib/seed.mjs';

const SCRIPT_TIMEOUT_MS = 20 * 60 * 1000;
const summaryOnly = process.argv.includes('--summary-only');
const requested = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
const ALL_SCRIPTS = ['login-team-select.mjs', 'practice-court-default.mjs', 'qr-tab.mjs', 'admin-header-paddle.mjs', 'regression-ui.mjs'];
const scripts = ALL_SCRIPTS.filter((name) => requested.length === 0 || requested.includes(name));

mkdirSync(RESULTS_DIR, { recursive: true });
let startedAt = new Date();
let runs = [];

/** 後続の yml ステップ（regression.mjs）へ PIN などを渡すため、GITHUB_ENV に書く。値はマスクし、ファイル（artifact）には出さない。 */
function exportToLaterSteps(values) {
  const file = process.env.GITHUB_ENV;
  if (file === undefined || file === '') {
    return;
  }
  for (const [name, value] of Object.entries(values)) {
    if (typeof value !== 'string' || value === '' || value.includes('\n')) {
      continue;
    }
    registerSecret(value);
    if (/PIN/.test(name)) {
      console.log('::add-mask::' + value);
    }
    appendFileSync(file, name + '=' + value + '\n');
  }
}

if (summaryOnly) {
  const previousPath = join(RESULTS_DIR, 'summary.json');
  if (existsSync(previousPath)) {
    const previous = JSON.parse(readFileSync(previousPath, 'utf8'));
    startedAt = new Date(previous.startedAt);
    runs = previous.runs ?? [];
  }
  ['EV_DEV_PIN', 'EV_TEAM_A_PIN', 'EV_TEAM_B_PIN', 'EV_FIXTURE_PIN', 'SUPABASE_TEST_ADMIN_PIN', 'SUPABASE_TEST_DEV_PIN'].forEach((name) => registerSecret(process.env[name]));
} else {
  const seed = await seedBase();
  [seed.devPin, seed.teamA.operatorPin, seed.teamB.operatorPin].forEach(registerSecret);
  const fixtures = await seedLoginFixtures(seed.devPin);
  registerSecret(fixtures.pin);
  exportToLaterSteps({
    ...toEnv(seed),
    ...fixturesToEnv(fixtures),
    SUPABASE_TEST_ADMIN_PIN: process.env.SUPABASE_TEST_ADMIN_PIN,
    SUPABASE_TEST_DEV_PIN: process.env.SUPABASE_TEST_DEV_PIN,
  });
  console.log('試験用チームを作成しました: ' + seed.teamA.teamId + ', ' + seed.teamB.teamId + '（PINは表示しません）');

  /** 試験スクリプトを1本実行し、終了コードを返す。出力は伏せ字にして流す。 */
  const runScript = (name) =>
    new Promise((resolve) => {
      const child = spawn(process.execPath, [join(EVIDENCE_DIR, name)], {
        cwd: EVIDENCE_DIR,
        env: { ...process.env, ...toEnv(seed), ...fixturesToEnv(fixtures) },
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      const forward = (stream, sink) => stream.on('data', (chunk) => sink.write(redact(chunk.toString())));
      forward(child.stdout, process.stdout);
      forward(child.stderr, process.stderr);
      const timer = setTimeout(() => child.kill('SIGKILL'), SCRIPT_TIMEOUT_MS);
      child.on('exit', (code, signal) => {
        clearTimeout(timer);
        resolve(signal === null ? (code ?? 1) : 1);
      });
    });

  for (const name of scripts) {
    console.log('\n=== ' + name + ' ===');
    if (!existsSync(join(EVIDENCE_DIR, name))) {
      record('script-' + name.replace(/\.mjs$/, ''), 'UNTESTED', ['試験スクリプト ' + name + ' がありません']);
      runs.push({ script: name, exitCode: null, missing: true });
      continue;
    }
    const exitCode = await runScript(name);
    runs.push({ script: name, exitCode });
  }
}
const plans = [];
for (const file of readdirSync(RESULTS_DIR).filter((f) => f.endsWith('.json') && f !== 'summary.json').sort()) {
  const body = JSON.parse(readFileSync(join(RESULTS_DIR, file), 'utf8'));
  const count = (result) => body.items.filter((item) => item.result === result).length;
  plans.push({ planId: body.planId, file, total: body.items.length, ok: count('OK'), ng: count('NG'), notRun: count('未実施') });
}
const summary = {
  startedAt: startedAt.toISOString(),
  finishedAt: new Date().toISOString(),
  runs,
  plans,
  totals: {
    total: plans.reduce((n, p) => n + p.total, 0),
    ok: plans.reduce((n, p) => n + p.ok, 0),
    ng: plans.reduce((n, p) => n + p.ng, 0),
    notRun: plans.reduce((n, p) => n + p.notRun, 0),
  },
};
writeFileSync(join(RESULTS_DIR, 'summary.json'), redact(JSON.stringify(summary, null, 2)), 'utf8');
console.log(`\n結果: ${summary.totals.ok} OK / ${summary.totals.ng} NG / ${summary.totals.notRun} 未実施（全${summary.totals.total}項目）`);
// NG や未実施があっても、証跡の回収を妨げないよう終了コードは 0。スクリプトが異常終了したときだけ 1。
process.exitCode = summaryOnly ? 0 : runs.some((run) => run.exitCode !== 0 && run.exitCode !== null) ? 1 : 0;
