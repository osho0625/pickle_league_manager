// 動作確認試験: test-practice-roster-test-plan.md（RST-01〜RST-13）。ローカル Supabase + vite preview に対する実動作確認。
// 実行: run-all.mjs から（環境変数 EV_* と BASE_URL が必要）。試験ごとに専用チームを作り、他の試験と状態を共有しない。
import { join } from 'node:path';
import { EVIDENCE_DIR, createRecorder, launchBrowser, newDevice, waitUntil } from './lib/harness.mjs';
import { reloadAdmin } from './lib/admin-ui.mjs';
import { deleteTeam } from './lib/dev-page-ui.mjs';
import { createFreshTeam, readSeedFromEnv } from './lib/seed.mjs';
import {
  addMemberUi, clickMatchup, clickSetting, clickToggle, db, dbMember, enterPractice, enterResult, gotoTab, matchupStates,
  openMemberSetting, readLatestRound, rosterRow, rosterRows, seedMembers, settingPressed, startRound, waitDb, waitSaved, waitToggle,
} from './lib/practice-roster-ui.mjs';

const PLAN_ID = 'test-practice-roster-test-plan';
const seed = readSeedFromEnv();
const rec = createRecorder(PLAN_ID);
const browser = await launchBrowser();
const contexts = [];
const createdTeams = [];
const DATA = (name) => join(EVIDENCE_DIR, 'data', name);

/** 端末（独立した保存領域）と最初のタブを開く。 */
async function device(kind = 'phone') {
  const context = await newDevice(browser, kind);
  contexts.push(context);
  return { context, page: await context.newPage() };
}

/** 専用チームを作り、名簿を準備し、運営ページで練習の画面まで進む。 */
async function prepare(it, label, members, kind = 'phone') {
  const team = await createFreshTeam(seed.devPin, label);
  createdTeams.push(team.teamId);
  const ids = await seedMembers(team.teamId, members);
  const { context, page } = await device(kind);
  it.watch(page);
  await enterPractice(page, team);
  return { team, ids, page, context };
}

const member = (name, gender = '男', participating = false) => ({ name, gender, participating });
const namesOf = (round) => [...round.matches.flatMap((m) => [...m.a, ...m.b]), ...round.resting];

/** 性別ボタンの組（add / edit）の状態。 */
async function genderGroup(page, field) {
  return page.evaluate(
    (f) => [...document.querySelectorAll(`.gender-buttons[data-gender-field="${f}"] button`)].map((b) => ({
      text: (b.textContent ?? '').trim(),
      gender: b.getAttribute('data-gender'),
      pressed: b.getAttribute('aria-pressed') === 'true',
      weight: getComputedStyle(b).fontWeight,
      height: Math.round(b.getBoundingClientRect().height),
      width: Math.round(b.getBoundingClientRect().width),
    })),
    field,
  );
}

const importSummary = async (page) => {
  await waitUntil(async () => (await page.locator('.practice-import p.notice, .practice-import p.err').count()) > 0, { timeout: 10000, description: 'CSV 取込の結果表示' });
  return ((await page.locator('.practice-import p.notice, .practice-import p.err').first().textContent()) ?? '').trim();
};
const importCsv = async (page, file) => {
  await gotoTab(page, 'roster');
  await page.setInputFiles('#practice-csv-file', DATA(file));
  return importSummary(page);
};

await rec.item('RST-01', '名前の横のトグルを1タップで切り替える', async (it) => {
  const { page } = await prepare(it, 'rst01', [member('甲'), member('乙'), member('丙')]);
  const rows = await rosterRows(page);
  it.check(rows.length === 3 && rows.every((r) => r.toggleCount === 1), `3人の行それぞれにトグルがちょうど1つある（${rows.map((r) => `${r.name}:${r.toggleCount}`).join(' ')}）`);
  await it.shot(page, '名簿（全員不参加）');
  const target = rows[0];
  await clickToggle(page, target.id);
  await waitToggle(page, target.id, true);
  const after1 = await rosterRow(page, target.name);
  it.check(after1.on && after1.toggleText === '✓ 参加', `1回タップで参加に切り替わる（表示「${after1.toggleText}」）`);
  await it.shot(page, '1回タップ後（参加）');
  await clickToggle(page, target.id);
  await waitToggle(page, target.id, false);
  const after2 = await rosterRow(page, target.name);
  it.check(!after2.on && after2.toggleText === '不参加', `2回タップで元（不参加）に戻る（表示「${after2.toggleText}」）`);
  it.check(after1.toggleText !== after2.toggleText, '参加と不参加の表示（文字）が違い、見分けられる');
});

