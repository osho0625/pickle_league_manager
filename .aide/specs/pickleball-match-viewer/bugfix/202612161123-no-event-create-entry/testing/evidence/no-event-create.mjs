// バグ修正 202612161123-no-event-create-entry（交流戦のイベントが無いチームに「イベントを作る」を出す）の実画面確認。NE-01〜NE-06。
// 結果は results/NE-xx.json、スクリーンショットは shots/NE-xx-n.png。1項目で例外が出ても次へ進む（NG として記録）。PIN は書かない・出さない。
import { launchBrowser, newDevice, record, sleep, saveShot, waitUntil } from './lib/harness.mjs';
import { connect, createFreshTeam, readFixturesFromEnv, readSeedFromEnv } from './lib/seed.mjs';
import { seedMatchEvent } from './lib/db.mjs';
import {
  NO_EVENT_ADMIN, bodyText, hashOf, loginAndSettle, mainText, matchImportCsv, openAdmin, openBottom, openViewer,
  reloadAdmin, selectedMode, settle, switchMode, waitViewer,
} from './lib/admin-ui.mjs';

const seed = readSeedFromEnv();
const fixtures = readFixturesFromEnv();
const browser = await launchBrowser();
const contexts = [];
const NEW_BUTTON = 'button[data-action=new-event]';
const EVENT_NAME = '検証イベント';
const TABS_WITH_ENTRY = ['進行', '編集', '取込', '設定'];

async function loggedIn(teamId, pin) {
  const ctx = await newDevice(browser, 'pc');
  contexts.push(ctx);
  const page = await ctx.newPage();
  await openAdmin(page);
  await loginAndSettle(page, teamId, pin);
  return { ctx, page };
}
async function ensureMode(page, mode) {
  if ((await selectedMode(page)) !== mode) {
    await switchMode(page, mode);
  }
}
const check = (condition, text, log) => {
  if (!condition) {
    throw new Error(`期待と不一致: ${text}`);
  }
  log.push(`確認: ${text}`);
};
const entryCount = (page) => page.locator(NEW_BUTTON).count();
async function eventCount(teamId) {
  const client = await connect();
  try {
    return (await client.query('select count(*)::int as n from public.events where team_id = $1', [teamId])).rows[0].n;
  } finally {
    await client.end();
  }
}
async function inputValues(page) {
  return page.evaluate(() => [...document.querySelectorAll('input')].map((el) => el.value));
}
/** 項目を実行する。例外は NG（最初の行を理由に）で記録して続行する。 */
async function item(id, fn) {
  const log = [];
  const files = [];
  let page = null;
  const shot = async (p, label) => {
    page = p;
    files.push(await saveShot(p, `${id}-${files.length + 1}`));
    log.push(`画面: ${label}`);
  };
  try {
    await fn({ log, shot, watch: (p) => { page = p; } });
    record(id, 'OK', log, files);
  } catch (error) {
    log.push(`NG: ${String(error?.message ?? error).split('\n')[0]}`);
    if (page !== null) {
      try {
        files.push(await saveShot(page, `${id}-${files.length + 1}`));
      } catch {
        // 画面が閉じているなど
      }
    }
    record(id, 'NG', log, files);
  }
}

const neTeam = fixtures.teams.noEvent;
let main = null;

await item('NE-01', async ({ log, shot, watch }) => {
  main = await loggedIn(neTeam.teamId, fixtures.pin);
  const { page } = main;
  watch(page);
  await ensureMode(page, 'match');
  for (const label of TABS_WITH_ENTRY) {
    await openBottom(page, label);
    const text = await mainText(page);
    check(text.includes(NO_EVENT_ADMIN), `「${label}」に「${NO_EVENT_ADMIN}」`, log);
    check((await entryCount(page)) === 1, `「${label}」に「イベントを作る」ボタン`, log);
    check((await page.locator(NEW_BUTTON).innerText()).includes('イベントを作る'), `「${label}」のボタンの文字`, log);
    await shot(page, `${label}タブ`);
  }
  await openBottom(page, 'QR');
  check(!(await mainText(page)).includes(NO_EVENT_ADMIN), 'QRタブは「現在のイベントがありません」に置き換わらない', log);
  check((await page.locator('#qr-canvas').count()) > 0, 'QRタブにQRが出る', log);
  check((await entryCount(page)) === 0, 'QRタブに「イベントを作る」は出ない', log);
  await shot(page, 'QRタブ');
});

