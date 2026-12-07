// 練習画面（運営 #/practice）の試験用の共通部品。vite 開発サーバーの起動・停止、Chrome 幅360px、外向き通信の監視、結果の書き出し。
// 偽 Supabase が必要な試験（第2回以降）は、openPage の routeHandlers に route 関数を足して使う。
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const here = dirname(fileURLToPath(import.meta.url));
export const EVIDENCE_DIR = join(here, '..');
export const PROJECT_DIR = join(here, '..', '..', '..', '..', '..', '..', '..', '..');
const PORT = 5199;
const ORIGIN = `http://localhost:${PORT}`;
export const wsMocked = [];
export const VIEWER_URL = `http://localhost:${PORT}/pickle_league_manager/index.html`;
export const ADMIN_URL = `http://localhost:${PORT}/pickle_league_manager/admin/index.html`;
export const PRACTICE_URL = `${ORIGIN}/pickle_league_manager/admin/index.html#/practice`;

/** vite 開発サーバーを起動し、応答するまで待つ。返す関数で停止する。 */
export async function startServer() {
  const child = spawn(process.execPath, [join(PROJECT_DIR, 'node_modules', 'vite', 'bin', 'vite.js'), '--port', String(PORT), '--strictPort', '--host', 'localhost'], {
    cwd: PROJECT_DIR,
    stdio: 'ignore',
    windowsHide: true,
  });
  for (let i = 0; i < 120; i += 1) {
    try {
      const res = await fetch(PRACTICE_URL);
      if (res.ok) {
        break;
      }
    } catch {
      // まだ起動していない
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  return () => {
    spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
  };
}

/** Chrome を起動する（なければ同梱の Chromium）。 */
export async function launchBrowser() {
  try {
    return await chromium.launch({ channel: 'chrome' });
  } catch {
    return await chromium.launch();
  }
}

/** 試験1件ぶんの新しい画面（保存領域は空）。localhost 以外への通信は遮断して記録する。 */
export async function openPage(browser, external, routeHandlers = [], target = { url: PRACTICE_URL, ready: '#practice-tab-play' }) {
  const context = await browser.newContext({ viewport: { width: 360, height: 740 }, locale: 'ja-JP' });
  const page = await context.newPage();
  // Realtime の WebSocket は本物へ接続せず、接続を受けるだけの偽物にする（記録は wsMocked）。
  await page.routeWebSocket(/^wss?:\/\/(?!localhost)/, (ws) => { wsMocked.push(ws.url()); });
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.hostname !== 'localhost' && url.protocol.startsWith('http')) {
      for (const handler of routeHandlers) {
        if (await handler(route)) {
          return;
        }
      }
      external.push(route.request().url());
      await route.abort();
      return;
    }
    await route.continue();
  });
  page.on('pageerror', (error) => external.push(`pageerror: ${error.message}`));
  await page.goto(target.url);
  await page.waitForSelector(target.ready);
  return { context, page };
}

/** 文字列を Shift_JIS(cp932) のバイト列にする（PowerShell に UTF-16 の16進で渡して変換する）。 */
export function toShiftJis(text) {
  const hex = Buffer.from(text, 'utf16le').toString('hex');
  const script = `$b=[byte[]]::new(${hex.length / 2});for($i=0;$i -lt $b.Length;$i++){$b[$i]=[Convert]::ToByte('${hex}'.Substring($i*2,2),16)};$s=[Text.Encoding]::Unicode.GetString($b);$o=[Text.Encoding]::GetEncoding(932).GetBytes($s);($o|%{$_.ToString('x2')}) -join ''`;
  const out = spawnSync('powershell', ['-NoProfile', '-Command', script], { encoding: 'utf8' });
  return Buffer.from(out.stdout.trim(), 'hex');
}

const GENDER_VALUE = { 男: 'MALE', 女: 'FEMALE', 未: 'UNSET' };
export const genderOf = (name) => (name.includes('女') ? 'F' : name.includes('男') ? 'M' : 'U');

export const tab = async (page, view) => page.click(`#practice-tab-${view}`);

/** 手動で1人追加する。 */
export async function addMember(page, name, gender = '未') {
  await page.fill('#practice-member-name', name);
  await page.selectOption('#practice-member-gender', GENDER_VALUE[gender]);
  await page.click('#practice-member-add');
}

/** CSV を取り込む。内容は文字列（UTF-8）かバッファ。 */
export async function importCsv(page, content) {
  const buffer = typeof content === 'string' ? Buffer.from(content, 'utf8') : content;
  await page.setInputFiles('#practice-csv-file', { name: 'roster.csv', mimeType: 'text/csv', buffer });
  await page.waitForSelector('.practice-import [role=status], .practice-import [role=alert]');
}

