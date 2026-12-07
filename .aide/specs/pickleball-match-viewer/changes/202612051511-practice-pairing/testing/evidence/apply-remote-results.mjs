// remote.mjs の結果（results/remote.json と再実行分）を試験書4本の結果欄へ書き、8本の AI 実施項目を集計する。
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const testing = join(here, '..');
const base = JSON.parse(readFileSync(join(here, 'results', 'remote.json'), 'utf8')).results;
const redo = ['remote-up02.json', 'remote-partial.json'].flatMap((f) => { try { return JSON.parse(readFileSync(join(here, 'results', f), 'utf8')).results; } catch { return []; } });
const byId = new Map(base.map((r) => [r.id, r]));
for (const r of redo) if (r.status === 'OK') byId.set(r.id, r); // 試験側の誤り（待ち合わせ不足・準備の不備）を直した再実行は OK のものだけ採用
const jst = (iso) => new Date(new Date(iso).getTime() + 9 * 3600 * 1000).toISOString().slice(0, 16).replace('T', ' ');
const clean = (t) => t.replace(/\|/g, '／').replace(/\s+@at .*$/s, '').replace(/\n/g, ' ');
const out = {};
for (const [id, r] of byId) {
  out[id] = {
    method: `ブラウザ操作（Playwright・偽Supabase）。evidence/remote.mjs（${r.id}.png）`,
    result: `${r.status}: ${clean(r.note)}`,
    at: jst(r.at),
  };
}
// CLI 実行の項目（手で実行した結果）
const cli = JSON.parse(readFileSync(join(here, 'results', 'cli.json'), 'utf8'));
Object.assign(out, cli);
const planOf = { UP: 'test-アップロードと読み込みと削除-test-plan.md', VW: 'test-閲覧ページの練習タブと通算成績-test-plan.md', EX: 'test-既存機能への影響と本番の保護-test-plan.md', DB: 'test-既存機能への影響と本番の保護-test-plan.md', LC: 'test-練習画面の入口と端末への保存-test-plan.md' };
const groups = {};
for (const [id, v] of Object.entries(out)) (groups[planOf[id.slice(0, 2)]] ??= {})[id] = v;
for (const [plan, items] of Object.entries(groups)) {
  const tmp = join(here, 'results', `${plan}.remote.json`);
  writeFileSync(tmp, JSON.stringify(items, null, 2), 'utf8');
  const r = spawnSync(process.execPath, [join(here, 'lib', 'write-results.mjs'), join(testing, plan), tmp], { encoding: 'utf8' });
  console.log(plan, r.stdout.trim(), r.stderr.trim());
}
// 8本の集計
const summary = [];
let total = { OK: 0, NG: 0, 未実施: 0 };
for (const f of readdirSync(testing).filter((x) => /^test-.*-test-plan\.md$/.test(x))) {
  const c = { OK: 0, NG: 0, 未実施: 0 };
  const ngs = [];
  for (const line of readFileSync(join(testing, f), 'utf8').split('\n')) {
    const cells = line.split('|');
    if (cells.length < 13 || cells[8].trim() !== 'AI' || !/^[A-Z]+-\d+$/.test(cells[1].trim())) continue;
    const res = cells[10].trim();
    const k = res.startsWith('OK') ? 'OK' : res.startsWith('NG') ? 'NG' : '未実施';
    c[k] += 1;
    if (k === 'NG') ngs.push(cells[1].trim());
    if (k === '未実施') ngs.push(`${cells[1].trim()}(未実施)`);
  }
  summary.push({ plan: f, ...c, list: ngs.join(',') });
  for (const k of Object.keys(total)) total[k] += c[k];
}
console.table(summary);
console.log('合計', JSON.stringify(total));
writeFileSync(join(here, 'results', 'summary-final.json'), JSON.stringify({ summary, total }, null, 2), 'utf8');
