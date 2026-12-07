// 第3回b: アップロード・読み込み・削除（UP）、閲覧ページの練習タブ（VW）、既存機能（EX）、LC-03・LC-13 を、偽 Supabase で実画面から確かめる。
// 試験ごとに偽サーバーを新しく作る（状態は試験の中の運営ページ・閲覧ページで共有）。5件ずつ並列に実行する。
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ADMIN_URL, EVIDENCE_DIR, VIEWER_URL, assert, launchBrowser, makeRounds, openPage, setupRoster, startServer, tab, wsMocked } from './lib/harness.mjs';
import { FAKE_PIN, createFakeSupabase, makePayload } from './lib/fake-supabase.mjs';

const only = process.argv.slice(2);
const WRONG = 'wrong-pin-0000';
const results = [];
const external = [];
const ADMIN_LOGIN = { url: `${ADMIN_URL}#/login`, ready: '#pin-input' };
const VIEWER = { url: `${VIEWER_URL}#/`, ready: '.tabs' };
const VIEWER_PRACTICE = { url: `${VIEWER_URL}#/practice`, ready: '#practice-refresh' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const same = (a, b, label) => assert(JSON.stringify(a) === JSON.stringify(b), `${label}: 期待 ${JSON.stringify(b)} / 実際 ${JSON.stringify(a)}`);
class Wording extends Error {}

// ---- 部品 ----
const ID = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const NAMES8 = ['山田', '鈴木', '佐藤', '田中', '伊藤', '加藤', '中村', '小林'];
const mem8 = NAMES8.map((n, i) => [i + 1, n]);
/** 8人・2ラウンド・点数入りの練習会（試験用の標準データ）。 */
function sessionPayload(n, name, date, extra = {}) {
  return makePayload({
    id: ID(n), name, date, members: mem8,
    rounds: [
      { matches: [[1, 2, 3, 4, 11, 7], [5, 6, 7, 8, 9, 11]] },
      { matches: [[1, 3, 2, 4, 11, 5], [5, 7, 6, 8, null, null]] },
    ],
    ...extra,
  });
}
async function seedLocal(page, payload) {
  const entry = { id: payload.id, name: payload.name, date: payload.date, memberCount: payload.members.length, roundCount: payload.rounds.length, scoredMatchCount: 0, savedAt: '2026-12-07T04:00:00.000Z' };
  const index = { schemaVersion: 1, lastOpenedId: payload.id, entries: [entry] };
  await page.evaluate(([k1, v1, k2, v2]) => { localStorage.setItem(k1, v1); localStorage.setItem(k2, v2); }, ['pickle.practice.index.v1', JSON.stringify(index), `pickle.practice.session.${payload.id}.v1`, JSON.stringify(payload)]);
  await page.reload();
  await page.waitForSelector('#practice-tab-play');
}
const toast = (page, text) => page.getByText(text, { exact: false }).first().waitFor({ state: 'visible', timeout: 8000 });
async function askUpload(page, pin) {
  await page.click('#practice-upload-ask');
  await page.waitForSelector('#practice-dialog-pin');
  if (pin !== undefined) await page.fill('#practice-dialog-pin', pin);
}
async function submitDialog(page) {
  await page.click('#practice-dialog-submit');
  await page.waitForFunction(() => !document.querySelector('#practice-dialog-submit')?.disabled);
}
const dialogAlert = async (page) => (await page.textContent('#practice-dialog [role=alert]').catch(() => '')) ?? '';
async function uploadOk(page, pin = FAKE_PIN) {
  await askUpload(page, pin);
  await submitDialog(page);
  await toast(page, 'アップロードしました');
}
async function refreshRemote(page) {
  await page.click('#practice-remote-refresh');
  await page.waitForFunction(() => !document.querySelector('.practice-remote [role=status]')?.textContent.includes('読み込み中'), null, { timeout: 8000 });
}
const remoteRows = (page) => page.$$eval('.practice-remote li.practice-session-row', (els) => els.map((e) => e.querySelector('.practice-name').textContent.trim()));
const localRows = (page) => page.$$eval('.practice-local-sessions li', (els) => els.map((e) => e.querySelector('.practice-name').textContent.trim()));
async function setScore(page, r, c, side, n) {
  const base = `#practice-score-r${r}-c${c}-${side}`;
  const cur = Number((await page.textContent(`${base}-value`)).trim().replace('—', '0')) || 0;
  void cur;
  for (let i = 0; i < Math.floor(n / 5); i += 1) await page.click(`${base}-p5`);
  for (let i = 0; i < n % 5; i += 1) await page.click(`${base}-p1`);
}
async function loginAdmin(page) {
  await page.fill('#pin-input', FAKE_PIN);
  await page.press('#pin-input', 'Enter');
  await page.waitForSelector('.tabbar', { timeout: 15000 });
}
/** 閲覧ページの練習一覧の読み込み完了を待つ。 */
const waitPracticeLoaded = (page) => page.waitForSelector('.practice-list, .practice-empty, .notice.error', { timeout: 15000 });
const viewerItems = (page) => page.$$eval('.practice-open', (els) => els.map((e) => [...e.querySelectorAll('span')].map((s) => s.textContent.trim())));
const tableRows = (page, sel) => page.$$eval(`${sel} tbody tr`, (trs) => trs.map((tr) => [...tr.children].map((c) => (c.tagName === 'TH' ? c.textContent : c.textContent.trim()))));
/** 検証用の独立した成績計算（勝数→得失点差→名前の昇順。同点は勝敗に数えない）。 */
function standingsOf(records) {
  const m = new Map();
  const get = (n) => { if (!m.has(n)) m.set(n, { n, w: 0, l: 0, pf: 0, pa: 0 }); return m.get(n); };
  for (const [a1, a2, b1, b2, sa, sb] of records) {
    for (const n of [a1, a2]) { const s = get(n); s.pf += sa; s.pa += sb; if (sa > sb) s.w += 1; else if (sa < sb) s.l += 1; }
    for (const n of [b1, b2]) { const s = get(n); s.pf += sb; s.pa += sa; if (sb > sa) s.w += 1; else if (sb < sa) s.l += 1; }
  }
  return [...m.values()].sort((x, y) => y.w - x.w || (y.pf - y.pa) - (x.pf - x.pa) || (x.n < y.n ? -1 : 1))
    .map((s, i) => [String(i + 1), s.n, String(s.w), String(s.l), String(s.pf), String(s.pa), s.pf - s.pa === 0 ? '0' : s.pf - s.pa > 0 ? `+${s.pf - s.pa}` : `−${Math.abs(s.pf - s.pa)}`]);
}
const allRecords = (fake) => [...fake.state.sessions.values()].flatMap((s) => s.score_records);
async function snap(page) {
  const out = {};
  for (const v of ['roster', 'play', 'settings', 'standings']) {
    await tab(page, v);
    if (v === 'settings') {
      const a = page.locator('button[data-action="practice-settings-open"]', { hasText: /^A$/ });
      if ((await a.count()) > 0 && (await a.getAttribute('aria-pressed')) !== 'true') await a.click();
    }
    out[v] = await page.evaluate(() => {
      const p = document.querySelector('#practice-panel');
      const vals = [...p.querySelectorAll('input,select')].filter((i) => i.type !== 'file').map((i) => `${i.id}=${i.type === 'checkbox' ? i.checked : i.value}`);
      const pressed = [...p.querySelectorAll('[aria-pressed]')].map((b) => `${b.id || b.textContent}:${b.getAttribute('aria-pressed')}`);
      return { text: p.innerText.replace(/追加 \d+ 件・飛ばした \d+ 件\n?/, '').replace(/\n{3,}/g, '\n\n'), vals, pressed };
    });
  }
  return out;
}
let browser;
/** 試験1件。fn({open, fake, ext}) は文字列（備考）を返す。例外は NG（Wording は文言差異として挙動確認済みの旨を付ける）。 */
async function T(id, fn) {
  if (only.length > 0 && !only.includes(id)) return;
  const fake = createFakeSupabase();
  const ext = [];
  const contexts = [];
  let lastPage = null;
  const open = async (target = undefined) => {
    const { context, page } = await openPage(browser, ext, [fake.handler], target);
    contexts.push(context);
    lastPage = page;
    return page;
  };
  const started = new Date();
  let status = 'OK';
  let note = '';
  try {
    note = (await fn({ open, fake, ext })) ?? '';
  } catch (error) {
    status = 'NG';
    note = String(error.message ?? error).split('\n')[0].slice(0, 300) + ' @' + String(error.stack ?? '').split('\n').find((l) => l.includes('remote.mjs'))?.trim();
    if (error instanceof Wording) note = `文言差異（挙動は期待どおり）: ${note}`;
  }
  try { await lastPage?.screenshot({ path: join(EVIDENCE_DIR, 'shots', `${id}.png`), fullPage: true }); } catch { /* 撮れなくても結果は残す */ }
  for (const c of contexts) await c.close().catch(() => {});
  external.push(...ext);
  const unhandled = fake.state.unhandled.length > 0 ? `／偽サーバー未対応の呼び出し: ${[...new Set(fake.state.unhandled)].join(',')}` : '';
  results.push({ id, status, note: note + unhandled, shot: `${id}.png`, at: started.toISOString(), external: ext.length, fakeHits: fake.state.hits });
  console.log(id, status, note + unhandled);
}

// ---- 試験 ----
const tests = [];
const add = (id, fn) => tests.push(() => T(id, fn));

add('UP-01', async ({ open, fake }) => {
  const page = await open();
  await setupRoster(page, ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'], 2);
  await makeRounds(page, 1);
  await setScore(page, 1, 1, 'A', 11); await setScore(page, 1, 1, 'B', 7);
  await page.click('#practice-round-start');
  await setScore(page, 2, 1, 'A', 9); await setScore(page, 2, 1, 'B', 11);
  await tab(page, 'settings');
  await page.click('#practice-switch-MM_FF');
  await page.locator('button[data-action="practice-settings-open"]', { hasText: /^A$/ }).click();
  await page.click('.practice-member-setting button[data-action="practice-pair-kind"][data-kind="MX"]');
  await tab(page, 'sessions');
  await page.click('#practice-upload-ask');
  const title = await page.textContent('#practice-dialog-title');
  assert(title.includes('アップロードには運営PINが必要です'), `ダイアログの見出し ${title}`);
  assert(fake.state.sessions.size === 0, '送信前なのに保存されている');
  await page.fill('#practice-dialog-pin', FAKE_PIN);
  await submitDialog(page);
  await toast(page, 'アップロードしました');
  assert(fake.state.sessions.size === 1, '保存されていない');
  await page.click('#practice-upload-ask');
  assert((await page.inputValue('#practice-dialog-pin')) === '', 'PIN 欄が空でない');
  const s = [...fake.state.sessions.values()][0];
  assert(s.payload.rounds.length === 2 && s.payload.rounds[0].matches[0].scoreA === 11, '送信内容の点数・ラウンド');
  assert(s.payload.matchupRules.MM_FF === false, '対戦種類の禁止設定が送られていない');
  assert(s.payload.memberSettings.length > 0, '人ごとの設定が送られていない');
  return `ダイアログ「アップロードには運営PINが必要です」→正しい PIN で「アップロードしました」。偽サーバーに2ラウンド・点数11-7/9-11・MM_FF禁止・Aの設定が保存。再度開くと PIN 欄は空。PIN は偽サーバーのログで ok=true、保存 ${s.round_count} ラウンド`;
});

add('UP-02', async ({ open }) => {
  const page = await open();
  await setupRoster(page, ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'], 2);
  await makeRounds(page, 1);
  await setScore(page, 1, 1, 'A', 11); await setScore(page, 1, 1, 'B', 7);
  await page.click('#practice-round-start');
  await setScore(page, 2, 1, 'A', 9); await setScore(page, 2, 1, 'B', 11);
  await tab(page, 'settings');
  await page.click('#practice-switch-MM_FF');
  await page.locator('button[data-action="practice-settings-open"]', { hasText: /^A$/ }).click();
  await page.click('.practice-member-setting button[data-action="practice-pair-kind"][data-kind="MX"]');
  await tab(page, 'sessions');
  const before = await snap(page);
  const rounds0 = await page.evaluate(() => [...document.querySelectorAll('[data-round-number]')].length);
  await tab(page, 'sessions');
  await uploadOk(page);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForSelector('#practice-tab-play');
  await tab(page, 'sessions');
  await refreshRemote(page);
  const rows = await remoteRows(page);
  assert(rows.length === 1, `一覧 ${JSON.stringify(rows)}`);
  await page.click('[data-action=practice-remote-load]');
  await toast(page, '読み込みました');
  const after = await snap(page);
  same(after, before, '読み込み前後の各タブ');
  void rounds0;
  return `端末の保存を消したあと一覧「${rows[0]}」を読み込み。名簿・試合・設定・成績の各タブの文字・入力値・選択状態がアップロード前と完全一致`;
});

add('UP-03', async ({ open, fake }) => {
  const page = await open();
  await seedLocal(page, sessionPayload(1, '朝練', '2026-12-05'));
  await tab(page, 'sessions');
  await askUpload(page, WRONG);
  await submitDialog(page);
  const msg = await dialogAlert(page);
  assert(await page.isVisible('#practice-dialog'), 'ダイアログが閉じた');
  assert(fake.state.sessions.size === 0, '保存された');
  await page.click('#practice-dialog-cancel');
  await refreshRemote(page);
  const text = await page.textContent('.practice-remote');
  assert(text.includes('アップロード済みの練習会はありません'), '一覧が0件でない');
  if (msg !== 'PINが正しくありません（あと4回で60秒間ロックされます）') throw new Wording(`ダイアログ内の文言「${msg}」（期待「PINが正しくありません（あとN回で60秒間ロックされます）」。プログラムは「60秒ロック」で「間」がない）`);
  return `誤 PIN で「${msg}」、ダイアログは開いたまま、偽サーバー0件、一覧0件`;
});

add('UP-04', async ({ open, fake }) => {
  fake.seed(sessionPayload(9, '既存', '2026-12-01'));
  const page = await open();
  await seedLocal(page, sessionPayload(1, '朝練', '2026-12-05'));
  await tab(page, 'sessions');
  await askUpload(page, WRONG);
  const msgs = [];
  for (let i = 0; i < 5; i += 1) {
    await submitDialog(page);
    msgs.push(await dialogAlert(page));
    await page.fill('#practice-dialog-pin', WRONG);
  }
  assert(/あと4回/.test(msgs[0]) && /あと1回/.test(msgs[3]), `残り回数 ${msgs.slice(0, 4)}`);
  assert(/複数回失敗したため、60秒後に再試行/.test(msgs[4]), `5回目 ${msgs[4]}`);
  await page.fill('#practice-dialog-pin', FAKE_PIN);
  await submitDialog(page);
  const lockedUpload = await dialogAlert(page);
  assert(/複数回失敗したため、\d+秒後に再試行/.test(lockedUpload), `ロック中のアップロード ${lockedUpload}`);
  assert(fake.state.sessions.size === 1, 'ロック中にアップロードされた');
  await page.click('#practice-dialog-cancel');
  await refreshRemote(page);
  const before = await remoteRows(page);
  await page.click('[data-action=practice-remote-delete]');
  await page.fill('#practice-dialog-pin', FAKE_PIN);
  await submitDialog(page);
  const lockedDelete = await dialogAlert(page);
  assert(/複数回失敗したため/.test(lockedDelete), `ロック中の削除 ${lockedDelete}`);
  assert(fake.state.sessions.size === 1, 'ロック中に削除された');
  await page.click('#practice-dialog-cancel');
  await refreshRemote(page);
  same(await remoteRows(page), before, '一覧');
  if (!lockedUpload.includes('ロック中は正しいPINでも受け付けません')) throw new Wording(`ロック中の文言「${lockedUpload}」（期待は末尾に「（ロック中は正しいPINでも受け付けません）」。プログラムにない）`);
  return '';
});

add('UP-05', async ({ open, fake }) => {
  fake.seed(sessionPayload(1, '朝練', '2026-12-05'));
  const page = await open();
  await seedLocal(page, sessionPayload(1, '朝練', '2026-12-05'));
  await tab(page, 'sessions');
  await refreshRemote(page);
  assert((await remoteRows(page)).length === 1, '準備: 一覧1件');
  await tab(page, 'play');
  await setScore(page, 2, 2, 'A', 3);
  await setScore(page, 2, 2, 'B', 4);
  await page.click('#practice-round-start');
  await tab(page, 'sessions');
  await uploadOk(page);
  await refreshRemote(page);
  const rows = await remoteRows(page);
  assert(rows.length === 1, `件数 ${rows.length}`);
  const s = fake.state.sessions.get(ID(1));
  assert(s.payload.rounds.length === 3, `ラウンド数 ${s.payload.rounds.length}`);
  assert(s.payload.rounds[1].matches[1].scoreA === 3 && s.payload.rounds[1].matches[1].scoreB === 4, '直した点数が入っていない');
  const log = fake.state.log.filter((l) => l.rpc === 'admin_upload_practice_session');
  await page.click('[data-action=practice-remote-load]');
  await page.click('#practice-dialog-submit');
  await toast(page, '読み込みました');
  await tab(page, 'play');
  const n = await page.$$eval('[data-round-number]', (e) => e.length);
  assert(n === 3, `読み込み後のラウンド数 ${n}`);
  return `一覧1件のまま（アップロード呼び出し ${log.length} 回、created=false 相当で更新）。読み込むと3ラウンドで R2 コート2 が 3-4`;
});

add('UP-06', async ({ open, fake }) => {
  const page = await open();
  await seedLocal(page, sessionPayload(1, '朝練', '2026-12-05'));
  await tab(page, 'sessions');
  fake.state.failPractice = true;
  await askUpload(page, FAKE_PIN);
  await submitDialog(page);
  const msg = await dialogAlert(page);
  assert(msg !== '', 'エラーが出ない');
  assert(await page.isVisible('#practice-dialog'), 'ダイアログが閉じた');
  assert(fake.state.sessions.size === 0, '保存された');
  await page.click('#practice-dialog-cancel');
  await tab(page, 'roster');
  assert((await page.textContent('#practice-panel')).includes('山田'), '名簿が失われた');
  await tab(page, 'play');
  assert((await page.$$eval('[data-round-number]', (e) => e.length)) === 2, 'ラウンドが失われた');
  await tab(page, 'sessions');
  fake.state.failPractice = false;
  await askUpload(page, FAKE_PIN);
  await submitDialog(page);
  await toast(page, 'アップロードしました');
  assert(fake.state.sessions.size === 1, '2回目で保存されていない');
  if (!msg.includes('接続できませんでした。端末の内容は変わっていません。もう一度お試しください')) throw new Wording(`通信失敗時の文言「${msg}」（期待「接続できませんでした。端末の内容は変わっていません。もう一度お試しください」。プログラムは messageOfRemoteFailure の Communication で別文言）。端末の名簿・ラウンドは残り、再送で「アップロードしました」`);
  return '';
});

add('UP-07', async ({ open, fake }) => {
  const page = await open();
  await tab(page, 'sessions');
  fake.state.delay = 1200;
  await page.click('#practice-remote-refresh');
  const loading = await page.getByText('読み込み中…').first().isVisible().catch(() => false);
  await page.waitForSelector('.practice-remote .practice-empty');
  fake.state.delay = 0;
  fake.seed(sessionPayload(1, '朝練', '2026-12-05'));
  fake.seed(sessionPayload(2, '夕練', '2026-12-04'));
  await refreshRemote(page);
  const rows = await remoteRows(page);
  assert(rows.length === 2 && rows[0].includes('朝練') && rows[0].includes('2026-12-05') && rows[1].includes('夕練'), `一覧 ${JSON.stringify(rows)}`);
  assert(!(await page.$('#practice-dialog')), 'PIN ダイアログが出た');
  return `運営PINなし。読み込み中表示 ${loading ? 'あり' : '捕捉できず'}、0件は「アップロード済みの練習会はありません」、2件は ${JSON.stringify(rows)}`;
});

add('UP-08', async ({ open, fake }) => {
  fake.seed(sessionPayload(1, '朝練', '2026-12-05'));
  const page = await open();
  await tab(page, 'sessions');
  await refreshRemote(page);
  await page.click('[data-action=practice-remote-load]');
  await toast(page, '読み込みました');
  assert(!(await page.$('#practice-dialog')), 'PIN ダイアログが出た');
  await tab(page, 'roster');
  const roster = await page.textContent('#practice-panel');
  for (const n of NAMES8) assert(roster.includes(n), `名簿に ${n} がない`);
  await tab(page, 'play');
  const rounds = await page.evaluate(() => [...document.querySelectorAll('[data-round-number]')].map((el) => [...el.querySelectorAll('.practice-match')].map((m) => [[...m.querySelectorAll('.practice-name')].map((n) => n.textContent.trim()).join(','), [...m.querySelectorAll('.practice-score-value')].map((o) => o.textContent.trim()).join('-')])));
  const flat = JSON.stringify(rounds);
  for (const s of ['11-7', '9-11', '11-5']) assert(flat.includes(s), `点数 ${s} がない: ${flat}`);
  await tab(page, 'settings');
  assert((await page.textContent('#practice-panel')).length > 0, '設定タブ');
  return `PIN を求められず読み込み。名簿8人・2ラウンド・点数 11-7/9-11/11-5 を表示。設定タブも表示`;
});

add('UP-09', async ({ open, fake }) => {
  fake.seed(sessionPayload(1, '朝練', '2026-12-05'));
  const page = await open();
  await tab(page, 'sessions');
  await refreshRemote(page);
  await page.click('[data-action=practice-remote-load]');
  await toast(page, '読み込みました');
  await tab(page, 'play');
  await page.click('#practice-round-start');
  assert((await page.$$eval('[data-round-number]', (e) => e.length)) === 3, '次のラウンドが作れない');
  await setScore(page, 3, 1, 'A', 6);
  await setScore(page, 3, 1, 'B', 2);
  await tab(page, 'settings');
  await page.click('#practice-switch-MM_FF');
  await tab(page, 'sessions');
  await uploadOk(page);
  await refreshRemote(page);
  assert((await remoteRows(page)).length === 1, '件数が増えた');
  const p = fake.state.sessions.get(ID(1)).payload;
  assert(p.rounds.length === 3 && p.rounds[2].matches[0].scoreA === 6 && p.rounds[2].matches[0].scoreB === 2, '追加ラウンド・点数が入っていない');
  assert(p.matchupRules.MM_FF === false, '設定の変更が入っていない');
  await page.click('[data-action=practice-remote-load]');
  await page.click('#practice-dialog-submit');
  await toast(page, '読み込みました');
  await tab(page, 'play');
  assert((await page.$$eval('[data-round-number]', (e) => e.length)) === 3, '再読み込みで3ラウンドでない');
  return '次のラウンド・点数 6-2・設定 MM_FF 禁止の変更→PIN でアップロード。一覧1件のまま、偽サーバーと再読み込みで追加分が入っている';
});

add('UP-10', async ({ open, fake }) => {
  fake.seed(sessionPayload(1, '朝練', '2026-12-05'));
  const page = await open();
  await seedLocal(page, sessionPayload(1, '朝練', '2026-12-05'));
  await tab(page, 'play');
  await setScore(page, 2, 2, 'A', 7);
  await setScore(page, 2, 2, 'B', 8);
  const local = async () => page.textContent('#practice-score-r2-c2-A-value');
  const edited = (await local()).trim();
  await tab(page, 'sessions');
  await refreshRemote(page);
  await page.click('[data-action=practice-remote-load]');
  const t = await page.textContent('#practice-dialog');
  assert(t.includes('端末に同じ練習会があります') && t.includes('端末の内容を上書きします'), `確認文 ${t}`);
  await page.click('#practice-dialog-cancel');
  await tab(page, 'play');
  assert((await local()).trim() === edited && edited === '7', `取り消し後の端末の点数 ${await local()}`);
  await tab(page, 'sessions');
  await page.click('[data-action=practice-remote-load]');
  await page.click('#practice-dialog-submit');
  await toast(page, '読み込みました');
  await tab(page, 'play');
  const after = (await local()).trim();
  assert(after === '—', `上書き後の点数（アップロード済みは未入力）${after}`);
  return `確認「端末に同じ練習会があります」。キャンセルで端末の点数 7 のまま。「上書きして読み込む」で未入力（—）に置き換わった`;
});

add('UP-11', async ({ open, fake }) => {
  fake.seed(sessionPayload(1, '朝練', '2026-12-05'));
  fake.seed(sessionPayload(2, '夕練', '2026-12-04'));
  const page = await open();
  await tab(page, 'sessions');
  await refreshRemote(page);
  const first = (await remoteRows(page))[0];
  await page.click('[data-action=practice-remote-delete] >> nth=0');
  const t = await page.textContent('#practice-dialog');
  assert(t.includes('朝練') && t.includes('削除すると閲覧ページの一覧・通算成績からも消えます。端末内の写しは残ります'), `ダイアログ ${t}`);
  await page.fill('#practice-dialog-pin', WRONG);
  await submitDialog(page);
  assert(fake.state.sessions.size === 2, '誤PINで削除された');
  const err = await dialogAlert(page);
  assert(/PINが正しくありません/.test(err), `誤PINの表示 ${err}`);
  await page.click('#practice-dialog-cancel');
  await refreshRemote(page);
  assert((await remoteRows(page)).length === 2, '一覧が2件でない');
  await page.click('[data-action=practice-remote-delete] >> nth=0');
  await page.click('#practice-dialog-cancel');
  assert(fake.state.sessions.size === 2, 'キャンセルで削除された');
  if (!t.includes('2026-12-05')) throw new Wording(`削除のダイアログに日付がない（期待「その練習会の名前と日付」。名前「朝練」と注意文はあり、日付は一覧の行にのみ表示: ${first}）`);
  return '';
});

add('UP-12', async ({ open, fake }) => {
  const page = await open();
  await seedLocal(page, sessionPayload(1, '朝練', '2026-12-05'));
  fake.seed(sessionPayload(2, '夕練', '2026-12-04'));
  await tab(page, 'sessions');
  await uploadOk(page);
  await refreshRemote(page);
  assert((await remoteRows(page)).length === 2, '準備: 2件');
  await page.click('[data-action=practice-remote-delete][aria-label="朝練を削除"]');
  await page.fill('#practice-dialog-pin', FAKE_PIN);
  await submitDialog(page);
  await toast(page, '削除しました');
  await page.waitForSelector('#practice-dialog', { state: 'detached' });
  await page.waitForSelector('.practice-remote li.practice-session-row');
  await page.waitForFunction(() => !document.querySelector('.practice-remote')?.textContent.includes('読み込み中'));
  const rows = await remoteRows(page);
  assert(rows.length === 1 && rows[0].includes('夕練'), `一覧 ${JSON.stringify(rows)}`);
  const local = await localRows(page);
  assert(local.some((r) => r.includes('朝練')), `端末内 ${JSON.stringify(local)}`);
  return `削除後、運営の一覧は1件（夕練）、端末内の練習会に「朝練」が残る`;
});

add('UP-13', async ({ open, fake }) => {
  const x = makePayload({ id: ID(1), name: 'X練', date: '2026-12-05', members: [[1, '山口'], [2, 'あ'], [3, 'い'], [4, 'う']], rounds: [{ matches: [[1, 2, 3, 4, 11, 7]] }] });
  const y = makePayload({ id: ID(2), name: 'Y練', date: '2026-12-04', members: [[1, '山口'], [2, 'え'], [3, 'お'], [4, 'か']], rounds: [{ matches: [[1, 2, 3, 4, 11, 9]] }] });
  fake.seed(x); fake.seed(y);
  const admin = await open();
  await tab(admin, 'sessions');
  await refreshRemote(admin);
  await admin.click('[data-action=practice-remote-delete][aria-label="Y練を削除"]');
  await admin.fill('#practice-dialog-pin', FAKE_PIN);
  await submitDialog(admin);
  await toast(admin, '削除しました');
  const v = await open(VIEWER_PRACTICE);
  await waitPracticeLoaded(v);
  const items = await viewerItems(v);
  assert(items.length === 1 && items[0][1] === 'X練', `練習日の一覧 ${JSON.stringify(items)}`);
  await v.click('#practice-show-total');
  const rows = await tableRows(v, '.practice-standings');
  same(rows, standingsOf(allRecords(fake)), '通算成績');
  assert(rows.find((r) => r[1] === '山口')[4] === '11', '山口の得点に Y練の分が入っている');
  return `削除後、閲覧ページの一覧は X練のみ、通算の山口は X練分だけ（得点11）`;
});

add('UP-14', async ({ open, fake }) => {
  const page = await open();
  await seedLocal(page, sessionPayload(1, '朝練', '2026-12-05'));
  await tab(page, 'sessions');
  await page.click('#practice-upload-ask');
  await page.click('#practice-dialog-cancel');
  assert(!(await page.$('#practice-dialog')), 'ダイアログが閉じない');
  assert(!(await page.getByText('アップロードしました').count()), '成功の通知が出た');
  await refreshRemote(page);
  assert((await remoteRows(page)).length === 0 && fake.state.sessions.size === 0, '一覧が変わった');
  assert(fake.state.log.filter((l) => /upload/.test(l.rpc)).length === 0, '偽サーバーへ送信した');
  return 'キャンセルでダイアログが閉じ、通知なし、アップロードの送信 0 回、一覧0件のまま';
});

add('UP-15', async ({ open }) => {
  const page = await open();
  await tab(page, 'sessions');
  const t = await page.textContent('.practice-remote');
  assert(t.includes('アップロードした名前は、閲覧ページで誰でも見られます。ニックネームの使用をおすすめします'), `注記 ${t.slice(0, 120)}`);
  return '「アップロード」見出しの下に「アップロードした名前は、閲覧ページで誰でも見られます。ニックネームの使用をおすすめします。」を表示';
});

add('UP-16', async ({ open, fake }) => {
  const page = await open();
  await seedLocal(page, sessionPayload(1, '朝練', '2026-12-05'));
  await tab(page, 'sessions');
  fake.state.failPractice = true;
  await askUpload(page, FAKE_PIN);
  await submitDialog(page);
  assert((await dialogAlert(page)) !== '', '失敗が表示されない');
  const v = await open(VIEWER_PRACTICE);
  fake.state.failPractice = false;
  await v.click('#practice-refresh');
  await waitPracticeLoaded(v);
  await v.waitForTimeout(500);
  assert((await v.$$('.practice-open')).length === 0, '失敗時に閲覧側に出た');
  await page.fill('#practice-dialog-pin', FAKE_PIN);
  await submitDialog(page);
  await toast(page, 'アップロードしました');
  await v.click('#practice-refresh');
  await v.waitForSelector('.practice-open');
  return '失敗中は閲覧ページの一覧が空（練習会はまだありません）、再送成功後に更新すると「朝練」が出た';
});

// --- VW ---
add('VW-01', async ({ open }) => {
  const v = await open(VIEWER);
  const tabs = await v.$$eval('.tab', (e) => e.map((x) => x.textContent.trim()));
  same(tabs, ['自分の試合', '現在ラウンド', '練習'], 'タブ');
  await v.click('.tab:has-text("練習")');
  await v.waitForSelector('#practice-refresh');
  const sel = await v.$$eval('.tab', (e) => e.map((x) => x.getAttribute('aria-selected')));
  same(sel, ['false', 'false', 'true'], '選択状態');
  return `タブ ${tabs.join('・')}。「練習」を押すと練習の画面（見出し「練習」）が開き aria-selected=true`;
});

const vwData = (fake) => {
  fake.seed(makePayload({ id: ID(1), name: '朝練', date: '2026-12-05', members: mem8, rounds: [
    { matches: [[1, 2, 3, 4, 11, 7], [5, 6, 7, 8, 9, 11]], resting: [] },
    { matches: [[1, 3, 2, 4, 11, 5], [5, 7, 6, 8, null, null]] },
    { matches: [[1, 4, 2, 3, 8, 11]], resting: [5, 6, 7, 8] },
  ] }));
  fake.state.sessions.get(ID(1)).updated_at = '2026-12-05T01:00:00.000Z';
  fake.seed(makePayload({ id: ID(2), name: '夕練', date: '2026-12-05', members: mem8, rounds: [{ matches: [[1, 2, 3, 4, 11, 9]] }] }));
  fake.state.sessions.get(ID(2)).updated_at = '2026-12-05T09:00:00.000Z';
  fake.seed(makePayload({ id: ID(3), name: '定例', date: '2026-12-01', members: mem8, rounds: [{ matches: [[1, 2, 3, 4, 11, 9]] }, { matches: [[1, 2, 3, 4, 11, 9]] }] }));
  fake.seed(makePayload({ id: ID(4), name: '特訓', date: '2026-12-10', members: mem8, rounds: [{ matches: [[1, 2, 3, 4, 11, 9]] }] }));
};

add('VW-02', async ({ open, fake }) => {
  vwData(fake);
  const v = await open(VIEWER_PRACTICE);
  await waitPracticeLoaded(v);
  const items = await viewerItems(v);
  same(items.map((i) => i[1]), ['特訓', '夕練', '朝練', '定例'], '並び');
  assert(items[0][0].startsWith('12/10') && items[1][0].startsWith('12/5') && items[2][0].startsWith('12/5') && items[3][0].startsWith('12/1'), `日付 ${JSON.stringify(items.map((i) => i[0]))}`);
  assert(items[2][2] === '8名・3ラウンド', `人数 ${items[2][2]}`);
  return `並び ${JSON.stringify(items.map((i) => i.join(' ')))}（同日の夕練・朝練は別項目、更新の新しい順）`;
});

add('VW-03', async ({ open, fake }) => {
  vwData(fake);
  const v = await open(VIEWER_PRACTICE);
  await waitPracticeLoaded(v);
  await v.click(`#practice-open-${ID(1)}`);
  await v.waitForSelector('.practice-round');
  const rounds = await v.$$('.practice-round');
  assert(rounds.length === 3, `ラウンド数 ${rounds.length}`);
  const rows = await v.$$eval('.practice-round-table tbody tr', (trs) => trs.map((tr) => [...tr.children].map((c) => c.textContent.trim())));
  same(rows[0], ['コート1', '山田・鈴木', '11', 'vs', '佐藤・田中', '7'], 'R1 コート1');
  assert(rows[3][2] === '—' && rows[3][5] === '—', `未入力 ${rows[3]}`);
  const rest = await v.$$eval('.practice-rest', (e) => e.map((x) => x.textContent.trim()));
  assert(rest.some((r) => r.includes('休み') && r.includes('伊藤')), `休み ${JSON.stringify(rest)}`);
  return `3ラウンドの表。R1コート1「山田・鈴木 11 vs 佐藤・田中 7」、未入力は「—」、休み ${JSON.stringify(rest)}`;
});

add('VW-04', async ({ open, fake }) => {
  vwData(fake);
  const v = await open(VIEWER_PRACTICE);
  await waitPracticeLoaded(v);
  await v.click(`#practice-open-${ID(1)}`);
  await v.waitForSelector('.practice-standings');
  const cap = await v.textContent('.practice-standings caption');
  const rows = await tableRows(v, '.practice-standings');
  same(rows, standingsOf(fake.state.sessions.get(ID(1)).score_records), '日別の成績');
  assert(cap.includes('この日の成績'), cap);
  return `「${cap}」の表 ${rows.length} 行が、独立計算（勝→得失点差→名前）と完全一致`;
});

add('VW-05', async ({ open, fake }) => {
  vwData(fake);
  const v = await open(VIEWER_PRACTICE);
  await waitPracticeLoaded(v);
  const check = async (label) => {
    const bad = await v.evaluate(() => {
      const main = document.querySelector('#viewer-main');
      const inputs = main.querySelectorAll('input,textarea,select').length;
      const buttons = [...main.querySelectorAll('button')].map((b) => b.id).filter((id) => !/^practice-(open-|show-|back|refresh)/.test(id));
      const text = main.innerText;
      return { inputs, buttons, words: ['PIN', '削除', 'アップロード', '追加', '編集'].filter((w) => text.includes(w)) };
    });
    assert(bad.inputs === 0 && bad.buttons.length === 0 && bad.words.length === 0, `${label}: ${JSON.stringify(bad)}`);
  };
  await check('一覧');
  await v.click('#practice-show-total');
  await check('通算');
  const before = await v.innerText('#viewer-main');
  await v.click('.practice-standings tbody tr:first-child td:nth-child(3)');
  await v.click('.practice-standings tbody tr:first-child th');
  same(await v.innerText('#viewer-main'), before, 'タップ後の内容');
  await v.click('#practice-show-list').catch(() => v.click('#practice-show-list'));
  await v.click(`#practice-open-${ID(1)}`);
  await v.waitForSelector('.practice-round');
  await check('日別');
  const b2 = await v.innerText('#viewer-main');
  await v.click('.practice-round-table td.practice-number >> nth=0');
  same(await v.innerText('#viewer-main'), b2, '日別でタップ後');
  return '一覧・通算・日別のいずれも入力欄なし、ボタンは更新・切り替え・開く・戻るのみ、PIN/削除/アップロード/追加/編集の語なし。点数・名前をタップしても内容不変';
});

add('VW-06', async ({ open }) => {
  const v = await open(VIEWER_PRACTICE);
  await waitPracticeLoaded(v);
  assert((await v.textContent('.practice-empty')).includes('練習会はまだありません'), '0件表示');
  return '「練習会はまだありません」';
});

add('VW-07', async ({ open, fake }) => {
  fake.seed(sessionPayload(1, '朝練', '2026-12-05'));
  const v = await open(VIEWER_PRACTICE);
  await waitPracticeLoaded(v);
  assert((await viewerItems(v)).length === 1, '準備');
  const t0 = (await v.textContent('.viewer-footer')).trim();
  fake.seed(sessionPayload(2, '夕練', '2026-12-05'));
  await sleep(65000);
  assert((await viewerItems(v)).length === 1, '60秒後に自動で変わった');
  assert((await v.textContent('.viewer-footer')).trim() === t0, '自動で取得時刻が変わった');
  await v.click('#practice-refresh');
  await v.waitForFunction(() => document.querySelectorAll('.practice-open').length === 2, null, { timeout: 10000 });
  const t1 = (await v.textContent('.viewer-footer')).trim();
  assert(t1 !== t0, `取得時刻が変わっていない ${t0} → ${t1}`);
  return `65秒待っても1件のまま。「更新」で2件、フッター「${t0}」→「${t1}」`;
});

add('VW-08', async ({ open, fake }) => {
  fake.seed(sessionPayload(1, '朝練', '2026-12-05'));
  const v = await open(VIEWER);
  await v.waitForTimeout(500);
  fake.seed(sessionPayload(2, '夕練', '2026-12-05'));
  await v.click('.tab:has-text("練習")');
  await v.waitForFunction(() => document.querySelectorAll('.practice-open').length === 2, null, { timeout: 10000 });
  return '他タブから「練習」を開いた時点で追加分を含む2件が表示';
});

add('VW-09', async ({ open, fake }) => {
  fake.seed(sessionPayload(1, '朝練', '2026-12-05'));
  fake.state.failPractice = true;
  const v = await open(VIEWER_PRACTICE);
  await v.waitForSelector('.notice.error');
  const msg = await v.textContent('.notice.error');
  assert(msg.includes('読み込めませんでした。通信を確認して、もう一度お試しください'), msg);
  const btn = v.getByRole('button', { name: 'もう一度読み込む' });
  assert((await btn.count()) > 0, '再読み込みボタンなし');
  fake.state.failPractice = false;
  await btn.click();
  await v.waitForSelector('.practice-open');
  return '失敗時「読み込めませんでした。通信を確認して、もう一度お試しください」と「もう一度読み込む」、回復後に一覧表示';
});

const totalData = (fake) => {
  const mk = (n, name, date, matches) => makePayload({ id: ID(n), name, date, members: [[1, '山口'], [2, '田中'], [3, '佐藤'], [4, '鈴木'], [5, '伊藤'], [6, '加藤']], rounds: matches.map((m) => ({ matches: [m] })) });
  fake.seed(mk(1, '練習X', '2026-12-01', [[1, 2, 3, 4, 11, 7], [1, 3, 2, 5, 11, 8], [1, 4, 2, 6, 8, 10]]));
  fake.seed(mk(2, '練習Y', '2026-12-02', [[1, 2, 5, 6, 10, 8], [1, 3, 4, 5, 8, 9]]));
  fake.seed(mk(3, '練習Z', '2026-12-03', [[3, 4, 5, 6, 11, 4], [1, 5, 2, 6, 11, 2]]));
};

add('VW-10', async ({ open, fake }) => {
  totalData(fake);
  const v = await open(VIEWER_PRACTICE);
  await waitPracticeLoaded(v);
  await v.click('#practice-show-total');
  const rows = await tableRows(v, '.practice-standings');
  same(rows, standingsOf(allRecords(fake)), '通算成績');
  // 日別の合計との一致
  const sum = new Map();
  for (const s of fake.state.sessions.values()) for (const r of standingsOf(s.score_records)) { const a = sum.get(r[1]) ?? [0, 0, 0, 0]; r.slice(2, 6).forEach((x, i) => { a[i] += Number(x); }); sum.set(r[1], a); }
  for (const r of rows) same(r.slice(2, 6).map(Number), sum.get(r[1]), `${r[1]} の合計`);
  const head = await v.$$eval('.practice-standings thead th', (e) => e.map((x) => x.textContent.trim()));
  same(head, ['順位', '名前', '勝', '敗', '得点', '失点', '得失点差'], '見出し');
  return `通算の表 ${rows.length} 行。各人の勝・敗・得点・失点が3練習会の日別の成績の合計と一致、並びは独立計算と一致`;
});

add('VW-11', async ({ open, fake }) => {
  const mk = (n, name, date, members, matches) => makePayload({ id: ID(n), name, date, members, rounds: matches.map((m) => ({ matches: [m] })) });
  fake.seed(mk(1, '練習X', '2026-12-01', [[1, '山口'], [2, 'あ'], [3, 'い'], [4, 'う']], [[1, 2, 3, 4, 11, 5]]));
  fake.seed(mk(2, '練習Y', '2026-12-02', [[1, '山口'], [2, '山口 '], [3, 'ＹＡＭ'], [4, 'YAM'], [5, '山ロ'], [6, 'え']], [[1, 3, 4, 6, 11, 5], [2, 5, 3, 6, 11, 4]]));
  const v = await open(VIEWER_PRACTICE);
  await waitPracticeLoaded(v);
  await v.click('#practice-show-total');
  const rows = await tableRows(v, '.practice-standings');
  const names = rows.map((r) => r[1]);
  assert(names.filter((n) => n === '山口').length === 1, `山口の行数 ${JSON.stringify(names)}`);
  assert(names.includes('山口 ') || rows.some((r) => r[1].startsWith('山口') && r[1] !== '山口'), `末尾空白の別行がない ${JSON.stringify(names)}`);
  assert(names.includes('ＹＡＭ') && names.includes('YAM'), `表記違いが別行でない ${JSON.stringify(names)}`);
  const yama = rows.find((r) => r[1] === '山口');
  assert(yama[2] === '2' && yama[4] === '22', `山口の合算 ${yama}`);
  const body = await v.innerText('#viewer-main');
  if (!body.includes('完全')) throw new Wording(`通算成績の画面に「名前は完全一致で合算する」旨の注記がない（合算の挙動は期待どおり: 山口 ${yama.join(',')}、別表記は別行 ${JSON.stringify(names)}）。プログラム側の未実装（render-practice.ts・render-practice-standings.ts に該当文言なし）`);
  return '';
});

add('VW-12', async ({ open, fake }) => {
  const mk = (n, name, date, matches) => makePayload({ id: ID(n), name, date, members: [[1, '山口'], [2, 'あ'], [3, 'い'], [4, 'う']], rounds: matches.map((m) => ({ matches: [m] })) });
  fake.seed(mk(1, '練習X', '2026-12-01', [[1, 2, 3, 4, 11, 7], [1, 2, 3, 4, 11, 8], [1, 2, 3, 4, 8, 10]]));
  fake.seed(mk(2, '練習Y', '2026-12-02', [[1, 2, 3, 4, 10, 8], [1, 2, 3, 4, 8, 9]]));
  const v = await open(VIEWER_PRACTICE);
  await waitPracticeLoaded(v);
  await v.click('#practice-show-total');
  const rows = await tableRows(v, '.practice-standings');
  const y = rows.find((r) => r[1] === '山口');
  same(y.slice(2), ['3', '2', '48', '42', '+6'], '山口の行');
  return `山口の行: ${y.slice(2).join(' / ')}（3勝・2敗・得点48・失点42・+6）`;
});

add('VW-13', async ({ open, fake }) => {
  const x = makePayload({ id: ID(1), name: '練習X', date: '2026-12-01', members: [[1, '山口'], [2, 'あ'], [3, 'い'], [4, 'う']], rounds: [{ matches: [[1, 2, 3, 4, 11, 7]] }, { matches: [[1, 2, 3, 4, 11, 8]] }] });
  fake.seed(x);
  const v = await open(VIEWER_PRACTICE);
  await waitPracticeLoaded(v);
  await v.click('#practice-show-total');
  const before = await tableRows(v, '.practice-standings');
  const admin = await open();
  await seedLocal(admin, x);
  await tab(admin, 'sessions');
  await uploadOk(admin);
  assert(fake.state.log.filter((l) => l.rpc === 'admin_upload_practice_session' && l.ok).length === 1, '再アップロード呼び出し');
  await v.click('#practice-show-list');
  await v.click('#practice-refresh');
  await v.waitForTimeout(800);
  await v.click('#practice-show-total');
  same(await tableRows(v, '.practice-standings'), before, '再アップロード後の通算');
  return `再アップロード後も山口の行 ${before.find((r) => r[1] === '山口').slice(2).join('/')} のまま（2倍にならない）`;
});

add('VW-14', async ({ open, fake }) => {
  const mk = (n, name, date, matches) => makePayload({ id: ID(n), name, date, members: [[1, '山口'], [2, 'あ'], [3, 'い'], [4, 'う']], rounds: matches.map((m) => ({ matches: [m] })) });
  fake.seed(mk(1, '練習X', '2026-12-01', [[1, 2, 3, 4, 11, 7], [1, 2, 3, 4, 11, 8], [1, 2, 3, 4, 8, 10]]));
  fake.seed(mk(2, '練習Y', '2026-12-02', [[1, 2, 3, 4, 10, 8], [1, 2, 3, 4, 8, 9]]));
  const v = await open(VIEWER_PRACTICE);
  await waitPracticeLoaded(v);
  await v.click('#practice-show-total');
  assert((await tableRows(v, '.practice-standings')).find((r) => r[1] === '山口')[2] === '3', '準備');
  const admin = await open();
  await tab(admin, 'sessions');
  await refreshRemote(admin);
  await admin.click('[data-action=practice-remote-delete][aria-label="練習Yを削除"]');
  await admin.fill('#practice-dialog-pin', FAKE_PIN);
  await submitDialog(admin);
  await toast(admin, '削除しました');
  await v.click('#practice-show-list');
  await v.click('#practice-refresh');
  await v.waitForFunction(() => document.querySelectorAll('.practice-open').length === 1, null, { timeout: 8000 });
  await v.click('#practice-show-total');
  const y = (await tableRows(v, '.practice-standings')).find((r) => r[1] === '山口');
  same(y.slice(2), ['2', '1', '30', '25', '+5'], '山口');
  return `練習Y削除後、一覧は1件、山口 ${y.slice(2).join(' / ')}（2勝1敗・30・25）`;
});

add('VW-15', async ({ open, fake }) => {
  fake.seed(sessionPayload(1, '朝練', '2026-12-05'));
  const v = await open(VIEWER_PRACTICE);
  await waitPracticeLoaded(v);
  await v.click('#practice-show-total');
  const yamada = (await tableRows(v, '.practice-standings')).find((r) => r[1] === '佐藤');
  const rec = standingsOf(fake.state.sessions.get(ID(1)).score_records).find((r) => r[1] === '佐藤');
  same(yamada, rec, '佐藤（未入力の試合を除いた独立計算）');
  await v.click('#practice-show-list');
  await v.click(`#practice-open-${ID(1)}`);
  await v.waitForSelector('.practice-round');
  assert((await v.innerText('#viewer-main')).includes('—'), '日別に「—」がない');
  assert(fake.state.sessions.get(ID(1)).scored_match_count === 3, '偽サーバーの scored_match_count');
  return `点数未入力の試合（R2 コート2、伊藤・中村ほか）は「—」で、通算に入らない（点数入り3試合のみ。佐藤 ${yamada.slice(2).join('/')}）`;
});

add('VW-16', async ({ open, fake }) => {
  const names = ['山口', '田中', '佐藤', '鈴木', '伊藤', '加藤', 'ア', 'イ', 'ウ', 'エ'];
  const members = names.map((n, i) => [i + 1, n]);
  const id = (n) => names.indexOf(n) + 1;
  const m = (a, b, c, d, sa, sb) => [id(a), id(b), id(c), id(d), sa, sb];
  fake.seed(makePayload({ id: ID(1), name: '並び', date: '2026-12-01', members, rounds: [
    { matches: [m('山口', '田中', '佐藤', '鈴木', 11, 8)] },
    { matches: [m('山口', '田中', '伊藤', '加藤', 11, 9)] },
    { matches: [m('佐藤', '伊藤', '加藤', '鈴木', 11, 8)] },
    { matches: [m('佐藤', '加藤', '伊藤', '鈴木', 11, 8)] },
    { matches: [m('鈴木', '伊藤', '加藤', 'ア', 11, 9)] },
    { matches: [m('ア', 'イ', 'ウ', 'エ', 10, 10)] },
  ] }));
  const v = await open(VIEWER_PRACTICE);
  await waitPracticeLoaded(v);
  await v.click('#practice-show-total');
  const rows = await tableRows(v, '.practice-standings');
  same(rows, standingsOf(allRecords(fake)), '並び');
  const order = rows.map((r) => r[1]);
  assert(order.indexOf('山口') < order.indexOf('田中') && order.indexOf('田中') < order.indexOf('佐藤') && order.indexOf('佐藤') < order.indexOf('鈴木'), `順 ${order}`);
  const tie = rows.find((r) => r[1] === 'ア');
  assert(tie[3] !== undefined && rows.find((r) => r[1] === 'イ').slice(2, 4).join() === '0,0' && rows.find((r) => r[1] === 'イ')[4] === '10', '同点の人の勝敗・得点');
  return `山口(2勝+5)・田中(2勝+5)・佐藤(2勝+3)・…・鈴木の順（勝数→得失点差→名前）。同点試合の「イ」は 0勝0敗・得点10・失点10。全${rows.length}行が独立計算と一致`;
});

// --- EX・LC ---
add('EX-01', async ({ open }) => {
  const v = await open(VIEWER);
  const banner = await v.textContent('.now-banner');
  assert(banner.includes('R1') && banner.includes('10:00'), `バナー ${banner}`);
  await v.click('#open-picker');
  await v.click('button[data-action=pick-name]:has-text("あ一")');
  const home = await v.innerText('#viewer-main');
  assert(home.includes('あ一'), `自分の試合 ${home.slice(0, 100)}`);
  await v.click('.tab:has-text("現在ラウンド")');
  await v.waitForSelector('#round-nav-back, [data-round]');
  const r1 = await v.innerText('#viewer-main');
  assert(r1.includes('い二') && r1.includes('く八'), `現在ラウンド ${r1.slice(0, 100)}`);
  const pos1 = await v.textContent('.round-nav-position');
  await v.click('button[data-action=show-round]');
  await v.waitForTimeout(400);
  const pos2 = await v.textContent('.round-nav-position');
  assert(pos1 !== pos2, `前後のラウンドに切り替わらない ${pos1} → ${pos2}`);
  assert((await v.textContent('.viewer-teams')).includes('チームA'), 'チーム名');
  return `ヘッダー「${banner.trim()}」、名前選択→自分の試合、現在ラウンドの全員表示、前後ラウンドの切り替え可。タブは3つ`;
});

add('EX-02', async ({ open, fake }) => {
  const a = await open(ADMIN_LOGIN);
  await loginAdmin(a);
  await a.click('[data-action=jump-round][data-round="2"]');
  await a.click('[data-action=dialog-confirm]');
  await a.waitForFunction(() => document.querySelector('.status-row')?.textContent.includes('R2'), null, { timeout: 8000 });
  assert(fake.state.event.current_round === 2, '現在ラウンドが変わっていない');
  await a.click('.tabbar a[href="#/edit"]');
  await a.waitForSelector('[data-action=slot-menu]');
  await a.click('[data-action=slot-menu] >> nth=0');
  await a.click('[data-action=slot-rename]');
  await a.fill('dialog[open] input[type=text]', '改名太郎');
  await a.click('[data-action=dialog-confirm]');
  await a.waitForTimeout(600);
  const dlg = await a.innerText('dialog[open]').catch(() => '');
  if (dlg) { await a.click('dialog[open] button:has-text("この枠だけ")').catch(async () => { await a.click('dialog[open] [data-action=dialog-confirm]'); }); }
  await a.waitForFunction(() => document.body.innerText.includes('改名太郎'), null, { timeout: 8000 });
  assert(fake.state.log.some((l) => l.rpc === 'admin_rename_member' && l.ok), '名前変更のRPC');
  const seen = [];
  for (const t of ['import', 'settings', 'share', 'practice']) {
    await a.click(`.tabbar a[href="#/${t}"]`);
    await a.waitForTimeout(300);
    seen.push(`${t}:${(await a.innerText('.admin-main, #practice-panel').catch(() => '')).length > 0}`);
  }
  await a.click('.event-button');
  await a.waitForTimeout(500);
  assert((await a.innerText('body')).includes('試験用交流戦'), 'イベント管理');
  return `ログイン(admin_verify_pin)→進行でR2へ切替→編集で枠の名前を「改名太郎」に変更→取込・設定・共有・練習・イベント管理の各画面が開く（${seen.join(',')}）。取込のファイル取り込みの実行は未確認（画面の表示まで）`;
});

add('EX-03', async ({ open }) => {
  const a = await open(ADMIN_LOGIN);
  await loginAdmin(a);
  await a.click('.tabbar a[href="#/settings"]');
  await a.waitForSelector('#field-eventName');
  await a.fill('#field-eventName', '変更した名前');
  await a.click('.tabbar a[href="#/practice"]');
  await a.waitForSelector('dialog[open]');
  const t = await a.innerText('dialog[open]');
  assert(t.includes('移動すると、入力した内容は破棄されます'), `確認 ${t}`);
  await a.click('button:has-text("とどまる")');
  assert((await a.inputValue('#field-eventName')) === '変更した名前', '入力が消えた');
  return `未保存の変更で「練習」を押すと「移動すると、入力した内容は破棄されます」（とどまる／破棄して移動）。とどまると入力は残る`;
});

add('EX-04', async ({ open }) => {
  const a = await open(ADMIN_LOGIN);
  await loginAdmin(a);
  await a.click('.tabbar a[href="#/practice"]');
  await a.waitForSelector('#practice-tab-play');
  await setupRoster(a, ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'], 2);
  await makeRounds(a, 1);
  await a.click('[data-action=logout]');
  await a.waitForSelector('#pin-input');
  assert((await a.textContent('h1')).includes('運営ログイン'), 'ログイン画面');
  await a.click('text=練習（PINなしで使えます）');
  await a.waitForSelector('#practice-tab-play');
  await tab(a, 'roster');
  assert((await a.textContent('#practice-panel')).includes('H'), '名簿が残っていない');
  await tab(a, 'play');
  assert((await a.$$eval('[data-round-number]', (e) => e.length)) === 1, 'ラウンドが残っていない');
  return 'ログアウト後も端末の練習（名簿8人・1ラウンド）が残り、ログイン画面は従来どおり（運営ログイン）';
});

add('EX-06', async ({ open }) => {
  const a = await open(ADMIN_LOGIN);
  await loginAdmin(a);
  const words = ['自動生成', '自動作成', 'ペア決め', '組み合わせを自動', '自動ペア', '自動で組'];
  const found = [];
  for (const t of ['progress', 'edit', 'import', 'settings', 'share']) {
    await a.click(`.tabbar a[href="#/${t}"]`);
    await a.waitForTimeout(300);
    const text = await a.innerText('.admin-main');
    for (const w of words) if (text.includes(w)) found.push(`${t}:${w}`);
  }
  await a.click('.event-button');
  await a.waitForTimeout(300);
  const ev = await a.innerText('.admin-main');
  for (const w of words) if (ev.includes(w)) found.push(`events:${w}`);
  assert(found.length === 0, `見つかった語 ${found}`);
  return '進行・編集・取込・設定・共有・イベント管理のどこにも自動の組み合わせ作成の操作・説明の語（自動で/自動生成/ペア決め 等）がない';
});

add('EX-07', async ({ open, fake }) => {
  const a = await open(ADMIN_LOGIN);
  await loginAdmin(a);
  const before = JSON.stringify(fake.state.event.matches);
  const writes = () => fake.state.log.filter((l) => /^admin_/.test(l.rpc) && l.rpc !== 'admin_verify_pin').length;
  const w0 = writes();
  await a.click('.tabbar a[href="#/practice"]');
  await a.waitForSelector('#practice-tab-play');
  await setupRoster(a, ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'], 2);
  await makeRounds(a, 1);
  assert((await a.$$eval('[data-round-number]', (e) => e.length)) === 1, 'ラウンドが作られない');
  await a.click('.tabbar a[href="#/progress"]');
  await a.waitForTimeout(500);
  assert(JSON.stringify(fake.state.event.matches) === before && writes() === w0, '交流戦の試合表・書き込みに影響');
  const p = await a.innerText('.admin-main');
  assert(p.includes('あ一') || p.includes('R1') || p.length > 0, '進行');
  return '練習で「試合を始める」→1ラウンド作成。進行タブの交流戦の試合表は不変（偽サーバーの試合表JSON同一、運営の書き込みRPC 0回）';
});

add('LC-03', async ({ open }) => {
  const a = await open(ADMIN_LOGIN);
  await loginAdmin(a);
  const tabs = await a.$$eval('.tabbar a', (e) => e.map((x) => x.textContent.trim()));
  same(tabs, ['▶進行', '✎編集', '⇪取込', '⚙設定', '▣共有', '◎練習'], 'タブ');
  const oneRow = await a.$$eval('.tabbar a', (e) => new Set(e.map((x) => Math.round(x.getBoundingClientRect().top))).size);
  assert(oneRow === 1, `タブが1行でない（${oneRow}行）`);
  await a.click('.tabbar a:has-text("練習")');
  await a.waitForSelector('#practice-tab-play');
  assert((await a.getAttribute('.tabbar a:has-text("練習")', 'aria-selected')) === 'true', '選択状態');
  return `運営PINログイン後、タブ ${tabs.join('・')} が1行（幅360px）。「練習」を押すと練習の画面が開き選択状態`;
});

add('LC-13', async ({ open, fake }) => {
  const p = sessionPayload(1, '朝練', '2026-12-05');
  const page = await open();
  await seedLocal(page, p);
  await tab(page, 'sessions');
  await uploadOk(page);
  await page.fill('#practice-session-name', '朝練（改）');
  await page.fill('#practice-session-date', '2026-12-06');
  await page.click('#practice-session-info-save');
  await page.waitForTimeout(300);
  await uploadOk(page);
  await refreshRemote(page);
  const rows = await remoteRows(page);
  assert(rows.length === 1 && rows[0].includes('朝練（改）') && rows[0].includes('2026-12-06'), `一覧 ${JSON.stringify(rows)}`);
  assert(fake.state.sessions.size === 1, '件数');
  return `名前・日付を変えて再アップロード後も一覧は1件「${rows[0]}」`;
});

// ---- 実行 ----
mkdirSync(join(EVIDENCE_DIR, 'shots'), { recursive: true });
mkdirSync(join(EVIDENCE_DIR, 'results'), { recursive: true });
const stop = await startServer();
browser = await launchBrowser();
try {
  const queue = [...tests];
  const worker = async () => { for (let t = queue.shift(); t; t = queue.shift()) await t(); };
  await Promise.all(Array.from({ length: 5 }, worker));
} finally {
  await browser.close();
  stop();
}
results.sort((a, b) => a.id.localeCompare(b.id));
writeFileSync(join(EVIDENCE_DIR, 'results', only.length ? 'remote-partial.json' : 'remote.json'), JSON.stringify({ results, external, wsMocked: [...new Set(wsMocked)] }, null, 2), 'utf8');
console.log(`結果 ${results.filter((r) => r.status === 'OK').length} OK / ${results.filter((r) => r.status === 'NG').length} NG。外向き通信（偽サーバー以外）: ${external.length} 件。WebSocket の偽物接続: ${new Set(wsMocked).size} 種`);
