// 動作確認試験: test-data-migration-test-plan.md（DM-01〜DM-11）。ローカル Supabase + vite preview に対する実動作確認。
// 実行: run-all.mjs から（環境変数 EV_* と BASE_URL が必要）。PIN は画面の入力欄へ渡すだけで、記録・ログに出さない。
//
// 注意（移行そのものの検証について）: CI の `supabase db reset` は「空のDBへ全マイグレーションを適用」するため、kpc-yokohama には旧データが入らない。
// そこで DM-01〜DM-05 は、移行後の状態（大会「テスト」一式を kpc-yokohama に属させ、現在イベントにした状態）を DB へ模擬投入して、画面の見え方を確認する。
// 運営PINは移行時に決まる（旧PINのハッシュ移送）ため、試験では実際の開発者RPC dev_reset_operator_pin でランダムPINに再設定して使う。
// 旧スキーマに本番相当データを入れて新マイグレーションを適用する本物の移行の再現は scripts/rehearse-migration.mjs（DBを作り直すため、この一括実行の中では実行しない）。
import { createRecorder, launchBrowser, sleep, viewerUrl, waitUntil } from './lib/harness.mjs';
import {
  LOGIN_MESSAGE_ERR, addPracticeMember, isLoginScreen, isModeSelect, login, logout, openAdmin, storageContains, writeOp,
} from './lib/admin-ui.mjs';
import {
  KPC_MATCHES, KPC_ROSTER, KPC_TEAM, backgrounds, cleanupKpc, kpcDisplayName, repoRoot, runCli, seedKpcAfterMigration, SURFACE, WHITE, clearDbTestResidue,
} from './lib/data-migration-ui.mjs';
import {
  deleteTeam, devLogin, openDev, openRowAction, pageHolds, pageShows, resetDevLock, teamRows,
} from './lib/dev-page-ui.mjs';
import {
  createCurrentEvent, currentRoundText, gotoHash, matchOperatorFor, openViewer, operatorFor, pickViewerName, readEditSlots,
  readRoundTable, viewerHash, viewerText,
} from './lib/exchange-match-ui.mjs';
import { createFreshTeam, randomPin, readSeedFromEnv, resetOperatorPin } from './lib/seed.mjs';

const PLAN_ID = 'test-data-migration-test-plan';
const seed = readSeedFromEnv();
const rec = createRecorder(PLAN_ID);
const browser = await launchBrowser();
const contexts = [];
const createdTeams = [];
const DEFAULT_DB_URL = 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';

async function device(kind = 'pc', scheme = 'light') {
  const options =
    kind === 'phone'
      ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
      : { viewport: { width: 1280, height: 800 } };
  const context = await browser.newContext({ locale: 'ja-JP', colorScheme: scheme, ...options });
  contexts.push(context);
  return { context, page: await context.newPage() };
}
const track = (team) => {
  createdTeams.push(team.teamId);
  return team;
};
const mainText = async (page) => ((await page.locator('main').first().innerText()) ?? '').replace(/\s+/g, ' ').trim();
const expectedSlot = (name) => (name === null ? 'OPEN ＋割当' : name);

// ---- 準備: 移行後の kpc-yokohama を模擬する ----
const kpcPin = randomPin();
let setupError = null;
try {
  await seedKpcAfterMigration();
  await resetDevLock(seed.devPin);
  await resetOperatorPin({ devPin: seed.devPin, teamId: KPC_TEAM, newPin: kpcPin });
} catch (error) {
  setupError = error instanceof Error ? error.message.split('\n')[0] : String(error);
  console.log(`準備に失敗: ${setupError}`);
}
const needKpc = () => {
  if (setupError !== null) {
    throw new Error(`kpc-yokohama の準備に失敗しました（${setupError}）`);
  }
};

