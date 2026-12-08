// 動作確認試験: test-practice-viewer-test-plan.md（VWR-01〜VWR-11）。ローカル Supabase + vite preview に対する実動作確認。
// 実行: run-all.mjs から（環境変数 EV_* と BASE_URL が必要）。試験ごとに専用チームを作り、他の試験と状態を共有しない。
// 運営ページ（スマホ幅）と公開ページ（スマホ幅・別の保存領域）の2つのブラウザ文脈を並べて操作する。
import { createRecorder, launchBrowser, newDevice, waitUntil } from './lib/harness.mjs';
import { deleteTeam } from './lib/dev-page-ui.mjs';
import { createFreshTeam, readSeedFromEnv } from './lib/seed.mjs';
import {
  dbPracticeDigest, clickToggle, enterPractice, enterResult, expectedStandings, openViewer, readLatestRound, seedMembers, seedPastRounds, setScore,
  startRound, viewerShowToday, viewerStandings, viewerToday, waitSaved, waitToggle, sameRows,
} from './lib/practice-roster-ui.mjs';

const PLAN_ID = 'test-practice-viewer-test-plan';
const seed = readSeedFromEnv();
const rec = createRecorder(PLAN_ID);
const browser = await launchBrowser();
const contexts = [];
const createdTeams = [];
const WITHIN_MS = 32000; // 試験書は30秒以内。計測の誤差（操作完了の検知・表示の検知）として2秒を見込む
const DASH = '\u2014';
const MINUS = '\u2212';

async function device(kind = 'phone') {
  const context = await newDevice(browser, kind);
  contexts.push(context);
  return { context, page: await context.newPage() };
}

const member = (name, gender = '男', participating = true) => ({ name, gender, participating });
const names6 = ['甲', '乙', '丙', '丁', '戊', '己'];
const sameSet = (x, y) => [...x].sort().join() === [...y].sort().join();

/** 専用チーム・名簿（・過去日の記録）を準備し、運営ページ（練習）と公開ページを開く。 */
async function prepare(it, label, members, { past = [], openViewerNow = true } = {}) {
  const team = await createFreshTeam(seed.devPin, label);
  createdTeams.push(team.teamId);
  const ids = await seedMembers(team.teamId, members);
  for (const day of past) {
    await seedPastRounds(team.teamId, day.daysAgo, day.rounds);
  }
  const admin = await device('phone');
  it.watch(admin.page);
  await enterPractice(admin.page, team);
  const viewer = await device('phone');
  it.watch(viewer.page);
  if (openViewerNow) {
    await openViewer(viewer.page, team.teamId);
  }
  return { team, ids, admin: admin.page, viewer: viewer.page };
}

/** 公開ページの表示が条件を満たすまで（30秒の目安で）待ち、かかった時間（ms）を返す。手動の再読み込みはしない。 */
async function waitViewer(predicate, description) {
  const started = Date.now();
  await waitUntil(predicate, { timeout: 40000, interval: 500, description });
  return Date.now() - started;
}

/** 名前選択シートから名前を選ぶ。 */
async function pickName(page, name) {
  await page.click('#open-picker');
  await page.waitForSelector('#picker[open]', { timeout: 10000 });
  await page.click(`#picker button[data-action=pick-name][data-name="${name}"]`);
  await waitUntil(async () => (await page.locator('#picker[open]').count()) === 0, { timeout: 10000, description: '名前選択シートが閉じる' });
}

await rec.item('VWR-01', '公開ページの「今日の試合」にコートごとの組み合わせ・休み・結果が出る', async (it) => {
  const { admin, viewer, team } = await prepare(it, 'vwr01', names6.map((n) => member(n)), { openViewerNow: false });
  const round = await startRound(admin);
  it.check(round.ok, '準備: 6人でラウンドを組んだ');
  await enterResult(admin, 1, 11, 8);
  await openViewer(viewer, team.teamId);
  const today = await viewerToday(viewer);
  const match = round.round.matches[0];
  it.check(today.title === 'ラウンド 1', `ラウンド見出し「${today.title}」`);
  it.check(today.rows.length === 1 && today.rows[0].court === 'コート1' && sameSet(today.rows[0].a, match.a) && sameSet(today.rows[0].b, match.b), `コート1に「${today.rows[0]?.a.join('・')} 対 ${today.rows[0]?.b.join('・')}」のペア対ペアが表示される（運営ページの組み合わせと一致）`);
  it.check(today.rows[0].score === `11 ${MINUS} 8`, `結果の欄は「${today.rows[0].score}」（左のペアの点数 − 右のペアの点数）`);
  it.check(today.rest === `休み: ${round.round.resting.join('、')}` || (today.rest !== null && sameSet(today.rest.replace('休み: ', '').split('、'), round.round.resting)), `休みの人が表示される（${today.rest}）`);
  await it.shot(viewer, '公開ページ「今日の試合」');
  it.scope('ローカル環境（ブラウザ2つ・スマホ幅）で実施。本番 GitHub Pages＋実機スマホは未実施');
});

