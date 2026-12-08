// 動作確認試験: test-practice-setup-test-plan.md（PST-01〜PST-08）。ローカル Supabase + vite preview に対する実動作確認。
// 実行: run-all.mjs から（環境変数 EV_* と BASE_URL が必要）。試験ごとに専用チームを作り、他の試験と状態を共有しない。
import { createRecorder, launchBrowser, newDevice, waitUntil } from './lib/harness.mjs';
import { reloadAdmin } from './lib/admin-ui.mjs';
import { deleteTeam } from './lib/dev-page-ui.mjs';
import { createFreshTeam, readSeedFromEnv } from './lib/seed.mjs';
import {
  clickMatchup, clickSetting, clickToggle, db, enterPractice, gotoTab, matchupStates, openMemberSetting, seedMembers, settingPressed,
  settingsMemberNames, startRound, waitDb, waitSaved, waitToggle,
} from './lib/practice-roster-ui.mjs';

const PLAN_ID = 'test-practice-setup-test-plan';
const seed = readSeedFromEnv();
const rec = createRecorder(PLAN_ID);
const browser = await launchBrowser();
const contexts = [];
const createdTeams = [];
const MATCHUP_LABELS = ['男子ペア同士', '女子ペア同士', 'ミックス同士', '男子ペアと女子ペア', '男子ペアとミックス', '女子ペアとミックス'];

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
  const { page } = await device(kind);
  it.watch(page);
  await enterPractice(page, team);
  return { team, ids, page };
}

const member = (name, gender = '男', participating = true) => ({ name, gender, participating });
const playersOf = (round) => round.matches.flatMap((m) => [...m.a, ...m.b]);
const samePair = (round, x, y) => round.matches.some((m) => [m.a, m.b].some((pair) => pair.includes(x) && pair.includes(y)));

/** ラウンドを n 回組み、各ラウンドを返す（失敗したら例外）。 */
async function rounds(page, n) {
  const list = [];
  for (let i = 0; i < n; i += 1) {
    const result = await startRound(page);
    if (!result.ok) {
      throw new Error(`ラウンド${i + 1}の作成に失敗: ${result.error}`);
    }
    list.push(result.round);
  }
  return list;
}

const pairKindSelector = (id, kind) => `button[data-action=practice-pair-kind][data-member="${id}"][data-kind="${kind}"]`;

await rec.item('PST-01', 'タブ名が「対戦設定」で「設定」タブがない', async (it) => {
  const { page } = await prepare(it, 'pst01', [member('甲')]);
  const tabs = (await page.locator('[role=tablist] [role=tab]').allTextContents()).map((t) => t.trim());
  it.check(tabs.join() === '名簿,試合,対戦設定,成績', `タブは左から ${tabs.join('・')}`);
  it.check(!tabs.includes('設定'), '「設定」という名前のタブは存在しない');
  await it.shot(page, 'タブ一覧');
  await page.click('#practice-tab-settings');
  await page.waitForSelector('.practice-settings', { timeout: 10000 });
  const headings = (await page.locator('.practice-settings h3').allTextContents()).map((t) => t.trim());
  it.check(headings.includes('対戦の種類') && headings.includes('人ごとの設定'), `「対戦設定」を選ぶと ${headings.join('・')} の画面が開く`);
  await it.shot(page, '対戦設定の画面');
});

