// 動作確認試験: test-exchange-match-test-plan.md（EM-01〜EM-07）。ローカル Supabase + vite preview に対する実動作確認。
// 実行: run-all.mjs から（環境変数 EV_* と BASE_URL が必要）。PIN は画面の入力欄へ渡すだけで、記録・ログに出さない。
import { createRecorder, launchBrowser, newDevice, sleep, waitUntil } from './lib/harness.mjs';
import {
  TOKEN_REJECTED_MESSAGE, isLoginScreen, login, loginMessage, logout, openAdmin, reloadAdmin, storageContains, writeOp,
} from './lib/admin-ui.mjs';
import { deleteTeam } from './lib/dev-page-ui.mjs';
import {
  OTHER_ROWS, assignRest, bodyBackground, createCurrentEvent, currentRoundText, gotoHash, importMatchTable, matchOperatorFor,
  openSlot, openViewer, operatorFor, pickViewerName, pinPromptShown, pressUndo, readRoundTable, renameSlot, restLine,
  saveMatchMinutes, slotText, stepNext, toastText, viewerHash, viewerText, visibleErrors, waitNotice, waitSlotText, waitViewer,
} from './lib/exchange-match-ui.mjs';
import { randomPin, readSeedFromEnv, resetOperatorPin } from './lib/seed.mjs';

const PLAN_ID = 'test-exchange-match-test-plan';
const seed = readSeedFromEnv();
const rec = createRecorder(PLAN_ID);
const browser = await launchBrowser();
const contexts = [];
const createdTeams = [];

async function phoneViewer() {
  const context = await newDevice(browser, 'phone');
  contexts.push(context);
  return context.newPage();
}

await rec.item('EM-01', '交流戦の運営操作の一連（取込→改名→OPEN伝播→休憩者→ラウンド切替→元に戻す）', async (it) => {
  const { team, page } = await (async () => {
    const operator = await operatorFor(browser, seed.devPin, 'em01', contexts);
    createdTeams.push(operator.team.teamId);
    return operator;
  })();
  it.watch(page);
  // 1. モード「交流戦」→ イベントの用意（取込先）
  await createCurrentEvent(page, '証跡大会');
  it.check(true, '運営ページでモード「交流戦」を選び、イベント「証跡大会」を作って現在イベントにした');
  // 2. 取込
  const done = await importMatchTable(page);
  it.check(/取り込みました（3ラウンド・出場者 8名）/.test(done), `取込の結果表示「${done}」`);
  await it.shot(page, '取込完了');
  it.check((await slotText(page, 1, 'A', 0)) === '山田' && (await slotText(page, 3, 'B', 1)) === 'OPEN ＋割当', '編集タブで R1 コートA の1人目が「山田」、R3 コートB の2人目が OPEN');
  // 3. 改名（山田は3ラウンドにいるため DLG-9 が出る。「この枠だけ」を選ぶ）
  await renameSlot(page, { round: 1, court: 'A', position: 0, newName: '山田太郎', scope: 'SLOT' });
  it.check((await waitSlotText(page, 1, 'A', 0, '山田太郎')) === '山田太郎', 'R1 コートA の1人目が「山田太郎」に変わった');
  it.check((await slotText(page, 2, 'A', 0)) === '山田', '「この枠だけ」を選んだので R2 コートA の1人目は「山田」のまま');
  await it.shot(page, '改名後（R2）');
  // 4. OPEN の伝播（田中を R1 で OPEN にすると、以降の田中の枠 3件が OPEN になる）
  await openSlot(page, { round: 1, court: 'A', position: 2 });
  const opened = await waitNotice(page, /OPEN/);
  it.check(/R1以降の田中の枠を3件OPENにしました/.test(opened), `OPEN化の通知「${opened}」`);
  const openMarks = [
    await waitSlotText(page, 1, 'A', 2, 'OPEN ＋割当'),
    await waitSlotText(page, 2, 'A', 2, 'OPEN ＋割当'),
    await waitSlotText(page, 3, 'A', 2, 'OPEN ＋割当'),
  ];
  it.check(openMarks.every((text) => text === 'OPEN ＋割当'), `田中の枠（R1・R2・R3）がすべて OPEN（${openMarks.join(' / ')}）`);
  await it.shot(page, 'OPEN の伝播（R3）');
  // 5. 休憩者の割当（R3 コートB の元からある OPEN に、休憩者の高橋を入れる）
  const restBefore = await restLine(page, 3);
  it.check(restBefore.includes('高橋'), `割当前の R3 の休憩者に高橋がいる（${restBefore}）`);
  await assignRest(page, { round: 3, court: 'B', position: 1, name: '高橋' });
  it.check((await waitSlotText(page, 3, 'B', 1, '高橋')) === '高橋', 'R3 コートB の2人目が「高橋」になった');
  const restAfter = await restLine(page, 3);
  it.check(!restAfter.includes('高橋'), `割当後の R3 の休憩者から高橋が外れた（${restAfter}）`);
  await it.shot(page, '休憩者の割当後');
  // 6. ラウンド切替 → 7. 元に戻す
  it.check((await currentRoundText(page)) === '未開始', '切替前の現在ラウンドは「未開始」');
  it.check((await stepNext(page)) === 'R1', '「次へ」で現在ラウンドが R1 になった');
  const toast = await toastText(page);
  it.check(toast !== null && toast.includes('元に戻す'), `取り消しトースト「${toast}」`);
  await it.shot(page, 'ラウンド切替直後（元に戻すトースト）');
  await pressUndo(page);
  await waitUntil(async () => (await page.locator('.current-card output.big').textContent())?.trim() === '未開始', { description: '元に戻して現在ラウンドが未開始に戻る' });
  it.check(true, '「元に戻す」で現在ラウンドが「未開始」に戻った');
  const errors = await visibleErrors(page);
  it.check(errors.length === 0, `一連の操作の後にエラー表示が無い（${errors.join(' / ')}）`);
  it.observe(`対象チーム: ${team.teamId}`);
  it.scope('移行前（旧版）の同じ操作との結果比較は未実施（旧版が環境に無い）。画面の結果が各操作の期待どおりであることを確認');
});