/** 名簿を CSV で用意し、「試合」タブで全員を参加者にしてコート数を入れる。 */
export async function setupRoster(page, names, courts) {
  await tab(page, 'roster');
  await importCsv(page, names.join('\n') + '\n');
  await tab(page, 'play');
  await openParticipants(page);
  await page.click('#practice-participants-all');
  if (courts !== undefined) {
    await page.fill('#practice-court-count', String(courts));
  }
}

export async function openParticipants(page) {
  await page.evaluate(() => {
    const d = document.querySelector('#practice-participants');
    if (d && !d.open) d.open = true;
  });
}

/** 参加者のボタンを名前で押す。 */
export async function toggleParticipant(page, name) {
  await openParticipants(page);
  await page.click(`button[data-action=practice-participant][aria-label="${name}"]`);
}

export async function participantCount(page) {
  const text = await page.textContent('#practice-participants > summary');
  return Number(/参加者 (\d+)名/.exec(text)[1]);
}

export async function startOrNext(page) {
  await page.click('#practice-round-start');
}

/** 画面のラウンドを番号の昇順で読む。 */
export async function readRounds(page) {
  return page.evaluate(() => {
    const rounds = [...document.querySelectorAll('[data-round-number]')].map((el) => {
      const names = (node) => [...node.querySelectorAll('.practice-name')].map((n) => n.textContent.trim());
      const matches = [...el.querySelectorAll('.practice-match')].map((m) => {
        const sides = [...m.querySelectorAll('.practice-side')];
        const outputs = [...m.querySelectorAll('.practice-score-value')].map((o) => o.textContent.trim());
        return {
          court: m.querySelector('.court-badge')?.textContent.trim(),
          a: names(sides[0].querySelector('.practice-pair')),
          b: names(sides[1].querySelector('.practice-pair')),
          scoreA: outputs[0],
          scoreB: outputs[1],
        };
      });
      const restEl = el.querySelector('.practice-resting');
      return { number: Number(el.dataset.roundNumber), matches, resting: restEl ? names(restEl) : [] };
    });
    return rounds.sort((x, y) => x.number - y.number);
  });
}

/** n ラウンド作る（最初は「試合を始める」、以降は「次のラウンド」）。各ラウンド直後に onRound(rounds) を呼ぶ。 */
export async function makeRounds(page, count, onRound) {
  for (let i = 0; i < count; i += 1) {
    await startOrNext(page);
    const rounds = await readRounds(page);
    if (rounds.length !== i + 1) {
      throw new Error(`ラウンド ${i + 1} が作られていません（画面のラウンド数 ${rounds.length}）`);
    }
    if (onRound) {
      onRound(rounds);
    }
  }
  return readRounds(page);
}

/** 出場回数（名前→回数）。fromRound 以降だけ数える。 */
export function playCounts(rounds, names, fromRound = 1) {
  const counts = Object.fromEntries(names.map((n) => [n, 0]));
  for (const r of rounds.filter((x) => x.number >= fromRound)) {
    for (const m of r.matches) {
      for (const n of [...m.a, ...m.b]) counts[n] = (counts[n] ?? 0) + 1;
    }
  }
  return counts;
}

export const spread = (counts) => {
  const v = Object.values(counts);
  return Math.max(...v) - Math.min(...v);
};

/** 試験を1件実行し、結果を記録する。失敗してもスクリーンショットを撮って次へ進む。 */
export function createRecorder(name) {
  const results = [];
  mkdirSync(join(EVIDENCE_DIR, 'shots'), { recursive: true });
  mkdirSync(join(EVIDENCE_DIR, 'results'), { recursive: true });
  return {
    results,
    async run(id, browser, external, fn, routeHandlers = []) {
      const started = new Date();
      const { context, page } = await openPage(browser, external, routeHandlers);
      let status = 'OK';
      let note = '';
      const shot = `${id}.png`;
      try {
        note = (await fn(page)) ?? '';
      } catch (error) {
        status = 'NG';
        note = String(error.message ?? error).split('\n')[0];
      }
      try {
        await page.screenshot({ path: join(EVIDENCE_DIR, 'shots', shot), fullPage: true });
      } catch {
        // 撮れなくても結果は残す
      }
      await context.close();
      results.push({ id, status, note, shot, at: started.toISOString() });
      console.log(id, status, note);
    },
    finish(extra = {}) {
      writeFileSync(join(EVIDENCE_DIR, 'results', `${name}.json`), JSON.stringify({ results: this.results, ...extra }, null, 2), 'utf8');
    },
  };
}

export function assert(cond, message) {
  if (!cond) {
    throw new Error(message);
  }
}