await rec.item('RST-02', '個別に追加した人は不参加から始まる', async (it) => {
  const { team, page } = await prepare(it, 'rst02', [member('甲')]);
  await addMemberUi(page, 'ミカ');
  const row = await rosterRow(page, 'ミカ');
  it.check(row !== null, '追加した「ミカ」が名簿に表示される');
  it.check(!row.on && row.toggleText === '不参加', `トグルは不参加（表示「${row.toggleText}」）`);
  await it.shot(page, '追加直後の名簿');
  await waitDb(async () => (await dbMember(team.teamId, 'ミカ'))?.participating === false, '保存された人が不参加');
  it.observe('補助確認: DB の participating = false');
});

await rec.item('RST-03', '追加時の性別は「未設定」で、未設定の人は男として扱われる', async (it) => {
  const { team, page } = await prepare(it, 'rst03', [member('ケン一'), member('ケン二'), member('ケン三')]);
  await gotoTab(page, 'roster');
  const group = await genderGroup(page, 'add');
  const unset = group.find((b) => b.gender === 'UNSET');
  it.check(unset?.pressed === true && group.filter((b) => b.pressed).length === 1, `追加画面の性別の初期選択は「未設定」のみ（${group.map((b) => b.text).join('|')}）`);
  await addMemberUi(page, 'ケン四');
  const added = await rosterRow(page, 'ケン四');
  it.check(added?.gender === '未設定', `追加した人の性別は「${added?.gender}」`);
  await waitDb(async () => (await dbMember(team.teamId, 'ケン四'))?.gender === 'U', '性別が未設定(U)で保存');
  for (const kind of ['FF_FF', 'MX_MX', 'MM_FF', 'MM_MX', 'FF_MX']) {
    await clickMatchup(page, kind);
  }
  const states = await matchupStates(page);
  it.check(states.length === 6 && states.filter((s) => s.on).map((s) => s.kind).join() === 'MM_MM', `対戦種類は「男子ペア同士」のみON（${states.map((s) => `${s.kind}:${s.on ? 'ON' : 'OFF'}`).join(' ')}）`);
  await it.shot(page, '対戦設定（男子ペア同士のみON）');
  await gotoTab(page, 'roster');
  await page.click('#practice-participation-all');
  await waitUntil(async () => (await rosterRows(page)).every((r) => r.on), { timeout: 10000, description: '全員が参加' });
  await waitSaved(page);
  const result = await startRound(page);
  it.check(result.ok, `組み合わせ不能のメッセージにならず、ラウンドが作られる（${result.ok ? 'ラウンド作成' : result.error}）`);
  it.check(result.round.matches.length === 1 && namesOf(result.round).sort().join() === ['ケン一', 'ケン二', 'ケン三', 'ケン四'].sort().join(), `4人（男3＋未設定1）で1試合が作られる（${namesOf(result.round).join('、')}）`);
  await it.shot(page, '作られたラウンド');
});

