// 運営ページ（admin/index.html）と公開ページを画面操作する共通部品（上部タブ・下部タブバー・名簿トグル・アイコン・結果入力1行の新仕様用）。
// セレクタ・文言は src/presentation/admin と src/presentation/viewer の実装に合わせてある。PIN は入力欄へ渡すだけで、戻り値・ログには含めない。
import { adminUrl, sleep, viewerUrl, waitUntil } from './harness.mjs';

export const UNSYNCED_NOTICE = '通信できないため、参加者の画面への切り替えは通信が戻ってから反映されます';
export const TOKEN_REJECTED_MESSAGE = 'ログインの有効期限が切れました。もう一度ログインしてください';
export const NO_EVENT_ADMIN = '現在のイベントがありません。イベント管理から新規作成してください';
export const PRACTICE_BOTTOM = ['試合', '名簿', '対戦設定', '成績'];
export const MATCH_BOTTOM = ['進行', '編集', '取込', '設定', '共有'];
const PRACTICE_ICONS = ['▶', '☰', '⇄', '★'];
const MATCH_ICONS = ['▶', '✎', '⇪', '⚙', '▣'];
export { PRACTICE_ICONS, MATCH_ICONS };

/* ---------- 運営ページ: 開く・ログイン・ログアウト ---------- */

/** 運営ページを開き、ログイン画面か運営画面のヘッダーが出るまで待つ。 */
export async function openAdmin(page, hash = '') {
  await page.goto(adminUrl(hash));
  await page.waitForSelector('#login-submit, header.admin-header', { timeout: 20000 });
}
/** 再読み込みして、ログイン画面か運営画面のヘッダーが出るまで待つ。 */
export async function reloadAdmin(page) {
  await page.reload();
  await page.waitForSelector('#login-submit, header.admin-header', { timeout: 20000 });
}
export const isLoginScreen = async (page) => (await page.locator('#login-submit').count()) > 0;
export const isAdminScreen = async (page) => (await page.locator('header.admin-header').count()) > 0;
/** 旧仕様のモード選択画面（「モードを選んでください」・select-mode ボタン・main.mode-select）が出ているか。 */
export async function hasModeSelectScreen(page) {
  const byDom = await page.locator('main.mode-select, button[data-action=select-mode]').count();
  const byText = await page.getByText('モードを選んでください').count();
  return byDom + byText > 0;
}
/** ログイン画面のメッセージ（非表示なら null）。 */
export async function loginMessage(page) {
  const loc = page.locator('#login-message');
  if ((await loc.count()) === 0 || !(await loc.isVisible())) {
    return null;
  }
  return (await loc.textContent())?.trim() ?? null;
}
/** チームID・PINを入力して「ログイン」を押し、運営画面かエラー表示が出るまで待つ。戻り値: { ok, message }。 */
export async function login(page, teamId, pin) {
  await page.fill('#team-id-input', teamId);
  await page.fill('#pin-input', pin);
  const responded = page.waitForResponse((response) => response.url().includes('/rpc/team_login'), { timeout: 20000 }).catch(() => null);
  await page.click('#login-submit');
  await responded;
  await sleep(300);
  await waitUntil(async () => (await isAdminScreen(page)) || (await loginMessage(page)) !== null, { timeout: 20000, description: 'ログインの結果表示' });
  return { ok: await isAdminScreen(page), message: await loginMessage(page) };
}
/** ログイン後、上部タブの選択が決まり、読み込み中の骨組みが消えるまで待つ。 */
export async function settle(page, timeout = 25000) {
  await waitUntil(async () => (await selectedTopMode(page)) !== null, { timeout, description: '上部タブの選択' });
  await waitUntil(async () => (await page.locator('.skeleton, .practice-skeleton').count()) === 0, { timeout, description: '読み込み中の表示の消失' });
}
/** ログインして画面が落ち着くまで待つ。 */
export async function loginAndSettle(page, teamId, pin) {
  const outcome = await login(page, teamId, pin);
  if (!outcome.ok) {
    throw new Error(`ログインできませんでした（${outcome.message ?? '不明'}）`);
  }
  await settle(page);
}
/** ヘッダーの「ログアウト」を押す（未送信の確認が出たら「ログアウトする」を押す）。ログイン画面に戻るまで待つ。 */
export async function logout(page) {
  await page.click('button[data-action=logout]');
  await sleep(300);
  const confirm = page.getByRole('button', { name: 'ログアウトする' });
  if ((await confirm.count()) > 0) {
    await confirm.click();
  }
  await page.waitForSelector('#login-submit', { timeout: 15000 });
}

