// 交流戦（運営の編集・取込・進行）と閲覧ページを画面操作する補助部品。exchange-match / dev-page / data-migration の各試験が共用する。
// セレクタ・文言は src/presentation/admin/（render-edit・render-import・render-progress・render-dialog・render-events・render-settings）
// と src/presentation/viewer/（render-app・render-home・render-round・render-round-nav・render-picker）の実装に合わせてある。
import { newDevice, sleep, viewerUrl, waitUntil } from './harness.mjs';
import { isLoginScreen, login, openAdmin, writeOp } from './admin-ui.mjs';
import { createFreshTeam } from './seed.mjs';

/** 取込用の試合表（8名・3ラウンド・2コート。R3 のコートBに OPEN が1枠）。supabase/tests/rehearsal/prod-like-seed.sql と同じ並び。 */
export const DEFAULT_ROWS = [
  ['1', 'A', '山田・佐藤', '田中・伊藤'],
  ['1', 'B', '鈴木・高橋', '渡辺・中村'],
  ['2', 'A', '山田・鈴木', '田中・渡辺'],
  ['2', 'B', '佐藤・高橋', '伊藤・中村'],
  ['3', 'A', '山田・佐藤', '田中・伊藤'],
  ['3', 'B', '鈴木・OPEN', '渡辺・中村'],
];
/** 別チーム用の試合表（DEFAULT_ROWS と名前が重ならない）。 */
export const OTHER_ROWS = [
  ['1', 'A', '青木・上田', '江口・大野'],
  ['1', 'B', '岡田・加藤', '木村・工藤'],
  ['2', 'A', '青木・岡田', '江口・木村'],
  ['2', 'B', '上田・加藤', '大野・工藤'],
];

/** 取込用 CSV（UTF-8・BOM付き・CRLF）のバイト列。 */
export function buildMatchCsv(rows = DEFAULT_ROWS) {
  const lines = ['ラウンド,コート,ペア1,ペア2', ...rows.map((row) => row.join(','))];
  return Buffer.from(`\uFEFF${lines.join('\r\n')}\r\n`, 'utf8');
}

/** ハッシュ（#/edit など）を変えて画面を移す。 */
export async function gotoHash(page, hash) {
  await page.evaluate((value) => {
    location.hash = value;
  }, hash);
  await sleep(250);
}

/** 画面の通知欄（p.notice）の文言。非表示なら空。 */
export async function noticeText(page) {
  const loc = page.locator('p.notice').first();
  if ((await loc.count()) === 0 || !(await loc.isVisible())) {
    return '';
  }
  return ((await loc.textContent()) ?? '').trim();
}

/** 画面に出ている失敗表示（通知欄の error・ログイン画面のエラー・role=alert の中身）の文言一覧。 */
export async function visibleErrors(page) {
  return page.evaluate(() =>
    [...document.querySelectorAll('p.notice.error, .login-message.err, [role=alert]')]
      .filter((el) => !el.hidden && el.getClientRects().length > 0 && (el.textContent ?? '').trim() !== '')
      .map((el) => (el.textContent ?? '').trim()),
  );
}

/** PIN の入力欄・確認ダイアログが出ていないか（書き込み操作で PIN を求められていないことの確認）。 */
export async function pinPromptShown(page) {
  return (
    (await page.locator('#pin-input').count()) > 0 ||
    (await page.locator('dialog[open] input[type=password]').count()) > 0 ||
    (await isLoginScreen(page))
  );
}

/** 専用チームを作り、運営ページを開いてログインした端末（タブ）を返す。モードは未選択のまま。 */
export async function operatorFor(browser, devPin, label, tracker, kind = 'pc') {
  const team = await createFreshTeam(devPin, label);
  const context = await newDevice(browser, kind);
  tracker.push(context);
  const page = await context.newPage();
  await openAdmin(page);
  const result = await login(page, team.teamId, team.operatorPin);
  if (!result.ok) {
    throw new Error(`運営ログインに失敗しました（${result.message ?? '不明'}）`);
  }
  return { team, context, page };
}