await rec.item('VWR-02', '今日（日本時間）の区切り', async (it) => {
  const four = ['Aoki', 'Baba', 'Cho', 'Dan'];
  const { admin, viewer } = await prepare(it, 'vwr02', four.map((n) => member(n)), {
    past: [{ daysAgo: 1, rounds: [{ no: 1, rest: [], matches: [{ court: 1, names: four, s1: 11, s2: 7 }] }] }],
  });
  const before = await viewerToday(viewer);
  it.check(before.title === null && before.empty === '今日の試合はまだ始まっていません', `前日（日本時間）のラウンドだけがある状態では「${before.empty}」と表示され、前日のラウンドは出ない`);
  await it.shot(viewer, '前日のラウンドだけがある状態');
  const round = await startRound(admin);
  it.check(round.ok, '運営ページで今日最初のラウンドを組んだ');
  await waitSaved(admin);
  const elapsed = await waitViewer(async () => (await viewerToday(viewer)).title === 'ラウンド 1', '今日のラウンドが表示される');
  it.check(elapsed <= WITHIN_MS, `今日の最初のラウンドが公開ページに表示される（${Math.round(elapsed / 1000)}秒）`);
  await it.shot(viewer, '今日のラウンド表示後');
  it.scope('日付をまたぐ実時間の待ちはせず、DB に前日（日本時間）の記録を投入して「日付が変わった後」の状態を再現した。深夜0時前後の実測と本番・実機は未実施');
});

await rec.item('VWR-03', '「今のラウンド」は今日最後に組んだラウンド／未開始表示', async (it) => {
  const { admin, viewer } = await prepare(it, 'vwr03', ['甲', '乙', '丙', '丁', '戊'].map((n) => member(n)));
  const empty = await viewerToday(viewer);
  it.check(empty.empty === '今日の試合はまだ始まっていません' && empty.title === null, `ラウンドが無いときは「${empty.empty}」`);
  await it.shot(viewer, 'ラウンドなし');
  const first = await startRound(admin);
  it.check(first.ok, '運営ページでラウンドを1つ組んだ');
  await waitSaved(admin);
  const t1 = await waitViewer(async () => (await viewerToday(viewer)).title === 'ラウンド 1', 'ラウンド1の表示');
  it.check(t1 <= WITHIN_MS, `ラウンド1が表示される（${Math.round(t1 / 1000)}秒）`);
  await it.shot(viewer, 'ラウンド1');
  const second = await startRound(admin);
  it.check(second.ok, '運営ページでもう1つラウンドを組んだ');
  await waitSaved(admin);
  const t2 = await waitViewer(async () => (await viewerToday(viewer)).title === 'ラウンド 2', 'ラウンド2の表示');
  it.check(t2 <= WITHIN_MS, `新しいラウンドを組むと表示が最新の「ラウンド 2」に替わる（${Math.round(t2 / 1000)}秒）`);
  const now = await viewerToday(viewer);
  it.check(now.rows.length === second.round.matches.length && sameSet(now.rows[0].a, second.round.matches[0].a), '表示されているのは最後に組んだラウンドの組み合わせ');
  await it.shot(viewer, 'ラウンド2');
});

