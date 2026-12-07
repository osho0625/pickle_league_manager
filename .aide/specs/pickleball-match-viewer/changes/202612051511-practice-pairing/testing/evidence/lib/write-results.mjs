// 試験書の表の「実施方法」「確認結果」「試験実施日時」の欄に結果を書く。使い方: node write-results.mjs <試験書> <結果JSON>
// 結果JSON: { "<試験ID>": { "method": "...", "result": "...", "at": "..." } }
import { readFileSync, writeFileSync } from 'node:fs';

const [planPath, resultPath] = process.argv.slice(2);
const results = JSON.parse(readFileSync(resultPath, 'utf8'));
const lines = readFileSync(planPath, 'utf8').split('\n');
let written = 0;
const out = lines.map((line) => {
  const cells = line.split('|');
  const id = cells[1]?.trim();
  if (cells.length < 13 || results[id] === undefined) {
    return line;
  }
  const r = results[id];
  cells[9] = ` ${r.method} `;
  cells[10] = ` ${r.result} `;
  cells[11] = ` ${r.at} `;
  written += 1;
  return cells.join('|');
});
writeFileSync(planPath, out.join('\n'), 'utf8');
console.log(`written ${written}`);