/** モード「交流戦」を選び、イベントを新規作成して現在イベントにする（取込はしない）。 */
export async function createCurrentEvent(page, eventName = '証跡大会') {
  const mode = await writeOp(page, 'match');
  if (mode !== 'accepted') {
    throw new Error(`モード「交流戦」を保存できませんでした（${mode}）`);
  }
  await gotoHash(page, '#/events');
  await page.click('button[data-action=new-event]');
  await page.fill('#dialog-input', eventName);
  await page.click('dialog#admin-dialog button[data-action=dialog-confirm]');
  await page.waitForSelector('form[data-form=settings]', { timeout: 20000 });
  await gotoHash(page, '#/events');
  await page.click('button[data-action=make-current]:not([disabled])');
  await page.click('dialog#admin-dialog button[data-action=dialog-confirm]');
  await page.waitForSelector('.event-card .badge.now', { timeout: 20000 });
}

/** 取込タブで CSV を選んで確定し、完了表示の文言を返す。 */
export async function importMatchTable(page, rows = DEFAULT_ROWS) {
  await gotoHash(page, '#/import');
  await page.setInputFiles('#import-file', { name: '試合表.csv', mimeType: 'text/csv', buffer: buildMatchCsv(rows) });
  await page.waitForSelector('dl.summary', { timeout: 20000 });
  await waitUntil(async () => !(await page.locator('button[data-action=commit-import]').isDisabled()), { timeout: 20000, description: '取込を確定のボタンが押せる状態' });
  await page.click('button[data-action=commit-import]');
  await page.waitForSelector('.done-box', { timeout: 30000 });
  return ((await page.locator('.done-box .ok').textContent()) ?? '').trim();
}

/** 専用チームを作り、ログイン→交流戦→イベント作成→取込までを済ませた端末を返す。 */
export async function matchOperatorFor(browser, devPin, label, tracker, { rows = DEFAULT_ROWS, kind = 'pc' } = {}) {
  const operator = await operatorFor(browser, devPin, label, tracker, kind);
  await createCurrentEvent(operator.page);
  const done = await importMatchTable(operator.page, rows);
  return { ...operator, importMessage: done };
}

/** 編集タブで対象ラウンドを開く。 */
export async function openEditRound(page, round) {
  await gotoHash(page, '#/edit');
  await page.waitForSelector('button[data-action=select-edit-round]', { timeout: 20000 });
  await page.click(`button[data-action=select-edit-round][data-round="${round}"]`);
  await waitUntil(async () => (await page.locator(`button[data-action=select-edit-round][data-round="${round}"]`).getAttribute('aria-pressed')) === 'true', { description: `編集のラウンド R${round} の選択` });
}

const slotSelector = (round, court, position) => `button.slot[data-round="${round}"][data-court="${court}"][data-position="${position}"]`;

/** 編集タブの枠の表示文言（OPEN は「OPEN ＋割当」）。 */
export async function slotText(page, round, court, position) {
  await openEditRound(page, round);
  return ((await page.locator(slotSelector(round, court, position)).first().innerText()) ?? '').trim();
}

/** 枠の表示文言が expected になるまで待ち（保存の反映待ち）、最後に読めた文言を返す。時間切れでも例外にしない。 */
export async function waitSlotText(page, round, court, position, expected, timeout = 15000) {
  await openEditRound(page, round);
  let last = '';
  try {
    await waitUntil(
      async () => {
        last = ((await page.locator(slotSelector(round, court, position)).first().innerText()) ?? '').trim();
        return last === expected;
      },
      { timeout, description: `R${round} コート${court} の枠が「${expected}」になる` },
    );
  } catch {
    // 最後に読めた文言を返して、呼び出し側が期待との不一致として記録する
  }
  return last;
}