await item('NE-02', async ({ log, shot, watch }) => {
  if (main === null) {
    throw new Error('前提（NE-01 のログイン）が整っていません');
  }
  const { page } = main;
  watch(page);
  await openBottom(page, '進行');
  await page.click(NEW_BUTTON);
  await page.waitForSelector('#admin-dialog[open] #dialog-input', { timeout: 10000 });
  await shot(page, '新規イベントのダイアログ');
  await page.fill('#dialog-input', EVENT_NAME);
  await page.click('#admin-dialog[open] button[data-action=dialog-confirm]');
  await waitUntil(async () => (await hashOf(page)).includes('settings'), { timeout: 30000, description: '設定タブへ移る' });
  await waitUntil(async () => (await page.locator('dialog[open]').count()) === 0, { timeout: 10000, description: 'ダイアログが閉じる' });
  await sleep(800);
  const text = await mainText(page);
  check(!text.includes(NO_EVENT_ADMIN), '「現在のイベントがありません」が消えた', log);
  const values = await inputValues(page);
  check(text.includes(EVENT_NAME) || values.includes(EVENT_NAME), `設定にイベント名「${EVENT_NAME}」が表示される`, log);
  await shot(page, '設定タブ');
});

await item('NE-03', async ({ log, shot, watch }) => {
  if (main === null) {
    throw new Error('前提が整っていません');
  }
  const { page } = main;
  watch(page);
  await reloadAdmin(page);
  await settle(page);
  check((await selectedMode(page)) === 'match', '再読み込み後も交流戦', log);
  for (const label of ['進行', '編集', '取込', '設定']) {
    await openBottom(page, label);
    await sleep(500);
    const text = await mainText(page);
    check(!text.includes(NO_EVENT_ADMIN), `再読み込み後の「${label}」は NoEvent に戻らない`, log);
    check((await entryCount(page)) === 0, `再読み込み後の「${label}」にボタンが出ない`, log);
    check(text.trim().length > 0, `「${label}」が開く`, log);
    await shot(page, `再読み込み後の${label}`);
  }
  check((await eventCount(neTeam.teamId)) === 1, 'DB の events はこのチームで1件', log);
});

await item('NE-04', async ({ log, shot, watch }) => {
  if (main === null) {
    throw new Error('前提が整っていません');
  }
  const { page } = main;
  watch(page);
  const done = await matchImportCsv(page);
  log.push(`取込結果: ${done}`);
  await shot(page, '取込完了');
  await openBottom(page, '編集');
  await sleep(800);
  const edit = await mainText(page);
  check(edit.includes('山田') && edit.includes('田中'), '編集タブに取り込んだ試合表（山田・田中）が出る', log);
  await shot(page, '編集タブの試合表');
  await openBottom(page, '進行');
  const prog = await mainText(page);
  check(/R?\s*1|ラウンド|未開始/.test(prog), '進行タブにラウンドの表示', log);
  const viewerCtx = await newDevice(browser, 'phone');
  contexts.push(viewerCtx);
  const viewer = await viewerCtx.newPage();
  watch(viewer);
  await openViewer(viewer, neTeam.teamId);
  await waitViewer(viewer, 'match', 60000);
  const vtext = await bodyText(viewer);
  log.push(`公開ページの表示: match（${vtext.replace(/\s+/g, ' ').slice(0, 120)}）`);
  check(vtext.includes('山田') || vtext.includes('田中') || vtext.includes('選'), '公開ページに現在のイベントの内容が出る', log);
  await shot(viewer, '公開ページ');
});

