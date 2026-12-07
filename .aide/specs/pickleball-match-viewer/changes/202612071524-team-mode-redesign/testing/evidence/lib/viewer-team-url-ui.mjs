// 公開ページ（閲覧ページ）の画面状態の読み取りと、試験用チームの準備（viewer-team-url.mjs・mode-select.mjs 共用）。
// セレクタ・文言は src/presentation/viewer/ と src/presentation/admin/ の実装に合わせてある。PIN は入力欄へ渡すだけで記録しない。
import { devUrl, newDevice, sleep, viewerUrl, waitUntil } from './harness.mjs';
import { addPracticeMember, login, openAdmin, writeOp } from './admin-ui.mjs';
import { countPracticeMembers, createFreshTeam } from './seed.mjs';
/** 端末の記憶（チーム）の localStorage キー。 */
export const TEAM_KEY = 'pickle.viewer.team.v1';
/** 端末の記憶（選択した名前）の localStorage キー。値は {teamId, name} の JSON。 */
export const NAME_KEY = 'pickle.viewer.selectedName.v2';
export const TITLE_NOT_SPECIFIED = 'チームが指定されていません';
export const DETAIL_NOT_SPECIFIED = '運営から案内されたリンクまたは QR から開いてください';
export const TITLE_NOT_FOUND = 'チームが見つかりません';
export const DETAIL_NOT_FOUND = 'リンクが正しいか、運営にご確認ください';
export const TITLE_UNPUBLISHED = 'まだ公開されていません';
export const TITLE_NO_EVENT = '現在表示できる交流戦がありません';
const KIND_OF_TITLE = new Map([
  [TITLE_NOT_SPECIFIED, 'NotSpecified'],
  [TITLE_NOT_FOUND, 'NotFound'],
  [TITLE_UNPUBLISHED, 'Unpublished'],
  [TITLE_NO_EVENT, 'NoEvent'],
]);
/** 公開ページの今の状態。kind: NotSpecified / NotFound / Unpublished / NoEvent / Practice / Match / Other / Loading。 */
export async function viewerState(page) {
  const raw = await page.evaluate(() => {
    const q = (selector) => document.querySelector(selector);
    const text = (selector) => q(selector)?.textContent?.trim() ?? '';
    return {
      stateTitle: text('main.state-screen h2'),
      stateDetail: text('main.state-screen h2 + p'),
      alertRole: q('main.state-screen section[role=alert]') !== null,
      practice: q('main.practice-main') !== null,
      match: q('header.viewer-header') !== null,
      paddle: q('header.common-header button.paddle-icon') !== null,
      teamTitle: text('header.common-header .team-title'),
    };
  });
  let kind = 'Loading';
  if (raw.practice) {
    kind = 'Practice';
  } else if (raw.match) {
    kind = 'Match';
  } else if (raw.stateTitle !== '') {
    kind = KIND_OF_TITLE.get(raw.stateTitle) ?? 'Other';
  }
  return { kind, ...raw };
}
/** 公開ページを開き、読み込み中でなくなるまで待って状態を返す。teamId を省略すると ?team= なしのURL。 */
export async function openViewer(page, teamId) {
  await page.goto(viewerUrl(teamId));
  return waitViewer(page, null, 20000);
}
/** 読み込み中でなくなるまで（kinds を渡したらその状態になるまで）待つ。経過ミリ秒つきで状態を返す。 */
export async function waitViewer(page, kinds, timeout = 20000) {
  const started = Date.now();
  let last = null;
  await waitUntil(
    async () => {
      last = await viewerState(page);
      return kinds === null ? last.kind !== 'Loading' : kinds.includes(last.kind);
    },
    { timeout, interval: 500, description: `公開ページの表示（${kinds === null ? '読み込み完了' : kinds.join('/')}）` },
  );
  return { ...last, elapsedMs: Date.now() - started };
}
/** 公開ページの操作できる要素（ボタン・リンク・タブ・入力）の文言の一覧。 */
export async function viewerControlTexts(page) {
  return page.evaluate(() =>
    [...document.querySelectorAll('#app button, #app a, #app [role=tab], #app [role=button], #app input, #app select, #app textarea')].map((element) =>
      (element.innerText || element.value || element.getAttribute('aria-label') || '').trim(),
    ),
  );
}
/** 端末の記憶の値（なければ null）。 */
export async function readStorage(page, key) {
  return page.evaluate((k) => localStorage.getItem(k), key);
}
/** 保存領域だけを引き継いだ新しい文脈（ブラウザを閉じて開き直した状態）を作る。元の文脈は閉じる。 */
export async function reopenDevice(browser, context, kind = 'phone') {
  const saved = await context.storageState();
  await context.close();
  const options =
    kind === 'phone'
      ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
      : { viewport: { width: 1280, height: 800 } };
  return browser.newContext({ storageState: saved, locale: 'ja-JP', ...options });
}
/** 運営ページのハッシュを切り替える。 */
export async function gotoHash(page, hash) {
  await page.evaluate((value) => {
    window.location.hash = value;
  }, hash);
  await sleep(300);
}
/**
 * 交流戦モードの運営ページでイベントを新規作成し、現在イベント（参加者の画面に出るイベント）にする。
 * 作成直後に現在イベントになっていなければ、イベント管理の「現在イベントにする」を押す。
 */