rec.skip('EM-02', '移行済みの大会「テスト」の内容が KPC チームの画面で従来どおり見える', '本番切替済みの実環境と「切替前の記録」（手順書 docs/release-team-cutover.md）が必要。同等の画面確認は data-migration の DM-02（移行後の状態を kpc-yokohama に模擬投入して確認）で実施');

await rec.item('EM-03', '運営の書き込み操作でPIN入力を求められない', async (it) => {
  const { team, page } = await matchOperatorFor(browser, seed.devPin, 'em03', contexts);
  createdTeams.push(team.teamId);
  it.watch(page);
  const noPrompt = async (what) => {
    it.check(!(await pinPromptShown(page)), `${what}のあと、PIN入力欄・確認ダイアログ・ログイン画面が出ていない`);
  };
  await renameSlot(page, { round: 1, court: 'B', position: 0, newName: '鈴木一郎', scope: 'SLOT' });
  it.check((await waitSlotText(page, 1, 'B', 0, '鈴木一郎')) === '鈴木一郎', '改名が反映された');
  await noPrompt('改名');
  await assignRest(page, { round: 3, court: 'B', position: 1, name: '高橋' });
  it.check((await waitSlotText(page, 3, 'B', 1, '高橋')) === '高橋', '休憩者の割当が反映された');
  await noPrompt('休憩者の割当');
  it.check((await stepNext(page)) === 'R1', 'ラウンド切替が反映された');
  await noPrompt('ラウンド切替');
  await saveMatchMinutes(page, 15);
  await noPrompt('設定の変更（1試合の長さ）');
  await gotoHash(page, '#/progress');
  await page.click('button[data-action=next-round]:not([disabled])');
  await waitUntil(async () => (await page.locator('.current-card output.big').textContent())?.trim() === 'R2', { description: 'R2 への切替' });
  await pressUndo(page);
  await waitUntil(async () => (await page.locator('.current-card output.big').textContent())?.trim() === 'R1', { description: '元に戻して R1 に戻る' });
  it.check(true, '「元に戻す」が反映された（R2 → R1）');
  await noPrompt('元に戻す');
  await it.shot(page, '一連の書き込み操作のあと');
  // 再読み込み後も、ログイン画面なしでそのまま書き込める
  await reloadAdmin(page);
  it.check(!(await isLoginScreen(page)), '再読み込み後もログイン画面が出ない');
  await renameSlot(page, { round: 2, court: 'B', position: 0, newName: '佐藤花子', scope: 'SLOT' });
  it.check((await waitSlotText(page, 2, 'B', 0, '佐藤花子')) === '佐藤花子', '再読み込み後の改名が反映された');
  await noPrompt('再読み込み後の改名');
  it.check(!(await storageContains(page, team.operatorPin)), '保存領域に運営PINの文字列が無い');
  await it.shot(page, '再読み込み後の改名');
  it.scope('実機スマホでの確認は未実施（実機が必要）。ブラウザ上で改名・休憩者割当・ラウンド切替・設定変更・元に戻すを実施');
});