await rec.item('RST-04', '性別は3つのボタンで選ぶ（ドロップダウンなし）', async (it) => {
  const { page, ids } = await prepare(it, 'rst04', [member('甲', '男')]);
  await gotoTab(page, 'roster');
  const add = await genderGroup(page, 'add');
  it.check(add.map((b) => b.gender).join() === 'MALE,FEMALE,UNSET' && add.map((b) => b.text.replace('✓ ', '')).join() === '男,女,未設定', `追加画面は「男」「女」「未設定」の3つのボタン（${add.map((b) => b.text).join('|')}）`);
  it.check((await page.locator('.practice-roster select').count()) === 0 && (await page.locator('select').count()) === 0, '画面にプルダウン（select）がない');
  await page.click('.gender-buttons[data-gender-field=add] button[data-gender="FEMALE"]');
  const addAfter = await genderGroup(page, 'add');
  it.check(addAfter.filter((b) => b.pressed).map((b) => b.gender).join() === 'FEMALE', '「女」をタップすると「女」だけが選択状態になる');
  await it.shot(page, '追加画面（女を選択）');
  await page.click(`#practice-member-edit-${ids['甲']}`);
  await page.waitForSelector('.gender-buttons[data-gender-field=edit]', { timeout: 10000 });
  const edit = await genderGroup(page, 'edit');
  it.check(edit.map((b) => b.text.replace('✓ ', '')).join() === '男,女,未設定', `修正画面も「男」「女」「未設定」の3つのボタン（${edit.map((b) => b.text).join('|')}）`);
  it.check(edit.filter((b) => b.pressed).map((b) => b.gender).join() === 'MALE', '修正画面の初期選択は現在の性別（男）');
  await page.click('.gender-buttons[data-gender-field=edit] button[data-gender="UNSET"]');
  await page.click('.gender-buttons[data-gender-field=edit] button[data-gender="MALE"]');
  const editAfter = await genderGroup(page, 'edit');
  it.check(editAfter.filter((b) => b.pressed).map((b) => b.gender).join() === 'MALE', '「男」をタップすると「男」だけが選択状態（同時に2つ選ばれない）');
  it.check((await page.locator('select').count()) === 0, '修正画面にもプルダウンがない');
  await it.shot(page, '修正画面（男を選択）');
  it.observe(`ボタンの大きさ（高さ×幅 px）: ${add.map((b) => `${b.text.replace('✓ ', '')}=${b.height}x${b.width}`).join(' ')}`);
});

await rec.item('RST-05', '選択中の性別ボタンが色以外でも区別でき、読み上げに伝わる', async (it) => {
  const { page } = await prepare(it, 'rst05', [member('甲')]);
  await gotoTab(page, 'roster');
  await page.addStyleTag({ content: 'html { filter: grayscale(1) !important; }' });
  for (const [gender, label] of [['MALE', '男'], ['FEMALE', '女'], ['UNSET', '未設定']]) {
    await page.click(`.gender-buttons[data-gender-field=add] button[data-gender="${gender}"]`);
    const group = await genderGroup(page, 'add');
    const selected = group.filter((b) => b.pressed);
    const others = group.filter((b) => !b.pressed);
    it.check(selected.length === 1 && selected[0].text === `✓ ${label}` && others.every((b) => !b.text.includes('✓')), `「${label}」選択中: チェック記号つき（${group.map((b) => b.text).join('|')}）`);
    it.check(others.every((b) => b.weight !== selected[0].weight), `「${label}」選択中: 文字の太さが他と違う（${selected[0].weight} / ${others.map((b) => b.weight).join(',')}）`);
    await it.shot(page, `白黒表示で「${label}」を選択`);
  }
  const roles = await page.evaluate(() => document.querySelector('.gender-buttons[data-gender-field=add]')?.getAttribute('role'));
  it.check(roles === 'group', '3つのボタンは role=group（aria-label「性別」）にまとまり、選択状態は aria-pressed で伝わる');
  it.scope('白黒表示（CSS grayscale）と aria-pressed の確認まで。スマホの画面読み上げ（TalkBack等）の実聴は未実施（実機が必要）');
});

rec.skip('RST-06', '性別ボタンのタップしやすさ・見やすさ（スマホ）', '実機スマホでの親指タップ・明るい環境での目視が必要なため自動化できない（ボタンの大きさは RST-04 の確認内容に記録）');

await rec.item('RST-07', 'CSV一括取込（名前と性別の2列）が従来どおり動く', async (it) => {
  const { team, page } = await prepare(it, 'rst07', []);
  const summary = await importCsv(page, 'practice-roster-2col.csv');
  it.check(summary === '追加 3 件・飛ばした 0 件', `取込結果の表示「${summary}」`);
  const rows = await rosterRows(page);
  const view = rows.map((r) => `${r.name}:${r.gender}`).join(' ');
  it.check(view === '山田太郎:男 佐藤花子:女 鈴木一郎:未設定', `名簿の名前と性別がCSVどおり（空欄は未設定）（${view}）`);
  await it.shot(page, 'CSV取込後の名簿');
  await waitDb(async () => (await dbMember(team.teamId, '鈴木一郎'))?.gender === 'U', '保存された性別');
});

