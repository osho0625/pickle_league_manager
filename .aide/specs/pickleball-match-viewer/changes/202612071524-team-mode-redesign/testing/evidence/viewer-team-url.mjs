// 動作確認試験: test-viewer-team-url-test-plan.md（VU-01〜VU-13）。ローカル Supabase + vite preview に対する実動作確認。
// 実行: run-all.mjs から（環境変数 EV_* と BASE_URL が必要）。PIN は画面の入力欄へ渡すだけで、記録・ログに出さない。
import { createRecorder, launchBrowser, newDevice, viewerUrl } from './lib/harness.mjs';
import { login, logout, openAdmin, writeOp } from './lib/admin-ui.mjs';
import { readSeedFromEnv } from './lib/seed.mjs';
import {
  DETAIL_NOT_FOUND, DETAIL_NOT_SPECIFIED, NAME_KEY, TEAM_KEY, TITLE_NOT_FOUND, TITLE_NOT_SPECIFIED, createCurrentEvent,
  deleteTeamOnDevPage, gotoHash, openViewer, prepareTeam, readStorage, reopenDevice, viewerState, waitViewer,
} from './lib/viewer-team-url-ui.mjs';
const PLAN_ID = 'test-viewer-team-url-test-plan';
const seed = readSeedFromEnv();
const rec = createRecorder(PLAN_ID);
const browser = await launchBrowser();
const contexts = [];
const NO_SUCH_TEAM = 'no-such-team';
const displayNameOf = (label) => `証跡 ${label}`;
/** 記憶なしの端末（新しいブラウザ文脈）と最初のタブ。 */
async function device(kind = 'phone') {
  const context = await newDevice(browser, kind);
  contexts.push(context);
  return { context, page: await context.newPage() };
}
/** 練習モード・名簿つきのチームを用意する（公開ページに内容が出る）。 */
const practiceTeam = (label, roster = []) => prepareTeam(browser, seed.devPin, label, { mode: 'practice', roster });
/** エラー画面の共通確認（見出し・説明・内容が出ない・チーム選択の操作がない）。 */
async function checkErrorScreen(it, page, kind, title, detail) {
  const state = await viewerState(page);
  it.check(state.kind === kind && state.stateTitle === title, `見出し「${state.stateTitle}」`);
  it.check(state.stateDetail === detail, `説明「${state.stateDetail}」`);
  it.check(!state.practice && !state.match, '交流戦・練習の内容は表示されない');
  return state;
}

