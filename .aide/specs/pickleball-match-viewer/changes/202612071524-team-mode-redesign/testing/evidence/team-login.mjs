// 動作確認試験: test-team-login-test-plan.md（TL-01〜TL-15）。ローカル Supabase + vite preview に対する実動作確認。
// 実行: run-all.mjs から（環境変数 EV_* と BASE_URL が必要）。PIN は画面の入力欄へ渡すだけで、記録・ログに出さない。
import {
  createRecorder, launchBrowser, newDevice, sleep, viewerUrl, waitUntil,
} from './lib/harness.mjs';
import {
  LOCK_MESSAGE_PATTERN, LOGIN_MESSAGE_ERR, MODE_HEADING, TOKEN_REJECTED_MESSAGE, addPracticeMember, fillLogin,
  hasLoginInputs, isLoginScreen, isModeSelect, loginMessage, login, logout, openAdmin, reloadAdmin, storageContains,
  storedLogins, submitLogin, writeOp,
} from './lib/admin-ui.mjs';
import {
  countAdminTokens, countPracticeMembers, createFreshTeam, getMode, randomPin, readSeedFromEnv, resetOperatorPin,
  teamLoginCode,
} from './lib/seed.mjs';

const PLAN_ID = 'test-team-login-test-plan';
const seed = readSeedFromEnv();
const rec = createRecorder(PLAN_ID);
const browser = await launchBrowser();
const contexts = [];

/** 端末（独立した保存領域）と最初のタブを開く。 */
async function device(kind = 'phone') {
  const context = await newDevice(browser, kind);
  contexts.push(context);
  return { context, page: await context.newPage() };
}

/** 誤PINでロックされるまで失敗させる（最大7回）。戻り値は失敗させた回数とロック表示。 */
async function lockTeam(page, teamId) {
  for (let attempts = 1; attempts <= 7; attempts += 1) {
    const result = await login(page, teamId, randomPin());
    if (result.message !== null && LOCK_MESSAGE_PATTERN.test(result.message)) {
      return { attempts, message: result.message };
    }
  }
  throw new Error('誤PINを7回続けてもロックの表示が出ませんでした');
}

const hasModeButtons = async (page) => (await page.locator('button[data-action=select-mode]').allInnerTexts()).join('|');

await rec.item('TL-01', '正しい組でログインできる', async (it) => {
  const { page } = await device('phone');
  it.watch(page);
  await openAdmin(page);
  it.check(await hasLoginInputs(page), 'ログイン画面にチームID欄とPIN欄がある');
  const labels = await page.locator('label.field-label').allInnerTexts();
  it.check(labels.some((t) => t.includes('チームID')) && labels.some((t) => t.includes('PIN')), `入力欄のラベル「${labels.join('」「')}」`);
  it.check((await page.locator('#login-submit').innerText()).includes('ログイン'), 'ログインボタンが見える');
  await it.shot(page, 'ログイン画面');
  const result = await login(page, seed.teamA.teamId, seed.teamA.operatorPin);
  it.check(result.ok, 'ログインに成功し、モード選択画面が出る');
  it.check((await page.locator('h1').innerText()).includes(MODE_HEADING), `見出し「${MODE_HEADING}」`);
  const buttons = await hasModeButtons(page);
  it.check(buttons.includes('練習') && buttons.includes('交流戦') && (await page.locator('button[data-action=select-mode]').count()) === 2, `モードのボタン2つ（${buttons.replace(/\n/g, '')}）`);
  await it.shot(page, 'ログイン後のモード選択画面');
});

await rec.item('TL-02', '誤った組ではログインできない', async (it) => {
  const team = await createFreshTeam(seed.devPin, 'bad');
  const { page } = await device('phone');
  it.watch(page);
  await openAdmin(page);
  const wrong = await login(page, team.teamId, randomPin());
  it.check(!wrong.ok && wrong.message === LOGIN_MESSAGE_ERR, `誤PINの表示「${wrong.message}」`);
  it.check((await isLoginScreen(page)) && !(await isModeSelect(page)), '誤PINではログイン画面のまま（運営ページは出ない）');
  await it.shot(page, '誤PINの失敗表示');
  const unknown = await login(page, `ev-none-${Date.now().toString(16)}`.slice(0, 30), randomPin());
  it.check(!unknown.ok && unknown.message === LOGIN_MESSAGE_ERR, `存在しないチームIDの表示「${unknown.message}」`);
  it.check((await isLoginScreen(page)) && !(await isModeSelect(page)), '存在しないチームIDでもログイン画面のまま');
  await it.shot(page, '存在しないチームIDの失敗表示');
  it.check(wrong.message === unknown.message, '2つの失敗文言が同じで、チームの有無を区別できない');
  it.check(!/\d+\s*回/.test(`${wrong.message}${unknown.message}`), '残り回数が表示されない');
});

