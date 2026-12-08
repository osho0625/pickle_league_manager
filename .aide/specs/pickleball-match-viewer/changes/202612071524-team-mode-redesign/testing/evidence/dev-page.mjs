// 動作確認試験: test-dev-page-test-plan.md（DP-01〜DP-20）。ローカル Supabase + vite preview に対する実動作確認。
// 実行: run-all.mjs から（環境変数 EV_* と BASE_URL が必要）。PIN は画面の入力欄へ渡すだけで、記録・ログに出さない。
// チームIDは、他の試験スクリプトと衝突しないよう、試験書の例（test-a など）ではなく乱数つきの専用IDを使う。
import { createRecorder, launchBrowser, newDevice, sleep, viewerUrl, waitUntil } from './lib/harness.mjs';
import {
  LOGIN_MESSAGE_ERR, TOKEN_REJECTED_MESSAGE, addPracticeMember, isLoginScreen, login, loginMessage, openAdmin, storageContains, writeOp,
} from './lib/admin-ui.mjs';
import { repoRoot, runCli } from './lib/data-migration-ui.mjs';
import {
  DEV_LOGIN_ERR, ID_RESERVED_TEXT, ID_TAKEN_TEXT, LOCK_PATTERN, NOT_FOUND_TEXT, PIN_ADVICE, RESET_PIN_NOTE, TEAM_ID_HINT,
  closeDialog, createTeamViaUi, deleteTeam, devLogin, devNotice, openDev, openDevLoggedIn, openRowAction,
  pageHolds, resetDevLock, submitDialog, teamRows, tokenCount,
} from './lib/dev-page-ui.mjs';
import { matchOperatorFor, openViewer, operatorFor, readRoundTable, viewerText } from './lib/exchange-match-ui.mjs';
import { createFreshTeam, randomPin, randomTeamId, readSeedFromEnv } from './lib/seed.mjs';

const PLAN_ID = 'test-dev-page-test-plan';
const seed = readSeedFromEnv();
const rec = createRecorder(PLAN_ID);
const browser = await launchBrowser();
const contexts = [];
const createdTeams = [];

async function device(kind = 'pc') {
  const context = await newDevice(browser, kind);
  contexts.push(context);
  return { context, page: await context.newPage() };
}

/** 作ったチームを後片付けの対象に入れて返す。 */
function track(team) {
  createdTeams.push(team.teamId);
  return team;
}

// 公開ページの各画面に使う、読み取り専用の試験データ（最初に使うときに作る）。
const shared = {};
async function matchTeam() {
  shared.match ??= await (async () => {
    const operator = await matchOperatorFor(browser, seed.devPin, 'dpm', contexts);
    track(operator.team);
    return operator;
  })();
  return shared.match;
}
async function practiceTeam() {
  shared.practice ??= await (async () => {
    const operator = await operatorFor(browser, seed.devPin, 'dpp', contexts);
    track(operator.team);
    if ((await writeOp(operator.page, 'practice')) !== 'accepted') {
      throw new Error('モード「練習」を保存できませんでした');
    }
    return operator;
  })();
  return shared.practice;
}
async function unpublishedTeam() {
  shared.unpublished ??= track(await createFreshTeam(seed.devPin, 'dpu'));
  return shared.unpublished;
}

const paddleLocator = (page) => page.locator('.common-header .paddle-icon');

/** パドルのアイコンが左上にあり、48px 程度の大きさで、他の表示と重ならないことを確かめる。 */
async function checkPaddle(it, page, what) {
  const icon = paddleLocator(page);
  it.check((await icon.count()) === 1 && (await icon.isVisible()), `${what}: 左上のヘッダーにパドルのアイコンがある`);
  // 描画の入れ替え（再描画でヘッダーが差し替わる瞬間）に当たると boundingBox が null になるため、位置が取れるまで待つ。
  await waitUntil(async () => (await icon.boundingBox()) !== null, { timeout: 5000, description: 'パドルのアイコンの位置が取れる' }).catch(() => undefined);
  const box = await icon.boundingBox();
  const header = await page.locator('.common-header').boundingBox();
  const viewport = page.viewportSize();
  it.check(box !== null && box.x < (viewport?.width ?? 400) / 3 && box.y < 120, `${what}: アイコンは画面の左上にある（x=${Math.round(box?.x ?? -1)}, y=${Math.round(box?.y ?? -1)}）`);
  it.check(box !== null && box.width >= 44 && box.height >= 44, `${what}: アイコンの大きさが押しやすい（${Math.round(box?.width ?? 0)}x${Math.round(box?.height ?? 0)}px）`);
  const next = await page.locator('.common-header ~ *').first().boundingBox();
  it.check(header !== null && (next === null || next.y >= header.y + header.height - 1), `${what}: ヘッダーが次の表示と重ならない`);
}

async function tapPaddle(page, times, gapMs = 0) {
  for (let i = 0; i < times; i += 1) {
    await paddleLocator(page).click({ noWaitAfter: true });
    if (gapMs > 0 && i < times - 1) {
      await sleep(gapMs);
    }
  }
}
const onDevPage = (page) => /\/dev\/(index\.html)?$/.test(new URL(page.url()).pathname);