await rec.item('VU-01', '?team=付きURLでそのチームの内容が出る', async (it) => {
  const team = await practiceTeam('vu01');
  const { page } = await device('phone');
  it.watch(page);
  const state = await openViewer(page, team.teamId);
  it.check(state.kind === 'Practice', `チームの公開内容（練習）が表示される（状態: ${state.kind}）`);
  it.check(state.stateTitle === '', 'エラー表示は出ない');
  it.check(state.teamTitle === displayNameOf('vu01'), `ヘッダーのチーム表示名「${state.teamTitle}」`);
  await it.shot(page, '?team= 付きで開いた公開ページ');
  it.scope('スマホ幅（390x844・タッチ）のブラウザ上で実施。実機スマホは未実施');
});
rec.skip('VU-02', 'QRを読み取ると同じ表示になる', 'スマホのカメラでQRを読み取る操作は自動化できない（QR が指す URL の表示は VU-12・VU-13 で確認）');
await rec.item('VU-03', '表示したチームが端末に記憶される', async (it) => {
  const team = await practiceTeam('vu03');
  const { page } = await device('pc');
  it.watch(page);
  const state = await openViewer(page, team.teamId);
  it.check(state.kind === 'Practice', `チームの内容が表示された（状態: ${state.kind}）`);
  const stored = await readStorage(page, TEAM_KEY);
  it.check(stored === team.teamId, `ローカルストレージ ${TEAM_KEY} にチームIDが保存されている（値: ${stored}）`);
  await it.shot(page, '表示後');
});
await rec.item('VU-04', '?team=なしでも記憶したチームが表示される', async (it) => {
  const team = await practiceTeam('vu04');
  const first = await device('phone');
  it.watch(first.page);
  it.check((await openViewer(first.page, team.teamId)).kind === 'Practice', '?team= 付きで開いて記憶した');
  const context = await reopenDevice(browser, first.context, 'phone');
  contexts.push(context);
  const page = await context.newPage();
  it.watch(page);
  const state = await openViewer(page);
  it.check(state.kind === 'Practice' && state.stateTitle === '', `?team= なしでエラーにならず練習の内容が出る（状態: ${state.kind}）`);
  it.check(state.teamTitle === displayNameOf('vu04'), `記憶したチームの表示名「${state.teamTitle}」`);
  await it.shot(page, '開き直し後（?team= なし）');
  it.scope('保存領域だけを引き継いだ新しいブラウザ文脈で実施（ブラウザを閉じて開き直した状態の再現）。実機スマホは未実施');
});
await rec.item('VU-05', '?team=なし・記憶なしではエラー（チーム一覧なし）', async (it) => {
  const { page } = await device('phone');
  it.watch(page);
  const state = await openViewer(page);
  await checkErrorScreen(it, page, 'NotSpecified', TITLE_NOT_SPECIFIED, DETAIL_NOT_SPECIFIED);
  it.check(state.alertRole, '案内は role=alert のエラー表示');
  const controls = await page.locator('#app input, #app select, #app textarea, #app a, #app li, #app ul, #app button:not(.paddle-icon)').count();
  it.check(controls === 0, `チームの一覧・選ぶための入力・ボタン・リンクがない（パドル以外の操作要素 ${controls} 件）`);
  it.check(state.paddle, 'パドルのアイコンが表示される');
  await it.shot(page, 'チームが指定されていません');
});
await rec.item('VU-06', '配布済みの古いQR（?team=なし）はエラーになる', async (it) => {
  const { page } = await device('phone');
  it.watch(page);
  // 従来のQRが指す URL は、?team= を含まない公開ページのルート（末尾が /）。
  const oldUrl = viewerUrl().replace(/index\.html$/, '');
  await page.goto(oldUrl);
  const state = await waitViewer(page, null, 20000);
  await checkErrorScreen(it, page, 'NotSpecified', TITLE_NOT_SPECIFIED, DETAIL_NOT_SPECIFIED);
  it.check(state.stateTitle === TITLE_NOT_SPECIFIED, '古いURL（?team= なし・ルート）で見出し「チームが指定されていません」');
  await it.shot(page, '古いQRのURL');
  it.scope('実機でQRを読み取る操作は未実施。QRが指すURL（?team= なしの公開ページのルート）を記憶のないブラウザ文脈で開いて確認');
});
await rec.item('VU-07', '存在しないチームIDはエラーになる', async (it) => {
  const { page } = await device('phone');
  it.watch(page);
  await openViewer(page, NO_SUCH_TEAM);
  await checkErrorScreen(it, page, 'NotFound', TITLE_NOT_FOUND, DETAIL_NOT_FOUND);
  it.check((await readStorage(page, TEAM_KEY)) === null, '存在しないチームIDは記憶されない');
  await it.shot(page, 'チームが見つかりません');
});
await rec.item('VU-08', '存在しないチームIDを開いても記憶は変わらない', async (it) => {
  const team = await practiceTeam('vu08');
  const { page } = await device('pc');
  it.watch(page);
  it.check((await openViewer(page, team.teamId)).kind === 'Practice', 'チームAを開いて記憶した');
  await openViewer(page, NO_SUCH_TEAM);
  await checkErrorScreen(it, page, 'NotFound', TITLE_NOT_FOUND, DETAIL_NOT_FOUND);
  const again = await openViewer(page);
  it.check(again.kind === 'Practice' && again.teamTitle === displayNameOf('vu08'), `?team= なしではチームAの内容が表示される（状態: ${again.kind}）`);
  it.check((await readStorage(page, TEAM_KEY)) === team.teamId, '記憶はチームAのIDのまま');
  await it.shot(page, '?team= なしで開き直し');
});
await rec.item('VU-09', '別チームの?team=で記憶が更新される', async (it) => {
  const teamA = await practiceTeam('vu09a');
  const teamB = await practiceTeam('vu09b');
  const { page } = await device('phone');
  it.watch(page);
  it.check((await openViewer(page, teamA.teamId)).teamTitle === displayNameOf('vu09a'), 'チームAを開いて記憶した');
  const b = await openViewer(page, teamB.teamId);
  it.check(b.kind === 'Practice' && b.teamTitle === displayNameOf('vu09b'), `?team=チームB でチームBの内容が表示される（「${b.teamTitle}」）`);
  const after = await openViewer(page);
  it.check(after.kind === 'Practice' && after.teamTitle === displayNameOf('vu09b'), `?team= なしでもチームB（Aではない）が表示される（「${after.teamTitle}」）`);
  it.check((await readStorage(page, TEAM_KEY)) === teamB.teamId, '記憶がチームBのIDに更新されている');
  await it.shot(page, '?team= なし（チームB）');
});
await rec.item('VU-10', 'チームが変わると選んでいた自分の名前が消える', async (it) => {
  const nameA = '山田太郎';
  const teamA = await practiceTeam('vu10a', [nameA, '佐藤花子']);
  const teamB = await practiceTeam('vu10b', ['鈴木一郎', '田中次郎']);
  const { page } = await device('phone');
  it.watch(page);
  it.check((await openViewer(page, teamA.teamId)).kind === 'Practice', 'チームAの公開ページを開いた');
  await page.click('#open-picker');
  await page.waitForSelector('dialog[open] button[data-action=pick-name]', { timeout: 15000 });
  await page.click(`dialog[open] button[data-action=pick-name][data-name="${nameA}"]`);
  await page.waitForFunction((name) => (document.querySelector('#open-picker')?.textContent ?? '').includes(name), nameA, { timeout: 15000 });
  const saved = JSON.parse((await readStorage(page, NAME_KEY)) ?? 'null');
  it.check(saved?.teamId === teamA.teamId && saved?.name === nameA, `チームAで名前「${nameA}」を選び、端末に保存された（保存チームID一致: ${saved?.teamId === teamA.teamId}）`);
  await it.shot(page, 'チームAで名前を選んだ状態');
  const b = await openViewer(page, teamB.teamId);
  it.check(b.kind === 'Practice' && b.teamTitle === displayNameOf('vu10b'), 'チームBの公開ページに切り替わった');
  const label = (await page.locator('#open-picker').innerText()).trim();
  it.check(label === '名前を選ぶ', `名前未選択の状態で表示される（ボタン「${label}」）`);
  it.check((await page.locator('[data-self=true]').count()) === 0, 'チームAの名前が引き継がれていない（強調表示なし）');
  await it.shot(page, 'チームBの画面');
});
await rec.item('VU-11', '記憶していたチームが削除されていたらエラー＋記憶消去', async (it) => {
  const team = await practiceTeam('vu11');
  const { page } = await device('pc');
  it.watch(page);
  it.check((await openViewer(page, team.teamId)).kind === 'Practice', '削除用のチームDを開いて記憶した');
  it.check((await readStorage(page, TEAM_KEY)) === team.teamId, '記憶にチームDのIDがある');
  await deleteTeamOnDevPage(browser, seed.devPin, team.teamId);
  it.observe('開発者ページ（開発者PIN入力）でチームDを削除した');
  const first = await openViewer(page);
  await checkErrorScreen(it, page, 'NotFound', TITLE_NOT_FOUND, DETAIL_NOT_FOUND);
  it.check(first.kind === 'NotFound', '1回目: 見出し「チームが見つかりません」');
  await it.shot(page, '削除後の1回目');
  const second = await openViewer(page);
  it.check(second.kind === 'NotSpecified' && second.stateTitle === TITLE_NOT_SPECIFIED, `2回目: VU-05 と同じ見出し「${second.stateTitle}」`);
  it.check((await readStorage(page, TEAM_KEY)) === null, '記憶が消えている');
  await it.shot(page, '削除後の2回目');
});
await rec.item('VU-12', '共有画面のURLにチームIDが含まれる', async (it) => {
  const teamA = await prepareTeam(browser, seed.devPin, 'vu12a');
  const teamB = await prepareTeam(browser, seed.devPin, 'vu12b');
  const { page } = await device('pc');
  it.watch(page);
  /** ログインして交流戦を選び、イベントを作って共有画面のURLを読む。 */
  async function shareUrlOf(team) {
    await openAdmin(page);
    const result = await login(page, team.teamId, team.operatorPin);
    it.check(result.ok, `${team.teamId} でログインできた`);
    it.check((await writeOp(page, 'match')) === 'accepted', '交流戦を選んだ');
    await createCurrentEvent(page, `証跡イベント ${team.teamId}`);
    await gotoHash(page, '#/share');
    await page.waitForSelector('#public-url', { timeout: 15000 });
    return page.inputValue('#public-url');
  }
  const urlA = await shareUrlOf(teamA);
  it.check(urlA.includes(`?team=${teamA.teamId}`), `チームAの共有URLに ?team=チームAのID が含まれる（${urlA}）`);
  it.check((await page.locator('#qr-canvas').count()) === 1, '共有画面にQRコードの描画領域がある');
  await it.shot(page, 'チームAの共有画面');
  await logout(page);
  const urlB = await shareUrlOf(teamB);
  it.check(urlB.includes(`?team=${teamB.teamId}`) && !urlB.includes(teamA.teamId), `チームBの共有URLは ?team=チームBのID に変わる（${urlB}）`);
  await it.shot(page, 'チームBの共有画面');
});
await rec.item('VU-13', '共有画面のQR・URLでそのチームの公開ページが開く', async (it) => {
  const team = await prepareTeam(browser, seed.devPin, 'vu13', { mode: 'match', event: true });
  const admin = await device('pc');
  it.watch(admin.page);
  await openAdmin(admin.page);
  it.check((await login(admin.page, team.teamId, team.operatorPin)).ok, '運営ログインできた');
  await gotoHash(admin.page, '#/share');
  await admin.page.waitForSelector('#public-url', { timeout: 15000 });
  const url = await admin.page.inputValue('#public-url');
  it.check(url.includes(`?team=${team.teamId}`), '共有画面のURLにチームIDが含まれる');
  const viewer = await device('phone');
  it.watch(viewer.page);
  await viewer.page.goto(url);
  const state = await waitViewer(viewer.page, null, 20000);
  it.check(state.kind === 'Match' && state.teamTitle === displayNameOf('vu13'), `共有画面のURLを記憶なしの別端末で開くとチームの交流戦の内容が表示される（状態: ${state.kind}）`);
  await it.shot(viewer.page, '共有URLで開いた公開ページ');
  it.scope('URLを開く部分のみ実施（URLは共有画面の表示値をそのまま使用）。QRのカメラ読み取りは未実施（実機スマホが必要）。クリップボードのコピー操作は未確認');
});
for (const context of contexts) {
  await context.close().catch(() => null);
}
await browser.close();
const body = rec.finish();
const ng = body.items.filter((item) => item.result === 'NG').length;
console.log(`${PLAN_ID}: ${body.items.length}項目（NG ${ng}、未実施 ${body.items.filter((item) => item.result === '未実施').length}）`);
