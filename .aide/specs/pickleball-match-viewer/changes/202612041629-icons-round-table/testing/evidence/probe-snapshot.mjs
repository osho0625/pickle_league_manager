// 開発サーバーの閲覧ページが取得する get_snapshot の応答の形を確かめる（読み取りのみ）。
// 使い方: node probe-snapshot.mjs <出力JSONのパス>
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';

const out = process.argv[2];
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 360, height: 800 } });
const bodies = [];
page.on('response', async (res) => {
  if (res.url().includes('get_snapshot') || res.url().includes('app_state')) {
    try {
      bodies.push({ url: res.url(), status: res.status(), body: await res.json() });
    } catch {
      bodies.push({ url: res.url(), status: res.status(), body: null });
    }
  }
});
await page.goto('http://localhost:5199/pickle_league_manager/#/round');
await page.waitForTimeout(4000);
const text = await page.evaluate(() => document.body.innerText);
await browser.close();
writeFileSync(out, JSON.stringify({ bodies, text }, null, 1), 'utf8');