await rec.item('EM-04', 'ログアウト後・無効なログインでは交流戦の書き込みができない', async (it) => {
  const first = await matchOperatorFor(browser, seed.devPin, 'em04', contexts);
  createdTeams.push(first.team.teamId);
  it.watch(first.page);
  const viewer = await phoneViewer();
  it.watch(viewer);
  await openViewer(viewer, first.team.teamId, '#/round');
  const before = await readRoundTable(viewer);
  it.check(before.text.includes('山田'), '公開ページに試合表が出ている（山田）');
  // 1・2: ログアウト → ログイン画面だけ
  await logout(first.page);
  it.check(await isLoginScreen(first.page), 'ログアウトでログイン画面が出る');
  for (const hash of ['#/edit', '#/progress', '#/import']) {
    await openAdmin(first.page, hash);
    await first.page.reload();
    await first.page.waitForSelector('#login-submit', { timeout: 20000 });
    const forbidden = await first.page.locator('nav.tabbar, button.slot, main.mode-select, header.admin-header').count();
    it.check(forbidden === 0, `ログアウト後に ${hash} を直接開いても、ログイン画面だけで交流戦の画面・操作は出ない`);
  }
  await it.shot(first.page, 'ログアウト後に編集画面を直接開いた');
  // 3・4: 別の端末でログイン済み → 開発者がPIN再設定 → 書き込みは拒否される
  const other = await (async () => {
    const context = await newDevice(browser, 'pc');
    contexts.push(context);
    const tab = await context.newPage();
    await openAdmin(tab);
    const result = await login(tab, first.team.teamId, first.team.operatorPin);
    if (!result.ok) {
      throw new Error('別端末のログインに失敗しました');
    }
    return tab;
  })();
  it.watch(other);
  await gotoHash(other, '#/edit');
  await other.waitForSelector('button.slot', { timeout: 20000 });
  const originalName = (await other.locator('button.slot[data-round="1"][data-court="A"][data-position="0"]').innerText()).trim();
  await resetOperatorPin({ devPin: seed.devPin, teamId: first.team.teamId, newPin: randomPin() });
  // 旧トークンのまま改名を試みる
  await other.click('button.slot[data-round="1"][data-court="A"][data-position="0"]').catch(() => null);
  const renameButton = other.locator('dialog#admin-dialog button[data-action=slot-rename]');
  await renameButton.waitFor({ state: 'visible', timeout: 10000 }).catch(() => null);
  if ((await renameButton.count()) > 0) {
    await renameButton.click();
    await other.fill('#dialog-input', '無効ログイン改名');
    await other.click('dialog#admin-dialog button[data-action=dialog-confirm]');
    // 同じ名前が複数の枠にあると、保存の前に「この枠だけ／すべて」の範囲の確認が出る（renameSlot と同じ）。選ぶと書き込みが送られる。
    await waitUntil(
      async () => (await isLoginScreen(other)) || (await other.locator('dialog#admin-dialog button[data-action=rename-scope]').count()) > 0 || (await other.locator('dialog#admin-dialog[open]').count()) === 0,
      { timeout: 15000, description: '名前変更の範囲の確認または保存の結果' },
    );
    if ((await other.locator('dialog#admin-dialog button[data-action=rename-scope]').count()) > 0) {
      await other.click('dialog#admin-dialog button[data-action=rename-scope][data-scope=SLOT]');
    }
  }
  await waitUntil(async () => await isLoginScreen(other), { timeout: 25000, description: 'PIN再設定後の書き込みでログイン画面に戻る' });
  it.check(true, 'PIN再設定後の別端末の改名は反映されず、ログイン画面に戻った');
  const message = await loginMessage(other);
  it.observe(`ログイン画面の通知: ${message ?? '（なし）'}${message === TOKEN_REJECTED_MESSAGE ? '（有効期限切れの案内）' : ''}`);
  await it.shot(other, 'PIN再設定後の書き込み → ログイン画面');
  await viewer.reload();
  await viewer.waitForSelector('.common-header', { timeout: 20000 });
  await viewerHash(viewer, '#/round');
  const after = await readRoundTable(viewer);
  it.check(after.text.includes(originalName) && !after.text.includes('無効ログイン改名'), `公開ページの表示が変わらない（「${originalName}」のまま・新しい名前は無い）`);
  it.check(after.rows.length === before.rows.length, 'ラウンド表の行数が変わらない');
});