await rec.item('DP-01', 'パドルのアイコンが公開ページの左上に表示される', async (it) => {
  const operator = await matchTeam();
  const phone = await device('phone');
  it.watch(phone.page);
  await openViewer(phone.page, operator.team.teamId);
  await checkPaddle(it, phone.page, '交流戦の公開ページ（スマホ幅）');
  await it.shot(phone.page, '交流戦の公開ページの左上');
  const practice = await practiceTeam();
  await openViewer(phone.page, practice.team.teamId);
  await checkPaddle(it, phone.page, '練習の公開ページ（スマホ幅）');
  await it.shot(phone.page, '練習の公開ページの左上');
  it.scope('実機スマホ・本番 GitHub Pages での確認は未実施（実機・本番が必要）。スマホ幅（390x844）のブラウザで実施');
});

await rec.item('DP-02', 'パドルのアイコンが公開ページのすべての画面に出る', async (it) => {
  const phone = await device('phone');
  it.watch(phone.page);
  const match = await matchTeam();
  await openViewer(phone.page, match.team.teamId);
  await checkPaddle(it, phone.page, '1 交流戦の画面');
  const practice = await practiceTeam();
  await openViewer(phone.page, practice.team.teamId);
  await checkPaddle(it, phone.page, '2 練習の画面');
  await openViewer(phone.page, match.team.teamId);
  await phone.page.click('#open-picker');
  await phone.page.waitForSelector('dialog#picker[open]', { timeout: 10000 });
  it.check((await paddleLocator(phone.page).count()) === 1, '3 名前選択の画面: 名前選択シートを開いた状態でもヘッダーにパドルのアイコンがある（シートの裏）');
  await it.shot(phone.page, '名前選択の画面');
  const unpublished = await unpublishedTeam();
  await openViewer(phone.page, unpublished.teamId);
  it.check((await viewerText(phone.page)).includes('まだ公開されていません'), '4 モード未選択のチームは「まだ公開されていません」の画面');
  await checkPaddle(it, phone.page, '4 「まだ公開されていません」の画面');
  const fresh = await device('phone');
  it.watch(fresh.page);
  await fresh.page.goto(viewerUrl());
  await fresh.page.waitForSelector('.common-header', { timeout: 20000 });
  it.check((await viewerText(fresh.page)).includes('チームが指定されていません'), '5 記憶のない端末で ?team= なしの URL は「チームが指定されていません」のエラー画面');
  await checkPaddle(it, fresh.page, '5 エラー画面（チーム指定なし）');
  await it.shot(fresh.page, 'エラー画面（チーム指定なし）');
  await fresh.page.goto(viewerUrl('zzzz-none'));
  await fresh.page.waitForSelector('.common-header', { timeout: 20000 });
  await waitUntil(async () => (await viewerText(fresh.page)).includes(NOT_FOUND_TEXT), { description: '「チームが見つかりません」の表示' });
  it.check(true, '6 存在しない ID は「チームが見つかりません」の画面');
  await checkPaddle(it, fresh.page, '6 「チームが見つかりません」の画面');
  await it.shot(fresh.page, '存在しないチームの画面');
});

