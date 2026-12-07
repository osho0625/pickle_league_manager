// 第1回（名簿・試合開始とラウンド進行・ペア決め）の結果を試験書に書く。
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

const dir = join(import.meta.dirname, '..');
const ev = join(dir, 'evidence');
const at = '2026-12-07';
const method = (shot, note) => `実動作確認。ブラウザ操作（Playwright・Chrome 幅360px・ローカル vite。localhost 以外への通信は route で遮断・記録。運営ページ起動時の Supabase 読み取り（rpc/get_snapshot・events・app_state）が各試験で試みられ遮断された。練習画面の操作に伴う外向き通信はなし）。スクリプト evidence/roster.mjs・game.mjs。エビデンス evidence/shots/${shot}、evidence/results/*.json${note ? `。${note}` : ''}`;

function fromRun(file) {
  const { results, externalRequests } = JSON.parse(readFileSync(join(ev, 'results', file), 'utf8'));
  const kinds = [...new Set(externalRequests.map((u) => u.replace(/^https:\/\/[^/]+/, '').split('?')[0]))];
  console.log(file, 'external', externalRequests.length, kinds.join(' '));
  return results;
}

const roster = {};
for (const r of fromRun('roster.json')) {
  roster[r.id] = { method: method(r.shot, r.note), result: r.status, at };
}
roster['RS-07'].method += '。試験側の誤りを修正: 初回は3行目を「田中太郎,未」としたが「未」は性別の表記として読めず飛ばされる（AC-073 どおり）。名前だけの行に直して再実行';
roster['RS-11'].method += '。試験側の誤りを修正: 初回は20文字と21文字に同じ文字を使い同名で拒否された。入力欄の maxlength を外して別の文字で再実行';
roster['RS-13'].method += '。試験側の誤りを修正: 21文字は入力欄の maxlength=20 で切られるため、maxlength を外して再実行';

const game = {};
for (const r of fromRun('game.json')) {
  if (r.id.startsWith('SG-05')) {
    continue;
  }
  game[r.id] = { method: method(r.shot, r.note), result: r.status, at };
}
game['SG-05'] = {
  method: method('SG-05a.png・SG-05b.png・SG-05c.png', '8人・2コート OK、9人・2コート OK、12人・3コート NG'),
  result:
    'NG（プログラムの不具合）。コート数の欄に既定値と違う数（3）を入れたまま「試合を始める」を押すと、最初の1回はラウンドが作られない（2回目で作られる）。原因: 押した時点で欄の change → setCourtCount → 練習会の更新 → 画面全体の描き直しでボタンが作り直され、mousedown と mouseup の要素が別になり click が起きない（evidence/debug.mjs で確認）。8人・9人は既定値2のままで change が起きないため通過。修正は第2回へ持ち越し（未修正）',
  at,
};

const pr = { 'PR-08': { method: 'CLI実行（npx vitest run tests/domain/practice）。AC-081 の検証 pairing-planner.test.ts:205・pairing-planner.guarantees.test.ts:147 を含む', result: 'OK（29ファイル・510件すべて合格）', at } };
for (let i = 1; i <= 23; i += 1) {
  const id = `PR-${String(i).padStart(2, '0')}`;
  if (pr[id] === undefined) {
    pr[id] = { method: 'ブラウザ操作（Playwright）予定', result: '未実施（第1回の時間内に終わらず第2回へ）', at: '' };
  }
}

const targets = [
  ['test-名簿-test-plan.md', roster],
  ['test-試合開始とラウンド進行-test-plan.md', game],
  ['test-ペア決めの条件と優先順位-test-plan.md', pr],
];
for (const [plan, results] of targets) {
  const tmp = join(ev, 'results', `${plan}.json`);
  writeFileSync(tmp, JSON.stringify(results), 'utf8');
  console.log(plan, execFileSync(process.execPath, [join(ev, 'lib', 'write-results.mjs'), join(dir, plan), tmp], { encoding: 'utf8' }).trim());
}