await rec.item('PST-02', '対戦種類6通りのON/OFFと初期値', async (it) => {
  const { page } = await prepare(it, 'pst02', [member('甲')]);
  const initial = await matchupStates(page);
  it.check(initial.length === 6 && MATCHUP_LABELS.every((label) => initial.some((s) => s.text.startsWith(label))), `6通りが表示される（${initial.map((s) => s.text).join(' / ')}）`);
  it.check(initial.every((s) => s.on && s.text.endsWith('○ 許可')), '初期状態はすべてON（○ 許可）');
  await it.shot(page, '初期状態');
  await clickMatchup(page, 'MM_FF');
  await waitUntil(async () => !(await matchupStates(page)).find((s) => s.kind === 'MM_FF').on, { timeout: 10000, description: 'OFF になる' });
  const off = (await matchupStates(page)).find((s) => s.kind === 'MM_FF');
  it.check(off.text === '男子ペアと女子ペア: × 禁止', `「男子ペアと女子ペア」をOFFにすると「${off.text}」`);
  await it.shot(page, '男子ペアと女子ペアをOFF');
  await clickMatchup(page, 'MM_FF');
  await waitUntil(async () => (await matchupStates(page)).find((s) => s.kind === 'MM_FF').on, { timeout: 10000, description: 'ON に戻る' });
  const on = (await matchupStates(page)).find((s) => s.kind === 'MM_FF');
  it.check(on.text === '男子ペアと女子ペア: ○ 許可', `もう一度押すとONに戻る「${on.text}」`);
});

await rec.item('PST-03', '人ごとの設定は参加者だけが対象で設定できる', async (it) => {
  const { page, ids } = await prepare(it, 'pst03', [member('甲'), member('乙'), member('丙'), member('丁', '女'), member('戊', '男', false)]);
  const names = (await settingsMemberNames(page)).map((t) => t.trim());
  it.check(names.join() === '甲,乙,丙,丁', `一覧に参加の4人が全員表示される（${names.join('、')}）`);
  await openMemberSetting(page, ids['甲']);
  const subheads = (await page.locator('.practice-member-setting h4').allTextContents()).map((t) => t.trim());
  it.check(['ペアの種類', 'この人とはペアにしない', 'この人とは対戦させない', 'この人とは必ずペアにする'].every((h) => subheads.includes(h)), `4種類の設定欄がある（${subheads.join('・')}）`);
  await page.click(pairKindSelector(ids['甲'], 'MX'));
  await waitUntil(async () => (await page.locator(pairKindSelector(ids['甲'], 'MX')).getAttribute('aria-pressed')) === 'false', { timeout: 10000, description: 'ペア種類の設定' });
  it.check(true, '入ってよいペア種類: ミックスペアを「× 禁止」にできる');
  await clickSetting(page, 'practice-avoid-pair', ids['甲'], ids['乙']);
  await clickSetting(page, 'practice-avoid-opponent', ids['甲'], ids['丙']);
  await clickSetting(page, 'practice-fixed-partner', ids['甲'], ids['丁']);
  await waitUntil(async () => (await settingPressed(page, 'practice-avoid-pair', ids['甲'], ids['乙'])) && (await settingPressed(page, 'practice-avoid-opponent', ids['甲'], ids['丙'])) && (await settingPressed(page, 'practice-fixed-partner', ids['甲'], ids['丁'])), { timeout: 10000, description: '3種類の設定が選択状態になる' });
  it.check(true, 'ペアにしない相手（乙）・対戦させない相手（丙）・固定ペア（丁）をそれぞれ設定でき、選択状態で表示される');
  const error = await page.locator('#practice-settings-error').count();
  it.check(error === 0, '設定の矛盾エラーは出ない');
  await it.shot(page, '甲さんの設定');
});

await rec.item('PST-04', '不参加の人は人ごとの設定の一覧に出ない', async (it) => {
  const { page, ids } = await prepare(it, 'pst04', [member('甲'), member('乙'), member('丙'), member('戊', '男', false)]);
  let names = (await settingsMemberNames(page)).map((t) => t.trim());
  it.check(!names.includes('戊') && names.length === 3, `不参加の「戊」は一覧に表示されない（${names.join('、')}）`);
  await it.shot(page, '戊が不参加の一覧');
  await clickToggle(page, ids['戊']);
  await waitToggle(page, ids['戊'], true);
  names = (await settingsMemberNames(page)).map((t) => t.trim());
  it.check(names.includes('戊') && names.length === 4, `参加にすると一覧に表示される（${names.join('、')}）`);
  await it.shot(page, '戊を参加にした一覧');
});

