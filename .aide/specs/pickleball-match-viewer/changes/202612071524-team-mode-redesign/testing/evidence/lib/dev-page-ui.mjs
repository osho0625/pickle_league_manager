// 開発者ページ（dev/index.html）を画面操作する補助部品と、後片付け用の補助。セレクタ・文言は src/presentation/dev/ の実装に合わせてある。
// PIN は入力欄へ渡すだけで、戻り値・ログには含めない。DB を直接触るのは準備・後片付けだけ（接続先がローカルでなければ seed.mjs の connect が拒否する）。
import { devUrl, sleep, waitUntil } from './harness.mjs';
import { connect, setDevPin } from './seed.mjs';

export const DEV_LOGIN_ERR = '開発者PINが正しくありません';
export const LOCK_PATTERN = /(\d+)分後に再試行してください/;
export const TEAM_ID_HINT = '英小文字・数字・ハイフン。3〜30文字。作成後は変更できません';
export const PIN_ADVICE = '推測されにくい PIN を使ってください（12文字以上を推奨。8文字未満は受け付けません）';
export const RESET_PIN_NOTE = 'このチームの全端末のログインが切れます';
export const ID_TAKEN_TEXT = 'このチームIDはすでに使われています';
export const ID_RESERVED_TEXT = 'このチームIDは予約されているため使えません';
export const NOT_FOUND_TEXT = 'チームが見つかりません';

/** 開発者ページを開く（ログイン画面）。 */
export async function openDev(page) {
  await page.goto(devUrl());
  await page.waitForSelector('#dev-pin-input', { timeout: 20000 });
}

/** 開発者PINでログインを試みる。結果（一覧が出たか・ログイン画面の通知）を返す。 */
export async function devLogin(page, pin) {
  await page.fill('#dev-pin-input', pin);
  const responded = page.waitForResponse((response) => response.url().includes('/rpc/dev_login'), { timeout: 20000 }).catch(() => null);
  await page.click('#dev-login-submit');
  await responded;
  await sleep(300);
  await waitUntil(
    async () => (await page.locator('button[data-action=create]').count()) > 0 || (await devLoginMessage(page)) !== null,
    { timeout: 20000, description: '開発者ログインの結果表示' },
  );
  return { ok: (await page.locator('button[data-action=create]').count()) > 0, message: await devLoginMessage(page) };
}

/** ログイン画面の通知（非表示なら null）。 */
export async function devLoginMessage(page) {
  const loc = page.locator('#dev-login-message');
  if ((await loc.count()) === 0 || !(await loc.isVisible())) {
    return null;
  }
  const text = ((await loc.textContent()) ?? '').trim();
  return text === '' ? null : text;
}

/** 開発者ページを開いてログインした状態にする。 */
export async function openDevLoggedIn(page, pin) {
  await openDev(page);
  const result = await devLogin(page, pin);
  if (!result.ok) {
    throw new Error(`開発者ログインに失敗しました（${result.message ?? '不明'}）`);
  }
}

/** 一覧の各行（チームIDと表示名）。 */
export async function teamRows(page) {
  return page.evaluate(() =>
    [...document.querySelectorAll('li.team-row')].map((li) => ({
      id: li.getAttribute('data-team-id') ?? '',
      name: li.querySelector('.team-name')?.textContent ?? '',
      actions: [...li.querySelectorAll('button')].map((b) => (b.textContent ?? '').trim()),
    })),
  );
}

/** 一覧を読み直す（「更新」ボタン）。 */
export async function reloadList(page) {
  await page.click('button[data-action=reload]');
  await sleep(500);
  await page.waitForSelector('button[data-action=create]', { timeout: 15000 });
}

/** 成功通知（一覧の上の p.notice）の文言。 */
export async function devNotice(page) {
  const loc = page.locator('p.notice');
  if ((await loc.count()) === 0 || !(await loc.first().isVisible())) {
    return '';
  }
  return ((await loc.first().textContent()) ?? '').trim();
}

/** ダイアログの失敗表示（チームID欄の下／ダイアログ全体）。両方とも空なら null。 */
export async function dialogErrors(page) {
  const read = async (selector) => {
    const loc = page.locator(selector);
    if ((await loc.count()) === 0 || !(await loc.first().isVisible())) {
      return '';
    }
    return ((await loc.first().textContent()) ?? '').trim();
  };
  const teamId = await read('#dev-team-id-error');
  const form = await read('#dev-dialog-error');
  return teamId === '' && form === '' ? null : { teamId, form };
}

