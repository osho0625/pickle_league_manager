// 動作確認試験の一括実行: 試験用の開発者PINを作り（seed）、viewer-my-match-draw.mjs を実行し、results/summary.json を書く。
// 使い方（CI）: BASE_URL=http://127.0.0.1:4173 node <このファイル>
// PIN は環境変数で子プロセスへ渡すだけで、ファイル・ログには出さない（子の出力も伏せ字にしてから表示する）。
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { EVIDENCE_DIR, RESULTS_DIR, record, redact, registerSecret } from './lib/harness.mjs';
import { seedBase, toEnv } from './lib/seed.mjs';

const SCRIPT_TIMEOUT_MS = 40 * 60 * 1000;
const SCRIPTS = ['viewer-my-match-draw.mjs'];

mkdirSync(RESULTS_DIR, { recursive: true });
const startedAt = new Date();
const runs = [];

const seed = await seedBase();
[seed.devPin, seed.teamA.operatorPin, seed.teamB.operatorPin].forEach(registerSecret);

/** 試験スクリプトを1本実行し、終了コードを返す。出力は伏せ字にして流す。 */
const runScript = (name) =>
  new Promise((resolve) => {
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

for (const name of SCRIPTS) {
  console.log(`\n=== ${name} ===`);
  if (!existsSync(join(EVIDENCE_DIR, name))) {
    record(`script-${name.replace(/\.mjs$/, '')}`, 'UNTESTED', [`試験スクリプト ${name} がありません`]);
    runs.push({ script: name, exitCode: null, missing: true });
    continue;
  }
  runs.push({ script: name, exitCode: await runScript(name) });
}

const plans = [];
for (const file of readdirSync(RESULTS_DIR).filter((f) => f.endsWith('.json') && f !== 'summary.json').sort()) {
  const body = JSON.parse(readFileSync(join(RESULTS_DIR, file), 'utf8'));
  const count = (result) => body.items.filter((item) => item.result === result).length;
  plans.push({ planId: body.planId, file, total: body.items.length, ok: count('OK'), ng: count('NG'), notRun: count('未実施') });
}
const sum = (key) => plans.reduce((n, p) => n + p[key], 0);
const summary = {
  startedAt: startedAt.toISOString(),
  finishedAt: new Date().toISOString(),
  runs,
  plans,
  totals: { total: sum('total'), ok: sum('ok'), ng: sum('ng'), notRun: sum('notRun') },
};
writeFileSync(join(RESULTS_DIR, 'summary.json'), redact(JSON.stringify(summary, null, 2)), 'utf8');
console.log(`\n結果: ${summary.totals.ok} OK / ${summary.totals.ng} NG / ${summary.totals.notRun} 未実施（全${summary.totals.total}項目）`);
// NG や未実施があっても、証跡の回収を妨げないよう終了コードは 0。スクリプトが異常終了したときだけ 1。
process.exitCode = runs.some((run) => run.exitCode !== 0 && run.exitCode !== null) ? 1 : 0;
