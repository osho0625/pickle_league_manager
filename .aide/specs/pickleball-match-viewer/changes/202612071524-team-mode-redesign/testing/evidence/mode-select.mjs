// 動作確認試験: test-mode-select-test-plan.md（MS-01〜MS-10）。ローカル Supabase + vite preview に対する実動作確認。
// 実行: run-all.mjs から（環境変数 EV_* と BASE_URL が必要）。PIN は画面の入力欄へ渡すだけで、記録・ログに出さない。
import { createRecorder, launchBrowser, newDevice, sleep, viewerUrl } from './lib/harness.mjs';
import { MODE_HEADING, isLoginScreen, isModeSelect, login, openAdmin, reloadAdmin, writeOp } from './lib/admin-ui.mjs';
import { createFreshTeam, getMode, readSeedFromEnv } from './lib/seed.mjs';
import {
  TITLE_UNPUBLISHED, createCurrentEvent, gotoHash, openViewer, prepareTeam, reopenDevice, viewerControlTexts, viewerState,
  waitViewer,
} from './lib/viewer-team-url-ui.mjs';
const PLAN_ID = 'test-mode-select-test-plan';
const REFLECT_LIMIT_MS = 30000;
const seed = readSeedFromEnv();
const rec = createRecorder(PLAN_ID);
const browser = await launchBrowser();
const contexts = [];
const MATCH_TABS = [['progress', '進行'], ['edit', '編集'], ['import', '取込'], ['settings', '設定'], ['share', '共有']];
const PRACTICE_TABS = [['roster', '名簿'], ['play', '試合'], ['settings', '対戦設定'], ['standings', '成績']];
/** 端末（独立した保存領域）と最初のタブを開く。 */
async function device(kind = 'phone') {
  const context = await newDevice(browser, kind);
  contexts.push(context);
  return { context, page: await context.newPage() };
}
/** 運営ページを開いてログインする。 */
async function adminLogin(page, team) {
  await openAdmin(page);
  const result = await login(page, team.teamId, team.operatorPin);
  if (!result.ok) {
    throw new Error('運営ログインに失敗しました');
  }
}
const isMatchScreen = async (page) => (await page.locator('nav.tabbar').count()) > 0;
const isPracticeScreen = async (page) => (await page.locator('#practice-tab-roster').count()) > 0;
/** モードを選び、そのモードの画面が出るまで待つ。 */
async function selectMode(it, page, mode) {
  it.check((await writeOp(page, mode)) === 'accepted', `「${mode === 'practice' ? '練習' : '交流戦'}」を選んで保存された`);
  await page.waitForSelector(mode === 'practice' ? '#practice-tab-roster' : 'nav.tabbar', { timeout: 20000 });
}
const tabTexts = (page, selector) => page.locator(selector).allInnerTexts().then((list) => list.map((t) => t.replace(/\s+/g, '').replace(/^[^\p{L}]+/u, '')));
/** 公開ページが指定の状態になるまで待ち、30秒以内かを確認する。 */
async function expectReflected(it, viewerPage, kind, text) {
  const state = await waitViewer(viewerPage, [kind], 40000);
  it.check(state.elapsedMs <= REFLECT_LIMIT_MS, `${text}（切替から ${Math.round(state.elapsedMs / 1000)} 秒で反映。再読み込みなし）`);
  return state;
}