await rec.item('DP-03', 'アイコンを5秒以内に10回タップすると開発者ページが開く', async (it) => {
  const team = await unpublishedTeam();
  const phone = await device('phone');
  it.watch(phone.page);
  await openViewer(phone.page, team.teamId);
  const started = Date.now();
  await tapPaddle(phone.page, 10);
  await phone.page.waitForURL(/\/dev\//, { timeout: 15000 });
  it.observe(`10回のタップに要した時間: 約${Math.round((Date.now() - started) / 100) / 10}秒`);
  await phone.page.waitForSelector('#dev-pin-input', { timeout: 15000 });
  const heading = ((await phone.page.locator('h1').textContent()) ?? '').trim();
  it.check(heading === '開発者ページ', `見出し「${heading}」`);
  it.check((await phone.page.locator('#dev-login-submit').innerText()).trim() === 'ログイン', '開発者PINの入力欄と「ログイン」ボタンがある');
  await it.shot(phone.page, '開いた開発者ページ');
  it.scope('実機スマホでの確認は未実施（実機が必要）。スマホ幅のブラウザで実施');
});

await rec.item('DP-04', '9回以下のタップ、5秒を超えたタップでは開かない', async (it) => {
  const team = await unpublishedTeam();
  const phone = await device('phone');
  it.watch(phone.page);
  await openViewer(phone.page, team.teamId);
  await tapPaddle(phone.page, 9);
  await sleep(6000);
  it.check(!onDevPage(phone.page), '9回だけタップして待っても、公開ページのまま移動しない');
  await tapPaddle(phone.page, 10, 1000);
  await sleep(1500);
  it.check(!onDevPage(phone.page), '約1秒おきに10回タップ（10回目まで5秒を超える）しても移動しない');
  await it.shot(phone.page, '遅いタップのあと（公開ページのまま）');
  await sleep(6000);
  await tapPaddle(phone.page, 10);
  await phone.page.waitForURL(/\/dev\//, { timeout: 15000 });
  await phone.page.waitForSelector('#dev-pin-input', { timeout: 15000 });
  it.check(true, '5秒以内に10回タップすると開発者ページが開く');
});

await rec.item('DP-05', 'エラー画面からでも開発者ページに入れる', async (it) => {
  const phone = await device('pc');
  it.watch(phone.page);
  await phone.page.goto(viewerUrl());
  await phone.page.waitForSelector('.common-header', { timeout: 20000 });
  it.check((await viewerText(phone.page)).includes('チームが指定されていません'), 'チームが決まらないエラー画面が出ている');
  await tapPaddle(phone.page, 10);
  await phone.page.waitForURL(/\/dev\//, { timeout: 15000 });
  await phone.page.waitForSelector('#dev-pin-input', { timeout: 15000 });
  it.check(true, 'エラー画面のパドルを10回タップすると開発者のログイン画面が開く');
  await it.shot(phone.page, 'エラー画面から開いた開発者ログイン');
});

await rec.item('DP-06', '開発者PINでログインでき、誤ったPIN・運営PINでは入れない', async (it) => {
  await resetDevLock(seed.devPin);
  const team = track(await createFreshTeam(seed.devPin, 'dp06'));
  const { page } = await device('pc');
  it.watch(page);
  await openDev(page);
  const wrong = await devLogin(page, randomPin());
  it.check(!wrong.ok && wrong.message === DEV_LOGIN_ERR, `適当なPINの表示「${wrong.message}」`);
  const operator = await devLogin(page, team.operatorPin);
  it.check(!operator.ok && operator.message === DEV_LOGIN_ERR, `運営PINの表示「${operator.message}」`);
  it.check(!/\d+\s*回/.test(`${wrong.message}${operator.message}`), '残り回数が表示されない');
  await it.shot(page, '誤ったPINの失敗表示');
  const correct = await devLogin(page, seed.devPin);
  it.check(correct.ok, '開発者PINでログインできた');
  it.check(((await page.locator('h1').textContent()) ?? '').trim() === 'チーム' && (await page.locator('button[data-action=create]').innerText()).includes('チームを作成'), '「チームを作成」ボタンと一覧の画面が出る');
  await it.shot(page, 'ログイン後のチーム一覧');
});

await rec.item('DP-07', '開発者PINは5回連続の失敗で10分ロックされる', async (it) => {
  await resetDevLock(seed.devPin);
  const { page } = await device('pc');
  it.watch(page);
  try {
    await openDev(page);
    let lockedAt = 0;
    let message = null;
    for (let attempt = 1; attempt <= 5; attempt += 1) {
      const result = await devLogin(page, randomPin());
      message = result.message;
      if (LOCK_PATTERN.test(result.message ?? '')) {
        lockedAt = attempt;
        break;
      }
    }
    it.check(lockedAt === 5, `5回目の失敗でロックの表示になった（${lockedAt}回目）「${message}」`);
    it.check(/10分後に再試行してください/.test(message ?? ''), '待ち時間が「10分後に再試行してください」と表示される');
    await it.shot(page, '5回失敗後のロック表示');
    const sixth = await devLogin(page, seed.devPin);
    it.check(!sixth.ok && LOCK_PATTERN.test(sixth.message ?? ''), `ロック中は正しい開発者PINでも入れない「${sixth.message}」`);
    await it.shot(page, 'ロック中に正しいPIN');
  } finally {
    // 10分待たずに続きを試験するため、DB のロックを解除する（開発者PINのハッシュを入れ直す。他の試験を巻き込まないため必須）。
    await resetDevLock(seed.devPin);
  }
  await openDev(page);
  const after = await devLogin(page, seed.devPin);
  it.check(after.ok, 'ロック解除後（DBのロックを解除して代替）は正しい開発者PINで入れる');
  it.scope('手順4の「10分待ってからログイン」は未実施（10分の待ち時間を取らない。ロック表示と、ロック中は正しいPINでも入れないことまでを確認し、解除後の再ログインはDBのロックを解除して代替）');
});

await rec.item('DP-08', '開発者ページのログインは保持されない', async (it) => {
  await resetDevLock(seed.devPin);
  const { context, page } = await device('pc');
  it.watch(page);
  await openDevLoggedIn(page, seed.devPin);
  it.check((await page.locator('button[data-action=create]').count()) > 0, 'ログインして一覧が見えている');
  await page.reload();
  await page.waitForSelector('#dev-pin-input', { timeout: 20000 });
  it.check((await page.locator('li.team-row').count()) === 0, '再読み込みでPIN入力画面に戻り、一覧は見えない');
  const second = await context.newPage();
  it.watch(second);
  await openDev(second);
  it.check((await second.locator('li.team-row').count()) === 0, '同じ URL を新しく開いてもPIN入力画面で、一覧は見えない');
  const result = await devLogin(second, seed.devPin);
  it.check(result.ok, '再度ログインした');
  await second.goto(viewerUrl());
  await second.waitForSelector('.common-header', { timeout: 20000 });
  await tapPaddle(second, 10);
  await second.waitForURL(/\/dev\//, { timeout: 15000 });
  await second.waitForSelector('#dev-pin-input', { timeout: 15000 });
  it.check((await second.locator('li.team-row').count()) === 0, '公開ページからパドルで開き直しても、PIN入力画面が出て一覧は見えない');
  it.check(!(await storageContains(second, seed.devPin)), '保存領域に開発者PINの文字列が無い');
  await it.shot(second, '開き直した開発者ページ');
});

await rec.item('DP-09', 'チームを作成すると一覧に加わり、入力した運営PINで運営ログインできる', async (it) => {
  await resetDevLock(seed.devPin);
  const { page } = await device('pc');
  it.watch(page);
  await openDevLoggedIn(page, seed.devPin);
  const id = randomTeamId('dp09');
  const pin = randomPin();
  const result = await createTeamViaUi(page, { id, name: '試験A', pin });
  createdTeams.push(id);
  it.check(result.closed, '作成のダイアログが閉じた（失敗表示なし）');
  it.check((await devNotice(page)) === 'チームを作成しました', `成功通知「${await devNotice(page)}」`);
  const rows = await teamRows(page);
  const row = rows.find((entry) => entry.id === id);
  it.check(row !== undefined && row.name === '試験A', `一覧に ${id} と「試験A」が加わった`);
  it.check(!(await pageHolds(page, pin)), '結果画面・一覧に運営PINが表示されていない');
  await it.shot(page, '作成後の一覧');
  const operator = await device('phone');
  it.watch(operator.page);
  await openAdmin(operator.page);
  const loggedIn = await login(operator.page, id, pin);
  it.check(loggedIn.ok, '作成時の運営PINで運営ページにログインでき、モード選択画面が出る');
  await it.shot(operator.page, '運営ログイン後');
});

await rec.item('DP-10', 'チームIDの規則に合わない作成は拒否される', async (it) => {
  await resetDevLock(seed.devPin);
  const { page } = await device('pc');
  it.watch(page);
  await openDevLoggedIn(page, seed.devPin);
  const existing = randomTeamId('dp10');
  const created = await createTeamViaUi(page, { id: existing, name: '既存チーム', pin: randomPin() });
  createdTeams.push(existing);
  it.check(created.closed, `比較用のチーム ${existing} を作成した`);
  const baseline = await teamRows(page);
  await page.click('button[data-action=create]');
  await page.waitForSelector('#dev-team-id', { timeout: 10000 });
  const hint = ((await page.locator('#dev-dialog').innerText()) ?? '').replace(/\s+/g, ' ');
  it.check(hint.includes(TEAM_ID_HINT), `ダイアログの説明に「${TEAM_ID_HINT}」が書かれている`);
  await closeDialog(page);
  const cases = [
    ['Test-A', '英大文字'], ['test_a', '記号'], ['テスト', '日本語'], ['test a', '空白'],
    ['ab', '2文字'], ['abcdefghijklmnopqrstuvwxyz12345', '31文字'],
    ['-test', '先頭ハイフン'], ['test-', '末尾ハイフン'], ['admin', '予約語'], ['dev', '予約語'], [existing, '重複'],
  ];
  const places = [];
  for (const [id, label] of cases) {
    const result = await createTeamViaUi(page, { id, name: '拒否の確認', pin: randomPin() });
    if (result.closed && id !== existing) {
      createdTeams.push(id);
    }
    const where = result.errors === null ? null : result.errors.teamId !== '' ? `チームID欄の下「${result.errors.teamId}」` : `ダイアログ内「${result.errors.form}」`;
    it.check(!result.closed && where !== null, `${label}「${id}」は拒否され、エラーが表示される（${where}）`);
    places.push(`${label}→${result.errors?.teamId !== '' && result.errors !== null ? '欄の下' : 'ダイアログ内'}`);
    if (label === '予約語') {
      it.check(result.errors?.teamId === ID_RESERVED_TEXT, `予約語「${id}」の文言「${result.errors?.teamId}」`);
    }
    if (label === '重複') {
      it.check(result.errors?.teamId === ID_TAKEN_TEXT, `重複の文言「${result.errors?.teamId}」`);
    }
    const rows = await teamRows(page);
    it.check(rows.length === baseline.length && rows.find((r) => r.id === existing)?.name === '既存チーム', `「${id}」の試行後も一覧の件数（${rows.length}）と既存チームの表示名が変わらない`);
  }
  await it.shot(page, '最後の拒否の表示');
  it.observe(`エラーの表示位置: ${places.join(' / ')}（形式の違反はダイアログ内、予約語・重複はチームID欄の下）`);
});

await rec.item('DP-11', '表示名の長さと運営PINの形式の規則', async (it) => {
  await resetDevLock(seed.devPin);
  const { page } = await device('pc');
  it.watch(page);
  await openDevLoggedIn(page, seed.devPin);
  const base = randomTeamId('dp11');
  const created = await createTeamViaUi(page, { id: base, name: '規則確認', pin: randomPin() });
  createdTeams.push(base);
  it.check(created.closed, `試験用チーム ${base} を作成した`);
  const longName = 'あ'.repeat(21);
  const expectRejected = (label, result) => it.check(!result.closed && result.errors !== null, `${label}は拒否され、エラーが表示される（${result.errors?.teamId || result.errors?.form || '表示なし'}）`);
  expectRejected('表示名が空欄', await createTeamViaUi(page, { id: randomTeamId('dp11'), name: '', pin: randomPin() }));
  expectRejected('表示名が21文字', await createTeamViaUi(page, { id: randomTeamId('dp11'), name: longName, pin: randomPin() }));
  expectRejected('運営PINが7文字', await createTeamViaUi(page, { id: randomTeamId('dp11'), name: '短いPIN', pin: '1234567' }));
  it.check(((await page.locator('#dev-dialog').innerText()) ?? '').includes(PIN_ADVICE), `PIN欄の下に注記「${PIN_ADVICE}」がある`);
  await closeDialog(page);
  const twenty = 'あ'.repeat(20);
  const okId = randomTeamId('dp11');
  const ok = await createTeamViaUi(page, { id: okId, name: twenty, pin: randomPin() });
  createdTeams.push(okId);
  it.check(ok.closed && (await teamRows(page)).some((r) => r.id === okId && r.name === twenty), '表示名が20文字なら作成できる');
  await openRowAction(page, base, 'rename');
  await page.fill('#dev-display-name', '');
  expectRejected('表示名の変更（空欄）', await submitDialog(page));
  await page.fill('#dev-display-name', longName);
  expectRejected('表示名の変更（21文字）', await submitDialog(page));
  await closeDialog(page);
  await openRowAction(page, base, 'reset-pin');
  await page.fill('#dev-new-pin', '1234567');
  expectRejected('運営PINの再設定（7文字）', await submitDialog(page));
  await it.shot(page, '運営PIN再設定の拒否');
  await closeDialog(page);
  const row = (await teamRows(page)).find((r) => r.id === base);
  it.check(row?.name === '規則確認', '拒否のあとも表示名は変わっていない');
});

await rec.item('DP-12', 'チームの一覧にすべてのチームのIDと表示名が出る', async (it) => {
  await resetDevLock(seed.devPin);
  const team = track(await createFreshTeam(seed.devPin, 'dp12'));
  const { page } = await device('pc');
  it.watch(page);
  await openDevLoggedIn(page, seed.devPin);
  const rows = await teamRows(page);
  const kpc = rows.find((entry) => entry.id === 'kpc-yokohama');
  it.check(kpc !== undefined && kpc.name === 'KPC', `kpc-yokohama が表示名「${kpc?.name}」で一覧にある`);
  const mine = rows.find((entry) => entry.id === team.teamId);
  it.check(mine !== undefined && mine.name === team.displayName, `作成した ${team.teamId} が表示名「${mine?.name}」で一覧にある`);
  it.check(rows.length >= 2, `一覧に ${rows.length} チームが並ぶ`);
  const expected = ['QR', '表示名を変更', '運営PINを再設定', '削除'];
  it.check(rows.every((entry) => expected.every((label) => entry.actions.includes(label))), '各行に「QR」「表示名を変更」「運営PINを再設定」「削除」の操作がある');
  await it.shot(page, 'チーム一覧');
  it.scope('実環境（本番）の開発者PINでの確認は未実施（本番が必要）');
});

await rec.item('DP-13', '表示名を変更でき、一覧・公開ページ・運営ページに反映される。IDは変わらない', async (it) => {
  await resetDevLock(seed.devPin);
  const team = track(await createFreshTeam(seed.devPin, 'dp13'));
  const viewer = await device('phone');
  const operator = await device('pc');
  it.watch(viewer.page);
  it.watch(operator.page);
  await openViewer(viewer.page, team.teamId);
  const title = async () => ((await viewer.page.locator('.common-header .team-title').textContent()) ?? '').trim();
  it.check((await title()) === team.displayName, `公開ページの変更前の表示名「${await title()}」`);
  await openAdmin(operator.page);
  it.check((await login(operator.page, team.teamId, team.operatorPin)).ok, '運営ページにログインした');
  const { page } = await device('pc');
  it.watch(page);
  await openDevLoggedIn(page, seed.devPin);
  await openRowAction(page, team.teamId, 'rename');
  it.check((await page.locator('#dev-team-id').count()) === 0 && (await page.locator('#dev-dialog input').count()) === 1, 'ダイアログにチームIDを編集する欄が無い（入力欄は表示名の1つだけ）');
  await page.fill('#dev-display-name', '試験A改');
  const result = await submitDialog(page);
  it.check(result.closed, '表示名の変更が完了した');
  const row = (await teamRows(page)).find((entry) => entry.id === team.teamId);
  it.check(row?.name === '試験A改' && row.id === team.teamId, `一覧の表示名が「${row?.name}」、IDは ${row?.id} のまま`);
  await viewer.page.reload();
  await viewer.page.waitForSelector('.common-header .team-title', { timeout: 20000 });
  await waitUntil(async () => (await title()) === '試験A改', { description: '公開ページの表示名の更新' });
  it.check(true, '公開ページ（再読み込み後）の表示名が「試験A改」になった');
  await it.shot(viewer.page, '公開ページの表示名');
  await openAdmin(operator.page);
  const adminText = ((await operator.page.locator('body').innerText()) ?? '').replace(/\s+/g, ' ');
  await it.shot(operator.page, '運営ページ（変更後）');
  it.check(adminText.includes('試験A改'), '運営ページのヘッダーなどにチーム名「試験A改」が表示される（実装上、運営ページにチーム表示名を出す箇所は確認できなかった）');
});

await rec.item('DP-14', '運営PINを再設定すると新PINで入れ、旧PINでは入れず、全端末のログインが切れる', async (it) => {
  await resetDevLock(seed.devPin);
  const team = track(await createFreshTeam(seed.devPin, 'dp14'));
  const phoneA = await device('phone');
  const phoneB = await device('pc');
  for (const unit of [phoneA, phoneB]) {
    it.watch(unit.page);
    await openAdmin(unit.page);
    it.check((await login(unit.page, team.teamId, team.operatorPin)).ok, '運営の端末がログインした');
  }
  const { page } = await device('pc');
  it.watch(page);
  await openDevLoggedIn(page, seed.devPin);
  await openRowAction(page, team.teamId, 'reset-pin');
  const dialogText = ((await page.locator('#dev-dialog').innerText()) ?? '').replace(/\s+/g, ' ');
  it.check(dialogText.includes(RESET_PIN_NOTE), `注記「${RESET_PIN_NOTE}」がある`);
  const newPin = randomPin();
  await page.fill('#dev-new-pin', newPin);
  const result = await submitDialog(page);
  it.check(result.closed, '運営PINの再設定が完了した');
  it.check(!(await pageHolds(page, newPin)), '再設定の結果画面に PIN が表示されない');
  await it.shot(page, '再設定後の一覧');
  it.check((await tokenCount(team.teamId)) === 0, '（補助確認）そのチームの保存済みトークンが0件になった');
  for (const [label, unit] of [['端末1', phoneA], ['端末2', phoneB]]) {
    const outcome = await writeOp(unit.page, 'match');
    it.check(outcome === 'rejected' && (await isLoginScreen(unit.page)), `${label}: 再設定後の操作は反映されず、ログイン画面に戻る`);
    it.observe(`${label}のログイン画面の通知: ${(await loginMessage(unit.page)) ?? '（なし）'}${(await loginMessage(unit.page)) === TOKEN_REJECTED_MESSAGE ? '（有効期限切れの案内）' : ''}`);
  }
  await it.shot(phoneA.page, '再設定後の端末1');
  const oldTry = await login(phoneA.page, team.teamId, team.operatorPin);
  it.check(!oldTry.ok && oldTry.message === LOGIN_MESSAGE_ERR, `旧PINでは入れない「${oldTry.message}」`);
  const newTry = await login(phoneA.page, team.teamId, newPin);
  it.check(newTry.ok, '新PINでログインできる');
});

await rec.item('DP-15', 'チームを削除するとデータが消え、そのIDの公開ページ・運営ログインが使えない', async (it) => {
  await resetDevLock(seed.devPin);
  const populate = async (label) => {
    const operator = await matchOperatorFor(browser, seed.devPin, label, contexts);
    track(operator.team);
    if ((await writeOp(operator.page, 'practice')) !== 'accepted') {
      throw new Error('モード「練習」を保存できませんでした');
    }
    await operator.page.waitForSelector('#practice-tab-roster', { timeout: 20000 });
    await addPracticeMember(operator.page, '証跡太郎');
    await waitUntil(async () => (((await operator.page.locator('.practice-roster-count').textContent().catch(() => '')) ?? '').startsWith('1 /')), { description: '練習の名簿追加の反映' });
    if ((await writeOp(operator.page, 'match')) !== 'accepted') {
      throw new Error('モード「交流戦」へ戻せませんでした');
    }
    return operator;
  };
  const d = await populate('dp15d');
  const e = await populate('dp15e');
  it.check(true, '試験用チーム d・e に、交流戦の試合表の取込と練習の記録（名簿1名）を作った');
  const { page } = await device('pc');
  it.watch(page);
  await openDevLoggedIn(page, seed.devPin);
  await openRowAction(page, d.team.teamId, 'delete');
  await page.fill('#dev-confirm-id', d.team.teamId);
  const result = await submitDialog(page);
  it.check(result.closed, 'チーム d の削除が完了した');
  it.check(!(await teamRows(page)).some((entry) => entry.id === d.team.teamId), '一覧から d が消えた');
  it.check((await teamRows(page)).some((entry) => entry.id === e.team.teamId), '一覧に e が残っている');
  await it.shot(page, '削除後の一覧');
  const viewer = await device('phone');
  it.watch(viewer.page);
  await viewer.page.goto(viewerUrl(d.team.teamId));
  await viewer.page.waitForSelector('.common-header', { timeout: 20000 });
  await waitUntil(async () => (await viewerText(viewer.page)).includes(NOT_FOUND_TEXT), { description: '削除したチームの公開ページ' });
  it.check(true, `削除した d の公開ページは「${NOT_FOUND_TEXT}」`);
  await it.shot(viewer.page, '削除したチームの公開ページ');
  const operator = await device('pc');
  it.watch(operator.page);
  await openAdmin(operator.page);
  const tryLogin = await login(operator.page, d.team.teamId, d.team.operatorPin);
  it.check(!tryLogin.ok && tryLogin.message === LOGIN_MESSAGE_ERR, `削除した d の運営ログインは「${tryLogin.message}」`);
  await openViewer(viewer.page, e.team.teamId, '#/round');
  const table = await readRoundTable(viewer.page);
  it.check(table.text.includes('山田') && table.rows.length === 6, 'e の公開ページの交流戦のデータ（山田ほか）が残っている');
  await e.page.reload();
  await e.page.waitForSelector('header.admin-header', { timeout: 20000 });
  await writeOp(e.page, 'practice');
  await e.page.waitForSelector('#practice-tab-roster', { timeout: 20000 });
  // 再読み込みと切替のあとの練習の画面は「試合」タブから始まるため、名簿のタブを開いてから人数を読む。
  await e.page.click('#practice-tab-roster');
  await waitUntil(async () => (((await e.page.locator('.practice-roster-count').textContent().catch(() => '')) ?? '').startsWith('1 /')), { description: 'e の練習の名簿' });
  it.check(true, 'e の練習の記録（名簿1名）も残っている');
});

await rec.item('DP-16', '削除はチームIDの入力で確認し、不一致なら削除されない', async (it) => {
  await resetDevLock(seed.devPin);
  const team = track(await createFreshTeam(seed.devPin, 'dp16'));
  const { page } = await device('pc');
  it.watch(page);
  await openDevLoggedIn(page, seed.devPin);
  await openRowAction(page, team.teamId, 'delete');
  const submit = page.locator('[data-role=dialog-submit]');
  it.check(await submit.isDisabled(), '何も入力しない状態では「削除する」ボタンが押せない（無効）');
  for (const wrong of ['test-b', 'test', `${team.teamId}x`, team.teamId.slice(0, -1)]) {
    await page.fill('#dev-confirm-id', wrong);
    it.check(await submit.isDisabled(), `ID と一致しない「${wrong === team.teamId.slice(0, -1) ? 'IDの一部' : wrong}」では押せない`);
  }
  await page.fill('#dev-confirm-id', team.teamId);
  it.check(!(await submit.isDisabled()), 'IDが一致したときだけ押せるようになる');
  await it.shot(page, '一致したときの削除ダイアログ');
  await closeDialog(page);
  it.check((await teamRows(page)).some((entry) => entry.id === team.teamId), '取り消せば（キャンセル）チームは一覧に残る');
});

await rec.item('DP-17', 'QRを表示でき、読み取るとそのチームの公開ページが開く', async (it) => {
  await resetDevLock(seed.devPin);
  const team = track(await createFreshTeam(seed.devPin, 'dp17'));
  const { page } = await device('pc');
  it.watch(page);
  await openDevLoggedIn(page, seed.devPin);
  await openRowAction(page, team.teamId, 'show-qr');
  await page.waitForSelector('#dev-qr-canvas', { timeout: 10000 });
  const url = ((await page.locator('#dev-qr-url').textContent()) ?? '').trim();
  it.check(url.endsWith(`?team=${team.teamId}`), `URLが ?team=<チームID> 付きで表示される（${url}）`);
  await sleep(500);
  const dark = await page.evaluate(() => {
    const canvas = document.getElementById('dev-qr-canvas');
    const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    let count = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] > 0 && data[i] < 100 && data[i + 1] < 100 && data[i + 2] < 100) {
        count += 1;
      }
    }
    return count;
  });
  it.check(dark > 200, `QRの画像に黒いパターンが描かれている（暗い画素 ${dark}）`);
  await it.shot(page, 'QRのダイアログ');
  const phone = await device('phone');
  it.watch(phone.page);
  const origin = new URL(page.url()).origin;
  await phone.page.goto(url.replace(/^https?:\/\/[^/]+/, origin));
  await phone.page.waitForSelector('.common-header .team-title', { timeout: 20000 });
  it.check(((await phone.page.locator('.common-header .team-title').textContent()) ?? '').trim() === team.displayName, '表示されたURLを開くと、そのチームの公開ページ（チーム表示名つき）が開く');
  it.scope('スマホのカメラでの読み取りは未実施（実機が必要）。QRの画像が描かれていることと、表示URLを開くとそのチームの公開ページになることを確認');
});

await rec.item('DP-18', '運営のトークン（運営ログイン）では開発者の操作ができない', async (it) => {
  await resetDevLock(seed.devPin);
  const operator = await operatorFor(browser, seed.devPin, 'dp18', contexts);
  track(operator.team);
  it.watch(operator.page);
  const dev = await operator.context.newPage();
  it.watch(dev);
  await openDev(dev);
  it.check((await dev.locator('li.team-row').count()) === 0 && (await dev.locator('button[data-action=create]').count()) === 0, '運営ログインのままで開発者ページを開いても、ログイン画面で一覧・作成は見えない');
  await it.shot(dev, '運営ログイン中に開いた開発者ページ');
  const tried = await devLogin(dev, operator.team.operatorPin);
  it.check(!tried.ok && tried.message === DEV_LOGIN_ERR, `運営PINでは入れない「${tried.message}」`);
  it.check((await dev.locator('li.team-row').count()) === 0, '運営PINの試行のあとも一覧は見えない');
  await it.shot(dev, '運営PINでのログインの失敗表示');
});

await rec.item('DP-19', '入力した開発者PIN・運営PINが画面に再表示されない', async (it) => {
  await resetDevLock(seed.devPin);
  const { page } = await device('pc');
  it.watch(page);
  await openDev(page);
  await devLogin(page, seed.devPin);
  it.check(!(await pageHolds(page, seed.devPin)), '1 ログイン後の一覧画面に開発者PINが表示されていない');
  const id = randomTeamId('dp19');
  const pin = randomPin();
  const created = await createTeamViaUi(page, { id, name: 'PIN確認', pin });
  createdTeams.push(id);
  it.check(created.closed && !(await pageHolds(page, pin)), '2 作成後の結果画面・一覧に運営PINが表示されていない');
  await openRowAction(page, id, 'reset-pin');
  const newPin = randomPin();
  await page.fill('#dev-new-pin', newPin);
  const typedType = await page.locator('#dev-new-pin').getAttribute('type');
  it.check(typedType === 'password', '入力中の運営PIN欄は伏せ字（password）');
  const reset = await submitDialog(page);
  it.check(reset.closed && !(await pageHolds(page, newPin)) && !(await pageHolds(page, pin)), '3 再設定後の結果画面・一覧に運営PINが表示されていない');
  await openRowAction(page, id, 'reset-pin');
  it.check((await page.inputValue('#dev-new-pin')) === '', '4 再設定ダイアログを開き直すとPIN欄が空');
  await closeDialog(page);
  await page.click('button[data-action=create]');
  await page.waitForSelector('#dev-new-pin');
  it.check((await page.inputValue('#dev-new-pin')) === '', '4 作成ダイアログを開き直すとPIN欄が空');
  await it.shot(page, '作成ダイアログを開き直した状態');
  await closeDialog(page);
});

await rec.item('DP-20', '【自動検査】開発者PIN・運営PINの平文が配布物・コード・ログに残らない', async (it) => {
  await resetDevLock(seed.devPin);
  const env = { DEV_PIN_VALUE: seed.devPin, ADMIN_PIN_VALUE: seed.teamA.operatorPin };
  const dist = await runCli('npm', ['run', 'check:dist'], { timeoutMs: 180000 });
  it.observe(`手段: CLI実行。npm run check:dist（実行場所 ${repoRoot().split(/[\\/]/).slice(-1)[0]}）: 終了コード ${dist.code}。末尾: ${dist.tail.slice(-3).join(' | ')}`);
  it.check(dist.code === 0, 'npm run check:dist が成功した（禁止パターン・ソースマップ・バンドル分離に問題なし）');
  const leak = await runCli(process.execPath, ['scripts/check-secret-leak.mjs'], { env, timeoutMs: 600000 });
  it.observe(`手段: CLI実行。node scripts/check-secret-leak.mjs: 終了コード ${leak.code}。出力: ${leak.tail.join(' | ')}`);
  it.check(leak.code === 0, 'node scripts/check-secret-leak.mjs が成功した（配布物・リポジトリ・全履歴に PIN の混入なし。ビルドログは CI では未検査）');
  it.check(!leak.all.includes(seed.devPin) && !leak.all.includes(seed.teamA.operatorPin) && !dist.all.includes(seed.devPin), '2つのコマンドの出力にPINの値が出ていない');
  // 手順4: DP-19 の操作の後に、コンソールと保存領域に PIN が無いこと
  const { page } = await device('pc');
  const logs = [];
  page.on('console', (message) => logs.push(message.text()));
  page.on('pageerror', (error) => logs.push(String(error.message)));
  await openDev(page);
  await devLogin(page, seed.devPin);
  const id = randomTeamId('dp20');
  const pin = randomPin();
  await createTeamViaUi(page, { id, name: '検査用', pin });
  createdTeams.push(id);
  it.check(logs.every((text) => !text.includes(seed.devPin) && !text.includes(pin)), `ブラウザのコンソール（${logs.length}件）に PIN の値が出ていない`);
  it.check(!(await storageContains(page, seed.devPin)) && !(await storageContains(page, pin)), '保存領域（localStorage・sessionStorage）に PIN の値が無い');
  it.scope('ビルドログ（build-log.txt）の検査は未実施（CI では npm run build の出力を保存していないため。dist・リポジトリ・全履歴は検査済み）');
});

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