/* ---------- 上部タブ ---------- */

/** 上部タブ（練習・交流戦）の状態。mark は選択中に付く「✓ 」（CSS の ::before の content）。 */
export async function topTabs(page) {
  return page.evaluate(() =>
    [...document.querySelectorAll('nav.top-tabs [role=tab]')].map((el) => {
      const rect = el.getBoundingClientRect();
      const before = getComputedStyle(el, '::before');
      const bg = getComputedStyle(el).backgroundColor;
      return {
        mode: el.dataset.mode,
        text: el.textContent.trim(),
        selected: el.getAttribute('aria-selected') === 'true',
        mark: before.content === 'none' || before.content === 'normal' ? '' : before.content.replace(/^["']|["']$/g, ''),
        background: bg,
        width: rect.width,
        height: rect.height,
        top: rect.top,
      };
    }),
  );
}
/** 選択中の上部タブのモード（'practice' / 'match'）。なければ null。 */
export async function selectedTopMode(page) {
  const tabs = await topTabs(page);
  return tabs.find((tab) => tab.selected)?.mode ?? null;
}
/** 上部タブを押す（'practice' または 'match'）。 */
export async function clickTop(page, mode) {
  await page.click(`nav.top-tabs [data-action=switch-tab][data-mode=${mode}]`);
  await sleep(500);
}
/** 上部タブを押して、そのタブが選択中になり、読み込み中が消えるまで待つ。 */
export async function switchTop(page, mode) {
  await clickTop(page, mode);
  await waitUntil(async () => (await selectedTopMode(page)) === mode, { timeout: 15000, description: `上部タブ ${mode} の選択` });
  await waitUntil(async () => (await page.locator('.skeleton, .practice-skeleton').count()) === 0, { timeout: 20000, description: '読み込み中の表示の消失' });
}

/* ---------- 下部タブバー ---------- */

/** 下部タブバー（nav.tabbar）の項目: アイコン・文字・選択・高さ。なければ空配列。 */
export async function bottomTabs(page) {
  return page.evaluate(() =>
    [...document.querySelectorAll('nav.tabbar [role=tab]')].map((el) => {
      const rect = el.getBoundingClientRect();
      return {
        icon: el.querySelector('b')?.textContent ?? '',
        text: el.lastChild?.textContent ?? '',
        selected: el.getAttribute('aria-selected') === 'true',
        height: rect.height,
        left: rect.left,
        right: rect.right,
        tag: el.tagName.toLowerCase(),
      };
    }),
  );
}
export async function bottomLabels(page) {
  return (await bottomTabs(page)).map((tab) => tab.text);
}
export async function selectedBottom(page) {
  return (await bottomTabs(page)).find((tab) => tab.selected)?.text ?? null;
}
/** 下部タブバーの文字の項目を押す。 */
export async function clickBottom(page, text) {
  await page.locator('nav.tabbar [role=tab]', { hasText: text }).click();
  await sleep(400);
}
/** 下部タブバーの項目を押し、選択中になるまで待つ。 */
export async function openBottom(page, text) {
  await clickBottom(page, text);
  await waitUntil(async () => (await selectedBottom(page)) === text, { timeout: 15000, description: `下部タブ ${text} の選択` });
  await waitUntil(async () => (await page.locator('.skeleton, .practice-skeleton').count()) === 0, { timeout: 20000, description: '読み込み中の表示の消失' });
}
/** タブバーの位置（fixed）と、画面の下端からの距離。 */
export async function tabbarGeometry(page) {
  return page.evaluate(() => {
    const el = document.querySelector('nav.tabbar');
    if (el === null) {
      return null;
    }
    const rect = el.getBoundingClientRect();
    return { position: getComputedStyle(el).position, bottomGap: Math.round(window.innerHeight - rect.bottom), height: rect.height };
  });
}

/* ---------- 画面の共通の観察 ---------- */

/** 横スクロールの有無（文書の幅と表示幅）。 */
export async function horizontalScroll(page) {
  return page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
    bodyScrollWidth: document.body.scrollWidth,
  }));
}
export async function hasHorizontalScroll(page) {
  const s = await horizontalScroll(page);
  return Math.max(s.scrollWidth, s.bodyScrollWidth) > s.clientWidth + 1;
}
/** 見えている本文の文字（main の innerText）。 */
export async function mainText(page) {
  return (await page.locator('main').first().innerText().catch(() => '')) ?? '';
}
export async function bodyText(page) {
  return page.evaluate(() => document.body.innerText);
}
/** ヘッダー（header.admin-header）の文字。 */
export async function headerText(page) {
  return (await page.locator('header.admin-header').innerText()).replace(/\s+/g, ' ');
}
/** 通知欄（p.notice）の文字。非表示なら null。 */
export async function noticeText(page) {
  const loc = page.locator('p.notice').first();
  if ((await loc.count()) === 0 || !(await loc.isVisible())) {
    return null;
  }
  return (await loc.textContent())?.trim() ?? null;
}
/** ダイアログ（dialog[open]）の文字。なければ null。 */
export async function dialogText(page) {
  const loc = page.locator('dialog[open]').first();
  return (await loc.count()) === 0 ? null : (await loc.innerText()).replace(/\s+/g, ' ');
}
/** localStorage の下部画面の記憶（キー pickle.admin.bottomScreen.v1）を JSON で返す。なければ null。 */
export async function bottomMemory(page) {
  return page.evaluate(() => {
    const raw = localStorage.getItem('pickle.admin.bottomScreen.v1');
    return raw === null ? null : JSON.parse(raw);
  });
}
/** URL のハッシュ。 */
export const hashOf = (page) => page.evaluate(() => location.hash);

