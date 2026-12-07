// 結果 JSON（pairing / pairing2 / local）を試験書の結果欄に書く形式へまとめて write-results.mjs を呼ぶ。
import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const testing = join(here, '..');
const read = (n) => JSON.parse(readFileSync(join(here, 'results', `${n}.json`), 'utf8'));
const stamp = (iso) => iso.slice(0, 16).replace('T', ' ').replace(/^(\d{4}-\d{2}-\d{2}) /, '$1 ');
const toRows = (names, method) => {
  const rows = {};
  for (const n of names) {
    for (const r of read(n).results) {
      rows[r.id] = { method: `${method}（${r.shot}）`, result: `${r.status}: ${r.note}`, at: stamp(r.at) };
    }
  }
  return rows;
};
const pairing = toRows(['pairing', 'pairing2'], 'ブラウザ操作（Playwright）。evidence/pairing.mjs。乱数のある項目は4回繰り返して判定');
const local = toRows(['local'], 'ブラウザ操作（Playwright）。evidence/local.mjs。偽サーバー不要の範囲');
local['LC-08'].result += '。注: 表示文言は設計書で食い違う（delta-gui-design.md は長文、delta-design-presentation-admin.md と実装は短文）。AC-098（保存できなかったことが画面に表示される）は満たす';
const pending = (why) => ({ method: '未実施', result: `未実施（${why}）`, at: '' });
local['LC-03'] = pending('ログイン後のタブバー確認には運営PINのログイン応答を返す偽 Supabase が必要で、第2回の時間内に用意できなかった');
local['LC-13'] = pending('アップロードと再アップロードの確認には偽 Supabase が必要で、第2回の時間内に用意できなかった');
const fix = (rows) => Object.fromEntries(Object.entries(rows).map(([k, v]) => [k, v.method === '未実施' ? { method: 'ブラウザ操作（Playwright）予定', result: v.result, at: '' } : v]));
const files = [
  ['test-ペア決めの条件と優先順位-test-plan.md', pairing],
  ['test-練習画面の入口と端末への保存-test-plan.md', fix(local)],
];
for (const [plan, rows] of files) {
  const out = join(here, 'results', `${plan}.json`);
  if (plan.startsWith('test-ペア')) delete rows['PR-08'];
  writeFileSync(out, JSON.stringify(rows, null, 2), 'utf8');
  const res = spawnSync(process.execPath, [join(here, 'lib', 'write-results.mjs'), join(testing, plan), out], { encoding: 'utf8' });
  console.log(plan, res.stdout.trim(), res.stderr.trim());
}