await rec.item('EM-05', '公開ページの交流戦表示（ラウンド表・自分の試合・前後切替・名前の保持）', async (it) => {
  const operator = await matchOperatorFor(browser, seed.devPin, 'em05', contexts);
  createdTeams.push(operator.team.teamId);
  it.watch(operator.page);
  it.check((await stepNext(operator.page)) === 'R1' && (await stepNext(operator.page)) === 'R2', '運営で現在ラウンドを R2 にした');
  const viewer = await phoneViewer();
  it.watch(viewer);
  await openViewer(viewer, operator.team.teamId);
  const title = ((await viewer.locator('.common-header .team-title').textContent()) ?? '').trim();
  it.check(title === operator.team.displayName, `ヘッダーにチーム表示名「${title}」`);
  it.check((await viewer.locator('#open-picker').innerText()).includes('名前を選ぶ'), '名前未選択のとき「名前を選ぶ」が出る');
  await it.shot(viewer, '名前未選択のホーム');
  // ラウンド表
  await viewerHash(viewer, '#/round');
  const table = await readRoundTable(viewer);
  it.check(table.round === 2 && table.isCurrent, `ラウンド表が現在ラウンド R2 を表示している（R${table.round}）`);
  it.check(table.rows.length === 6 && table.rows[0].join('|').includes('山田') && table.rows[0].join('|').includes('鈴木'), `R2 コートA の4名（${table.rows[0]?.join('・')}）`);
  it.check((await viewer.locator('#round-nav-prev').innerText()).trim() === '← 前' && (await viewer.locator('#round-nav-next').innerText()).trim() === '次 →', '「← 前」「次 →」のボタンが出る');
  it.check((await viewer.locator('#round-nav-prev').getAttribute('aria-label')) === '前のラウンド' && (await viewer.locator('#round-nav-next').getAttribute('aria-label')) === '次のラウンド', '読み上げ名が「前のラウンド」「次のラウンド」');
  await it.shot(viewer, 'ラウンド表（R2）');
  // 自分の試合
  await viewerHash(viewer, '#/');
  await pickViewerName(viewer, '山田');
  const selected = ((await viewer.locator('.selected-name').textContent()) ?? '').replace(/\s+/g, ' ');
  it.check(selected.includes('山田 さん'), `選んだ名前が表示される（${selected.trim()}）`);
  const homeText = await viewerText(viewer);
  it.check(homeText.includes('R2') && homeText.includes('コート') && homeText.includes('パートナー') && homeText.includes('相手'), '自分の試合（ラウンド・コート・パートナー・相手）が表示される');
  await it.shot(viewer, '自分の試合');
  // 前後の切替
  await viewerHash(viewer, '#/round');
  await viewer.click('#round-nav-prev');
  await waitUntil(async () => (await readRoundTable(viewer)).round === 1, { description: '前のラウンド（R1）の表示' });
  it.check(true, '「← 前」で R1 のラウンド表に移った');
  const position = ((await viewer.locator('.round-nav-position').textContent()) ?? '').replace(/\s+/g, ' ').trim();
  it.check(position.includes('1 / 3'), `ラウンド位置の表示（${position}）`);
  await viewer.click('#round-nav-next');
  await viewer.click('#round-nav-next');
  await waitUntil(async () => (await readRoundTable(viewer)).round === 3, { description: '次のラウンド（R3）の表示' });
  it.check(true, '「次 →」で R3 のラウンド表に移った');
  await it.shot(viewer, 'R3 のラウンド表');
  await viewer.click('#round-nav-back');
  await waitUntil(async () => (await readRoundTable(viewer)).round === 2, { description: '現在ラウンドに戻る' });
  it.check(true, '「現在ラウンドに戻る」で R2 に戻った');
  // 再読み込みで名前が残る
  await viewer.reload();
  await viewer.waitForSelector('.common-header', { timeout: 20000 });
  // 名前の表示（.selected-name）はホーム（#/）にだけある。直前はラウンド表（#/round）だったため、ホームへ移ってから確認する。
  await viewerHash(viewer, '#/');
  await waitUntil(async () => (await viewer.locator('.selected-name').count()) > 0, { description: '再読み込み後の名前の表示' });
  const kept = ((await viewer.locator('.selected-name').textContent()) ?? '').replace(/\s+/g, ' ');
  it.check(kept.includes('山田'), `再読み込み後も選んだ名前が残っている（${kept.trim()}）`);
  // 運営でラウンド切替 → 追従
  await viewerHash(viewer, '#/round');
  it.check((await stepNext(operator.page)) === 'R3', '運営で現在ラウンドを R3 に切り替えた');
  const reloaded = await waitViewer(viewer, async () => {
    await viewerHash(viewer, '#/round');
    return (await readRoundTable(viewer).catch(() => ({ round: 0 }))).round === 3;
  }, '公開ページのラウンド表が R3 に追従する');
  it.check(true, `運営のラウンド切替が公開ページに反映された${reloaded ? '（自動更新では追従せず、再読み込みで確認）' : '（自動更新）'}`);
  const background = await bodyBackground(viewer);
  it.check(background === 'rgb(255, 255, 255)', `公開ページの背景が白（${background}）`);
  it.scope('実機スマホ・本番 GitHub Pages での確認は未実施（実機・本番が必要）。スマホ幅（390x844）のブラウザで実施');
});