/* ---------- 練習: 名簿・試合・成績 ---------- */

const GENDER_CODE = { 男: 'MALE', 女: 'FEMALE', 未設定: 'UNSET' };

/** 名簿の追加フォームに1人追加する（不参加で入る）。名簿の画面を開いていること。 */
export async function addMember(page, name, gender = '未設定') {
  await page.fill('#practice-member-name', name);
  await page.locator(`.gender-buttons[data-gender-field=add] button[data-gender=${GENDER_CODE[gender]}]`).click();
  await page.click('#practice-member-add');
  await page.locator('.practice-member-list .practice-name', { hasText: name }).first().waitFor({ timeout: 10000 });
}
/** 名簿の行（スイッチを含む）。名前は完全一致。 */
export function memberRow(page, name) {
  return page.locator('.practice-member-item', { has: page.locator('.practice-name', { hasText: new RegExp(`^${name}$`) }) }).first();
}
export function toggleOf(page, name) {
  return page.locator(`button[role=switch][aria-label="${name}の参加"]`);
}
export async function isParticipating(page, name) {
  return (await toggleOf(page, name).getAttribute('aria-checked')) === 'true';
}
/** 人数表示（「N / 100名（参加 M 名）」）から [名簿の人数, 参加の人数] を読む。 */
export async function rosterCounts(page) {
  const text = (await page.locator('.practice-roster-count').textContent()) ?? '';
  const m = /(\d+) \/ 100名（参加 (\d+) 名）/.exec(text);
  if (m === null) {
    throw new Error(`人数表示を読めません: ${text}`);
  }
  return { total: Number(m[1]), participating: Number(m[2]), text };
}
/** 名簿の画面で、members（[名前, 性別, 参加か]）を追加して参加を揃える。 */
export async function seedRoster(page, members) {
  await openBottom(page, '名簿');
  for (const [name, gender] of members) {
    await addMember(page, name, gender);
  }
  for (const [name, , participate] of members) {
    if (participate && !(await isParticipating(page, name))) {
      await toggleOf(page, name).click();
    }
  }
  await sleep(500);
}
/** 保存の送信が終わるのを待つ（送信中・保存済みは画面に何も出ないため、短い待ちと未送信表示の消失で見る）。 */
export async function waitSaved(page, ms = 1500) {
  await sleep(ms);
  await waitUntil(async () => (await page.locator('#practice-save-status').count()) === 0, { timeout: 20000, description: '保存状態の表示の消失' });
}
/** 「試合」の画面で「次の試合を組む」を押し、最新ラウンドのカードが増えるまで待つ。 */
export async function startRound(page) {
  const before = await page.locator('.practice-round').count();
  await page.click('#practice-round-start');
  await waitUntil(async () => (await page.locator('.practice-round').count()) > before, { timeout: 15000, description: 'ラウンドの作成' });
}
/** コートのカード（コート番号 1 始まり）。最新ラウンドの中。 */
export function courtCard(page, court) {
  return page.locator('.practice-round.latest .court-card', { has: page.locator('.court-badge', { hasText: new RegExp(`^${court}$`) }) }).first();
}
/** ドラムロール（側 'A' | 'B'）。 */
export function drum(card, side) {
  return card.locator(`.drum-roll[data-side=${side}]`);
}
/** ドラムロールの現在の値（aria-valuenow）。 */
export async function drumValue(card, side) {
  return Number(await drum(card, side).getAttribute('aria-valuenow'));
}
/** ドラムロールを矢印キーで目標の値にする（確定のデバウンス 400ms を待つ）。実装（drum-roll-model.ts）は ArrowUp が +1、ArrowDown が -1。 */
export async function setDrum(card, side, target) {
  const roll = drum(card, side);
  await roll.focus();
  let guard = 0;
  while ((await drumValue(card, side)) !== target && guard < 40) {
    await roll.press((await drumValue(card, side)) < target ? 'ArrowUp' : 'ArrowDown');
    guard += 1;
  }
  await sleep(700);
}
/** コートのカードの名前（左ペア2人・右ペア2人）。 */
export async function courtNames(card) {
  const left = await card.locator('.practice-side[data-side=A] .practice-name').allTextContents();
  const right = await card.locator('.practice-side[data-side=B] .practice-name').allTextContents();
  return { left, right };
}
/** 最新ラウンドの組み合わせ（コートごとの名前の並び）と、各ドラムロールの値。 */
export async function latestRoundSnapshot(page) {
  const cards = page.locator('.practice-round.latest .court-card');
  const n = await cards.count();
  const out = [];
  for (let i = 0; i < n; i += 1) {
    const card = cards.nth(i);
    out.push({ names: await courtNames(card), a: await drumValue(card, 'A'), b: await drumValue(card, 'B') });
  }
  return out;
}
/** 成績の表の行（順位・名前・勝・敗・分・得点・失点・得失点差）。結果なしは空配列。 */
export async function standingsRows(page) {
  return page.evaluate(() => [...document.querySelectorAll('table.practice-standings tbody tr')].map((tr) => [...tr.children].map((c) => c.textContent.trim())));
}