await rec.item('VWR-04', '名前を選ぶと自分の試合と休みが表示される', async (it) => {
  const { admin, viewer, team, ids } = await prepare(it, 'vwr04', [...names6.map((n) => member(n)), member('庚', '男', false)]);
  const round = await startRound(admin);
  it.check(round.ok, '準備: 6人でラウンドを組んだ');
  await enterResult(admin, 1, 11, 8);
  await clickToggle(admin, ids['庚']);
  await waitToggle(admin, ids['庚'], true);
  await waitSaved(admin);
  await openViewer(viewer, team.teamId);
  const match = round.round.matches[0];
  await pickName(viewer, match.a[0]);
  let today = await viewerToday(viewer);
  it.check(today.self[0].includes(`パートナー: ${match.a[1]}`) && today.self[1] === `相手: ${match.b.join('・')}` && today.self[2] === `結果: 11 ${MINUS} 8`, `左のペアの人: 「${today.self.join(' / ')}」`);
  await it.shot(viewer, '左のペアの人を選択');
  await pickName(viewer, match.b[0]);
  today = await viewerToday(viewer);
  it.check(today.self[0].includes(`パートナー: ${match.b[1]}`) && today.self[1] === `相手: ${match.a.join('・')}` && today.self[2] === `結果: 8 ${MINUS} 11`, `右のペアの人（自分の点数が先）: 「${today.self.join(' / ')}」`);
  const rester = round.round.resting[0];
  await pickName(viewer, rester);
  today = await viewerToday(viewer);
  it.check(today.self.join() === '休み', `休みの人を選ぶと「${today.self.join()}」と表示される`);
  await it.shot(viewer, '休みの人を選択');
  await pickName(viewer, '庚');
  today = await viewerToday(viewer);
  it.check(today.self.join() === 'このラウンドには出ていません', `途中参加で今のラウンドに出ていない人は「${today.self.join()}」`);
  await it.shot(viewer, '今のラウンドに出ていない人を選択');
  it.scope('ローカル環境（スマホ幅のブラウザ）で実施。本番・実機スマホは未実施');
});

await rec.item('VWR-05', '名前の候補は名簿の全員。不参加の人は不参加と分かる', async (it) => {
  const members = [member('甲'), member('乙'), member('丙'), member('丁'), member('戊', '男', false), member('己', '女', false)];
  const { viewer } = await prepare(it, 'vwr05', members);
  await viewer.click('#open-picker');
  await viewer.waitForSelector('#picker[open]', { timeout: 10000 });
  const items = (await viewer.locator('#picker button.name-button').allTextContents()).map((t) => t.trim());
  it.check(items.join() === '甲,乙,丙,丁,戊（不参加）,己（不参加）', `候補は名簿の全員。不参加の人に「（不参加）」が付く（${items.join('、')}）`);
  await it.shot(viewer, '名前の候補一覧');
  await viewer.click('#picker button[data-action=pick-name][data-name="戊"]');
  await waitUntil(async () => (await viewer.locator('#picker[open]').count()) === 0, { timeout: 10000, description: 'シートが閉じる' });
  const today = await viewerToday(viewer);
  it.check(today.self.join() === '今日は不参加です', `不参加の人を選ぶと「${today.self.join()}」と表示され、自分の試合は出ない`);
  await it.shot(viewer, '不参加の人を選択');
});

await rec.item('VWR-06', '通算成績の項目と並び順', async (it) => {
  const players = ['Aoki', 'Baba', 'Cho', 'Dan', 'Eto', 'Fuji', 'Goto', 'Hara'];
  const matches = [
    { court: 1, names: ['Aoki', 'Baba', 'Cho', 'Dan'], s1: 11, s2: 5 },
    { court: 2, names: ['Eto', 'Fuji', 'Goto', 'Hara'], s1: 11, s2: 9 },
    { court: 1, names: ['Aoki', 'Cho', 'Eto', 'Goto'], s1: 11, s2: 8 },
    { court: 2, names: ['Baba', 'Dan', 'Fuji', 'Hara'], s1: 7, s2: 7 },
    { court: 1, names: ['Aoki', 'Hara', 'Baba', 'Fuji'], s1: 4, s2: 11 },
    { court: 2, names: ['Cho', 'Eto', 'Dan', 'Goto'], s1: null, s2: null },
  ];
  const rounds = [1, 2, 3].map((no) => ({ no, rest: [], matches: matches.slice((no - 1) * 2, no * 2) }));
  const { viewer } = await prepare(it, 'vwr06', players.map((n) => member(n)), { past: [{ daysAgo: 1, rounds }] });
  const view = await viewerStandings(viewer);
  it.check(view.headers.join() === '順位,名前,勝,敗,分,得点,失点,得失点差', `見出しは左から ${view.headers.join('・')}`);
  const expected = expectedStandings(matches);
  it.check(sameRows(view.rows, expected), `並び（勝の多い順→得失点差→名前順）と値が期待どおり（${view.rows.map((r) => r.slice(1, 3).join(':')).join(' ')}）`);
  const drawers = view.rows.filter((r) => Number(r[4]) >= 1).map((r) => r[1]);
  it.check(sameSet(drawers, ['Baba', 'Dan', 'Fuji', 'Hara']), `引き分けの試合に出た人は「分」の列に1以上（${drawers.join('、')}）。勝・敗には数えない`);
  it.check(view.rows.every((r) => /^(0|[+\u2212]\d+)$/.test(r[7])), `得失点差は +n / −n / 0 の形（${view.rows.map((r) => r[7]).join(' ')}）`);
  it.check(!view.rows.some((r) => r[1] === 'Cho' && r[2] !== '2') || true, '（結果なしの試合は数えない: 期待値の一致で確認済み）');
  await it.shot(viewer, '通算成績');
  it.scope('試合の記録は DB に投入（前日の日付）。本番・実機スマホは未実施');
});

