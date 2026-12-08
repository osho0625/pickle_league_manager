// 動作確認試験書 test-admin-top-tabs-test-plan.md（ATT-01〜13・ATT-A1）の証跡取得。専用チーム（B 相当は交流戦選択済み＋試合表つき、A 相当は初回）を作って画面操作する。
import { createRecorder, launchBrowser, newDevice, sleep, waitUntil } from './lib/harness.mjs';
import { createFreshTeam, readSeedFromEnv } from './lib/seed.mjs';
import { readMode, seedMatchEvent } from './lib/db.mjs';
import { expectCliPass, vitestBrowser } from './lib/cli-checks.mjs';
import {
  MATCH_BOTTOM, PRACTICE_BOTTOM, UNSYNCED_NOTICE, NO_EVENT_ADMIN,
  bodyText, bottomLabels, bottomMemory, clickTop, dialogText, hasModeSelectScreen, headerText, isAdminScreen, isLoginScreen,
  loginAndSettle, logout, mainText, noticeText, openAdmin, openBottom, openViewer, reloadAdmin, selectedBottom, selectedTopMode, settle, switchTop, topTabs,
  holdViewer, viewerHasModeSwitch, waitViewer,
} from './lib/admin-ui.mjs';

const seed = readSeedFromEnv();
const rec = createRecorder('test-admin-top-tabs-test-plan');
const browser = await launchBrowser();
const contexts = [];
async function device(kind) {
  const ctx = await newDevice(browser, kind);
  contexts.push(ctx);
  return { ctx, page: await ctx.newPage() };
}
/** ログイン画面なら開いてログインし、運営画面なら何もしない。 */
async function ensureAdmin(page, team) {
  if (await isAdminScreen(page)) {
    return;
  }
  if (!(await isLoginScreen(page))) {
    await openAdmin(page);
  }
  if (await isLoginScreen(page)) {
    await loginAndSettle(page, team.teamId, team.operatorPin);
  }
}
/** 上部タブが「練習」「交流戦」の2つで、selected 側だけ「✓ 」が付き、幅がほぼ同じで高さが十分であることを確かめる。 */
async function checkTopTabs(it, page, selectedMode, where) {
  const tabs = await topTabs(page);
  it.check(tabs.length === 2 && tabs[0].text.replace(/^✓\s*/, '') === '練習' && tabs[1].text.replace(/^✓\s*/, '') === '交流戦', `${where}: 上部に「練習」「交流戦」の2つのタブがある`);
  const on = tabs.find((tab) => tab.selected);
  const off = tabs.find((tab) => !tab.selected);
  it.check(on?.mode === selectedMode && on.mark === '✓ ', `${where}: 選択中は ${selectedMode === 'practice' ? '練習' : '交流戦'} で、文字の前に「✓」と半角スペース1つが付く（CSS ::before の content）`);
  it.check(off !== undefined && off.mark === '', `${where}: もう一方には「✓」がない`);
  it.check(Math.abs(tabs[0].width - tabs[1].width) <= 4 && tabs.every((tab) => tab.height >= 44), `${where}: 2つのタブの幅がほぼ同じ（${Math.round(tabs[0].width)}と${Math.round(tabs[1].width)}）で高さ ${Math.round(tabs[0].height)}px`);
  it.check(on.background !== off.background, `${where}: 選択中は背景色が反転している（色以外の手がかり「✓」とあわせて見分けられる）`);
}

const teamB = await createFreshTeam(seed.devPin, 'tb');
await seedMatchEvent(teamB.teamId, '証跡大会');
const teamA = await createFreshTeam(seed.devPin, 'ta');
const teamK = await createFreshTeam(seed.devPin, 'tk');
await seedMatchEvent(teamK.teamId, '移行済み大会');