/* ---------- 公開ページ ---------- */

/** 公開ページを開く（?team=）。 */
export async function openViewer(page, teamId) {
  await page.goto(viewerUrl(teamId));
  await sleep(800);
}
/** 公開ページの今の表示: 'practice'（今日の試合・通算成績の切替がある）、'match'（交流戦の画面）、'unpublished'、'noevent'、'pending'。 */
export async function viewerState(page) {
  return page.evaluate(() => {
    const text = document.body.innerText;
    if (document.querySelector('nav.practice-toggles') !== null) {
      return 'practice';
    }
    if (text.includes('まだ公開されていません')) {
      return 'unpublished';
    }
    if (text.includes('現在表示できる交流戦がありません')) {
      return 'noevent';
    }
    if (document.querySelector('header.viewer-header') !== null) {
      return 'match';
    }
    return 'pending';
  });
}
/** 公開ページが期待の表示になるまで待つ（既定 60 秒。自動更新は 30 秒ごと）。時間切れは例外。 */
export async function waitViewer(page, expected, timeout = 60000) {
  await waitUntil(async () => (await viewerState(page)) === expected, { timeout, interval: 1000, description: `公開ページが ${expected} になる（現在 ${await viewerState(page)}）` });
}
/** 公開ページが一定時間（既定 35 秒）変わらないことを確かめる。変われば例外。 */
export async function holdViewer(page, expected, ms = 35000) {
  const limit = Date.now() + ms;
  while (Date.now() < limit) {
    const state = await viewerState(page);
    if (state !== expected) {
      throw new Error(`公開ページの表示が ${expected} から ${state} に変わりました`);
    }
    await sleep(2000);
  }
}
/** 公開ページの画面内に「練習」「交流戦」を切り替える部品（タブ・ボタン・リンク）があるか。 */
export async function viewerHasModeSwitch(page) {
  return page.evaluate(() => {
    const controls = [...document.querySelectorAll('a, button, [role=tab]')];
    return controls.some((el) => ['練習', '交流戦'].includes(el.textContent.trim().replace(/^✓\s*/, '')));
  });
}