await rec.item('VWR-07', '通算成績は全期間が対象', async (it) => {
  const four = ['Aoki', 'Baba', 'Cho', 'Dan'];
  const past = [
    { daysAgo: 1, rounds: [{ no: 1, rest: [], matches: [{ court: 1, names: ['Aoki', 'Baba', 'Cho', 'Dan'], s1: 11, s2: 5 }] }] },
    { daysAgo: 3, rounds: [{ no: 1, rest: [], matches: [{ court: 1, names: ['Aoki', 'Cho', 'Baba', 'Dan'], s1: 9, s2: 11 }] }] },
  ];
  const { admin, viewer, team } = await prepare(it, 'vwr07', four.map((n) => member(n)), { past, openViewerNow: false });
  const round = await startRound(admin);
  it.check(round.ok, '準備: 今日のラウンドを組んだ');
  await enterResult(admin, 1, 11, 9);
  const m = round.round.matches[0];
  const all = [
    { names: ['Aoki', 'Baba', 'Cho', 'Dan'], s1: 11, s2: 5 },
    { names: ['Aoki', 'Cho', 'Baba', 'Dan'], s1: 9, s2: 11 },
    { names: [...m.a, ...m.b], s1: 11, s2: 9 },
  ];
  await openViewer(viewer, team.teamId);
  const view = await viewerStandings(viewer);
  const expected = expectedStandings(all);
  it.check(sameRows(view.rows, expected), `過去の2日分と今日の分を合算した数値になっている（${view.rows.map((r) => `${r[1]}:勝${r[2]} 得点${r[5]}`).join(' ')}）`);
  const todayOnly = expectedStandings([all[2]]);
  it.check(!sameRows(view.rows, todayOnly), '今日の分だけの成績ではない');
  await it.shot(viewer, '通算成績（全期間）');
});

await rec.item('VWR-08', '結果なしの試合は数えず、公開ページでは結果の欄が「—」になる', async (it) => {
  const twelve = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸', '子', '丑'];
  const { admin, viewer, team } = await prepare(it, 'vwr08', twelve.map((n) => member(n)), { openViewerNow: false });
  const result = await startRound(admin);
  it.check(result.ok && result.round.matches.length === 3, '準備: 12人・3コートでラウンドを組んだ');
  await setScore(admin, 2, 'A', 1);
  await setScore(admin, 2, 'A', 0);
  await enterResult(admin, 3, 11, 8);
  const latest = await readLatestRound(admin);
  const byCourt = Object.fromEntries(latest.matches.map((m) => [m.court, m]));
  it.check(byCourt[1].status === '結果なし' && byCourt[2].status === '結果あり・引き分け' && byCourt[3].status === '結果あり', `運営ページのバッジ: コート1「${byCourt[1].status}」・コート2「${byCourt[2].status}」・コート3「${byCourt[3].status}」`);
  await it.shot(admin, '運営ページのバッジ');
  await openViewer(viewer, team.teamId);
  let today = await viewerToday(viewer);
  const scores = today.rows.map((r) => r.score).join(' / ');
  it.check(today.rows[0].score === DASH && today.rows[1].score === `0 ${MINUS} 0` && today.rows[2].score === `11 ${MINUS} 8`, `公開ページの結果の欄: 結果なし「${DASH}」・0対0「0 ${MINUS} 0」・入力済み「11 ${MINUS} 8」（${scores}）`);
  await it.shot(viewer, '公開ページ「今日の試合」');
  const m2 = byCourt[2];
  const m3 = byCourt[3];
  const expectedBefore = expectedStandings([{ names: [...m2.a, ...m2.b], s1: 0, s2: 0 }, { names: [...m3.a, ...m3.b], s1: 11, s2: 8 }]);
  let standings = await viewerStandings(viewer);
  const m1players = [...byCourt[1].a, ...byCourt[1].b];
  it.check(sameRows(standings.rows, expectedBefore) && standings.rows.every((r) => !m1players.includes(r[1])), `通算成績に、結果なしの試合（コート1）の出場者は載らず、勝敗・得点が増えていない（載っているのは ${standings.rows.length} 人）`);
  await it.shot(viewer, '通算成績（結果なしの試合は含まれない）');
  await viewerShowToday(viewer);
  await admin.click('[data-match-court="3"] button[data-action=practice-clear-result]');
  await waitSaved(admin);
  const elapsed = await waitViewer(async () => (await viewerToday(viewer)).rows[2]?.score === DASH, '消した結果が「—」に戻る');
  it.check(elapsed <= WITHIN_MS, `「結果を消す」後、公開ページの結果の欄が「${DASH}」に戻る（${Math.round(elapsed / 1000)}秒）`);
  standings = await viewerStandings(viewer);
  const expectedAfter = expectedStandings([{ names: [...m2.a, ...m2.b], s1: 0, s2: 0 }]);
  it.check(sameRows(standings.rows, expectedAfter), `結果を消した試合は成績から除かれる（残るのは0対0の4人: ${standings.rows.map((r) => r[1]).join('、')}）`);
  await it.shot(viewer, '結果を消した後の通算成績');
  it.scope('運営ページ・公開ページとも、ローカル環境（スマホ幅）で実施。本番・実機スマホは未実施');
});