await rec.item('EM-06', '公開ページに交流戦が出るのは運営がモード「交流戦」を選んだときだけ・タブが無い', async (it) => {
  const operator = await matchOperatorFor(browser, seed.devPin, 'em06', contexts);
  createdTeams.push(operator.team.teamId);
  it.watch(operator.page);
  const viewer = await phoneViewer();
  it.watch(viewer);
  await openViewer(viewer, operator.team.teamId);
  const tabCount = async () => viewer.locator('[role=tab], nav.tabbar').count();
  it.check((await viewer.locator('.viewer-header').count()) === 1 && (await tabCount()) === 0, 'モード「交流戦」の公開ページに交流戦の表示があり、タブが無い');
  // 1. 練習へ
  it.check((await writeOp(operator.page, 'practice')) === 'accepted', '運営でモード「練習」を選んだ');
  await waitViewer(viewer, async () => (await viewer.locator('nav.practice-toggles').count()) > 0, '公開ページが練習の表示になる');
  it.check((await viewer.locator('.viewer-header').count()) === 0 && (await tabCount()) === 0, '公開ページが練習の表示になり、交流戦のヘッダーとタブは無い');
  await it.shot(viewer, '練習モードの公開ページ');
  // 2・3. 交流戦へ
  it.check((await writeOp(operator.page, 'match')) === 'accepted', '運営でモード「交流戦」を選んだ');
  await waitViewer(viewer, async () => (await viewer.locator('.viewer-header').count()) > 0, '公開ページが交流戦の表示に切り替わる');
  it.check((await viewer.locator('nav.practice-toggles').count()) === 0, '公開ページが交流戦の表示に切り替わった');
  // 4. タブ
  it.check((await tabCount()) === 0, '公開ページの上部・下部に交流戦と練習を切り替えるタブが無い（role=tab・nav.tabbar なし）');
  await viewerHash(viewer, '#/round');
  const table = await readRoundTable(viewer);
  it.check(table.rows.length === 6, `交流戦のラウンド表が EM-05 と同じ形で出る（${table.rows.length}コート行）`);
  await it.shot(viewer, '交流戦に戻した公開ページ');
});