await rec.item('RST-08', 'CSV一括取込（名前だけの1列）と不正な入力', async (it) => {
  const { page } = await prepare(it, 'rst08', []);
  const one = await importCsv(page, 'practice-roster-1col.csv');
  it.check(one === '追加 3 件・飛ばした 0 件', `1列CSVの取込結果「${one}」`);
  let rows = await rosterRows(page);
  it.check(rows.length === 3 && rows.every((r) => r.gender === '未設定'), `1列CSVの人は性別「未設定」（${rows.map((r) => `${r.name}:${r.gender}`).join(' ')}）`);
  await it.shot(page, '1列CSV取込後');
  const bad = await importCsv(page, 'practice-roster-invalid.csv');
  it.check(bad === '追加 2 件・飛ばした 2 件', `不正な行（名前なし・性別が読めない）は飛ばされる「${bad}」`);
  rows = await rosterRows(page);
  it.check(rows.length === 5 && rows.some((r) => r.name === '高橋一' && r.gender === '男') && rows.some((r) => r.name === '伊藤三' && r.gender === '女'), `有効な行だけが追加され、名簿は壊れない（${rows.map((r) => r.name).join('、')}）`);
  await it.shot(page, '不正行を含むCSV取込後');
});

await rec.item('RST-09', 'CSV取込の人も不参加から始まり、既存の人のトグルは変わらない', async (it) => {
  const { team, page } = await prepare(it, 'rst09', [member('山田太郎', '男', true)]);
  const before = await rosterRow(page, '山田太郎');
  it.check(before.on, '取込前: 既存の人（山田太郎）は参加');
  const summary = await importCsv(page, 'practice-roster-2col.csv');
  it.check(summary === '追加 2 件・飛ばした 1 件', `取込結果「${summary}」（既存の人は飛ばされ、新しい2人が追加）`);
  const rows = await rosterRows(page);
  const byName = Object.fromEntries(rows.map((r) => [r.name, r.on]));
  it.check(byName['佐藤花子'] === false && byName['鈴木一郎'] === false, '新しく加わった2人は不参加');
  it.check(byName['山田太郎'] === true, '既存の人（山田太郎）は取込前と同じ「参加」のまま');
  await it.shot(page, 'CSV取込後の名簿');
  await waitDb(async () => (await dbMember(team.teamId, '山田太郎'))?.participating === true, '既存の人の参加が保存上も変わらない');
});

await rec.item('RST-10', '途中参加・早退を名簿のトグルだけで行える', async (it) => {
  const { page, ids } = await prepare(it, 'rst10', [member('甲', '男', true), member('乙', '男', true), member('丙', '女', true), member('丁', '女', true), member('戊', '男', true), member('己', '男', false)]);
  const first = await startRound(page);
  it.check(first.ok && first.round.number === 1, '準備: 5人で1ラウンドを組んだ');
  await gotoTab(page, 'roster');
  await clickToggle(page, ids['己']);
  await waitToggle(page, ids['己'], true);
  await clickToggle(page, ids['戊']);
  await waitToggle(page, ids['戊'], false);
  it.check((await page.locator('#practice-tab-roster').getAttribute('aria-selected')) === 'true', '途中参加・早退の切り替えの間、名簿の画面のまま（別の画面へ移っていない）');
  await it.shot(page, '己を参加・戊を不参加にした名簿');
  await waitSaved(page);
  const second = await startRound(page);
  it.check(second.ok && second.round.number === 2, '次のラウンド（ラウンド2）が組まれた');
  const names = namesOf(second.round);
  it.check(names.includes('己'), `次のラウンドに途中参加の「己」が含まれる（${names.join('、')}）`);
  it.check(!names.includes('戊') && !second.round.resting.includes('戊'), '早退した「戊」は次のラウンドに含まれず、休みにも出ない');
  await it.shot(page, '次のラウンド');
});