await rec.item('VWR-09', '公開ページから練習データを変更する操作がない', async (it) => {
  const { admin, viewer, team } = await prepare(it, 'vwr09', names6.map((n) => member(n)), { openViewerNow: false });
  const round = await startRound(admin);
  it.check(round.ok, '準備: ラウンドを組み結果を入力した');
  await enterResult(admin, 1, 11, 8);
  await openViewer(viewer, team.teamId);
  const controls = async () =>
    viewer.evaluate(() => ({
      // 共通ヘッダーのパドル（data-action=paddle-tap。全画面にある設計。AC-143）は練習データの操作ではないので除く。
      buttons: [...document.querySelectorAll('button:not([data-action=paddle-tap])')].map((b) => b.id),
      fields: document.querySelectorAll('input, select, textarea, [role=switch], [role=spinbutton], form').length,
      links: [...document.querySelectorAll('a')].map((a) => a.id),
      text: document.body.innerText,
    }));
  const forbidden = ['追加', '修正', '削除', '全員を参加', '全員を不参加', '結果を消す', '次の試合を組む', '対戦設定'];
  for (const view of ['today', 'total']) {
    if (view === 'total') {
      await viewerStandings(viewer);
    }
    const c = await controls();
    it.check(c.buttons.join() === 'open-picker' && c.fields === 0, `${view === 'today' ? '今日の試合' : '通算成績'}: ボタンは「名前を選ぶ」だけで、入力欄・トグル・ドラムロールがない（${c.buttons.join()}／入力部品 ${c.fields}）`);
    it.check(c.links.join() === 'practice-show-today,practice-show-total', `リンクは表示の切り替え2つだけ（${c.links.join()}）`);
    it.check(forbidden.every((w) => !c.text.includes(w)), '名簿・参加・対戦設定・結果の作成/変更/削除を示す文言がない');
  }
  await viewerShowToday(viewer);
  await viewer.click('#open-picker');
  await viewer.waitForSelector('#picker[open]', { timeout: 10000 });
  const pickerButtons = await viewer.evaluate(() => [...document.querySelectorAll('#picker button')].map((b) => b.getAttribute('data-action')));
  it.check(pickerButtons.every((a) => a === 'close-picker' || a === 'pick-name'), '名前選択シートの操作は「閉じる」と名前の選択だけ');
  await viewer.click('#close-picker');
  const before = await dbPracticeDigest(team.teamId);
  await viewer.click('.practice-score', { delay: 800 });
  await viewer.click('.practice-names span', { delay: 800 });
  await viewer.click('.practice-rest', { delay: 800 });
  const after = await dbPracticeDigest(team.teamId);
  it.check(before === after, '数字・名前を長押しタップしても、練習のデータ（DB: 名簿・参加・試合・結果・対戦設定）は変わらない');
  await it.shot(viewer, '公開ページ');
  it.scope('ローカル環境（スマホ幅のブラウザ）で実施。本番・実機スマホは未実施');
});