/** 通知欄の文言が pattern に合うまで待ち、最後に読めた文言を返す。時間切れでも例外にしない。 */
export async function waitNotice(page, pattern, timeout = 15000) {
  let last = '';
  try {
    await waitUntil(
      async () => {
        last = await noticeText(page);
        return pattern.test(last);
      },
      { timeout, description: '通知欄の表示' },
    );
  } catch {
    // 最後に読めた文言を返す
  }
  return last;
}

/** 編集タブの休憩者行の文言。 */
export async function restLine(page, round) {
  await openEditRound(page, round);
  return ((await page.locator('p.rest-line').first().innerText()) ?? '').replace(/\s+/g, ' ').trim();
}

async function slotIdle(page) {
  await waitUntil(async () => (await page.locator('button.slot[aria-busy=true]').count()) === 0 && (await page.locator('dialog#admin-dialog[open]').count()) === 0, { description: '枠の保存と操作ダイアログの完了' });
}

/** 名前を変更する（DLG-4 → DLG-5。同名の枠が他にもあれば DLG-9 で範囲 scope を選ぶ）。 */
export async function renameSlot(page, { round, court, position, newName, scope = 'SLOT' }) {
  await openEditRound(page, round);
  await page.click(slotSelector(round, court, position));
  await page.click('dialog#admin-dialog button[data-action=slot-rename]');
  await page.fill('#dialog-input', newName);
  await page.click('dialog#admin-dialog button[data-action=dialog-confirm]');
  await waitUntil(
    async () => (await page.locator('dialog#admin-dialog button[data-action=rename-scope]').count()) > 0 || (await page.locator('dialog#admin-dialog[open]').count()) === 0,
    { description: '名前変更の保存または範囲の確認' },
  );
  if ((await page.locator('dialog#admin-dialog button[data-action=rename-scope]').count()) > 0) {
    await page.click(`dialog#admin-dialog button[data-action=rename-scope][data-scope=${scope}]`);
  }
  await slotIdle(page);
}

/** 名前の枠を「消してOPENにする」。 */
export async function openSlot(page, { round, court, position }) {
  await openEditRound(page, round);
  await page.click(slotSelector(round, court, position));
  await page.click('dialog#admin-dialog button[data-action=slot-open]');
  await slotIdle(page);
}

/** OPEN の枠に休憩者 name を割り当てる（DLG-6）。 */
export async function assignRest(page, { round, court, position, name }) {
  await openEditRound(page, round);
  await page.click(slotSelector(round, court, position));
  await page.click(`dialog#admin-dialog button[data-action=select-rest][data-name="${name}"]`);
  await page.click('dialog#admin-dialog button[data-action=dialog-confirm]');
  await slotIdle(page);
}

/** 進行タブの現在ラウンド表示（「未開始」「R1」…）。 */
export async function currentRoundText(page) {
  await gotoHash(page, '#/progress');
  await page.waitForSelector('.current-card output.big', { timeout: 20000 });
  return ((await page.locator('.current-card output.big').textContent()) ?? '').trim();
}

/** 進行タブで「次へ」を押し、表示が変わるまで待つ。新しい表示を返す。 */
export async function stepNext(page) {
  const before = await currentRoundText(page);
  await page.click('button[data-action=next-round]:not([disabled])');
  await waitUntil(async () => (await page.locator('.current-card output.big').textContent())?.trim() !== before, { description: `現在ラウンドの切替（${before} から）` });
  return ((await page.locator('.current-card output.big').textContent()) ?? '').trim();
}

/** 設定タブで1試合の長さを変更して保存し、「保存しました」を待つ。 */
export async function saveMatchMinutes(page, minutes) {
  await gotoHash(page, '#/settings');
  await page.waitForSelector('#field-matchMinutes', { timeout: 20000 });
  await page.fill('#field-matchMinutes', String(minutes));
  await page.click('form[data-form=settings] button[type=submit]');
  await waitUntil(async () => ((await page.locator('.sticky-actions p.ok').textContent()) ?? '').includes('保存しました'), { description: '設定の保存完了表示' });
}