await rec.item('EM-07', '他チームの交流戦が混ざらない（チームの範囲での表示）', async (it) => {
  const a = await matchOperatorFor(browser, seed.devPin, 'em07a', contexts);
  const b = await matchOperatorFor(browser, seed.devPin, 'em07b', contexts, { rows: OTHER_ROWS });
  createdTeams.push(a.team.teamId, b.team.teamId);
  it.watch(a.page);
  it.watch(b.page);
  const viewerA = await phoneViewer();
  const viewerB = await phoneViewer();
  it.watch(viewerA);
  it.watch(viewerB);
  await openViewer(viewerA, a.team.teamId, '#/round');
  await openViewer(viewerB, b.team.teamId, '#/round');
  const tableA = await readRoundTable(viewerA);
  const tableB = await readRoundTable(viewerB);
  it.check(tableA.text.includes('山田') && !tableA.text.includes('青木'), 'チームAの公開ページには A の名簿・試合だけが出る（山田あり・青木なし）');
  it.check(tableB.text.includes('青木') && !tableB.text.includes('山田'), 'チームBの公開ページには B の名簿・試合だけが出る（青木あり・山田なし）');
  await viewerHash(viewerA, '#/');
  await viewerA.click('#open-picker');
  await viewerA.waitForSelector('dialog#picker[open]');
  const namesA = await viewerA.locator('dialog#picker button[data-action=pick-name]').allInnerTexts();
  it.check(namesA.length === 8 && !namesA.some((n) => n.includes('青木')), `チームAの名前の一覧は A の8名だけ（${namesA.length}名）`);
  await viewerA.click('#close-picker');
  await it.shot(viewerA, 'チームAの公開ページ');
  await it.shot(viewerB, 'チームBの公開ページ');
  // B の運営でラウンドを切り替えても A の公開ページは変わらない
  const roundBefore = ((await viewerA.locator('.now-banner').textContent()) ?? '').replace(/\s+/g, ' ').trim();
  it.check((await stepNext(b.page)) === 'R1', 'チームBの運営でラウンドを R1 に切り替えた');
  await waitViewer(viewerB, async () => ((await viewerB.locator('.now-banner').textContent().catch(() => '')) ?? '').includes('R1'), 'チームBの公開ページが R1 に追従する');
  it.check(true, 'チームBの公開ページは R1 に追従した');
  await sleep(17000);
  await viewerA.reload();
  await viewerA.waitForSelector('.common-header', { timeout: 20000 });
  await waitUntil(async () => (await viewerA.locator('.now-banner').count()) > 0, { description: 'チームAの公開ページの再描画' });
  const roundAfter = ((await viewerA.locator('.now-banner').textContent()) ?? '').replace(/\s+/g, ' ').trim();
  it.check(roundBefore === roundAfter, `B の操作はチームAの公開ページに現れない（「${roundBefore}」→「${roundAfter}」）`);
  it.scope('kpc-yokohama との並べての比較と、試験後の開発者ページ上での削除は未実施（CIは使い捨て環境）。代わりに試験用の2チーム（別内容の試合表）で比較し、試験チームは開発者RPCで削除');
});

for (const id of createdTeams) {
  try {
    await deleteTeam(seed.devPin, id);
  } catch {
    // 後片付けの失敗は結果に影響させない
  }
}
for (const context of contexts) {
  await context.close().catch(() => null);
}
await browser.close();
const body = rec.finish();
const ng = body.items.filter((item) => item.result === 'NG').length;
console.log(`${PLAN_ID}: ${body.items.length}項目（NG ${ng}、未実施 ${body.items.filter((item) => item.result === '未実施').length}）`);