await rec.item('PST-05', '不参加にした人の設定が残り、参加に戻すと再び効く', async (it) => {
  const { page, ids } = await prepare(it, 'pst05', [member('ジー'), member('エイチ'), member('甲'), member('乙'), member('丙'), member('丁')]);
  await openMemberSetting(page, ids['ジー']);
  await clickSetting(page, 'practice-avoid-pair', ids['ジー'], ids['エイチ']);
  await waitUntil(async () => settingPressed(page, 'practice-avoid-pair', ids['ジー'], ids['エイチ']), { timeout: 10000, description: 'ペアにしない相手の設定' });
  await waitSaved(page);
  await clickToggle(page, ids['ジー']);
  await waitToggle(page, ids['ジー'], false);
  const hidden = (await settingsMemberNames(page)).map((t) => t.trim());
  it.check(!hidden.includes('ジー'), 'ジーを不参加にすると一覧から消える');
  await gotoTab(page, 'roster');
  await clickToggle(page, ids['ジー']);
  await waitToggle(page, ids['ジー'], true);
  await openMemberSetting(page, ids['ジー']);
  it.check(await settingPressed(page, 'practice-avoid-pair', ids['ジー'], ids['エイチ']), '参加に戻したジーの一覧に「ペアにしない相手: エイチ」が残っている');
  await it.shot(page, '参加に戻したジーの設定');
  const list = await rounds(page, 8);
  const violated = list.filter((r) => samePair(r, 'ジー', 'エイチ')).length;
  const both = list.filter((r) => playersOf(r).includes('ジー') && playersOf(r).includes('エイチ')).length;
  it.check(violated === 0, `8ラウンドで、ジーとエイチが同じペアになったラウンドは0（2人とも出たラウンド ${both}）`);
  await it.shot(page, '組んだラウンド');
});

await rec.item('PST-06', '固定ペアの片方が不参加でも残った人が通常どおり組まれる', async (it) => {
  const { page, ids } = await prepare(it, 'pst06', [member('I子'), member('J子'), member('K子'), member('L子'), member('M子'), member('N子')]);
  await openMemberSetting(page, ids['I子']);
  await clickSetting(page, 'practice-fixed-partner', ids['I子'], ids['J子']);
  await waitUntil(async () => settingPressed(page, 'practice-fixed-partner', ids['I子'], ids['J子']), { timeout: 10000, description: '固定ペアの設定' });
  await waitSaved(page);
  await clickToggle(page, ids['J子']);
  await waitToggle(page, ids['J子'], false);
  await waitSaved(page);
  const first = await rounds(page, 10);
  const counts = Object.fromEntries(['I子', 'K子', 'L子', 'M子', 'N子'].map((n) => [n, first.filter((r) => playersOf(r).includes(n)).length]));
  const values = Object.values(counts);
  it.check(first.length === 10, '固定ペアの片方（J子）が不参加でも、10ラウンドがエラーにならず作成される');
  it.check(counts['I子'] > 0, `I子は常に休みにはならず試合に入る（出場 ${counts['I子']} / 10ラウンド）`);
  it.check(Math.max(...values) - Math.min(...values) <= 1, `残り5人の出場回数が1以内の差でそろう（${Object.entries(counts).map(([n, c]) => `${n}:${c}`).join(' ')}）`);
  await it.shot(page, 'J子が不参加のラウンド');
  await clickToggle(page, ids['J子']);
  await waitToggle(page, ids['J子'], true);
  await waitSaved(page);
  let together = 0;
  let split = 0;
  let violation = 0;
  for (let i = 0; i < 12; i += 1) {
    const result = await startRound(page);
    if (!result.ok) {
      throw new Error(`参加に戻した後のラウンド作成に失敗: ${result.error}`);
    }
    const players = playersOf(result.round);
    if (players.includes('I子') && players.includes('J子')) {
      if (samePair(result.round, 'I子', 'J子')) {
        together += 1;
      } else {
        violation += 1;
      }
    } else if (players.includes('I子') !== players.includes('J子')) {
      split += 1;
    }
  }
  it.check(violation === 0, `2人とも出たラウンドで、I子とJ子が別のペアになったことは0回`);
  it.check(together > 0, `2人とも参加に戻すと、固定ペアが再び効き同じペアで出る（同じペア ${together} 回 / 12ラウンド。片方だけ出た ${split} 回）`);
  await it.shot(page, '両方参加に戻した後のラウンド');
});