await rec.item('RST-11', 'トグルの変更が自動で保存される', async (it) => {
  const { team, page, ids } = await prepare(it, 'rst11', [member('甲'), member('乙'), member('丙')]);
  await clickToggle(page, ids['甲']);
  await waitToggle(page, ids['甲'], true);
  await clickToggle(page, ids['丙']);
  await waitToggle(page, ids['丙'], true);
  await waitSaved(page);
  it.check(true, '保存ボタンを押さずに、保存状態の表示が「保存しました」になる');
  await it.shot(page, '「保存しました」の表示');
  await waitDb(async () => (await dbMember(team.teamId, '甲'))?.participating === true && (await dbMember(team.teamId, '丙'))?.participating === true, 'DB に反映');
  await reloadAdmin(page);
  await page.waitForSelector('#practice-tab-roster', { timeout: 20000 });
  const reloaded = (await rosterRows(page)).map((r) => `${r.name}:${r.on ? '参加' : '不参加'}`).join(' ');
  it.check(reloaded === '甲:参加 乙:不参加 丙:参加', `再読み込み後も同じ状態（${reloaded}）`);
  const other = await device('pc');
  it.watch(other.page);
  await enterPractice(other.page, team);
  const otherView = (await rosterRows(other.page)).map((r) => `${r.name}:${r.on ? '参加' : '不参加'}`).join(' ');
  it.check(otherView === '甲:参加 乙:不参加 丙:参加', `別の端末（別ブラウザ文脈）で同じチームにログインしても同じ状態（${otherView}）`);
  await it.shot(other.page, '別の端末の名簿');
});

rec.skip('RST-12', 'トグルの状態が日付をまたいでも戻らない', '日付が変わる（翌日になる）までの実時間の待ちが必要。ブラウザの時計を進めてもサーバー側の日付は進まず、検証にならないため自動化できない');

await rec.item('RST-13', '「全員を参加」「全員を不参加」の一括操作', async (it) => {
  const { team, page, ids } = await prepare(it, 'rst13', [member('甲', '男', true), member('乙', '男', true), member('丙', '女', true), member('丁', '女', true), member('戊', '男', false), member('己', '女', false)]);
  const round = await startRound(page);
  it.check(round.ok, '準備: ラウンドを1つ組んだ');
  await enterResult(page, 1, 11, 8);
  await openMemberSetting(page, ids['甲']);
  await clickSetting(page, 'practice-avoid-pair', ids['甲'], ids['乙']);
  await waitUntil(async () => settingPressed(page, 'practice-avoid-pair', ids['甲'], ids['乙']), { timeout: 10000, description: 'ペアにしない相手の設定' });
  await waitSaved(page);
  await gotoTab(page, 'roster');
  await page.click('#practice-participation-all');
  await waitUntil(async () => (await rosterRows(page)).every((r) => r.on), { timeout: 10000, description: '全員が参加' });
  it.check(true, '「全員を参加」で全員のトグルが参加になる');
  await it.shot(page, '全員を参加');
  await page.click('#practice-participation-none');
  await waitUntil(async () => (await rosterRows(page)).every((r) => !r.on), { timeout: 10000, description: '全員が不参加' });
  it.check(true, '「全員を不参加」で全員のトグルが不参加になる');
  await it.shot(page, '全員を不参加');
  await waitSaved(page);
  await gotoTab(page, 'play');
  const latest = await readLatestRound(page);
  const a = Number(await page.locator('[data-match-court="1"] .practice-side[data-side="A"] .drum-roll').first().getAttribute('aria-valuenow'));
  const b = Number(await page.locator('[data-match-court="1"] .practice-side[data-side="B"] .drum-roll').first().getAttribute('aria-valuenow'));
  it.check(latest?.number === 1 && latest.matches[0].status === '結果あり' && a === 11 && b === 8, `作成済みのラウンドと入力済みの結果（${a}−${b}・${latest?.matches[0].status}）は変わらない`);
  await it.shot(page, '一括操作後の試合画面');
  await gotoTab(page, 'roster');
  await page.click('#practice-participation-all');
  await waitUntil(async () => (await rosterRows(page)).every((r) => r.on), { timeout: 10000, description: '全員が参加（押し直し）' });
  await openMemberSetting(page, ids['甲']);
  it.check(await settingPressed(page, 'practice-avoid-pair', ids['甲'], ids['乙']), '「全員を参加」を押し直すと、甲の「ペアにしない相手: 乙」の設定が残っている');
  await it.shot(page, '人ごとの設定（甲）');
  await waitSaved(page);
  await reloadAdmin(page);
  await page.waitForSelector('#practice-tab-roster', { timeout: 20000 });
  it.check((await rosterRows(page)).every((r) => r.on), '再読み込み後も全員が参加のまま');
  const rows = await db('select count(*)::int as n from public.practice_members where team_id = $1 and participating', [team.teamId]);
  it.check(rows[0].n === 6, '補助確認: DB でも6人とも参加');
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