/** 「元に戻す」トーストの文言（なければ null）。 */
export async function toastText(page) {
  const loc = page.locator('.toast').first();
  return (await loc.count()) === 0 ? null : (((await loc.textContent()) ?? '').replace(/\s+/g, ' ').trim());
}

/** 「元に戻す」を押す。 */
export async function pressUndo(page) {
  await page.click('.toast button[data-action=undo]');
}

// ---- 閲覧ページ ----

/** 閲覧ページを開き、描画が落ち着くまで待つ（読み込み中の骨組みが消える）。 */
export async function openViewer(page, teamId, hash = '') {
  await page.goto(`${viewerUrl(teamId)}${hash}`);
  await page.waitForSelector('.common-header', { timeout: 20000 });
  await waitUntil(async () => (await page.locator('.skeleton').count()) === 0, { timeout: 25000, description: '閲覧ページの読み込み完了' });
}

/** 閲覧ページのハッシュを変える。 */
export async function viewerHash(page, hash) {
  await gotoHash(page, hash);
  await sleep(300);
}

/** 閲覧ページの現在の画面（main または state-screen）の文言。 */
export async function viewerText(page) {
  return ((await page.locator('#app').innerText()) ?? '').replace(/\s+/g, ' ').trim();
}

/** 閲覧ページのラウンド表（#/round）から、表示ラウンド番号と各コートの名前（行ごと）を読む。 */
export async function readRoundTable(page) {
  await page.waitForSelector('section.round-view', { timeout: 20000 });
  return page.evaluate(() => {
    const view = document.querySelector('section.round-view');
    const rows = [...view.querySelectorAll('tr.round-court')].map((tr) => [...tr.querySelectorAll('td.name-cell')].map((td) => (td.textContent ?? '').trim()));
    return { round: Number(view.getAttribute('data-round')), isCurrent: view.getAttribute('data-current') === 'true', rows, text: (view.textContent ?? '').replace(/\s+/g, ' ').trim() };
  });
}

/** 閲覧ページで名前を選ぶ（#open-picker → 名前ボタン）。 */
export async function pickViewerName(page, name) {
  await page.click('#open-picker');
  await page.waitForSelector('dialog#picker[open]', { timeout: 10000 });
  await page.click(`dialog#picker button[data-action=pick-name][data-name="${name}"]`);
  await waitUntil(async () => (await page.locator('dialog#picker[open]').count()) === 0, { description: '名前選択シートが閉じる' });
}

/** 条件が満たされるまで閲覧ページを待つ。自動更新（15秒ごと）で追従しなければ再読み込みで確かめる。 */
export async function waitViewer(page, predicate, description, { timeout = 60000, reloadAfterMs = 25000 } = {}) {
  const started = Date.now();
  let reloaded = false;
  await waitUntil(
    async () => {
      if (await predicate()) {
        return true;
      }
      if (!reloaded && Date.now() - started > reloadAfterMs) {
        reloaded = true;
        await page.reload();
        await page.waitForSelector('.common-header', { timeout: 20000 });
      }
      return false;
    },
    { timeout, interval: 500, description },
  );
  return reloaded;
}

/** チームの閲覧ページで、body の背景色（rgb）を返す。 */
export async function bodyBackground(page) {
  return page.evaluate(() => getComputedStyle(document.body).backgroundColor);
}

/** 編集タブで対象ラウンドの全枠（コート・位置・表示文言）を読む。 */
export async function readEditSlots(page, round) {
  await openEditRound(page, round);
  return page.evaluate(() =>
    [...document.querySelectorAll('button.slot')].map((button) => ({
      court: button.getAttribute('data-court') ?? '',
      position: Number(button.getAttribute('data-position')),
      text: (button.textContent ?? '').trim(),
    })),
  );
}