await rec.item('PST-07', '組み合わせの優先順位が従来どおり', async (it) => {
  const eight = [member('ヒロ'), member('タク'), member('ケン'), member('ジロ'), member('ハナ', '女'), member('ミキ', '女'), member('ユイ', '女'), member('サキ', '女')];
  const { page, ids } = await prepare(it, 'pst07a', eight);
  const free = await rounds(page, 5);
  const counts = eight.map((m) => free.filter((r) => playersOf(r).includes(m.name)).length);
  it.check(Math.max(...counts) - Math.min(...counts) <= 1, `条件なし・8人・5ラウンドで、全員の試合数が1以内の差でそろう（${counts.join(',')}）`);
  const partnered = new Map();
  for (const round of free) {
    for (const match of round.matches) {
      for (const pair of [match.a, match.b]) {
        const key = [...pair].sort().join('+');
        partnered.set(key, (partnered.get(key) ?? 0) + 1);
      }
    }
  }
  const repeatMax = Math.max(...partnered.values());
  it.check(repeatMax <= 3, `同じ人との組み合わせが偏らず分散する（同じペアの最多 ${repeatMax} 回 / 5ラウンド）`);
  await it.shot(page, '条件なしの5ラウンド');
  await openMemberSetting(page, ids['ヒロ']);
  await clickSetting(page, 'practice-fixed-partner', ids['ヒロ'], ids['ハナ']);
  await waitUntil(async () => settingPressed(page, 'practice-fixed-partner', ids['ヒロ'], ids['ハナ']), { timeout: 10000, description: '固定ペアの設定' });
  await waitSaved(page);
  const fixed = await rounds(page, 5);
  const fixedOk = fixed.filter((r) => samePair(r, 'ヒロ', 'ハナ')).length;
  it.check(fixedOk === 5, `固定ペア（ヒロ・ハナ）は5ラウンドとも同じペアで出る（${fixedOk}/5）`);
  const fixedCounts = eight.map((m) => fixed.filter((r) => playersOf(r).includes(m.name)).length);
  it.check(Math.max(...fixedCounts) - Math.min(...fixedCounts) <= 1, '固定ペアがあっても全員の試合数がそろう');
  await it.shot(page, '固定ペアありの5ラウンド');

  // 衝突: 男4人だけ。「男子ペア同士」を禁止すると全試合が禁止の対戦になる。その状況でも人ごとの設定（ペアにしない／固定ペア）は守られるか。
  const four = [member('壱'), member('弐'), member('参'), member('肆')];
  const second = await prepare(it, 'pst07b', four);
  await clickMatchup(second.page, 'MM_MM');
  await waitUntil(async () => !(await matchupStates(second.page)).find((s) => s.kind === 'MM_MM').on, { timeout: 10000, description: '男子ペア同士を禁止' });
  await openMemberSetting(second.page, second.ids['壱']);
  await clickSetting(second.page, 'practice-avoid-pair', second.ids['壱'], second.ids['弐']);
  await waitUntil(async () => settingPressed(second.page, 'practice-avoid-pair', second.ids['壱'], second.ids['弐']), { timeout: 10000, description: 'ペアにしない設定' });
  await waitSaved(second.page);
  const avoid = await rounds(second.page, 10);
  it.check(avoid.every((r) => r.matches.length === 1), '「男子ペア同士」を禁止しても（他に組めないため）ラウンドは作成される（対戦種類の禁止は破られる）');
  it.check(avoid.every((r) => !samePair(r, '壱', '弐')), '衝突しても、人ごとの設定「壱は弐とペアにしない」は10ラウンドとも守られる（人ごとの設定 ＞ 対戦種類の禁止）');
  await it.shot(second.page, '対戦種類の禁止と人ごとの設定が衝突した10ラウンド');
  await openMemberSetting(second.page, second.ids['壱']);
  await clickSetting(second.page, 'practice-avoid-pair', second.ids['壱'], second.ids['弐']);
  await waitUntil(async () => !(await settingPressed(second.page, 'practice-avoid-pair', second.ids['壱'], second.ids['弐'])), { timeout: 10000, description: 'ペアにしない設定の解除' });
  await clickSetting(second.page, 'practice-fixed-partner', second.ids['壱'], second.ids['弐']);
  await waitUntil(async () => settingPressed(second.page, 'practice-fixed-partner', second.ids['壱'], second.ids['弐']), { timeout: 10000, description: '固定ペアの設定' });
  await waitSaved(second.page);
  const fixedConflict = await rounds(second.page, 6);
  it.check(fixedConflict.every((r) => samePair(r, '壱', '弐')), '対戦種類の禁止と衝突しても、固定ペア（壱・弐）は6ラウンドとも守られる（固定ペア ＞ 対戦種類の禁止）');
  it.scope('優先順位のうち「固定ペア・人ごとの設定 ＞ 対戦種類の禁止」を男4人の構成で確認。「固定ペア ＞ 人ごとの設定」の衝突は、設定画面が矛盾を拒否するため作れず、拒否理由の表示は別試験の範囲');
});