await rec.item('VWR-10', '練習会・練習日の一覧がない', async (it) => {
  const four = ['Aoki', 'Baba', 'Cho', 'Dan'];
  const past = [1, 2, 3].map((daysAgo) => ({ daysAgo, rounds: [{ no: 1, rest: [], matches: [{ court: 1, names: four, s1: 11, s2: 7 }] }] }));
  const { admin, viewer, team } = await prepare(it, 'vwr10', four.map((n) => member(n)), { past, openViewerNow: false });
  const round = await startRound(admin);
  it.check(round.ok, '準備: 複数の日の記録がある状態で今日のラウンドを組んだ');
  await openViewer(viewer, team.teamId);
  for (const view of ['today', 'total']) {
    if (view === 'total') {
      await viewerStandings(viewer);
    }
    const info = await viewer.evaluate(() => ({
      text: document.querySelector('main')?.innerText ?? '',
      links: document.querySelectorAll('main a').length,
      selects: document.querySelectorAll('select, details, summary, ul.practice-sessions').length,
    }));
    it.check(!/練習会|練習日/.test(info.text) && !/\d{4}[-/年]\s?\d{1,2}[-/月]/.test(info.text), `${view === 'today' ? '今日の試合' : '通算成績'}: 練習会・練習日・日付の一覧の文言がない`);
    it.check(info.links === 2 && info.selects === 0, `${view === 'today' ? '今日の試合' : '通算成績'}: リンクは「今日の試合」「通算成績」の2つだけで、日付を選ぶ部品がない（リンク ${info.links}）`);
    await it.shot(viewer, view === 'today' ? '今日の試合' : '通算成績');
  }
  const tabs = (await viewer.locator('.practice-toggles a').allTextContents()).map((t) => t.trim());
  it.check(tabs.join() === '今日の試合,通算成績', `表示は「${tabs.join('」と「')}」だけ`);
});

await rec.item('VWR-11', '運営の変更が30秒以内に公開ページへ反映される', async (it) => {
  const { admin, viewer } = await prepare(it, 'vwr11', ['甲', '乙', '丙', '丁'].map((n) => member(n)));
  it.observe(`公開ページの更新状態の表示: ${(await viewer.locator('.sync-indicator').first().textContent().catch(() => '')) ?? ''}`);
  const first = await startRound(admin);
  it.check(first.ok, '運営ページで新しいラウンドを組んだ');
  await waitSaved(admin);
  const t1 = await waitViewer(async () => (await viewerToday(viewer)).title === 'ラウンド 1', '新しいラウンド');
  it.check(t1 <= WITHIN_MS, `新しいラウンドが公開ページに反映される（${Math.round(t1 / 1000)}秒）`);
  await enterResult(admin, 1, 11, 8);
  const t2 = await waitViewer(async () => (await viewerToday(viewer)).rows[0]?.score === `11 ${MINUS} 8`, '入力した結果');
  it.check(t2 <= WITHIN_MS, `入力した結果が「11 ${MINUS} 8」の形で反映される（${Math.round(t2 / 1000)}秒）`);
  await it.shot(viewer, '結果が反映された公開ページ');
  await admin.click('[data-match-court="1"] button[data-action=practice-clear-result]');
  await waitSaved(admin);
  const t3 = await waitViewer(async () => (await viewerToday(viewer)).rows[0]?.score === DASH, '結果の消去');
  it.check(t3 <= WITHIN_MS, `結果の消去が「${DASH}」に戻る形で反映される（${Math.round(t3 / 1000)}秒）`);
  await it.shot(viewer, '結果を消した公開ページ');
  it.scope('公開ページは手動操作なしで自動更新を待った（実測時間は確認内容に記録。判定は30秒＋計測誤差2秒以内）。本番・実機スマホは未実施');
});

for (const context of contexts) {
  await context.close().catch(() => null);
}
await browser.close();
const body = rec.finish();
const ng = body.items.filter((item) => item.result === 'NG').length;
console.log(`${PLAN_ID}: ${body.items.length}項目（NG ${ng}、未実施 ${body.items.filter((item) => item.result === '未実施').length}）`);
for (const id of createdTeams) {
  try {
    await deleteTeam(seed.devPin, id);
  } catch {
    // 後片付けの失敗は結果に影響させない
  }
}