export async function createCurrentEvent(page, eventName) {
  await gotoHash(page, '#/events');
  await page.waitForSelector('button[data-action=new-event]', { timeout: 15000 });
  await page.click('button[data-action=new-event]');
  await page.waitForSelector('#dialog-input', { timeout: 15000 });
  await page.fill('#dialog-input', eventName);
  await page.click('#admin-dialog button[data-action=dialog-confirm]');
  await waitUntil(async () => (await page.evaluate(() => window.location.hash)) === '#/settings', { timeout: 20000, description: 'イベント作成後の設定画面' });
  await gotoHash(page, '#/events');
  await page.waitForSelector('li.event-card', { timeout: 15000 });
  if ((await page.locator('li.event-card .badge.now').count()) === 0) {
    await page.locator('button[data-action=make-current]:not([disabled])').first().click();
    await page.click('#admin-dialog button[data-action=dialog-confirm]');
    await waitUntil(async () => (await page.locator('li.event-card .badge.now').count()) > 0, { timeout: 20000, description: '現在イベントの表示' });
  }
}
/**
 * 試験用チームを作り、運営ページで準備する（モード選択・名簿・イベント）。準備に使った端末は閉じる。
 * @param browser Playwright のブラウザ
 * @param devPin 開発者PIN（チーム作成用）
 * @param label チームの添え字（表示名「証跡 <label>」になる）
 * @param options mode: 'practice'|'match'|null（null は選ばない）、roster: 名簿に入れる名前、event: 交流戦のイベントを作って現在にする
 */
export async function prepareTeam(browser, devPin, label, { mode = null, roster = [], event = false } = {}) {
  const team = await createFreshTeam(devPin, label);
  if (mode === null) {
    return team;
  }
  const context = await newDevice(browser, 'pc');
  try {
    const page = await context.newPage();
    await openAdmin(page);
    const result = await login(page, team.teamId, team.operatorPin);
    if (!result.ok) {
      throw new Error(`準備のログインに失敗しました（${label}）`);
    }
    if (event) {
      if ((await writeOp(page, 'match')) !== 'accepted') {
        throw new Error(`準備の交流戦選択に失敗しました（${label}）`);
      }
      await createCurrentEvent(page, `証跡イベント ${label}`);
    }
    if ((await writeOp(page, mode)) !== 'accepted') {
      throw new Error(`準備のモード選択に失敗しました（${label}）`);
    }
    for (const [index, name] of roster.entries()) {
      await addPracticeMember(page, name);
      await waitUntil(async () => (await countPracticeMembers(team.teamId)) >= index + 1, { timeout: 20000, description: `名簿の保存（${name}）` });
    }
  } finally {
    await context.close().catch(() => null);
  }
  return team;
}
/** 開発者ページでチームを削除する（確認欄にチームIDを入力）。開発者PINは入力欄へ渡すだけ。 */
export async function deleteTeamOnDevPage(browser, devPin, teamId) {
  const context = await newDevice(browser, 'pc');
  try {
    const page = await context.newPage();
    await page.goto(devUrl());
    await page.waitForSelector('#dev-pin-input', { timeout: 20000 });
    await page.fill('#dev-pin-input', devPin);
    await page.click('#dev-login-submit');
    const row = page.locator(`li.team-row[data-team-id="${teamId}"]`);
    await row.waitFor({ timeout: 20000 });
    await row.locator('button[data-action=delete]').click();
    await page.waitForSelector('#dev-confirm-id', { timeout: 15000 });
    await page.fill('#dev-confirm-id', teamId);
    await page.click('[data-role=dialog-submit]');
    await waitUntil(async () => (await page.locator(`li.team-row[data-team-id="${teamId}"]`).count()) === 0, { timeout: 20000, description: '削除したチームが一覧から消える' });
  } finally {
    await context.close().catch(() => null);
  }
}