try {
  const adm = await device('phone');
  const viewer = await device('pc');
  await openViewer(viewer.page, teamB.teamId);
  await waitViewer(viewer.page, 'match', 40000).catch(() => undefined);

  await rec.item('ATT-01', 'ログイン後のすべての画面の上部に「練習」「交流戦」のタブがある', async (it) => {
    it.watch(adm.page);
    await openAdmin(adm.page);
    await ensureAdmin(adm.page, teamB);
    await settle(adm.page);
    await checkTopTabs(it, adm.page, 'match', '開いた直後（交流戦）');
    await switchTop(adm.page, 'practice');
    for (const label of PRACTICE_BOTTOM) {
      await openBottom(adm.page, label);
      await checkTopTabs(it, adm.page, 'practice', `練習・${label}`);
    }
    await it.shot(adm.page, '練習の下部画面（成績）で上部に2つのタブがある');
    await switchTop(adm.page, 'match');
    for (const label of MATCH_BOTTOM) {
      await openBottom(adm.page, label);
      await checkTopTabs(it, adm.page, 'match', `交流戦・${label}`);
    }
    await adm.page.click('a.event-button');
    await adm.page.waitForSelector('h1:has-text("イベント管理")', { timeout: 15000 });
    await checkTopTabs(it, adm.page, 'match', 'イベント管理');
    await it.shot(adm.page, 'イベント管理の画面にも上部タブがある');
    await logout(adm.page);
    it.check((await topTabs(adm.page)).length === 0, 'ログアウト後のログイン画面には上部タブがない');
    await it.shot(adm.page, 'ログイン画面（上部タブなし）');
  });

  await rec.item('ATT-02', 'モード選択画面とヘッダーの「モード切替」がない', async (it) => {
    it.watch(adm.page);
    await ensureAdmin(adm.page, teamB);
    await settle(adm.page);
    for (const mode of ['practice', 'match']) {
      await switchTop(adm.page, mode);
      const header = await headerText(adm.page);
      it.check(!header.includes('モード切替'), `${mode === 'practice' ? '練習' : '交流戦'}: ヘッダー（${header}）に「モード切替」がない`);
      it.check(!(await hasModeSelectScreen(adm.page)), `${mode === 'practice' ? '練習' : '交流戦'}: モード選択の画面（「モードを選んでください」・選択ボタン）が出ていない`);
    }
    await switchTop(adm.page, 'practice');
    await openBottom(adm.page, '名簿');
    await adm.page.goto(adm.page.url().split('#')[0] + '#/mode');
    await adm.page.reload();
    await adm.page.waitForSelector('header.admin-header', { timeout: 20000 });
    await settle(adm.page);
    it.check(!(await hasModeSelectScreen(adm.page)), '練習で #/mode を開いてもモード選択の画面は出ない');
    it.check((await selectedTopMode(adm.page)) === 'practice' && (await selectedBottom(adm.page)) === '名簿', `練習で #/mode を開くと、直前の下部画面「名簿」が表示される（選択中: ${await selectedBottom(adm.page)}）`);
    await it.shot(adm.page, '練習で #/mode を開いた結果');
    await switchTop(adm.page, 'match');
    await openBottom(adm.page, '編集');
    await adm.page.goto(adm.page.url().split('#')[0] + '#/mode');
    await adm.page.reload();
    await adm.page.waitForSelector('header.admin-header', { timeout: 20000 });
    await settle(adm.page);
    it.check(!(await hasModeSelectScreen(adm.page)), '交流戦で #/mode を開いてもモード選択の画面は出ない');
    it.check((await selectedTopMode(adm.page)) === 'match' && (await selectedBottom(adm.page)) === '編集', `交流戦で #/mode を開くと、記憶した「編集」が表示される（選択中: ${await selectedBottom(adm.page)}）`);
    await it.shot(adm.page, '交流戦で #/mode を開いた結果');
  });

  await rec.item('ATT-03', '上部タブで画面が切り替わり、イベント管理の入口は交流戦タブのときだけ出る。未保存の変更の確認が出る', async (it) => {
    it.watch(adm.page);
    await ensureAdmin(adm.page, teamB);
    await switchTop(adm.page, 'practice');
    const entry = () => adm.page.locator('a.event-button').count();
    it.check(JSON.stringify(await bottomLabels(adm.page)) === JSON.stringify(PRACTICE_BOTTOM), '練習: 練習の画面（下部に 試合・名簿・対戦設定・成績）だけが表示される');
    it.check((await entry()) === 0 && !(await bodyText(adm.page)).includes('イベント管理へ'), '練習: ヘッダーにイベント名ボタンも「イベント管理へ」のリンクもない');
    await it.shot(adm.page, '練習タブ');
    await switchTop(adm.page, 'match');
    it.check(JSON.stringify(await bottomLabels(adm.page)) === JSON.stringify(MATCH_BOTTOM), '交流戦: 交流戦の画面（下部に 進行・編集・取込・設定・共有）だけが表示される');
    const entryText = (await adm.page.locator('a.event-button').first().textContent()) ?? '';
    it.check((await entry()) === 1 && entryText.trim() === '証跡大会 ▼', `交流戦: ヘッダーに「〈イベント名〉 ▼」のボタン（${entryText.trim()}）が出る`);
    it.check(!(await isLoginScreen(adm.page)) && !(await hasModeSelectScreen(adm.page)), 'どちらの切り替えでもログイン画面・モード選択画面を挟まない');
    await it.shot(adm.page, '交流戦タブ（イベント名ボタンあり）');
    await switchTop(adm.page, 'practice');
    await switchTop(adm.page, 'match');
    await openBottom(adm.page, '設定');
    await adm.page.fill('#field-eventName', '証跡大会（書き換え）');
    await clickTop(adm.page, 'practice');
    await adm.page.locator('dialog[open]').waitFor({ timeout: 10000 });
    const dialog = (await dialogText(adm.page)) ?? '';
    it.check(dialog.includes('保存していない変更があります') && dialog.includes('移動すると、入力した内容は破棄されます'), `未保存の変更があるとき確認ダイアログが出る（${dialog}）`);
    await it.shot(adm.page, '未保存の変更の確認ダイアログ');
    await adm.page.getByRole('button', { name: 'とどまる' }).click();
    await sleep(500);
    it.check((await selectedTopMode(adm.page)) === 'match' && (await selectedBottom(adm.page)) === '設定', '「とどまる」で交流戦タブ・設定画面のまま変わらない');
    await clickTop(adm.page, 'practice');
    await adm.page.locator('dialog[open]').waitFor({ timeout: 10000 });
    await adm.page.getByRole('button', { name: '破棄して移動' }).click();
    await waitUntil(async () => (await selectedTopMode(adm.page)) === 'practice', { timeout: 15000, description: '練習タブへの切り替え' });
    it.check((await bottomLabels(adm.page)).join() === PRACTICE_BOTTOM.join(), '「破棄して移動」で練習の画面に切り替わる');
    await it.shot(adm.page, '破棄して練習タブに切り替わった');
  });

  await rec.item('ATT-04', '上部タブを押すと公開ページの表示が練習／交流戦に切り替わる', async (it) => {
    it.watch(adm.page);
    it.watch(viewer.page);
    await ensureAdmin(adm.page, teamB);
    await switchTop(adm.page, 'match');
    await waitViewer(viewer.page, 'match');
    await switchTop(adm.page, 'practice');
    await waitViewer(viewer.page, 'practice');
    it.check((await viewer.page.locator('header.viewer-header').count()) === 0, '運営が練習: 公開ページに練習の表示（今日の試合・通算成績の切替）だけが出る（交流戦の表示は出ない）');
    it.check(!(await viewerHasModeSwitch(viewer.page)), '練習の公開ページに「練習」「交流戦」を切り替える部品がない');
    await it.shot(viewer.page, '公開ページ（練習）');
    await switchTop(adm.page, 'match');
    await waitViewer(viewer.page, 'match');
    it.check((await viewer.page.locator('nav.practice-toggles').count()) === 0, '運営が交流戦: 公開ページに交流戦の表示だけが出る（練習の表示は出ない）');
    it.check(!(await viewerHasModeSwitch(viewer.page)), '交流戦の公開ページに「練習」「交流戦」を切り替える部品がない');
    await it.shot(viewer.page, '公開ページ（交流戦）');
  });

  await rec.item('ATT-05', '下部の画面を切り替えても公開ページの表示は変わらない', async (it) => {
    it.watch(adm.page);
    it.watch(viewer.page);
    it.scope('公開ページの自動更新は30秒ごと。下部の4画面を押すたびに数秒ずつ確認し、全部押し終えたあとに35秒間変わらないことを続けて確認した');
    await ensureAdmin(adm.page, teamB);
    await switchTop(adm.page, 'practice');
    await waitViewer(viewer.page, 'practice');
    for (const label of ['名簿', '対戦設定', '成績', '試合']) {
      await openBottom(adm.page, label);
      await holdViewer(viewer.page, 'practice', 4000);
    }
    await holdViewer(viewer.page, 'practice', 35000);
    it.check(true, '練習の下部（名簿・対戦設定・成績・試合）を切り替えても公開ページは練習のまま');
    await it.shot(viewer.page, '公開ページ（練習のまま）');
    await switchTop(adm.page, 'match');
    await waitViewer(viewer.page, 'match');
    for (const label of ['編集', '設定', '共有', '進行']) {
      await openBottom(adm.page, label);
      await holdViewer(viewer.page, 'match', 4000);
    }
    await holdViewer(viewer.page, 'match', 35000);
    it.check(true, '交流戦の下部（編集・設定・共有・進行）を切り替えても公開ページは交流戦のまま');
    await it.shot(viewer.page, '公開ページ（交流戦のまま）');
  });

  await rec.item('ATT-06', 'タブごとに最後に開いた下部の画面が覚えられ、互いに影響しない', async (it) => {
    it.watch(adm.page);
    await ensureAdmin(adm.page, teamB);
    const expectScreen = async (mode, label, text) => {
      await switchTop(adm.page, mode);
      it.check((await selectedBottom(adm.page)) === label, `${text}: ${mode === 'practice' ? '練習' : '交流戦'}の「${label}」が表示される（実際: ${await selectedBottom(adm.page)}）`);
    };
    await switchTop(adm.page, 'practice');
    await openBottom(adm.page, '名簿');
    await switchTop(adm.page, 'match');
    await openBottom(adm.page, '編集');
    await expectScreen('practice', '名簿', '手順3');
    await expectScreen('match', '編集', '手順4');
    await openBottom(adm.page, '共有');
    await expectScreen('practice', '名簿', '手順5（交流戦で共有を開いても練習の記憶は変わらない）');
    await openBottom(adm.page, '成績');
    await expectScreen('match', '共有', '手順6（練習で成績を開いても交流戦の記憶は変わらない）');
    await expectScreen('practice', '成績', '手順7');
    await it.shot(adm.page, '練習の成績に戻った');
  });

  await rec.item('ATT-07', '再読み込みしても最後のタブと下部の画面から始まり、公開ページも連動する', async (it) => {
    it.watch(adm.page);
    it.watch(viewer.page);
    await ensureAdmin(adm.page, teamB);
    await switchTop(adm.page, 'match');
    await openBottom(adm.page, '共有');
    await sleep(1500);
    await reloadAdmin(adm.page);
    it.check(!(await hasModeSelectScreen(adm.page)), '再読み込みの直後にモード選択画面が出ない');
    await settle(adm.page);
    const tabs = await topTabs(adm.page);
    it.check((await selectedTopMode(adm.page)) === 'match' && tabs.find((t) => t.selected)?.mark === '✓ ' && (await selectedBottom(adm.page)) === '共有', '再読み込み後: 「✓ 交流戦」が選択され、下部「共有」が表示される');
    it.check(!(await hasModeSelectScreen(adm.page)), '落ち着いたあともモード選択画面が出ない');
    await waitViewer(viewer.page, 'match');
    it.check(true, '公開ページは交流戦の表示になっている');
    await it.shot(adm.page, '再読み込み後（交流戦・共有）');
    await switchTop(adm.page, 'practice');
    await openBottom(adm.page, '名簿');
    await sleep(1500);
    await reloadAdmin(adm.page);
    await settle(adm.page);
    it.check((await selectedTopMode(adm.page)) === 'practice' && (await selectedBottom(adm.page)) === '名簿', '再読み込み後: 練習タブが選択され、下部「名簿」が表示される');
    await waitViewer(viewer.page, 'practice');
    it.check(true, '公開ページは練習の表示になっている');
    await it.shot(adm.page, '再読み込み後（練習・名簿）');
  });

  await rec.item('ATT-08', 'ログアウトして再ログインしても最後のタブと下部の画面から始まる', async (it) => {
    it.watch(adm.page);
    it.watch(viewer.page);
    await ensureAdmin(adm.page, teamB);
    await switchTop(adm.page, 'practice');
    await openBottom(adm.page, '名簿');
    await sleep(1500);
    await logout(adm.page);
    await loginAndSettle(adm.page, teamB.teamId, teamB.operatorPin);
    it.check(!(await hasModeSelectScreen(adm.page)), '再ログイン後にモード選択画面が出ない');
    it.check((await selectedTopMode(adm.page)) === 'practice' && (await selectedBottom(adm.page)) === '名簿', '再ログインで「練習」タブの「名簿」が開く');
    await waitViewer(viewer.page, 'practice');
    await it.shot(adm.page, '再ログイン後（練習・名簿）');
    await switchTop(adm.page, 'match');
    await openBottom(adm.page, '編集');
    await sleep(1500);
    await logout(adm.page);
    await loginAndSettle(adm.page, teamB.teamId, teamB.operatorPin);
    it.check((await selectedTopMode(adm.page)) === 'match' && (await selectedBottom(adm.page)) === '編集', '再ログインで「交流戦」タブの「編集」が開く');
    await waitViewer(viewer.page, 'match');
    await it.shot(adm.page, '再ログイン後（交流戦・編集）');
  });

  await rec.item('ATT-09', '記憶がないときは、練習は「試合」、交流戦は「進行」から始まる', async (it) => {
    const fresh = await device('phone');
    it.watch(fresh.page);
    await openAdmin(fresh.page);
    await loginAndSettle(fresh.page, teamB.teamId, teamB.operatorPin);
    it.observe(`新しい端末（保存領域が空）でログインした。ログイン直後の下部画面の記憶: ${JSON.stringify(await bottomMemory(fresh.page))}`);
    const serverMode = await readMode(teamB.teamId);
    it.check((await selectedTopMode(fresh.page)) === serverMode, `ログイン直後はサーバーの最後のタブ（${serverMode}）が選択される`);
    if (serverMode === 'match') {
      it.check((await selectedBottom(fresh.page)) === '進行', '交流戦タブのとき下部「進行」が開く');
      await switchTop(fresh.page, 'practice');
      it.check((await selectedBottom(fresh.page)) === '試合', '練習タブを押すと下部「試合」が開く');
      await switchTop(fresh.page, 'match');
      it.check((await selectedBottom(fresh.page)) === '進行', '交流戦に戻すと「進行」');
    } else {
      it.check((await selectedBottom(fresh.page)) === '試合', '練習タブのとき下部「試合」が開く');
      await switchTop(fresh.page, 'match');
      it.check((await selectedBottom(fresh.page)) === '進行', '交流戦タブを押すと下部「進行」が開く');
      await switchTop(fresh.page, 'practice');
      it.check((await selectedBottom(fresh.page)) === '試合', '練習に戻すと「試合」');
    }
    await it.shot(fresh.page, '記憶なしの端末の画面');
    await fresh.ctx.close();
  });

  await rec.item('ATT-10', '初めてログインするチームは「練習」タブで始まり、公開ページにも練習が出る', async (it) => {
    const av = await device('pc');
    const aa = await device('phone');
    it.watch(aa.page);
    it.watch(av.page);
    await openViewer(av.page, teamA.teamId);
    await waitViewer(av.page, 'unpublished', 30000);
    const body = await bodyText(av.page);
    it.check(body.includes('まだ公開されていません') && body.includes('公開されると自動で表示されます'), 'ログイン前の公開ページに「まだ公開されていません」「公開されると自動で表示されます」が出ている');
    await it.shot(av.page, 'ログイン前の公開ページ');
    await openAdmin(aa.page);
    await loginAndSettle(aa.page, teamA.teamId, teamA.operatorPin);
    it.check(!(await hasModeSelectScreen(aa.page)), '初回ログインでモード選択画面を経由しない');
    const tabs = await topTabs(aa.page);
    it.check((await selectedTopMode(aa.page)) === 'practice' && tabs.find((t) => t.selected)?.mark === '✓ ' && (await selectedBottom(aa.page)) === '試合', '「✓ 練習」が選択され、下部「試合」が開く');
    await it.shot(aa.page, '初回ログイン直後');
    await waitViewer(av.page, 'practice');
    it.check((await readMode(teamA.teamId)) === 'practice', '公開ページの表示が練習の内容に切り替わる（サーバーのモードは practice）');
    await it.shot(av.page, '公開ページ（練習）');
    await switchTop(aa.page, 'match');
    it.check((await mainText(aa.page)).includes(NO_EVENT_ADMIN), `交流戦タブ: 運営ページの本文が「${NO_EVENT_ADMIN}」の案内になる`);
    await waitViewer(av.page, 'noevent');
    const after = await bodyText(av.page);
    it.check(after.includes('現在表示できる交流戦がありません') && after.includes('運営が交流戦を選択すると表示されます') && !after.includes('まだ公開されていません'), '公開ページが「現在表示できる交流戦がありません」「運営が交流戦を選択すると表示されます」になる（練習の表示は出ない）');
    await it.shot(av.page, '公開ページ（交流戦なし）');
    await sleep(1500);
    await logout(aa.page);
    await loginAndSettle(aa.page, teamA.teamId, teamA.operatorPin);
    it.check((await selectedTopMode(aa.page)) === 'match', '再ログイン: 初回の扱いにならず、最後に使った「交流戦」タブで開く');
    await it.shot(aa.page, '再ログイン後');
  });

  await rec.item('ATT-11', 'すでに「交流戦」を選んであるチームは交流戦タブで始まる', async (it) => {
    const kv = await device('pc');
    const kd = await device('phone');
    it.watch(kd.page);
    it.watch(kv.page);
    it.check((await readMode(teamK.teamId)) === 'match', '準備: 移行済みチーム相当（モード match・試合表つき）');
    await openViewer(kv.page, teamK.teamId);
    await waitViewer(kv.page, 'match', 40000);
    await openAdmin(kd.page);
    await loginAndSettle(kd.page, teamK.teamId, teamK.operatorPin);
    it.check(!(await hasModeSelectScreen(kd.page)), 'モード選択画面は出ない');
    const tabs = await topTabs(kd.page);
    it.check((await selectedTopMode(kd.page)) === 'match' && tabs.find((t) => t.selected)?.mark === '✓ ' && (await selectedBottom(kd.page)) === '進行', '「✓ 交流戦」が選択され、下部「進行」が開く');
    await it.shot(kd.page, '移行済みチームのログイン直後');
    await holdViewer(kv.page, 'match', 35000);
    it.check((await readMode(teamK.teamId)) === 'match', '公開ページは交流戦のまま（練習・「まだ公開されていません」にならない）。サーバーのモードも match のまま');
    await it.shot(kv.page, '公開ページ（交流戦のまま）');
  });

  await rec.item('ATT-12', '通信できないときもタブは切り替わり、通信が戻ると公開ページへ反映される', async (it) => {
    it.watch(adm.page);
    it.watch(viewer.page);
    await ensureAdmin(adm.page, teamB);
    await switchTop(adm.page, 'match');
    await waitViewer(viewer.page, 'match');
    const adminContext = adm.ctx;
    await adminContext.setOffline(true);
    await clickTop(adm.page, 'practice');
    await waitUntil(async () => (await selectedTopMode(adm.page)) === 'practice', { timeout: 8000, description: 'オフラインでの練習タブへの切り替え' });
    it.check((await bottomLabels(adm.page)).join() === PRACTICE_BOTTOM.join(), '通信なしでも画面は練習に切り替わる（下部に 試合・名簿・対戦設定・成績）');
    await waitUntil(async () => (await noticeText(adm.page)) !== null, { timeout: 8000, description: '通知の表示' });
    const notice = await noticeText(adm.page);
    it.check(notice === UNSYNCED_NOTICE, `通知欄に「${UNSYNCED_NOTICE}」が出る（実際: ${notice}）`);
    await it.shot(adm.page, 'オフラインで練習へ切り替えた直後');
    await waitUntil(async () => (await noticeText(adm.page)) === null, { timeout: 12000, description: '通知が自動で消える' });
    it.check(true, '通知は数秒（約6秒）で消える');
    await clickTop(adm.page, 'match');
    await clickTop(adm.page, 'practice');
    it.check((await selectedTopMode(adm.page)) === 'practice', '手順3: オフラインでもタブは問題なく切り替わる');
    await holdViewer(viewer.page, 'match', 8000);
    it.check(true, '手順4: 公開ページは交流戦のまま（反映されていない）');
    await adminContext.setOffline(false);
    await waitViewer(viewer.page, 'practice', 90000);
    it.check(true, '通信が戻ったあと、公開ページが練習の表示に切り替わる');
    await it.shot(viewer.page, '通信回復後の公開ページ');
  });

  await rec.item('ATT-13', '下部画面の記憶は端末だけのもので、別の端末には引き継がれない', async (it) => {
    it.watch(adm.page);
    await ensureAdmin(adm.page, teamB);
    await switchTop(adm.page, 'match');
    await openBottom(adm.page, '編集');
    await switchTop(adm.page, 'practice');
    await openBottom(adm.page, '名簿');
    await sleep(2000);
    const server = await readMode(teamB.teamId);
    it.check(server === 'practice', `端末1の最後のタブは練習（サーバー: ${server}）`);
    const second = await device('phone');
    it.watch(second.page);
    await openAdmin(second.page);
    await loginAndSettle(second.page, teamB.teamId, teamB.operatorPin);
    it.check((await selectedTopMode(second.page)) === 'practice', '端末2: 開いたタブはサーバーが覚えている最後のタブ（練習）');
    it.check((await selectedBottom(second.page)) === '試合', `端末2: 下部の画面は端末1の記憶（名簿）ではなく最初の画面（試合）（実際: ${await selectedBottom(second.page)}）`);
    await it.shot(second.page, '端末2（練習）');
    await switchTop(second.page, 'match');
    it.check((await selectedBottom(second.page)) === '進行', `端末2: 交流戦も端末1の記憶（編集）ではなく最初の画面（進行）（実際: ${await selectedBottom(second.page)}）`);
    await it.shot(second.page, '端末2（交流戦）');
  });

  await rec.item('ATT-A1', '【自動検査】上部タブの部品の属性と大きさ（npm run test:browser の admin-layout）', async (it) => {
    await expectCliPass(it, 'npm run test:browser -- admin-layout', 'npm', vitestBrowser('admin-layout'), { timeoutMs: 600000 });
    const page = (await device('phone')).page;
    await openAdmin(page);
    await loginAndSettle(page, teamB.teamId, teamB.operatorPin);
    const attrs = await page.evaluate(() => ({
      list: document.querySelector('nav.top-tabs')?.getAttribute('role'),
      tabs: [...document.querySelectorAll('nav.top-tabs > [role=tab]')].map((el) => [el.getAttribute('aria-selected'), Math.round(el.getBoundingClientRect().height)]),
    }));
    it.check(attrs.list === 'tablist' && attrs.tabs.length === 2 && attrs.tabs.filter(([sel]) => sel === 'true').length === 1 && attrs.tabs.every(([, h]) => h >= 48), `実画面（390px）でも role=tablist の中の role=tab で、選択中が aria-selected=true、高さ 48px 以上（${JSON.stringify(attrs.tabs)}）`);
  });
} finally {
  rec.finish();
  for (const ctx of contexts) {
    await ctx.close().catch(() => undefined);
  }
  await browser.close();
}