await item('NE-05', async ({ log, shot, watch }) => {
  const evTeam = await createFreshTeam(seed.devPin, 'ev');
  await seedMatchEvent(evTeam.teamId, '既存イベント');
  const a = await loggedIn(evTeam.teamId, evTeam.operatorPin);
  watch(a.page);
  await ensureMode(a.page, 'match');
  for (const label of TABS_WITH_ENTRY) {
    await openBottom(a.page, label);
    await sleep(400);
    check((await entryCount(a.page)) === 0, `イベントありチームの「${label}」にボタンが出ない`, log);
    check(!(await mainText(a.page)).includes(NO_EVENT_ADMIN), `イベントありチームの「${label}」は NoEvent ではない`, log);
  }
  await shot(a.page, 'イベントありチーム');
  const practiceTeam = fixtures.teams.r5;
  const b = await loggedIn(practiceTeam.teamId, fixtures.pin);
  watch(b.page);
  await ensureMode(b.page, 'practice');
  await sleep(600);
  check((await entryCount(b.page)) === 0, '練習モードのチームに「イベントを作る」が出ない', log);
  check(!(await bodyText(b.page)).includes(NO_EVENT_ADMIN), '練習モードに「現在のイベントがありません」が出ない', log);
  await shot(b.page, '練習モード');
});

await item('NE-06', async ({ log, shot, watch }) => {
  const team = await createFreshTeam(seed.devPin, 'ne6');
  const { page } = await loggedIn(team.teamId, team.operatorPin);
  watch(page);
  await ensureMode(page, 'match');
  await openBottom(page, '進行');
  let calls = 0;
  await page.route(/\/rpc\/admin_set_current_event/, async (route) => {
    calls += 1;
    if (calls === 1) {
      await route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ message: 'injected failure' }) });
    } else {
      await route.continue();
    }
  });
  await page.click(NEW_BUTTON);
  await page.waitForSelector('#admin-dialog[open] #dialog-input', { timeout: 10000 });
  await page.fill('#dialog-input', '再試行イベント');
  await page.click('#admin-dialog[open] button[data-action=dialog-confirm]');
  await waitUntil(async () => calls >= 1, { timeout: 15000, description: '現在化の呼び出し（1回目）' });
  await waitUntil(async () => ((await page.locator('#dialog-error').count()) > 0) && ((await page.locator('#dialog-error').innerText()).trim() !== ''), { timeout: 20000, description: 'ダイアログのエラー表示' });
  const err = (await page.locator('#dialog-error').innerText()).trim();
  log.push(`1回目の失敗後のエラー表示: ${err}`);
  check((await page.locator('#admin-dialog[open]').count()) === 1, '1回目の失敗ではダイアログが閉じない', log);
  check(!(await hashOf(page)).includes('settings'), '1回目は設定タブへ移らない', log);
  await shot(page, '1回目の失敗');
  await page.click('#admin-dialog[open] button[data-action=dialog-confirm]');
  await waitUntil(async () => (await hashOf(page)).includes('settings'), { timeout: 30000, description: '2回目で設定タブへ移る' });
  await waitUntil(async () => (await page.locator('dialog[open]').count()) === 0, { timeout: 10000, description: 'ダイアログが閉じる' });
  check(calls === 2, `現在化の呼び出しは2回（${calls}回）`, log);
  const n = await eventCount(team.teamId);
  check(n === 1, `DB の events はそのチームで1件（${n}件）`, log);
  await sleep(500);
  check(!(await mainText(page)).includes(NO_EVENT_ADMIN), '2回目の成功後は NoEvent が消える', log);
  await shot(page, '2回目の成功');
});

for (const ctx of contexts) {
  await ctx.close().catch(() => undefined);
}
await browser.close();