await rec.item('MS-01', 'ログイン直後にモード選択画面が出る', async (it) => {
  const team = await createFreshTeam(seed.devPin, 'ms01');
  const { page } = await device('phone');
  it.watch(page);
  await adminLogin(page, team);
  it.check(await isModeSelect(page), 'ログイン直後にモード選択画面が表示される');
  it.check((await page.locator('h1').innerText()).includes(MODE_HEADING), `見出し「${MODE_HEADING}」`);
  const buttons = (await page.locator('button[data-action=select-mode]').allInnerTexts()).join('|');
  it.check((await page.locator('button[data-action=select-mode]').count()) === 2 && buttons.includes('練習') && buttons.includes('交流戦'), `「練習」「交流戦」の2ボタン（${buttons.replace(/\n/g, '')}）`);
  await it.shot(page, 'ログイン直後');
});
await rec.item('MS-02', '「交流戦」を選ぶと交流戦の機能だけが使える', async (it) => {
  const team = await createFreshTeam(seed.devPin, 'ms02');
  const { page } = await device('pc');
  it.watch(page);
  await adminLogin(page, team);
  await selectMode(it, page, 'match');
  await createCurrentEvent(page, '証跡イベント ms02');
  const labels = await tabTexts(page, 'nav.tabbar a[role=tab]');
  it.check(labels.join(',') === MATCH_TABS.map(([, text]) => text).join(','), `下部タブ「${labels.join('」「')}」`);
  for (const [route, text] of MATCH_TABS) {
    await page.click(`nav.tabbar a[href="#/${route}"]`);
    await page.waitForSelector(`nav.tabbar a[href="#/${route}"][aria-selected=true]`, { timeout: 10000 });
    await sleep(300);
    it.check((await page.locator('main.admin-main').count()) === 1 && (await page.locator('#practice-tab-roster').count()) === 0, `「${text}」タブの画面が開く（練習の画面は出ない）`);
    await it.shot(page, `${text}タブ`);
  }
  await page.click('a.event-button');
  await page.waitForSelector('button[data-action=new-event]', { timeout: 10000 });
  it.check((await page.locator('h1').innerText()).includes('イベント管理'), 'ヘッダーのイベント名ボタンからイベント管理が開く');
  it.check((await page.locator('[id^=practice-tab-], button[data-action=practice-view]').count()) === 0, '練習の画面（名簿・参加/不参加・対戦設定・試合・結果）はどこにもない');
  await it.shot(page, 'イベント管理');
});
await rec.item('MS-03', '「練習」を選ぶと練習の機能だけが使える', async (it) => {
  const team = await createFreshTeam(seed.devPin, 'ms03');
  const { page } = await device('pc');
  it.watch(page);
  await adminLogin(page, team);
  await selectMode(it, page, 'practice');
  const labels = await tabTexts(page, '.practice-tabs [role=tab]');
  it.check(labels.join(',') === PRACTICE_TABS.map(([, text]) => text).join(','), `練習のタブ「${labels.join('」「')}」`);
  it.check(!labels.some((label) => label.includes('練習会')), '「練習会」タブはない');
  for (const [view, text] of PRACTICE_TABS) {
    await page.click(`#practice-tab-${view}`);
    await page.waitForSelector(`#practice-tab-${view}[aria-selected=true]`, { timeout: 10000 });
    await it.shot(page, `${text}タブ`);
  }
  it.check((await page.locator('nav.tabbar').count()) === 0, '交流戦の下部タブ（進行・編集・取込・設定・共有）は表示されない');
  const eventButton = await page.locator('a.event-button').count();
  it.check(eventButton === 0, `ヘッダーのイベント名ボタン（イベント管理への入口）は表示されない（実際の件数: ${eventButton}）`);
});
await rec.item('MS-04', 'どの画面からでも再ログインなしでもう一方へ切り替えられる', async (it) => {
  const team = await createFreshTeam(seed.devPin, 'ms04');
  const { page } = await device('pc');
  it.watch(page);
  await adminLogin(page, team);
  await selectMode(it, page, 'match');
  await createCurrentEvent(page, '証跡イベント ms04');
  /** 今の画面のモード切替ボタンを押し、ログイン画面を経由せずにモード選択画面が出ることを確認して、指定のモードを選ぶ。 */
  async function switchVia(where, mode) {
    const link = page.locator('header.admin-header a[href="#/mode"]');
    it.check((await link.count()) === 1 && (await link.innerText()).includes('モード切替'), `${where}にモード切替ボタンがある`);
    await link.click();
    await page.waitForSelector('main.mode-select', { timeout: 10000 });
    it.check(!(await isLoginScreen(page)), `${where}: ログイン画面を経由せずモード選択に移る`);
    await selectMode(it, page, mode);
  }
  for (const [route, text] of MATCH_TABS) {
    await gotoHash(page, `#/${route}`);
    await page.waitForSelector(`nav.tabbar a[href="#/${route}"][aria-selected=true]`, { timeout: 10000 });
    await switchVia(`交流戦の「${text}」`, 'practice');
    it.check(await isPracticeScreen(page), '練習の画面に切り替わった');
    await switchVia('練習の画面', 'match');
    it.check(await isMatchScreen(page), '交流戦の画面に戻った');
  }
  for (const [view, text] of PRACTICE_TABS) {
    await switchVia('交流戦の画面', 'practice');
    await page.click(`#practice-tab-${view}`);
    await page.waitForSelector(`#practice-tab-${view}[aria-selected=true]`, { timeout: 10000 });
    await switchVia(`練習の「${text}」`, 'match');
    it.check(await isMatchScreen(page), '交流戦の画面に切り替わった');
  }
  await it.shot(page, '最後の状態');
});
await rec.item('MS-05', '開き直すと前回選んだモードの画面で開く', async (it) => {
  const team = await createFreshTeam(seed.devPin, 'ms05');
  let { context, page } = await device('phone');
  it.watch(page);
  await adminLogin(page, team);
  await createCurrentEventSafely(page);
  for (const mode of ['practice', 'match']) {
    await selectMode(it, page, mode);
    const expected = mode === 'practice' ? isPracticeScreen : isMatchScreen;
    await reloadAdmin(page);
    await page.waitForSelector(mode === 'practice' ? '#practice-tab-roster' : 'nav.tabbar', { timeout: 20000 });
    it.check((await expected(page)) && !(await isModeSelect(page)), `再読み込み後は${mode === 'practice' ? '練習' : '交流戦'}の画面（モード選択画面は出ない）`);
    context = await reopenDevice(browser, context, 'phone');
    contexts.push(context);
    page = await context.newPage();
    it.watch(page);
    await openAdmin(page);
    await page.waitForSelector(mode === 'practice' ? '#practice-tab-roster' : 'nav.tabbar', { timeout: 20000 });
    it.check((await expected(page)) && !(await isModeSelect(page)), `開き直し後も${mode === 'practice' ? '練習' : '交流戦'}の画面（モード選択画面は出ない）`);
    await it.shot(page, `${mode === 'practice' ? '練習' : '交流戦'}の開き直し後`);
  }
  it.scope('スマホ幅のブラウザ上で実施。ブラウザを閉じて開き直す操作は、保存領域だけを引き継いだ新しい文脈で再現。実機スマホは未実施');
  /** 交流戦の画面が空にならないよう、先に交流戦でイベントを作っておく（モード選択の試験が目的なので準備扱い）。 */
  async function createCurrentEventSafely(target) {
    if ((await writeOp(target, 'match')) === 'accepted') {
      await createCurrentEvent(target, '証跡イベント ms05');
    }
  }
});
await rec.item('MS-06', 'まだモードを選んでいないチームはモード選択画面で開く', async (it) => {
  const team = await createFreshTeam(seed.devPin, 'ms06');
  const first = await device('phone');
  it.watch(first.page);
  await adminLogin(first.page, team);
  it.check(await isModeSelect(first.page), 'ログイン直後はモード選択画面');
  await reloadAdmin(first.page);
  it.check(await isModeSelect(first.page), '再読み込み後もモード選択画面（「練習」「交流戦」の2ボタン）');
  it.check((await first.page.locator('button[data-action=select-mode]').count()) === 2, '2ボタンがある');
  const context = await reopenDevice(browser, first.context, 'phone');
  contexts.push(context);
  const page = await context.newPage();
  it.watch(page);
  await openAdmin(page);
  it.check(await isModeSelect(page), '開き直しでもモード選択画面');
  // DB の app_state.mode は未選択のとき NULL（'unselected' という値はない）。get_team / team_login も mode: null を返す。
  const savedMode = await getMode(team.teamId);
  it.check(savedMode === null, `チームのモードは未選択のまま（サーバーの保存値: ${savedMode === null ? '未設定' : savedMode}）`);
  await it.shot(page, '開き直し後');
  it.scope('保存領域だけを引き継いだ新しい文脈で、ブラウザを閉じて開き直す操作を再現');
});
await rec.item('MS-07', '運営でモードを選ぶと公開ページが切り替わる', async (it) => {
  const team = await prepareTeam(browser, seed.devPin, 'ms07', { mode: 'practice', event: true });
  const admin = await device('pc');
  it.watch(admin.page);
  await adminLogin(admin.page, team);
  const viewer = await device('phone');
  it.watch(viewer.page);
  it.check((await openViewer(viewer.page, team.teamId)).kind === 'Practice', '閲覧端末で公開ページ（練習の表示）を開いた。以降は再読み込みしない');
  await selectMode(it, admin.page, 'match');
  await expectReflected(it, viewer.page, 'Match', '「交流戦」を選ぶと閲覧端末が交流戦の表示になる');
  await it.shot(viewer.page, '交流戦に切替後の公開ページ');
  await selectMode(it, admin.page, 'practice');
  await expectReflected(it, viewer.page, 'Practice', '「練習」に切り替えると閲覧端末が練習の表示（今日の試合・通算成績）になる');
  it.check((await viewer.page.locator('#practice-show-today, #practice-show-total').count()) === 2, '練習の表示に「今日の試合」「通算成績」の切替がある');
  await it.shot(viewer.page, '練習に切替後の公開ページ');
  await selectMode(it, admin.page, 'match');
  await expectReflected(it, viewer.page, 'Match', '「交流戦」に戻すと閲覧端末が交流戦の表示になる');
  it.scope('運営=PC幅・閲覧=スマホ幅の別ブラウザ文脈で実施（実機スマホは未実施）。反映時間は自動再取得の周期を含む実測値');
});
await rec.item('MS-08', '公開ページは最後に選んだ方だけを表示する', async (it) => {
  const team = await prepareTeam(browser, seed.devPin, 'ms08', { mode: 'match', event: true });
  const admin = await device('pc');
  it.watch(admin.page);
  await adminLogin(admin.page, team);
  const viewer = await device('phone');
  it.watch(viewer.page);
  await selectMode(it, admin.page, 'practice');
  let state = await openViewer(viewer.page, team.teamId);
  it.check(state.kind === 'Practice', '「練習」選択時は練習の内容が表示される');
  it.check((await viewer.page.locator('header.viewer-header, .now-banner, .viewer-teams').count()) === 0, '交流戦の内容（ヘッダーの対戦チーム・現在ラウンド）は画面内のどこにも出ない');
  await it.shot(viewer.page, '練習の表示（全体）');
  await selectMode(it, admin.page, 'match');
  state = await openViewer(viewer.page, team.teamId);
  it.check(state.kind === 'Match', '「交流戦」選択時は交流戦の内容が表示される');
  it.check((await viewer.page.locator('main.practice-main, .practice-toggles, #practice-show-today, #practice-show-total').count()) === 0, '練習の内容（今日の試合・通算成績の切替など）は画面内のどこにも出ない');
  await it.shot(viewer.page, '交流戦の表示（全体）');
});
await rec.item('MS-09', '公開ページに切替タブ・ボタン・リンクがない', async (it) => {
  const team = await prepareTeam(browser, seed.devPin, 'ms09', { mode: 'practice', event: true });
  const admin = await device('pc');
  it.watch(admin.page);
  await adminLogin(admin.page, team);
  const viewer = await device('phone');
  it.watch(viewer.page);
  for (const [mode, kind, label] of [['practice', 'Practice', '練習'], ['match', 'Match', '交流戦']]) {
    await selectMode(it, admin.page, mode);
    const state = await openViewer(viewer.page, team.teamId);
    it.check(state.kind === kind, `${label}表示で公開ページを開いた`);
    const texts = await viewerControlTexts(viewer.page);
    it.observe(`${label}表示の操作要素の文言: ${texts.map((t) => `「${t}」`).join('')}`);
    it.check(!texts.some((t) => t.includes('交流戦') || t.includes('練習')), `${label}表示に「交流戦」「練習」の切替タブ・ボタン・リンクがない`);
    await it.shot(viewer.page, `${label}表示`);
  }
});
await rec.item('MS-10', 'モード未選択のチームは「まだ公開されていません」', async (it) => {
  const team = await createFreshTeam(seed.devPin, 'ms10');
  const viewer = await device('phone');
  it.watch(viewer.page);
  await viewer.page.goto(viewerUrl(team.teamId));
  let state = await waitViewer(viewer.page, null, 20000);
  it.check(state.kind === 'Unpublished' && state.stateTitle === TITLE_UNPUBLISHED, `「${state.stateTitle}」と表示される`);
  it.check(!state.practice && !state.match, '練習・交流戦の内容は表示されない');
  it.check(!state.alertRole, 'エラー扱いではない（role=alert ではない）');
  it.check(state.paddle, 'パドルのアイコンが表示される');
  await it.shot(viewer.page, '未公開の表示');
  const admin = await device('pc');
  it.watch(admin.page);
  await adminLogin(admin.page, team);
  await selectMode(it, admin.page, 'practice');
  state = await expectReflected(it, viewer.page, 'Practice', '運営でモードを選ぶと公開ページが選んだモードの内容に切り替わる');
  it.check((await viewerState(viewer.page)).kind === 'Practice', '練習の内容が表示されている');
  await it.shot(viewer.page, '練習を選んだ後');
});
for (const context of contexts) {
  await context.close().catch(() => null);
}
await browser.close();
const body = rec.finish();
const ng = body.items.filter((item) => item.result === 'NG').length;
console.log(`${PLAN_ID}: ${body.items.length}項目（NG ${ng}、未実施 ${body.items.filter((item) => item.result === '未実施').length}）`);