async function clearDialogErrors(page) {
  await page.evaluate(() => {
    for (const id of ['dev-team-id-error', 'dev-dialog-error']) {
      const el = document.getElementById(id);
      if (el !== null) {
        el.textContent = '';
        el.hidden = true;
      }
    }
  });
}

/** ダイアログの送信ボタンを押し、閉じるか失敗が出るまで待つ。戻り値は {closed, errors}。 */
export async function submitDialog(page) {
  await clearDialogErrors(page);
  await page.click('[data-role=dialog-submit]');
  await waitUntil(
    async () => (await page.locator('#dev-dialog').count()) === 0 || (await dialogErrors(page)) !== null || (await page.locator('#dev-login-submit').count()) > 0,
    { timeout: 20000, description: 'ダイアログ操作の結果表示' },
  );
  const closed = (await page.locator('#dev-dialog').count()) === 0;
  return { closed, errors: closed ? null : await dialogErrors(page) };
}

/** 「チームを作成」を開いて入力し送信する。 */
export async function createTeamViaUi(page, { id, name, pin }) {
  if ((await page.locator('#dev-dialog').count()) === 0) {
    await page.click('button[data-action=create]');
    await page.waitForSelector('#dev-team-id', { timeout: 10000 });
  }
  await page.fill('#dev-team-id', id);
  await page.fill('#dev-display-name', name);
  await page.fill('#dev-new-pin', pin);
  return submitDialog(page);
}

/** 閉じるボタンでダイアログを閉じる。 */
export async function closeDialog(page) {
  if ((await page.locator('#dev-dialog').count()) > 0) {
    await page.click('#dev-dialog button[data-action=close-dialog]');
    await waitUntil(async () => (await page.locator('#dev-dialog').count()) === 0, { description: 'ダイアログが閉じる' });
  }
}

/** 行の操作ボタンを押してダイアログを開く（action は show-qr / rename / reset-pin / delete）。 */
export async function openRowAction(page, teamId, action) {
  await page.click(`li.team-row[data-team-id="${teamId}"] button[data-action=${action}]`);
  await page.waitForSelector('#dev-dialog', { timeout: 10000 });
}

/** ページ全体（属性を含む HTML・全 input の現在値・可視文字）に文字列が含まれるか。 */
export async function pageHolds(page, secret) {
  return page.evaluate((needle) => {
    const html = document.documentElement.outerHTML;
    const values = [...document.querySelectorAll('input,textarea')].map((el) => el.value ?? '');
    return html.includes(needle) || document.body.innerText.includes(needle) || values.some((v) => v.includes(needle));
  }, secret);
}

/**
 * 画面に「見える形」で文字列が出ているか（属性を含む HTML・可視文字・伏せ字でない入力欄の値）。
 * type=password の入力欄の値は伏せ字で表示されるため数えない（ログイン失敗後は入力欄に PIN が残るのが仕様。ログイン成功時にだけ空にする）。
 */
export async function pageShows(page, secret) {
  return page.evaluate((needle) => {
    const html = document.documentElement.outerHTML;
    const values = [...document.querySelectorAll('input,textarea')].filter((el) => el.type !== 'password').map((el) => el.value ?? '');
    return html.includes(needle) || document.body.innerText.includes(needle) || values.some((v) => v.includes(needle));
  }, secret);
}

/** 開発者PINのロック・失敗回数を解除する（seed.mjs の setDevPin と同じ。10分待たずに続きを試験するため）。 */
export async function resetDevLock(devPin) {
  await setDevPin(devPin);
}

/** 試験用チームを開発者RPC（dev_delete_team）で削除する。成功なら true。 */
export async function deleteTeam(devPin, teamId) {
  const client = await connect();
  try {
    const result = await client.query('select public.dev_delete_team($1, $2, $3) as r', [devPin, teamId, teamId]);
    return result.rows[0]?.r?.ok === true;
  } finally {
    await client.end();
  }
}

/** 運営トークンの数（チーム）。PIN再設定・削除の後に 0 になることの補助確認用。 */
export async function tokenCount(teamId) {
  const client = await connect();
  try {
    const result = await client.query('select count(*)::int as n from private.admin_token where team_id = $1', [teamId]);
    return result.rows[0].n;
  } finally {
    await client.end();
  }
}
