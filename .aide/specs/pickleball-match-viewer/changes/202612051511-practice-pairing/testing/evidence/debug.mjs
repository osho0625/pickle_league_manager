// 調査用: 練習会を切り替えたあとのラウンド表示を確かめる（試験の判定には使わない）。
import { importCsv, launchBrowser, makeRounds, openParticipants, openPage, startServer, tab } from './lib/harness.mjs';

const stop = await startServer();
const external = [];
const browser = await launchBrowser();
try {
  const { page } = await openPage(browser, external);
  await tab(page, 'roster');
  await importCsv(page, 'A,男\nB,男\nC,男\nD,男\nE,男\nF,男\nG,男\nH,男\n');
  await tab(page, 'play');
  await openParticipants(page);
  await page.click('#practice-participants-all');
  await makeRounds(page, 1);
  await tab(page, 'sessions');
  await page.fill('#practice-session-name', '朝練');
  await page.fill('#practice-session-date', '2026-12-01');
  await page.click('#practice-session-info-save');
  const rows = async () => page.$$eval('.practice-session-row .practice-name', (e) => e.map((x) => x.textContent));
  console.log('保存後', JSON.stringify(await rows()));
  await page.click('#practice-session-new');
  await page.fill('#practice-session-name', '夕練');
  await page.click('#practice-session-info-save');
  await page.click('#practice-session-new');
  console.log('新規後', JSON.stringify(await rows()));
  await page.click('button[aria-label="朝練を開く"]');
  console.log('開いた後', JSON.stringify(await rows()));
  await tab(page, 'roster');
  await tab(page, 'play');
  console.log('n', await page.evaluate(() => document.querySelectorAll('[data-round-number]').length), (await page.innerHTML('#practice-panel')).replace(/\s+/g, ' ').slice(-700));
  console.log('play', (await page.textContent('#practice-panel')).replace(/\s+/g, ' ').slice(0, 300));
  console.log('save', await page.textContent('#practice-save-status'));
} finally {
  await browser.close();
  stop();
}
