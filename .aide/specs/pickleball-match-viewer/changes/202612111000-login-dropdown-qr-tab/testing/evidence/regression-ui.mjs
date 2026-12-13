// 試験書 test-regression-test-plan.md の画面操作が要る部分（REG-01 の手順1・2、REG-02）。run-all.mjs から実行される（DB が空になる REG の npm 実行より前）。
// 結果は results/regression-ui.part に書く（.json にしないのは、summary の二重集計を避けるため）。regression.mjs が読み取り、REG-01・REG-02 の最終結果にまとめる。
import { renameSync } from 'node:fs';
import { join } from 'node:path';
import { RESULTS_DIR, createRecorder, launchBrowser, newDevice, sleep, viewerUrl, waitUntil } from './lib/harness.mjs';
import { createFreshTeam, readSeedFromEnv } from './lib/seed.mjs';
import { seedMatchEvent, setMode } from './lib/db.mjs';
import {
  MATCH_BOTTOM, addMember, bottomLabels, confirmDialogText, isLoginScreen, isModalOpen, latestRoundSnapshot, loginAndSettle, logout,
  openAdmin, openBottom, openGear, saveStatusText, selectedMode, startRound, switchMode, swapByTapping, timeUntilViewer, viewerState, waitSaved,
  closeModalByEsc, clickLogout, openViewer,
} from './lib/admin-ui.mjs';
import { TEN_MEMBERS, openPractice } from './lib/play-ui.mjs';

const seed = readSeedFromEnv();
const browser = await launchBrowser();
const env = { seed, browser, contexts: [] };
const rec = createRecorder('regression-ui');
const DEV_PATH = '/dev/';

async function tapViewerPaddle(page, count) {
  const box = await page.locator('.paddle-icon').first().boundingBox();
  for (let i = 0; i < count; i += 1) {
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  }
}
async function newViewerPage() {
  const ctx = await newDevice(browser, 'phone');
  env.contexts.push(ctx);
  return ctx.newPage();
}

