// 運営ページ（admin/index.html）を画面操作する共通部品。セレクタ・文言は src/presentation/admin/ の実装に合わせてある。
// PIN は入力欄へ渡すだけで、戻り値・ログには含めない。
import { adminUrl, sleep, waitUntil } from './harness.mjs';

export const LOGIN_MESSAGE_ERR = 'チームIDまたはPINが正しくありません';
export const TOKEN_REJECTED_MESSAGE = 'ログインの有効期限が切れました。もう一度ログインしてください';
export const LOCK_MESSAGE_PATTERN = /複数回失敗したため、(\d+)秒後に再試行してください/;
export const MODE_HEADING = 'モードを選んでください';

/** 運営ページを開き、描画が落ち着くまで待つ（ログイン画面か運営画面の見出し/ヘッダーが出る）。 */
export async function openAdmin(page, hash = '') {
  await page.goto(adminUrl(hash));
  await page.waitForSelector('#login-submit, header.admin-header', { timeout: 20000 });
}

/** 運営ページのURLを開き直す（再読み込み・開き直し相当）。 */
export async function reloadAdmin(page) {
  await page.reload();
  await page.waitForSelector('#login-submit, header.admin-header', { timeout: 20000 });
}

export const isLoginScreen = async (page) => (await page.locator('#login-submit').count()) > 0;
export const isModeSelect = async (page) => (await page.locator('main.mode-select').count()) > 0;
export const hasLoginInputs = async (page) =>
  (await page.locator('#team-id-input').count()) > 0 && (await page.locator('#pin-input').count()) > 0;

/** ログイン画面のメッセージ（非表示なら null）。 */
export async function loginMessage(page) {
  const loc = page.locator('#login-message');
  if ((await loc.count()) === 0 || !(await loc.isVisible())) {
    return null;
  }
  return (await loc.textContent())?.trim() ?? null;
}

/** チームID・PINを入力する（送信はしない）。 */
export async function fillLogin(page, teamId, pin) {
  await page.fill('#team-id-input', teamId);
  await page.fill('#pin-input', pin);
}

/** ログインボタンを押し、結果（モード選択・メッセージ付きのログイン画面）が出るまで待つ。 */
export async function submitLogin(page) {
  // 前回と同じ文言が残っていても取り違えないよう、ログイン RPC の応答を待ってから画面の落ち着きを見る。
  const responded = page.waitForResponse((response) => response.url().includes('/rpc/team_login'), { timeout: 20000 }).catch(() => null);
  await page.click('#login-submit');
  await responded;
  await sleep(300);
  await waitUntil(
    async () => (await isModeSelect(page)) || ((await isLoginScreen(page)) && (await loginMessage(page)) !== null),
    { timeout: 20000, description: 'ログインの結果表示' },
  );
  return { ok: await isModeSelect(page), message: await loginMessage(page) };
}

/** 入力してログインし、結果を返す。 */
export async function login(page, teamId, pin) {
  await fillLogin(page, teamId, pin);
  return submitLogin(page);
}

/** ヘッダーの「ログアウト」を押して、ログイン画面に戻るまで待つ。 */
export async function logout(page) {
  await page.click('button[data-action=logout]');
  await page.waitForSelector('#login-submit', { timeout: 15000 });
}

/** localStorage・sessionStorage のキーごとの値（PIN の有無の判定専用。呼び出し側は値をログに出さない）。 */
export async function dumpStorage(page) {
  return page.evaluate(() => ({
    local: Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k) ?? ''])),
    session: Object.fromEntries(Object.keys(sessionStorage).map((k) => [k, sessionStorage.getItem(k) ?? ''])),
  }));
}

/** 保存領域のどこかに文字列 secret が含まれるか（キー名・値の両方を見る）。 */
export async function storageContains(page, secret) {
  const dump = await dumpStorage(page);
  return [dump.local, dump.session].some((area) =>
    Object.entries(area).some(([key, value]) => key.includes(secret) || value.includes(secret)),
  );
}

/** 保存されているログイン（トークンを持つ項目）の一覧。トークンの値は返さず、キーとチームIDだけ返す。 */
export async function storedLogins(page) {
  const dump = await dumpStorage(page);
  const found = [];
  for (const [area, entries] of [['local', dump.local], ['session', dump.session]]) {
    for (const [key, value] of Object.entries(entries)) {
      try {
        const parsed = JSON.parse(value);
        if (parsed !== null && typeof parsed === 'object' && typeof parsed.token === 'string' && parsed.token !== '') {
          found.push({ area, key, teamId: String(parsed.teamId ?? '') });
        }
      } catch {
        // JSON でない値はトークンの保存ではない
      }
    }
  }
  return found;
}

/**
 * 保存を伴う書き込みとして「モード選択」を押す。戻り値: 'accepted'（保存され次の画面へ進んだ）、
 * 'rejected'（ログイン画面に戻った）、'error'（モード選択画面に失敗文言が出た）。
 */
export async function writeOp(page, mode) {
  if (await isLoginScreen(page)) {
    return 'rejected';
  }
  if (!(await isModeSelect(page))) {
    await page.click('a[href="#/mode"]');
    await page.waitForSelector('main.mode-select', { timeout: 15000 });
  }
  await page.click(`button[data-action=select-mode][data-mode=${mode}]`);
  await waitUntil(
    async () =>
      (await isLoginScreen(page)) ||
      !(await isModeSelect(page)) ||
      (await page.locator('main.mode-select p.login-message.err:not([hidden])').count()) > 0,
    { timeout: 20000, description: 'モード選択の結果表示' },
  );
  if (await isLoginScreen(page)) {
    return 'rejected';
  }
  return (await isModeSelect(page)) ? 'error' : 'accepted';
}

/** 練習の名簿に1人追加する（練習モードの画面。保存を伴う書き込み）。画面が練習の名簿タブになるまで操作する。 */
export async function addPracticeMember(page, name) {
  await page.click('#practice-tab-roster');
  await page.fill('#practice-member-name', name);
  await page.click('#practice-member-add');
}