await rec.item('DM-01', 'kpc-yokohama（表示名「KPC」）のチームが存在する', async (it) => {
  needKpc();
  await resetDevLock(seed.devPin);
  const phone = await device('phone');
  it.watch(phone.page);
  await openViewer(phone.page, KPC_TEAM);
  for (let i = 0; i < 10; i += 1) {
    await phone.page.locator('.common-header .paddle-icon').click({ noWaitAfter: true });
  }
  await phone.page.waitForURL(/\/dev\//, { timeout: 15000 });
  await phone.page.waitForSelector('#dev-pin-input', { timeout: 15000 });
  it.check(true, '公開ページのパドルを10回タップして開発者ページを開いた');
  const result = await devLogin(phone.page, seed.devPin);
  it.check(result.ok, '開発者PINでログインできた');
  const row = (await teamRows(phone.page)).find((entry) => entry.id === KPC_TEAM);
  it.check(row !== undefined && row.name === 'KPC', `一覧に kpc-yokohama の行があり、表示名が「${row?.name}」`);
  await it.shot(phone.page, 'チーム一覧の kpc-yokohama');
  const viewer = await device('phone');
  it.watch(viewer.page);
  await openViewer(viewer.page, KPC_TEAM);
  const title = ((await viewer.page.locator('.common-header .team-title').textContent()) ?? '').trim();
  it.check(title === 'KPC' && !(await viewerText(viewer.page)).includes('チームが見つかりません'), `公開ページがエラーにならず、表示名が「${title}」`);
  await it.shot(viewer.page, 'kpc-yokohama の公開ページ');
  it.check((await kpcDisplayName()) === 'KPC', '（補助確認）DB の表示名が KPC');
  it.scope('実環境（本番）の確認と、実際の移行（旧データの引き継ぎ）の確認は未実施。移行後の状態を CI のDBへ模擬投入して確認（実際の移行は scripts/rehearse-migration.mjs の CI 手順で検証）');
});

await rec.item('DM-02', '移行前の大会「テスト」のデータが KPC チームの画面で見える（移行前後で一致）', async (it) => {
  needKpc();
  const { page } = await device('pc');
  it.watch(page);
  await openAdmin(page);
  it.check((await login(page, KPC_TEAM, kpcPin)).ok, 'kpc-yokohama で運営ログインできた');
  it.check((await writeOp(page, 'match')) === 'accepted', 'モード「交流戦」を選んだ');
  const eventButton = ((await page.locator('a.event-button').textContent()) ?? '').trim();
  it.check(eventButton.includes('テスト'), `現在の大会が「テスト」（${eventButton}）`);
  await gotoHash(page, '#/events');
  await page.waitForSelector('.event-card', { timeout: 20000 });
  const cardTitle = ((await page.locator('.event-card h3').first().textContent()) ?? '').trim();
  it.check(cardTitle === 'テスト' && (await page.locator('.event-card .badge.now').count()) === 1, `イベント一覧に大会「${cardTitle}」があり「表示中」`);
  it.check((await currentRoundText(page)) === 'R2', '進行: 現在ラウンドが R2');
  const status = ((await page.locator('.status-row').textContent()) ?? '').trim();
  it.check(status.includes('現在ラウンド: R2'), `ヘッダーの状態「${status}」`);
  const chips = await page.locator('button[data-action=jump-round]').allInnerTexts();
  it.check(chips.length === 4, `ラウンド数が3（未開始＋R1〜R3 の ${chips.length} 個のチップ）`);
  await gotoHash(page, '#/settings');
  await page.waitForSelector('#field-courtCount', { timeout: 20000 });
  const settings = {
    event: await page.inputValue('#field-eventName'),
    team1: await page.inputValue('#field-team1Name'),
    team2: await page.inputValue('#field-team2Name'),
    courts: await page.inputValue('#field-courtCount'),
  };
  it.check(settings.courts === '2' && settings.event === 'テスト' && settings.team1 === 'チームA' && settings.team2 === 'チームB', `設定: コート数 ${settings.courts}、イベント名 ${settings.event}、チーム名 ${settings.team1}／${settings.team2}`);
  await it.shot(page, '設定');
  const rosterNames = new Set();
  for (const round of [1, 2, 3]) {
    const slots = await readEditSlots(page, round);
    const expected = KPC_MATCHES.filter(([r]) => r === round).flatMap(([, court, names]) => names.map((name, position) => ({ court, position, text: expectedSlot(name) })));
    const same = slots.length === expected.length && expected.every((e, i) => slots[i].court === e.court && slots[i].position === e.position && slots[i].text === e.text);
    it.check(same, `編集: R${round} の全試合の4つの名前（OPEN を含む）が移行前の記録と一致（${slots.map((s) => s.text).join('・')}）`);
    if (round === 1) {
      slots.forEach((s) => rosterNames.add(s.text));
    }
    if (round === 3) {
      await it.shot(page, 'R3（OPEN を含む）');
    }
  }
  const expectedRoster = KPC_ROSTER.flatMap(([, names]) => names);
  it.check(rosterNames.size === expectedRoster.length && expectedRoster.every((n) => rosterNames.has(n)), `名簿の人数が ${expectedRoster.length} 名（R1 に全員が登場: ${rosterNames.size}名）`);
  const restRound3 = ((await page.locator('p.rest-line').first().innerText()) ?? '').replace(/\s+/g, ' ').trim();
  it.observe(`R3 の休憩行の表示: ${restRound3}（高橋は R3 から欠席の記録）`);
  // 公開ページ
  const viewer = await device('phone');
  it.watch(viewer.page);
  await openViewer(viewer.page, KPC_TEAM, '#/round');
  const table = await readRoundTable(viewer.page);
  it.check(table.round === 2 && table.isCurrent, `公開ページのラウンド表が現在ラウンド R2（R${table.round}）`);
  it.check(table.rows.length === 2 && table.rows[0].join('・') === '山田・鈴木・田中・渡辺' && table.rows[1].join('・') === '佐藤・高橋・伊藤・中村', `公開ページの R2 の組み合わせ（${table.rows.map((r) => r.join('・')).join(' ／ ')}）`);
  await it.shot(viewer.page, '公開ページのラウンド表（R2）');
  await viewerHash(viewer.page, '#/');
  await viewer.page.click('#open-picker');
  await viewer.page.waitForSelector('dialog#picker[open]');
  const names = await viewer.page.locator('dialog#picker button[data-action=pick-name]').allInnerTexts();
  it.observe(`公開ページの名前の一覧: ${names.length}名（${names.join('・')}）`);
  await viewer.page.click('#close-picker');
  try {
    await pickViewerName(viewer.page, '高橋');
    const upcoming = ((await viewer.page.locator('ul.upcoming').first().innerText().catch(() => '')) ?? '').replace(/\s+/g, ' ');
    it.observe(`高橋さん（R3 から欠席）の「この後の予定」: ${upcoming || '（なし）'}`);
  } catch {
    it.observe('高橋さん（R3 から欠席）は公開ページの名前一覧から選べなかった');
  }
  it.scope('移行前の記録（切替前の記録 JSON）との照合は、移行リハーサルの模擬データ（prod-like-seed.sql と同一の内容）で実施。実際の移行・実環境での照合は未実施');
});

await rec.item('DM-03', '同じ運営PINで kpc-yokohama にログインできる', async (it) => {
  needKpc();
  const { page } = await device('phone');
  it.watch(page);
  await openAdmin(page);
  const wrongPin = randomPin();
  const wrong = await login(page, KPC_TEAM, wrongPin);
  it.check(!wrong.ok && wrong.message === LOGIN_MESSAGE_ERR, `誤PINの表示「${wrong.message}」`);
  it.check(!/\d+\s*回/.test(wrong.message ?? ''), '残り回数が表示されない');
  it.check(!(await pageShows(page, wrongPin)), '入力した PIN の値が画面のどこにも表示されない（伏せ字の入力欄は除く）');
  await it.shot(page, '誤PINの失敗表示');
  const right = await login(page, KPC_TEAM, kpcPin);
  it.check(right.ok && (await isModeSelect(page)), 'kpc-yokohama の運営PINでログインでき、モード選択の画面が出る');
  it.check(!(await pageHolds(page, kpcPin)) && !(await storageContains(page, kpcPin)), 'ログイン後も PIN の値が画面・保存領域に無い');
  await it.shot(page, 'ログイン後のモード選択');
  it.scope('「移行前から使っている運営PINと同じ値」でのログインは未実施（本試験では dev_reset_operator_pin で再設定したPINを使用）。移行前のPINのハッシュ移送と旧PINでのログインは scripts/rehearse-migration.mjs（team_login 項目）で検証');
});

await rec.item('DM-04', '既存の練習データは引き継がれず、練習の記録は0件から始まる', async (it) => {
  needKpc();
  const { page } = await device('pc');
  it.watch(page);
  await openAdmin(page);
  it.check((await login(page, KPC_TEAM, kpcPin)).ok, 'kpc-yokohama で運営ログインした');
  it.check((await writeOp(page, 'practice')) === 'accepted', 'モード「練習」を選んだ');
  await page.waitForSelector('#practice-tab-roster', { timeout: 20000 });
  await page.click('#practice-tab-roster');
  await page.waitForSelector('.practice-roster-count', { timeout: 15000 });
  const count = ((await page.locator('.practice-roster-count').textContent()) ?? '').trim();
  it.check(count.startsWith('0 /'), `練習の名簿が0名（${count}）`);
  await page.click('#practice-tab-standings');
  await page.waitForSelector('.practice-standings-panel', { timeout: 15000 });
  const empty = ((await page.locator('.practice-standings-panel .practice-empty').textContent().catch(() => '')) ?? '').trim();
  it.check(empty === 'まだ結果が入っていません', `成績（通算）が空の表示「${empty}」`);
  await it.shot(page, '運営の練習の成績');
  const viewer = await device('phone');
  it.watch(viewer.page);
  await openViewer(viewer.page, KPC_TEAM);
  await viewer.page.waitForSelector('nav.practice-toggles', { timeout: 30000 });
  const today = await mainText(viewer.page);
  it.observe(`公開ページの「今日の試合」: ${today}`);
  await viewer.page.click('#practice-show-total');
  await viewer.page.waitForSelector('.practice-total', { timeout: 15000 });
  const total = ((await viewer.page.locator('.practice-total .practice-empty').textContent().catch(() => '')) ?? '').trim();
  it.check(total === 'まだ点数が入っていません', `公開ページの通算成績が空の表示「${total}」`);
  await it.shot(viewer.page, '公開ページの通算成績');
  it.check((await viewer.page.locator('table.practice-standings').count()) === 0 && (await viewer.page.locator('table.practice-round-table').count()) === 0, '移行前の練習日・試合結果の表が出ない');
  await writeOp(page, 'match');
});

await rec.item('DM-05', '移行前から存在した大会が kpc-yokohama 以外のチームから見えない', async (it) => {
  needKpc();
  const team = track(await createFreshTeam(seed.devPin, 'dm05'));
  const viewer = await device('phone');
  it.watch(viewer.page);
  await openViewer(viewer.page, team.teamId);
  it.check((await viewerText(viewer.page)).includes('まだ公開されていません'), '1 試験用チームの公開ページ（モード未選択）は「まだ公開されていません」');
  await it.shot(viewer.page, '試験用チームの公開ページ');
  const mine = await device('pc');
  it.watch(mine.page);
  await openAdmin(mine.page);
  it.check((await login(mine.page, team.teamId, team.operatorPin)).ok, '試験用チームで運営ログインした');
  it.check((await writeOp(mine.page, 'match')) === 'accepted', 'モード「交流戦」を選んだ');
  await gotoHash(mine.page, '#/events');
  await mine.page.waitForSelector('main.admin-main h1', { timeout: 20000 });
  const text = ((await mine.page.locator('main.admin-main').innerText()) ?? '').replace(/\s+/g, ' ');
  it.check((await mine.page.locator('.event-card').count()) === 0 && text.includes('イベントがありません') && !text.includes('テスト'), '2 試験用チームのイベント一覧に大会「テスト」が無い（0件）');
  await it.shot(mine.page, '試験用チームのイベント一覧');
  const kpc = await device('pc');
  it.watch(kpc.page);
  await openAdmin(kpc.page);
  it.check((await login(kpc.page, KPC_TEAM, kpcPin)).ok, 'kpc-yokohama で運営ログインした');
  await writeOp(kpc.page, 'match');
  await gotoHash(kpc.page, '#/events');
  await kpc.page.waitForSelector('.event-card', { timeout: 20000 });
  it.check((await kpc.page.locator('.event-card h3').first().textContent())?.trim() === 'テスト', '3 kpc-yokohama では大会「テスト」が見える');
});

await rec.item('DM-06', 'チームAの操作がチームBの画面に現れない（2チーム分離）', async (it) => {
  const a = await matchOperatorFor(browser, seed.devPin, 'dm06a', contexts);
  const b = await operatorFor(browser, seed.devPin, 'dm06b', contexts);
  track(a.team);
  track(b.team);
  it.watch(a.page);
  it.watch(b.page);
  it.check(/取り込みました/.test(a.importMessage), `1 チームAで試合表を取り込んで大会を作った（${a.importMessage}）`);
  it.check((await writeOp(a.page, 'practice')) === 'accepted', '2 チームAでモード「練習」にした');
  await a.page.waitForSelector('#practice-tab-roster', { timeout: 20000 });
  await addPracticeMember(a.page, '証跡太郎');
  await waitUntil(async () => (((await a.page.locator('.practice-roster-count').textContent().catch(() => '')) ?? '').startsWith('1 /')), { description: 'チームAの練習の名簿追加' });
  it.check(true, 'チームAの練習の名簿に1名を追加した');
  // チームB
  it.check((await writeOp(b.page, 'match')) === 'accepted', '3 チームBでモード「交流戦」を選んだ');
  await gotoHash(b.page, '#/events');
  await b.page.waitForSelector('main.admin-main h1', { timeout: 20000 });
  const eventsText = ((await b.page.locator('main.admin-main').innerText()) ?? '').replace(/\s+/g, ' ');
  it.check((await b.page.locator('.event-card').count()) === 0 && eventsText.includes('イベントがありません'), 'チームBの大会一覧は0件（A の大会が出ない）');
  await gotoHash(b.page, '#/progress');
  await b.page.waitForSelector('main.admin-main .warn', { timeout: 20000 });
  it.check(((await b.page.locator('main.admin-main').innerText()) ?? '').includes('現在のイベントがありません'), 'チームBの進行画面に A の大会・名簿が出ない（「現在のイベントがありません」）');
  await it.shot(b.page, 'チームBの交流戦');
  it.check((await writeOp(b.page, 'practice')) === 'accepted', '4 チームBでモード「練習」にした');
  await b.page.waitForSelector('#practice-tab-roster', { timeout: 20000 });
  await b.page.click('#practice-tab-roster');
  await b.page.waitForSelector('.practice-roster-count', { timeout: 15000 });
  it.check((((await b.page.locator('.practice-roster-count').textContent()) ?? '').trim()).startsWith('0 /'), 'チームBの練習の名簿は0名（A の証跡太郎が出ない）');
  await b.page.click('#practice-tab-standings');
  await b.page.waitForSelector('.practice-standings-panel', { timeout: 15000 });
  it.check((((await b.page.locator('.practice-standings-panel .practice-empty').textContent().catch(() => '')) ?? '').trim()) === 'まだ結果が入っていません', 'チームBの通算成績は空');
  await it.shot(b.page, 'チームBの練習の成績');
  // B の公開ページ（練習 → 交流戦）
  const viewer = await device('phone');
  it.watch(viewer.page);
  await openViewer(viewer.page, b.team.teamId);
  await viewer.page.waitForSelector('nav.practice-toggles', { timeout: 30000 });
  await viewer.page.click('#open-picker');
  await viewer.page.waitForSelector('dialog#picker[open]');
  const pickerText = ((await viewer.page.locator('dialog#picker').innerText()) ?? '').replace(/\s+/g, ' ');
  it.check(pickerText.includes('名簿が登録されていません') && !pickerText.includes('証跡太郎'), '5 チームBの公開ページ（練習）の名簿は空で、A の名前が出ない');
  await viewer.page.click('#close-picker');
  it.check((await writeOp(b.page, 'match')) === 'accepted', 'チームBをモード「交流戦」に戻した');
  await viewer.page.reload();
  await viewer.page.waitForSelector('.common-header', { timeout: 20000 });
  await waitUntil(async () => (await viewer.page.locator('main').count()) > 0 && !(await viewer.page.locator('.skeleton').count()), { description: 'チームBの公開ページの再描画' });
  const before = await mainText(viewer.page);
  it.check(before.includes('現在表示できる交流戦がありません'), `チームBの公開ページ（交流戦）に A の内容が無い（「${before}」）`);
  await it.shot(viewer.page, 'チームBの公開ページ（交流戦）');
  // 6. A が別の大会を作って現在の大会を切り替える
  await createCurrentEvent(a.page, '二つ目の大会');
  await waitUntil(async () => ((await a.page.locator('.event-card:has(.badge.now) h3').first().textContent().catch(() => '')) ?? '').trim() === '二つ目の大会', { description: 'チームAの現在の大会の切替' });
  it.check(true, '6 チームAが別の大会を作り、現在の大会を切り替えた');
  await sleep(17000);
  await viewer.page.reload();
  await viewer.page.waitForSelector('.common-header', { timeout: 20000 });
  await waitUntil(async () => (await viewer.page.locator('main').count()) > 0 && !(await viewer.page.locator('.skeleton').count()), { description: 'チームBの公開ページの再描画' });
  const after = await mainText(viewer.page);
  it.check(before === after, `A の現在の大会の切替で、チームBの公開ページの表示が変わらない（「${after}」）`);
  it.scope('チームAの練習の試合結果の記録（ドラム式のスコア入力）は未実施。練習の名簿1名の追加で A の練習データを用意。DB統合試験（CI の db-test）は DM-10 で実行');
});

await rec.item('DM-07', '公開ページからはデータの読み取りだけができる（ログインなしでは運営・開発者の画面に入れない）', async (it) => {
  needKpc();
  const anon = await device('phone');
  it.watch(anon.page);
  await openViewer(anon.page, KPC_TEAM, '#/round');
  const table = await readRoundTable(anon.page);
  it.check(table.rows.length === 2 && table.text.includes('山田'), '1 ログインなしの端末で、公開ページのラウンド表が読める');
  const admin = await anon.context.newPage();
  it.watch(admin);
  await openAdmin(admin);
  const forbidden = await admin.locator('nav.tabbar, button.slot, main.mode-select, header.admin-header').count();
  it.check((await isLoginScreen(admin)) && forbidden === 0, '2 ログインなしで運営ページを開くと、ログイン画面だけで運営の操作画面は出ない');
  const dev = await anon.context.newPage();
  it.watch(dev);
  await openDev(dev);
  it.check((await dev.locator('li.team-row').count()) === 0 && (await dev.locator('button[data-action=create]').count()) === 0, '3 開発者PINなしで開発者ページを開くと、PIN入力画面だけでチーム一覧は出ない');
  const team = track(await createFreshTeam(seed.devPin, 'dm07'));
  const mine = await device('pc');
  it.watch(mine.page);
  await openAdmin(mine.page);
  it.check((await login(mine.page, team.teamId, team.operatorPin)).ok, '運営ログインした');
  await logout(mine.page);
  await openAdmin(mine.page, '#/edit');
  await mine.page.reload();
  await mine.page.waitForSelector('#login-submit', { timeout: 20000 });
  it.check((await mine.page.locator('nav.tabbar, button.slot, main.mode-select').count()) === 0, '4 ログアウト後に運営ページを開き直しても、操作画面は出ない');
  const leaks = [];
  for (const [label, page] of [['公開ページ', anon.page], ['運営ログイン画面', admin], ['開発者ログイン画面', dev], ['ログアウト後', mine.page]]) {
    const found = await page.evaluate(() => /\$2[aby]\$\d\d\$/.test(document.documentElement.outerHTML) || /\$2[aby]\$\d\d\$|eyJ[A-Za-z0-9_-]{20,}/.test(document.body.innerText));
    if (found) {
      leaks.push(label);
    }
  }
  it.check(leaks.length === 0, `画面に PIN のハッシュやトークンらしい文字列が表示されない（${leaks.join('・') || '4画面を確認'}）`);
  await it.shot(admin, 'ログインなしの運営ページ');
  await it.shot(dev, 'PINなしの開発者ページ');
  it.scope('書き込み・管理の拒否（権限）の検査は自動検査 DM-10 で実施。実環境のスマホでの確認は未実施（実機・本番が必要）');
});

await rec.item('DM-08', '【自動検査】PIN・トークンが配布物・リポジトリ・ログに含まれない', async (it) => {
  await resetDevLock(seed.devPin);
  const env = { DEV_PIN_VALUE: seed.devPin, ADMIN_PIN_VALUE: seed.teamA.operatorPin };
  const dist = await runCli('npm', ['run', 'check:dist'], { timeoutMs: 180000 });
  it.observe(`手段: CLI実行。npm run check:dist: 終了コード ${dist.code}。末尾: ${dist.tail.slice(-3).join(' | ')}`);
  it.check(dist.code === 0, 'npm run check:dist が成功した（禁止パターン・ソースマップ・書き込み用の名前が配布物に無い）');
  const leak = await runCli(process.execPath, ['scripts/check-secret-leak.mjs'], { env, timeoutMs: 600000 });
  it.observe(`手段: CLI実行。node scripts/check-secret-leak.mjs: 終了コード ${leak.code}。出力: ${leak.tail.join(' | ')}（実行場所 ${repoRoot().split(/[\\/]/).slice(-1)[0]}）`);
  it.check(leak.code === 0, 'node scripts/check-secret-leak.mjs が成功した（配布物・リポジトリ・全履歴に PIN の混入なし）');
  it.check(![dist.all, leak.all].some((text) => text.includes(seed.devPin) || text.includes(seed.teamA.operatorPin)), '実行ログに PIN の値が出ていない');
  // 手順5: 誤ったPINでのログインのあと、保存領域とコンソールに PIN が無い
  const logs = [];
  const watchLogs = (page) => {
    page.on('console', (message) => logs.push(message.text()));
    page.on('pageerror', (error) => logs.push(String(error.message)));
  };
  const { page } = await device('pc');
  watchLogs(page);
  const wrongOp = randomPin();
  await openAdmin(page);
  await login(page, seed.teamB.teamId, wrongOp);
  const wrongDev = randomPin();
  await openDev(page);
  await devLogin(page, wrongDev);
  const storageHas = (await Promise.all([wrongOp, wrongDev, seed.teamB.operatorPin, seed.devPin].map((pin) => storageContains(page, pin)))).some(Boolean);
  it.check(!storageHas, '運営ページ・開発者ページで誤ったPINでログインしたあと、保存領域（localStorage・sessionStorage）にPINの値が無い');
  it.check(logs.every((text) => ![wrongOp, wrongDev, seed.teamB.operatorPin, seed.devPin].some((pin) => text.includes(pin))), `コンソール（${logs.length}件）にPINの値が出ていない`);
  it.scope('ビルドログ（build-log.txt）の検査は未実施（CI では npm run build の出力を保存していない。dist・リポジトリ・全履歴は検査済み）。「ログイン中はトークンだけが保存される」確認は team-login の TL-03 で実施');
});

/** 背景色の確認に使う画面の収集。 */
async function sweep(scheme, fixtures) {
  const results = [];
  const note = async (page, label, selector = null) => {
    const base = await backgrounds(page);
    const dialog = selector === null ? null : await page.locator(selector).first().evaluate((el) => getComputedStyle(el).backgroundColor).catch(() => null);
    results.push({ label: `${scheme}: ${label}`, body: base.body, dialog });
  };
  // 公開ページ
  const viewer = await device('phone', scheme);
  await openViewer(viewer.page, fixtures.match.team.teamId);
  await note(viewer.page, '公開: 交流戦ホーム');
  await viewer.page.click('#open-picker');
  await viewer.page.waitForSelector('dialog#picker[open]');
  await note(viewer.page, '公開: 名前選択シート', 'dialog#picker');
  await viewer.page.click('#close-picker');
  await viewerHash(viewer.page, '#/round');
  await note(viewer.page, '公開: 交流戦ラウンド表');
  await openViewer(viewer.page, fixtures.practice.team.teamId);
  await note(viewer.page, '公開: 練習（今日の試合）');
  await viewer.page.click('#practice-show-total');
  await note(viewer.page, '公開: 練習（通算成績）');
  await openViewer(viewer.page, fixtures.unpublished.teamId);
  await note(viewer.page, '公開: まだ公開されていません');
  const fresh = await device('phone', scheme);
  await fresh.page.goto(viewerUrl());
  await fresh.page.waitForSelector('.common-header', { timeout: 20000 });
  await note(fresh.page, '公開: エラー（指定なし）');
  await fresh.page.goto(viewerUrl('zzzz-none'));
  await fresh.page.waitForSelector('.common-header', { timeout: 20000 });
  await sleep(500);
  await note(fresh.page, '公開: エラー（見つからない）');
  // 運営ページ
  const admin = await device('pc', scheme);
  await openAdmin(admin.page);
  await note(admin.page, '運営: ログイン');
  await login(admin.page, fixtures.match.team.teamId, fixtures.match.team.operatorPin);
  await note(admin.page, '運営: モード選択');
  for (const [hash, label] of [['#/progress', '進行'], ['#/edit', '編集'], ['#/import', '取込'], ['#/settings', '設定'], ['#/share', '共有'], ['#/events', 'イベント管理']]) {
    await gotoHash(admin.page, hash);
    await sleep(400);
    await note(admin.page, `運営: ${label}`);
  }
  await gotoHash(admin.page, '#/edit');
  await admin.page.waitForSelector('button.slot', { timeout: 20000 });
  await admin.page.click('button.slot[data-round="1"]');
  await admin.page.waitForSelector('dialog#admin-dialog[open]');
  await note(admin.page, '運営: 編集の操作ダイアログ', 'dialog#admin-dialog');
  await admin.page.click('dialog#admin-dialog button[data-action=dialog-cancel]');
  const practice = await device('pc', scheme);
  await openAdmin(practice.page);
  await login(practice.page, fixtures.practice.team.teamId, fixtures.practice.team.operatorPin);
  await writeOp(practice.page, 'practice');
  await practice.page.waitForSelector('#practice-tab-roster', { timeout: 20000 });
  for (const view of ['roster', 'play', 'settings', 'standings']) {
    await practice.page.click(`#practice-tab-${view}`);
    await sleep(400);
    await note(practice.page, `運営: 練習（${view}）`);
  }
  // 開発者ページ
  const dev = await device('pc', scheme);
  await openDev(dev.page);
  await note(dev.page, '開発者: ログイン');
  await devLogin(dev.page, seed.devPin);
  await note(dev.page, '開発者: チーム一覧');
  await dev.page.click('button[data-action=create]');
  await dev.page.waitForSelector('#dev-dialog');
  await note(dev.page, '開発者: 作成ダイアログ', '#dev-dialog .dialog-content');
  await dev.page.click('#dev-dialog button[data-action=close-dialog]');
  for (const action of ['rename', 'reset-pin', 'delete', 'show-qr']) {
    await openRowAction(dev.page, fixtures.unpublished.teamId, action);
    await sleep(300);
    await note(dev.page, `開発者: ${action} ダイアログ`, '#dev-dialog .dialog-content');
    await dev.page.click('#dev-dialog button[data-action=close-dialog]');
  }
  return results;
}

await rec.item('DM-09', '公開・運営・開発者の全画面が白背景で、文字が読みやすい', async (it) => {
  await resetDevLock(seed.devPin);
  const match = await matchOperatorFor(browser, seed.devPin, 'dm09m', contexts);
  const practice = await operatorFor(browser, seed.devPin, 'dm09p', contexts);
  track(match.team);
  track(practice.team);
  await writeOp(practice.page, 'practice');
  await practice.page.waitForSelector('#practice-tab-roster', { timeout: 20000 });
  const unpublished = track(await createFreshTeam(seed.devPin, 'dm09u'));
  const fixtures = { match, practice, unpublished };
  const all = [];
  for (const scheme of ['light', 'dark']) {
    const results = await sweep(scheme, fixtures);
    all.push(...results);
    // 画面の背景は白。ダイアログ・シートは設計の面のトークン --surface（gui-design.md 4.2「カード・表の面」）も許す。
    const bad = results.filter((r) => r.body !== WHITE || (r.dialog !== null && r.dialog !== WHITE && r.dialog !== SURFACE));
    it.check(bad.length === 0, `${scheme === 'dark' ? '端末設定がダークモードでも' : 'ライトモードで'}${results.length}画面すべての背景が白${bad.length > 0 ? `（白でない画面: ${bad.map((b) => `${b.label}=${b.body}/${b.dialog}`).join('、')}）` : ''}`);
  }
  it.observe(`確認した画面（${all.length / 2}画面 × ライト・ダーク）: ${all.filter((r) => r.label.startsWith('light')).map((r) => r.label.replace('light: ', '')).join('、')}`);
  const shotPage = (await device('phone', 'dark')).page;
  await openViewer(shotPage, match.team.teamId);
  await it.shot(shotPage, 'ダークモード設定の端末での公開ページ');
  it.scope('文字・ボタンの読みやすさの目視確認と、明るい場所・暗い場所での実機スマホ確認は未実施（実機が必要）。背景色の自動確認のみ。コントラスト比の自動検査は DM-11');
});

// ---- 後片付け（模擬投入した大会と練習の状態）----
try {
  await cleanupKpc();
} catch {
  // 後片付けの失敗は結果に影響させない
}

const heavy = process.env.EV_DM_HEAVY !== '0';
const dbUrl = process.env.SUPABASE_TEST_DB_URL ?? DEFAULT_DB_URL;
if (heavy) {
  await rec.item('DM-10', '【自動検査】公開キーの権限（読み取りのみ）と、無効トークンでの書き込み拒否', async (it) => {
    // 他の試験項目が作った開発者PIN・kpc-yokohama の運営PINは、「空のDB」前提の pgTAP（10・12番）に影響するため、実行の間だけ外す。
    await clearDbTestResidue();
    let run;
    try {
      run = await runCli('npm', ['run', 'test:db'], { env: { SUPABASE_TEST_DB_URL: dbUrl }, timeoutMs: 480000 });
    } finally {
      await resetDevLock(seed.devPin).catch(() => null);
    }
    it.observe(`手段: CLI実行。npm run test:db（pgTAP の権限試験ほか）: 終了コード ${run.code}${run.timedOut ? '（時間切れ）' : ''}。末尾: ${run.tail.slice(-5).join(' | ')}`);
    it.check(run.code === 0, 'npm run test:db が全件成功した');
    it.observe('実行前に、この試験の他の項目が DB に残した開発者PINと kpc-yokohama の運営PINを外し、実行後に開発者PINを戻した（pgTAP は空のDB前提のため）');
    it.scope('手順2（本番の scripts/smoke-prod-rpc.mjs で旧トークンの書き込み拒否を確認）は未実施（本番が必要）。手順1（試験専用DBの pgTAP）のみ実施');
  });
  await rec.item('DM-11', '【自動検査】全画面のテーマ・コントラスト試験', async (it) => {
    const run = await runCli('npm', ['run', 'test:browser'], { timeoutMs: 600000 });
    it.observe(`手段: CLI実行。npm run test:browser: 終了コード ${run.code}${run.timedOut ? '（時間切れ）' : ''}。末尾: ${run.tail.slice(-6).join(' | ')}`);
    it.check(run.code === 0, 'npm run test:browser が全件成功した');
    it.scope('手順2（GitHub の verify ワークフローが緑であること）は確認していない（本試験とは別のワークフロー）');
  });
} else {
  rec.skip('DM-10', '【自動検査】公開キーの権限（読み取りのみ）と、無効トークンでの書き込み拒否', 'EV_DM_HEAVY=0 のため実行を省略（npm run test:db は時間がかかるため）');
  rec.skip('DM-11', '【自動検査】全画面のテーマ・コントラスト試験', 'EV_DM_HEAVY=0 のため実行を省略（npm run test:browser は時間がかかるため）');
}

for (const id of createdTeams) {
  try {
    await deleteTeam(seed.devPin, id);
  } catch {
    // 後片付けの失敗は結果に影響させない
  }
}
await resetDevLock(seed.devPin).catch(() => null);
for (const context of contexts) {
  await context.close().catch(() => null);
}
await browser.close();
const body = rec.finish();
const ng = body.items.filter((item) => item.result === 'NG').length;
console.log(`${PLAN_ID}: ${body.items.length}項目（NG ${ng}、未実施 ${body.items.filter((item) => item.result === '未実施').length}）`);
