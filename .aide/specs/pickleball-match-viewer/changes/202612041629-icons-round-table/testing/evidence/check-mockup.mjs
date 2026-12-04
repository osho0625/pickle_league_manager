// mockups/viewer-round.html をヘッドレス Chrome（幅360px）で開き、コンソールエラーなし・「今ここ」なし・白背景を確かめる。
// 使い方: node check-mockup.mjs <出力画像のパス>
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '../../../../../../..');
const url = pathToFileURL(resolve(root, 'mockups/viewer-round.html')).href;
const shot = process.argv[2];

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 360, height: 800 } });
const errors = [];
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(url);
const result = await page.evaluate(() => ({
  hasNowHere: document.body.innerText.includes('今ここ'),
  background: getComputedStyle(document.body).backgroundColor,
  scrollWidth: document.documentElement.scrollWidth,
  clientWidth: document.documentElement.clientWidth,
  tables: document.querySelectorAll('table.round-table').length,
}));
if (shot) await page.screenshot({ path: shot, fullPage: true });
await browser.close();
console.log(JSON.stringify({ errors, ...result }));