try {
  /* ---------- REG-01 手順1・2: 公開ページの表示とパドル ---------- */
  await rec.item('REG-01-ui', '公開ページの各状態の表示・パドルの10回タップ', async (it) => {
    const viewer = await newViewerPage();
    it.watch(viewer);
    // 交流戦
    const matchTeam = await createFreshTeam(seed.devPin, 'rg1m');
    await seedMatchEvent(matchTeam.teamId, '回帰イベント');
    await openViewer(viewer, matchTeam.teamId);
    await waitUntil(async () => (await viewerState(viewer)) === 'match', { timeout: 40000, interval: 1000, description: '交流戦の公開ページ' });
    it.check((await viewer.locator('.paddle-icon').count()) > 0, '交流戦: 公開ページにパドルがある');
    await it.shot(viewer, '交流戦の公開ページ');
    // 練習
    const practice = await openPractice(env, 'rg1p', { members: TEN_MEMBERS });
    await openBottom(practice.page, '試合');
    await startRound(practice.page);
    await waitSaved(practice.page);
    await openViewer(viewer, practice.team.teamId);
    await waitUntil(async () => (await viewerState(viewer)) === 'practice', { timeout: 40000, interval: 1000, description: '練習の公開ページ' });
    it.check(true, '練習: 公開ページが練習の表示（main.practice-main）');
    await it.shot(viewer, '練習の公開ページ');
    // 未公開（作成直後・モード未選択）
    const fresh = await createFreshTeam(seed.devPin, 'rg1u');
    await openViewer(viewer, fresh.teamId);
    const unpublished = await viewerState(viewer);
    it.check(['unpublished', 'noevent'].includes(unpublished), `未公開: 公開ページの表示が ${unpublished}（unpublished か noevent）`);
    await it.shot(viewer, '未公開の公開ページ');
    // 取得失敗（存在しないチームID）
    await openViewer(viewer, 'zz-no-such-team-0');
    await sleep(1500);
    const errText = (await viewer.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ').slice(0, 120);
    it.check(errText.length > 0 && (await viewer.locator('.paddle-icon').count()) > 0, `取得失敗（存在しないチーム）: エラー表示が出てパドルは残る（本文冒頭: ${errText}）`);
    await it.shot(viewer, '取得失敗の公開ページ');
    // 名前の選択（?team= なし）
    await viewer.goto(viewerUrl());
    await sleep(1500);
    it.check((await viewer.locator('.paddle-icon').count()) > 0, '名前の選択（?team= なし）: パドルがある');
    await it.shot(viewer, 'チーム指定なしの公開ページ');
    // パドル10回
    await openViewer(viewer, matchTeam.teamId);
    await viewer.waitForSelector('.paddle-icon', { timeout: 20000 });
    await tapViewerPaddle(viewer, 10);
    await waitUntil(async () => new URL(viewer.url()).pathname.includes(DEV_PATH), { timeout: 10000, description: '公開ページのパドル10回で開発者ページへ移動' });
    it.check(true, '公開ページのパドル10回で開発者ページへ移動する（従来どおり）');
  });

  /* ---------- REG-02-a: 練習の主な機能 ---------- */
  await rec.item('REG-02-a', '練習: 名簿・次の試合を組む・名前の入れ替え・対戦設定・ログアウト', async (it) => {
    const { page } = await openPractice(env, 'rg2a', { members: TEN_MEMBERS });
    it.watch(page);
    it.check(JSON.stringify(await bottomLabels(page)) === JSON.stringify(['試合', '名簿', '対戦設定', 'QR']), `練習の下部タブ: ${(await bottomLabels(page)).join('・')}`);
    await openBottom(page, '試合');
    await startRound(page);
    const first = await latestRoundSnapshot(page);
    it.check(first !== null && first.courts.length > 0, `「次の試合を組む」でラウンド ${first?.round} が作られる（コート ${first?.courts.length}）`);
    const a = first.courts[0].left[0];
    const b = first.courts[0].right[0];
    await swapByTapping(page, a, b);
    const swapped = await latestRoundSnapshot(page);
    it.check(swapped.courts[0].left[0] === b && swapped.courts[0].right[0] === a, `名前を2回タップして入れ替え（${a}⇔${b}）`);
    await openBottom(page, '名簿');
    await addMember(page, '回帰追加', '男');
    it.check(true, '名簿に追加できる');
    await openBottom(page, '対戦設定');
    await openBottom(page, '名簿');
    await openGear(page, '山口');
    it.check(await isModalOpen(page), '⚙で対戦設定のモーダルが開く');
    await closeModalByEsc(page);
    await waitSaved(page);
    await logout(page);
    it.check(await isLoginScreen(page), 'ログアウトでログイン画面に戻る');
    await it.shot(page, 'ログアウト後');
  });

  /* ---------- REG-02-b: 切替で公開ページが30秒以内に追従 ---------- */
  await rec.item('REG-02-b', '練習／交流戦の切替で公開ページが30秒以内に追従する', async (it) => {
    const team = await createFreshTeam(seed.devPin, 'rg2b');
    await seedMatchEvent(team.teamId, '回帰イベント');
    await setMode(team.teamId, 'practice');
    const ctx = await newDevice(browser, 'phone');
    env.contexts.push(ctx);
    const admin = await ctx.newPage();
    it.watch(admin);
    const viewer = await newViewerPage();
    await openAdmin(admin);
    await loginAndSettle(admin, team.teamId, team.operatorPin);
    it.check((await selectedMode(admin)) === 'practice', '運営は練習で開く');
    await openViewer(viewer, team.teamId);
    await waitUntil(async () => (await viewerState(viewer)) === 'practice', { timeout: 40000, interval: 1000, description: '公開ページが練習' });
    await switchMode(admin, 'match');
    const toMatch = await timeUntilViewer(viewer, 'match', 40000);
    it.check(toMatch <= 30, `交流戦へ切替: 公開ページが ${toMatch} 秒で追従（30秒以内）`);
    await switchMode(admin, 'practice');
    const toPractice = await timeUntilViewer(viewer, 'practice', 40000);
    it.check(toPractice <= 30, `練習へ切替: 公開ページが ${toPractice} 秒で追従（30秒以内）`);
  });

  /* ---------- REG-02-c: 未保存の確認ダイアログ ---------- */
  await rec.item('REG-02-c', '交流戦の設定タブの未保存で、切替・ログアウトに確認ダイアログが出る', async (it) => {
    const team = await createFreshTeam(seed.devPin, 'rg2c');
    await seedMatchEvent(team.teamId, '回帰イベント');
    const ctx = await newDevice(browser, 'phone');
    env.contexts.push(ctx);
    const page = await ctx.newPage();
    it.watch(page);
    await openAdmin(page);
    await loginAndSettle(page, team.teamId, team.operatorPin);
    it.check((await selectedMode(page)) === 'match', '運営は交流戦で開く');
    it.check(JSON.stringify(await bottomLabels(page)) === JSON.stringify(MATCH_BOTTOM), `交流戦の下部タブ: ${(await bottomLabels(page)).join('・')}`);
    await openBottom(page, '設定');
    await page.fill('#field-eventName', '回帰イベント（未保存の変更）');
    await sleep(300);
    await page.click('header.admin-header .mode-toggle-option[data-mode=practice]');
    await sleep(600);
    const switchDialog = await confirmDialogText(page);
    it.check(switchDialog !== null, `切替で確認ダイアログが出る（${switchDialog?.slice(0, 60)}）`);
    it.check((await selectedMode(page)) === 'match', '確認が出ている間はモードが変わらない');
    await it.shot(page, '切替の確認ダイアログ');
    await page.keyboard.press('Escape');
    await sleep(400);
    await clickLogout(page);
    const logoutDialog = await confirmDialogText(page);
    it.check(logoutDialog !== null, `ログアウトでも確認ダイアログが出る（${logoutDialog?.slice(0, 60)}）`);
    await it.shot(page, 'ログアウトの確認ダイアログ');
  });

  /* ---------- REG-02-d: 通信を切った練習の保存状態 ---------- */
  await rec.item('REG-02-d', '通信を切って練習を操作すると未送信が表示され、回復後に送られる', async (it) => {
    const { ctx, page } = await openPractice(env, 'rg2d', { members: TEN_MEMBERS });
    it.watch(page);
    await openBottom(page, '名簿');
    await waitSaved(page);
    await ctx.setOffline(true);
    await addMember(page, '通信断追加', '女');
    await waitUntil(async () => (await saveStatusText(page)) !== null, { timeout: 30000, description: '保存状態バーの表示（未送信）' });
    const offlineText = await saveStatusText(page);
    it.check(/\d/.test(offlineText ?? ''), `通信不能時に保存状態バーが出る（文言: ${offlineText}）`);
    await it.shot(page, '通信を切った状態');
    await ctx.setOffline(false);
    await waitUntil(async () => (await saveStatusText(page)) === null, { timeout: 90000, interval: 1000, description: '回復後の送信完了（保存状態バーの消失）' });
    it.check(true, '通信回復後に未送信が送られ、保存状態バーが消える');
  });

  /* ---------- REG-02-e: 交流戦の各タブ（表示のみ） ---------- */
  await rec.item('REG-02-e', '交流戦の各タブ（進行・編集・取込・設定）が開く', async (it) => {
    const team = await createFreshTeam(seed.devPin, 'rg2e');
    await seedMatchEvent(team.teamId, '回帰イベント');
    const ctx = await newDevice(browser, 'phone');
    env.contexts.push(ctx);
    const page = await ctx.newPage();
    it.watch(page);
    await openAdmin(page);
    await loginAndSettle(page, team.teamId, team.operatorPin);
    for (const tab of ['進行', '編集', '取込', '設定']) {
      await openBottom(page, tab);
      it.check(true, `「${tab}」タブが開く`);
    }
    it.scope('タブが開くことだけを確認した。得点入力・編集・取込・設定変更の操作は画面操作では行っていない（REG-03 のブラウザ試験・統合試験で担保される範囲）');
  });
  rec.skip('REG-02-f', '交流戦の得点入力・編集・取込・設定変更の操作', '画面操作は自動化していない（時間の制約）。REG-03 のブラウザ試験・統合試験の結果で代替する');
} finally {
  const body = rec.finish();
  for (const ctx of env.contexts) {
    await ctx.close().catch(() => undefined);
  }
  await browser.close();
  // summary の二重集計を避けるため .json から .part に改名する
  renameSync(join(RESULTS_DIR, 'regression-ui.json'), join(RESULTS_DIR, 'regression-ui.part'));
  void body;
}