await rec.item('TL-03', 'PINが端末に保存されない', async (it) => {
  const { page } = await device('pc');
  it.watch(page);
  await openAdmin(page);
  const result = await login(page, seed.teamA.teamId, seed.teamA.operatorPin);
  it.check(result.ok, 'チームAでログインできた');
  const logins = await storedLogins(page);
  it.check(logins.length === 1, `ログイン用のトークンを持つ保存項目が1つある（キー: ${logins.map((l) => `${l.area}:${l.key}`).join(', ')}）`);
  it.check(!(await storageContains(page, seed.teamA.operatorPin)), 'ローカルストレージ・セッションストレージの全キー・全値に入力したPINの文字列がない');
  const keys = await page.evaluate(() => [...Object.keys(localStorage).map((k) => `local:${k}`), ...Object.keys(sessionStorage).map((k) => `session:${k}`)]);
  it.observe(`保存されているキー: ${keys.join(', ')}`);
  await it.shot(page, 'ログイン直後（PC幅）');
});

await rec.item('TL-04', '再読み込み・開き直しでもPIN不要', async (it) => {
  const team = await createFreshTeam(seed.devPin, 'rl');
  const first = await device('phone');
  it.watch(first.page);
  await openAdmin(first.page);
  it.check((await login(first.page, team.teamId, team.operatorPin)).ok, 'ログインできた');
  it.check((await writeOp(first.page, 'practice')) === 'accepted', '「練習」を選んで保存された');
  await first.page.waitForSelector('#practice-tab-roster', { timeout: 20000 });
  await reloadAdmin(first.page);
  await first.page.waitForSelector('#practice-tab-roster', { timeout: 20000 });
  it.check(!(await isLoginScreen(first.page)), '再読み込み後もログイン画面が出ず、練習の画面が表示される');
  await it.shot(first.page, '再読み込み後');
  // ブラウザを閉じて開き直す: 保存領域（localStorage）だけを引き継いだ新しい文脈で、ハッシュなしのURLを開く。
  const saved = await first.context.storageState();
  await first.context.close();
  const context = await browser.newContext({ storageState: saved, locale: 'ja-JP', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  contexts.push(context);
  const page = await context.newPage();
  it.watch(page);
  await openAdmin(page);
  await page.waitForSelector('#practice-tab-roster', { timeout: 20000 });
  it.check(!(await isLoginScreen(page)), 'ブラウザを閉じて開き直しても、PIN入力なしで前回のモード（練習）の画面が表示される');
  await it.shot(page, '開き直し後');
  it.scope('スマホ幅（390x844・タッチ）のブラウザ上で実施。実機スマホでのアプリの閉じ開きは未実施（実機が必要）');
});

await rec.item('TL-05', '書き込み操作でPINを求められない', async (it) => {
  const team = await createFreshTeam(seed.devPin, 'wr');
  const { page } = await device('pc');
  it.watch(page);
  await openAdmin(page);
  it.check((await login(page, team.teamId, team.operatorPin)).ok, 'ログインできた');
  const pinPrompt = async () => (await page.locator('#pin-input').count()) > 0 || (await page.locator('dialog[open] input[type=password]').count()) > 0;
  for (const mode of ['match', 'practice', 'match', 'practice']) {
    const outcome = await writeOp(page, mode);
    it.check(outcome === 'accepted' && !(await pinPrompt()), `モード「${mode}」の切替が保存された（PIN入力なし）`);
    it.check((await getMode(team.teamId)) === mode, `サーバーの表示モードが ${mode} になった`);
  }
  await page.waitForSelector('#practice-tab-roster', { timeout: 20000 });
  await addPracticeMember(page, '証跡太郎');
  await waitUntil(async () => (await countPracticeMembers(team.teamId)) === 1, { timeout: 20000, description: '練習の名簿追加の保存' });
  it.check(!(await pinPrompt()) && !(await isLoginScreen(page)), '練習の名簿追加が保存され、PIN入力もログイン画面も出ない');
  await it.shot(page, '練習モードで名簿追加後');
  it.scope('保存を伴う操作として、モード切替4回と練習の名簿追加1回を実施。交流戦のスコア入力・設定変更は未実施（該当の試験書で確認）');
});

await rec.item('TL-06', 'ログアウトできる', async (it) => {
  const team = await createFreshTeam(seed.devPin, 'lo');
  const one = await device('pc');
  const two = await device('pc');
  it.watch(one.page);
  it.watch(two.page);
  for (const { page } of [one, two]) {
    await openAdmin(page);
    it.check((await login(page, team.teamId, team.operatorPin)).ok, 'チームの端末がログインした');
  }
  await logout(one.page);
  it.check(await isLoginScreen(one.page), '端末1はログアウトでログイン画面に戻る');
  await one.page.goBack().catch(() => null);
  await openAdmin(one.page, '#/progress');
  await reloadAdmin(one.page);
  it.check((await isLoginScreen(one.page)) && !(await isModeSelect(one.page)), '再読み込み・URL再入力でもログイン画面のまま（運営ページは使えない）');
  it.check((await storedLogins(one.page)).length === 0, 'ストレージにトークンがない');
  await it.shot(one.page, '端末1: ログアウト後');
  await reloadAdmin(two.page);
  it.check(!(await isLoginScreen(two.page)), '端末2は再読み込みしてもログインしたまま');
  it.check((await writeOp(two.page, 'practice')) === 'accepted', '端末2はログアウト後も書き込みできる');
  await waitUntil(async () => (await countAdminTokens(team.teamId)) === 1, { timeout: 15000, description: '端末1のトークンの失効' });
  await it.shot(two.page, '端末2: ログインしたまま');
});

await rec.item('TL-07', 'ログイン情報を失った端末の書き込みは拒否される', async (it) => {
  const team = await createFreshTeam(seed.devPin, 'lost');
  const context = await newDevice(browser, 'pc');
  contexts.push(context);
  const tab1 = await context.newPage();
  const tab2 = await context.newPage();
  it.watch(tab1);
  it.watch(tab2);
  await openAdmin(tab1);
  it.check((await login(tab1, team.teamId, team.operatorPin)).ok, 'タブ1でログインし、運営ページを開いたまま');
  await openAdmin(tab2);
  it.check(!(await isLoginScreen(tab2)), 'タブ2は同じ運営ページ（保存済みログインを引き継いだ状態）');
  await logout(tab2);
  const before = await getMode(team.teamId);
  const outcome = await writeOp(tab1, 'practice');
  it.check(outcome === 'rejected', 'タブ1（再読み込みなし）の書き込みは拒否され、ログイン画面に戻る');
  it.check((await getMode(team.teamId)) === before, `サーバーの表示モードが操作前（${before}）のまま変わらない`);
  it.observe(`タブ1のメッセージ: ${await loginMessage(tab1)}`);
  await it.shot(tab1, 'タブ1: 拒否後');
  const viewer = await context.newPage();
  it.watch(viewer);
  await viewer.goto(viewerUrl(team.teamId));
  await sleep(1500);
  await it.shot(viewer, '公開ページ（?team=）: 操作前のまま');
  it.scope('別タブのログアウトでログイン情報を失わせた場合を実施。F12 でのトークン削除は未実施（同じ拒否経路のため）');
});

await rec.item('TL-08', '運営PIN再設定でログインが切れる（他チームは影響なし）', async (it) => {
  const x = await createFreshTeam(seed.devPin, 'rx');
  const y = await createFreshTeam(seed.devPin, 'ry');
  const one = await device('pc');
  const two = await device('pc');
  it.watch(one.page);
  it.watch(two.page);
  await openAdmin(one.page);
  await openAdmin(two.page);
  it.check((await login(one.page, x.teamId, x.operatorPin)).ok, '端末1がチームXでログイン済み');
  it.check((await login(two.page, y.teamId, y.operatorPin)).ok, '端末2がチームYでログイン済み');
  const newPin = randomPin();
  await resetOperatorPin({ devPin: seed.devPin, teamId: x.teamId, newPin });
  it.observe('開発者の運営PIN再設定（dev_reset_operator_pin）でチームXの運営PINを再設定した');
  it.check((await writeOp(one.page, 'practice')) === 'rejected', '端末1（チームX）の書き込みは拒否され、ログイン画面に戻る');
  it.check((await writeOp(two.page, 'practice')) === 'accepted', '端末2（チームY）は問題なく保存できる');
  const old = await login(one.page, x.teamId, x.operatorPin);
  it.check(!old.ok && old.message === LOGIN_MESSAGE_ERR, `旧PINではログインできない（${old.message}）`);
  const fresh = await login(one.page, x.teamId, newPin);
  it.check(fresh.ok, '新PINでログインできる');
  await it.shot(one.page, '端末1: 新PINでログイン後');
  await it.shot(two.page, '端末2: チームYは影響なし');
  it.scope('開発者ページの画面ではなく、同じ dev_reset_operator_pin RPC を直接呼んで再設定した（画面操作は dev-page の試験書で確認）');
});

/** ページの HTML と読み込んだスクリプトのソースに、文字列 secret が含まれるか。含まれるものの名前だけを返す（値は返さない）。 */
async function sourcesContaining(page, secret) {
  const urls = await page.evaluate(() => [
    location.href.split('#')[0],
    ...[...document.querySelectorAll('script[src], link[rel=modulepreload][href]')].map((e) => e.src || e.href),
  ]);
  const hits = [];
  for (const url of new Set(urls)) {
    const response = await page.request.get(url);
    if ((await response.text()).includes(secret)) {
      hits.push(new URL(url).pathname);
    }
  }
  const dom = await page.content();
  if (dom.includes(secret)) {
    hits.push('DOM');
  }
  return { checked: urls.length + 1, hits };
}

await rec.item('TL-09', 'PINの連続失敗でロックされる／PINが公開物に含まれない', async (it) => {
  const team = await createFreshTeam(seed.devPin, 'lk');
  const { page } = await device('pc');
  it.watch(page);
  await openAdmin(page);
  const locked = await lockTeam(page, team.teamId);
  it.check(true, `誤PINを${locked.attempts}回続けたところで制限の表示が出た（「${locked.message}」）`);
  await it.shot(page, '連続失敗後のロック表示');
  await fillLogin(page, team.teamId, team.operatorPin);
  it.check(await page.locator('#login-submit').isDisabled(), 'ロック中は正しいPINを入力してもログインボタンが押せない');
  it.check((await teamLoginCode(team.teamId, team.operatorPin)) === 'LOCKED', 'サーバー側もロック中は正しいPINでも LOCKED を返す（team_login を直接呼んで確認）');
  const started = Date.now();
  await waitUntil(async () => !(await page.locator('#login-submit').isDisabled()), { timeout: 100000, interval: 1000, description: 'ロック解除（約60秒）' });
  it.observe(`ロック表示から約${Math.round((Date.now() - started) / 1000)}秒後にログインボタンが押せるようになった`);
  await fillLogin(page, team.teamId, team.operatorPin);
  const result = await submitLogin(page);
  it.check(result.ok, '約60秒後は正しいPINでログインできる');
  const admin = await sourcesContaining(page, team.operatorPin);
  it.check(admin.hits.length === 0, `運営ページのソース（HTML・スクリプト ${admin.checked} 件）と画面のDOMにPINの文字列がない`);
  const viewer = await page.context().newPage();
  it.watch(viewer);
  await viewer.goto(viewerUrl(team.teamId));
  await sleep(1500);
  const pub = await sourcesContaining(viewer, team.operatorPin);
  it.check(pub.hits.length === 0, `公開ページのソース（${pub.checked} 件）とDOMにPINの文字列がない`);
  await it.shot(viewer, '公開ページ');
  it.scope('ページソース表示（Ctrl+U）の代わりに、HTML・読み込んだスクリプトを取得して文字列検索した');
});

await rec.item('TL-10', '失敗ロックはチームごと', async (it) => {
  const a = await createFreshTeam(seed.devPin, 'la');
  const b = await createFreshTeam(seed.devPin, 'lb');
  const one = await device('phone');
  const two = await device('phone');
  it.watch(one.page);
  it.watch(two.page);
  await openAdmin(one.page);
  const locked = await lockTeam(one.page, a.teamId);
  it.check(true, `チームAをロック状態にした（誤PIN ${locked.attempts}回）`);
  await fillLogin(one.page, a.teamId, a.operatorPin);
  it.check(await one.page.locator('#login-submit').isDisabled(), 'ロック中のチームAは正しいPINでもログインできない');
  await it.shot(one.page, 'チームA: ロック中');
  await openAdmin(two.page);
  const result = await login(two.page, b.teamId, b.operatorPin);
  it.check(result.ok, 'ロック中でもチームBはすぐにログインでき、モード選択画面が表示される');
  it.check((await teamLoginCode(a.teamId, a.operatorPin)) === 'LOCKED', 'サーバー側でもチームAは LOCKED（チームBのログイン後も）');
  await it.shot(two.page, 'チームB: ログイン成功');
});

rec.skip('TL-11', 'ログインに有効期限がない', '一晩以上（目定24時間以上）経過した実機スマホが必要で、CI のブラウザでは再現できない');

/** TL-12 の続きで TL-13 が使う状態。 */
const flow = { tab1: null, tab2: null, a: null, b: null };

await rec.item('TL-12', 'ログアウトして別チームに入ると、元のチームのタブからは書き込めない', async (it) => {
  const a = await createFreshTeam(seed.devPin, 'ta');
  const b = await createFreshTeam(seed.devPin, 'tb');
  const context = await newDevice(browser, 'pc');
  contexts.push(context);
  const tab1 = await context.newPage();
  const tab2 = await context.newPage();
  it.watch(tab1);
  it.watch(tab2);
  Object.assign(flow, { tab1, tab2, a, b });
  await openAdmin(tab1);
  it.check((await login(tab1, a.teamId, a.operatorPin)).ok, 'タブ1でチームAにログイン済み');
  await openAdmin(tab2);
  it.check(!(await isLoginScreen(tab2)), '2つ目のタブは保存済みのログインが引き継がれ、チームAの画面になる');
  await logout(tab2);
  const toB = await login(tab2, b.teamId, b.operatorPin);
  it.check(toB.ok, 'タブ2でログアウトし、チームBのログインが成功してモード選択画面が出る');
  await it.shot(tab2, 'タブ2: チームBでログイン後');
  const before = await getMode(a.teamId);
  const outcome = await writeOp(tab1, 'practice');
  it.check(outcome === 'rejected', 'タブ1の書き込み操作は拒否され、ログイン画面に戻る');
  const message = await loginMessage(tab1);
  it.check(message === TOKEN_REJECTED_MESSAGE, `「${message}」と表示される`);
  it.check((await getMode(a.teamId)) === before, 'タブ1の操作はチームAのデータを変えない');
  await it.shot(tab1, 'タブ1: 拒否後');
  it.scope('拒否の原因はタブ2のログアウトによるチームAログインの解除（手順どおり）。書き込み操作はモード選択（保存を伴う操作）で代表した');
});

await rec.item('TL-13', '先のチームへ戻るには再ログインが必要・保存されるログインは1つだけ', async (it) => {
  const { tab1, tab2, a, b } = flow;
  if (tab1 === null) {
    throw new Error('前提（TL-12 の手順）が成立しなかったため実施できません');
  }
  it.watch(tab1);
  it.watch(tab2);
  const stored0 = await storedLogins(tab1);
  it.check(stored0.length === 0, '手順: TL-12 の拒否後、ストレージにログイン用トークンが残っていない');
  it.check(!(await isLoginScreen(tab2)), 'タブ2（チームB、再読み込み前）は画面がそのままで操作できる');
  it.check((await writeOp(tab2, 'practice')) === 'accepted', 'タブ2（チームB）は再読み込み前は書き込み操作できる');
  await reloadAdmin(tab2);
  it.check(await isLoginScreen(tab2), 'タブ2を再読み込みするとログイン画面になる（チームBの保存ログインも消えている）');
  await it.shot(tab2, 'タブ2: 再読み込み後');
  const again = await login(tab1, a.teamId, a.operatorPin);
  it.check(again.ok, 'タブ1でチームAのログインをやり直すと運営ページが使える');
  const stored1 = await storedLogins(tab1);
  it.check(stored1.length === 1 && stored1[0].teamId === a.teamId, `ストレージのトークンは1つ（チームA用）だけ（${stored1.length}件）`);
  await reloadAdmin(tab2);
  it.check(!(await isLoginScreen(tab2)), 'タブ2を再読み込みするとチームAでログイン済みの画面になる');
  const stored2 = await storedLogins(tab2);
  it.check(stored2.length === 1 && stored2[0].teamId === a.teamId, 'タブ2でも保存ログインはチームA用の1つだけ');
  it.check([stored0, stored1, stored2].every((list) => list.length <= 1), `いずれの時点でも端末に保存されるトークンは0個か1個（観測: ${stored0.length}・${stored1.length}・${stored2.length}）。チームB(${b.teamId})のトークンは残っていない`);
  await it.shot(tab2, 'タブ2: チームAでログイン済み');
});

await rec.item('TL-14', 'チームAの操作がチームBのデータを変えない', async (it) => {
  const a = await createFreshTeam(seed.devPin, 'xa');
  const b = await createFreshTeam(seed.devPin, 'xb');
  const one = await device('pc');
  const two = await device('pc');
  it.watch(one.page);
  it.watch(two.page);
  await openAdmin(one.page);
  await openAdmin(two.page);
  it.check((await login(one.page, a.teamId, a.operatorPin)).ok, '端末1がチームAでログイン済み');
  it.check((await login(two.page, b.teamId, b.operatorPin)).ok, '端末2がチームBでログイン済み');
  it.check((await writeOp(two.page, 'practice')) === 'accepted', 'チームBを練習モードにして状態を作る');
  await two.page.waitForSelector('#practice-tab-roster', { timeout: 20000 });
  await addPracticeMember(two.page, 'チームBの人');
  await waitUntil(async () => (await countPracticeMembers(b.teamId)) === 1, { timeout: 20000, description: 'チームBの名簿追加' });
  const bModeBefore = await getMode(b.teamId);
  const bCountBefore = await countPracticeMembers(b.teamId);
  await it.shot(two.page, '端末2: チームBの現在の画面（名簿1人）');
  it.observe(`チームBの時点: モード=${bModeBefore}、名簿=${bCountBefore}人`);
  it.check((await writeOp(one.page, 'practice')) === 'accepted', 'チームAを練習モードにした');
  await one.page.waitForSelector('#practice-tab-roster', { timeout: 20000 });
  for (const name of ['チームA1', 'チームA2']) {
    await addPracticeMember(one.page, name);
    await sleep(500);
  }
  await waitUntil(async () => (await countPracticeMembers(a.teamId)) === 2, { timeout: 20000, description: 'チームAの名簿追加' });
  it.check((await writeOp(one.page, 'match')) === 'accepted', 'チームAを交流戦モードに切り替えた');
  it.check((await getMode(a.teamId)) === 'match', 'チームAの操作はチームAに反映されている');
  await reloadAdmin(two.page);
  await two.page.waitForSelector('#practice-tab-roster', { timeout: 20000 });
  it.check((await getMode(b.teamId)) === bModeBefore, 'チームBのモードが変わらない');
  it.check((await countPracticeMembers(b.teamId)) === bCountBefore, 'チームBの名簿の人数が変わらない');
  await it.shot(two.page, '端末2: 再読み込み後もチームBの内容は同じ');
  const viewer = await two.context.newPage();
  it.watch(viewer);
  await viewer.goto(viewerUrl(b.teamId));
  await sleep(1500);
  await it.shot(viewer, 'チームBの公開ページ（?team=）');
  it.scope('サーバー側の越境拒否そのものは CI の pgTAP（T-035）で別途確認。ここでは画面操作とDBの値で変化がないことを確認');
});

await rec.item('TL-15', '未ログインでは何も使えない', async (it) => {
  const context = await newDevice(browser, 'pc');
  contexts.push(context);
  const hashes = ['', '#/practice', '#/progress', '#/edit', '#/mode', '#/settings'];
  for (const hash of hashes) {
    const page = await context.newPage();
    it.watch(page);
    await openAdmin(page, hash);
    await page.reload();
    await page.waitForSelector('#login-submit', { timeout: 20000 });
    const forbidden = await page.locator('main.mode-select, nav.tabbar, #practice-tab-roster, header.admin-header').count();
    it.check((await hasLoginInputs(page)) && forbidden === 0, `未ログインで ${hash === '' ? 'ログイン前の既定URL' : hash} を開くと、ログイン画面（チームID・PIN入力欄）だけが表示される（練習・交流戦・モード選択なし）`);
    await it.shot(page, hash === '' ? '既定URL' : hash);
  }
  it.scope('シークレットウィンドウ相当（保存領域が空の新しいブラウザ文脈）で実施');
});

for (const context of contexts) {
  await context.close().catch(() => null);
}
await browser.close();
const body = rec.finish();
const ng = body.items.filter((item) => item.result === 'NG').length;
console.log(`${PLAN_ID}: ${body.items.length}項目（NG ${ng}、未実施 ${body.items.filter((item) => item.result === '未実施').length}）`);