await rec.item('PST-08', '対戦設定の変更が自動で保存される', async (it) => {
  const { team, page, ids } = await prepare(it, 'pst08', [member('甲'), member('乙'), member('丙')]);
  await clickMatchup(page, 'MM_FF');
  await waitUntil(async () => !(await matchupStates(page)).find((s) => s.kind === 'MM_FF').on, { timeout: 10000, description: '対戦種類のOFF' });
  await openMemberSetting(page, ids['甲']);
  await page.click(pairKindSelector(ids['甲'], 'MX'));
  await waitUntil(async () => (await page.locator(pairKindSelector(ids['甲'], 'MX')).getAttribute('aria-pressed')) === 'false', { timeout: 10000, description: '人ごとの設定の変更' });
  await waitSaved(page);
  it.check(true, '保存ボタンを押さずに、保存状態の表示が「保存しました」になる');
  await it.shot(page, '「保存しました」の表示');
  await waitDb(async () => (await db(`select matchups ->> 'MM_FF' as v from public.practice_settings where team_id = $1`, [team.teamId]))[0]?.v === 'false', '対戦種類が DB に反映');
  await waitDb(async () => !(await db(`select settings -> 'allowed_pair_kinds' as s from public.practice_members where team_id = $1 and name = $2`, [team.teamId, '甲']))[0].s.includes('MX'), '人ごとの設定が DB に反映');
  it.observe('補助確認: DB の対戦種類 MM_FF = false、甲の許可ペア種類にミックスなし');
  const check = async (target, label) => {
    const states = await matchupStates(target);
    it.check(states.find((s) => s.kind === 'MM_FF').on === false && states.filter((s) => !s.on).length === 1, `${label}: 対戦種類「男子ペアと女子ペア」だけがOFF`);
    await openMemberSetting(target, ids['甲']);
    it.check((await target.locator(pairKindSelector(ids['甲'], 'MX')).getAttribute('aria-pressed')) === 'false', `${label}: 甲の「ミックスペア」が禁止のまま`);
  };
  await reloadAdmin(page);
  await page.waitForSelector('#practice-tab-roster', { timeout: 20000 });
  await check(page, '再読み込み後');
  await it.shot(page, '再読み込み後の対戦設定');
  const other = await device('pc');
  it.watch(other.page);
  await enterPractice(other.page, team);
  await check(other.page, '別の端末');
  await it.shot(other.page, '別の端末の対戦設定');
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
