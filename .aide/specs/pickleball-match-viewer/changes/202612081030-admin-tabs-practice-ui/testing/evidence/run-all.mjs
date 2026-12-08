// 動作確認試験の一括実行: 試験用チームを作り（seed）、evidence/<試験書ID>.mjs を順に実行し、results/summary.json を書く。
// 使い方（CI）: BASE_URL=http://127.0.0.1:4173 node <このファイル> [試験スクリプト名 ...]
// PIN は環境変数で子プロセスへ渡すだけで、ファイル・ログには出さない（子の出力も伏せ字にしてから表示する）。
import { spawn } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { EVIDENCE_DIR, RESULTS_DIR, redact, registerSecret } from './lib/harness.mjs';
import { seedBase, toEnv } from './lib/seed.mjs';

const SCRIPT_TIMEOUT_MS = 20 * 60 * 1000;
const requested = process.argv.slice(2);
const scripts = readdirSync(EVIDENCE_DIR)
  .filter((name) => /^[a-z0-9-]+\.mjs$/.test(name) && name !== 'run-all.mjs')
  .filter((name) => requested.length === 0 || requested.includes(name))
  .sort();

mkdirSync(RESULTS_DIR, { recursive: true });
const startedAt = new Date();
const seed = await seedBase();
[seed.devPin, seed.teamA.operatorPin, seed.teamB.operatorPin].forEach(registerSecret);
console.log(`試験用チームを作成しました: ${seed.teamA.teamId}, ${seed.teamB.teamId}（PINは表示しません）`);

/** 試験スクリプトを1本実行し、終了コードを返す。出力は伏せ字にして流す。 */
function runScript(name) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [join(EVIDENCE_DIR, name)], {
      cwd: EVIDENCE_DIR,
      env: { ...process.env, ...toEnv(seed) },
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
}

const runs = [];
for (const name of scripts) {
  console.log(`\n=== ${name} ===`);
  const exitCode = await runScript(name);
  runs.push({ script: name, exitCode });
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
process.exitCode = runs.some((run) => run.exitCode !== 0) ? 1 : 0;
