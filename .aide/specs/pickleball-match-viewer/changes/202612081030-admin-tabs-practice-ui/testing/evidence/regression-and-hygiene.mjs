// 動作確認試験書 test-regression-and-hygiene-test-plan.md（RGH-01〜10・RGH-A1〜A5）の証跡取得。
// 専用チーム: rgh（対戦設定・成績・公開ページ）、rg2（初期値）、rg7（組み合わせ・成績の計算）、rg8（コート数・名簿・ログイン）、rgm（交流戦。試合表つき）。
// RGH-A4 は最後に実行する（pgTAP は空の DB 前提のため、試験が作った開発者PINを外してから実行し、終わったら戻す）。
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRecorder, launchBrowser, newDevice, sleep, waitUntil } from './lib/harness.mjs';
import { createFreshTeam, readSeedFromEnv, setDevPin } from './lib/seed.mjs';
import { clearDbTestResidue, repoRoot, seedMatchEvent } from './lib/db.mjs';
import { expectCliPass, vitestBrowser, vitestUnit } from './lib/cli-checks.mjs';
import {
  MATCH_BOTTOM, PRACTICE_BOTTOM,
  addMember, bodyText, bottomLabels, courtCard, courtNames, dialogText, isParticipating, latestRoundSnapshot, login, loginAndSettle,
  logout, mainText, openAdmin, openBottom, openViewer, reloadAdmin, rosterCounts, seedRoster, selectedTopMode, setDrum, standingsRows, startRound, switchTop, toggleOf,
  viewerState, waitSaved, waitViewer,
} from './lib/admin-ui.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const seed = readSeedFromEnv();
const rec = createRecorder('test-regression-and-hygiene-test-plan');
const browser = await launchBrowser();
const contexts = [];
async function device(kind = 'phone') {
  const ctx = await newDevice(browser, kind);
  contexts.push(ctx);
  return { ctx, page: await ctx.newPage() };
}
async function enter(page, team, mode = 'practice') {
  await openAdmin(page);
  await loginAndSettle(page, team.teamId, team.operatorPin);
  if ((await selectedTopMode(page)) !== mode) {
    await switchTop(page, mode);
  }
}

const MALES = ['山田', '鈴木', '田中', '渡辺'];
const FEMALES = ['佐藤', '高橋', '伊藤', '中村'];
const ROSTER8 = [...MALES.map((n) => [n, '男', true]), ...FEMALES.map((n) => [n, '女', true])];
const GENDER_OF = Object.fromEntries([...MALES.map((n) => [n, 'M']), ...FEMALES.map((n) => [n, 'F'])]);
/** 設定パネルの中の、見出しの下の人ボタン。 */
const setBtn = (page, heading, name) =>
  page.locator('.practice-member-setting').locator(`xpath=.//h4[normalize-space()="${heading}"]/following-sibling::div[1]//button`).filter({ hasText: new RegExp(`^${name}$`) });
const pairKind = (names) => {
  const g = names.map((n) => GENDER_OF[n] ?? 'U').sort().join('');
  return g === 'MM' ? 'MM' : g === 'FF' ? 'FF' : 'MX';
};

const teamH = await createFreshTeam(seed.devPin, 'rgh');
const team2 = await createFreshTeam(seed.devPin, 'rg2');
const team7 = await createFreshTeam(seed.devPin, 'rg7');
const team8 = await createFreshTeam(seed.devPin, 'rg8');
const teamM = await createFreshTeam(seed.devPin, 'rgm');
await seedMatchEvent(teamM.teamId, '回帰確認大会');

try {
  const h = await device('phone');
  await enter(h.page, teamH);
  await seedRoster(h.page, [...ROSTER8, ['休眠', '未設定', false]]);
  await waitSaved(h.page);

  await rec.item('RGH-01', '「対戦設定」の画面に個人ごとの設定が表示されない', async (it) => {
    const p = h.page;
    it.watch(p);
    await openBottom(p, '名簿');
    await p.locator('button[aria-label="山田の対戦設定"]').click();
    await setBtn(p, 'この人とはペアにしない', '佐藤').click();
    await p.locator('button[aria-label="山田の対戦設定"]').click();
    await p.locator('button[aria-label="休眠の対戦設定"]').click();
    await setBtn(p, 'この人とは対戦させない', '山田').click();
    const memberPanel = await p.locator('.practice-member-setting').innerText();
    it.check(!memberPanel.includes('不参加の人の設定は残っています') && !memberPanel.includes('相手は不参加のため、この条件は今は使われません'), '準備: 個人ごとの設定をした。名簿の⚙のパネル（不参加の休眠）に「不参加の人の設定は残っています」などの注記がない');
    await p.locator('button[aria-label="休眠の対戦設定"]').click();
    await openBottom(p, '対戦設定');
    const text = await mainText(p);
    const headings = await p.locator('main h2, main h3, main h4').allTextContents();
    it.check(headings.join() === '対戦の種類', `見出しは「対戦の種類」だけ（${headings.join('・')}）`);
    it.check(text.includes('条件を満たせないときは、人ごとの設定より先に、ここを破ります。') && (await p.locator('.practice-switch').count()) === 6, '注記「条件を満たせないときは、人ごとの設定より先に、ここを破ります。」と6つのスイッチがある');
    it.check((await p.locator('main .name-button').count()) === 0 && !/ペアの種類|この人とは|不参加の人の設定は残っています|相手は不参加のため/.test(text), '人の名前のボタン列、「ペアの種類」「この人とは…」の項目、不参加の人の設定の注記がない');
    await it.shot(p, '対戦設定の画面');
  });

  await rec.item('RGH-02', '対戦の種類6つのスイッチがあり、初期はすべて許可', async (it) => {
    const d = await device('phone');
    it.watch(d.page);
    await enter(d.page, team2);
    await openBottom(d.page, '対戦設定');
    const texts = await d.page.locator('.practice-matchups .practice-switch').allTextContents();
    const expected = ['男子ペア同士', '女子ペア同士', 'ミックス同士', '男子ペアと女子ペア', '男子ペアとミックス', '女子ペアとミックス'].map((n) => `${n}: ○ 許可`);
    it.check(JSON.stringify(texts) === JSON.stringify(expected), `6つがすべて「○ 許可」: ${texts.join(' / ')}`);
    await it.shot(d.page, '初期の対戦設定');
  });

  await rec.item('RGH-03', '対戦種類を切り替えると自動で保存され、次に組むラウンドから反映される', async (it) => {
    const p = h.page;
    it.watch(p);
    await openBottom(p, '試合');
    await startRound(p);
    const before = await latestRoundSnapshot(p);
    await openBottom(p, '対戦設定');
    const sw = p.locator('#practice-switch-MM_FF');
    await sw.click();
    it.check((await sw.textContent()) === '男子ペアと女子ペア: × 禁止', '手順1: 「男子ペアと女子ペア: × 禁止」に変わる');
    const text = await bodyText(p);
    it.check(!text.includes('保存しました'), '保存ボタンは不要で、「保存しました」の表示は出ない');
    await waitSaved(p);
    await reloadAdmin(p);
    await openBottom(p, '対戦設定');
    it.check((await p.locator('#practice-switch-MM_FF').textContent()) === '男子ペアと女子ペア: × 禁止', '手順2: 再読み込みのあとも「× 禁止」のまま');
    await openBottom(p, '試合');
    it.check(JSON.stringify(before) === JSON.stringify(await latestRoundSnapshot(p)), '手順3: 作成済みのラウンドは変わらない');
    let violations = 0;
    for (let i = 0; i < 4; i += 1) {
      await startRound(p);
      for (const court of await latestRoundSnapshot(p)) {
        const kinds = [pairKind(court.names.left), pairKind(court.names.right)].sort().join();
        if (kinds === 'FF,MM') {
          violations += 1;
        }
      }
    }
    it.check(violations === 0, `手順4: 新しいラウンド4回ぶんに、男子ペア対女子ペアの試合が含まれない（違反 ${violations} 件）`);
    await it.shot(p, '新しいラウンド');
  });

  await rec.item('RGH-04', '成績の画面に「練習の記録をすべて消す」がなく、記録を一度に消す操作もない', async (it) => {
    const p = h.page;
    it.watch(p);
    await openBottom(p, '試合');
    await setDrum(courtCard(p, 1), 'A', 11);
    await waitSaved(p);
    await openBottom(p, '成績');
    const rows = await standingsRows(p);
    it.check(rows.length > 0, `準備: 成績に結果が入っている（${rows.length}人）`);
    const text = await mainText(p);
    it.check(text.includes('人ごとの成績') && text.includes('結果が入っている試合だけを数えています。並びは勝数・得失点差・名前の順です。'), '成績の画面は「人ごとの成績」の表と注記だけ');
    const danger = /練習の記録をすべて消す|すべて消す|全部消す|全消去|記録を消す/;
    it.check(!danger.test(text) && (await p.locator('main button').count()) === 0 && (await dialogText(p)) === null, '成績の画面に「練習の記録をすべて消す」ボタンも確認ダイアログもない（本文の中のボタン 0 個）');
    await it.shot(p, '成績の画面');
    for (const label of ['試合', '名簿', '対戦設定']) {
      await openBottom(p, label);
      it.check(!danger.test(await bodyText(p)), `「${label}」に練習の記録を一度に全部消す操作がない`);
    }
    await switchTop(p, 'match');
    it.check(!danger.test(await bodyText(p)), 'ヘッダーと交流戦タブにも練習の記録を一度に全部消す操作がない');
    await switchTop(p, 'practice');
    await sleep(1500);
  });

  await rec.item('RGH-05', '交流戦の画面の保存完了の表示は変わらない', async (it) => {
    const d = await device('phone');
    it.watch(d.page);
    await enter(d.page, teamM, 'match');
    await openBottom(d.page, '設定');
    const original = await d.page.inputValue('#field-eventName');
    const saved = () => d.page.locator('.sticky-actions p.ok').innerText();
    await d.page.fill('#field-eventName', `${original}改`);
    await d.page.click('form[data-form=settings] button.save-button');
    await waitUntil(async () => (await saved()).includes('保存しました'), { timeout: 15000, interval: 200, description: '保存しましたの表示' });
    it.check(true, `手順2: 保存後に「${(await saved()).trim()}」が出る`);
    await it.shot(d.page, 'イベント名を変えて保存した直後');
    await sleep(2500);
    await d.page.fill('#field-eventName', original);
    await d.page.click('form[data-form=settings] button.save-button');
    await waitUntil(async () => (await saved()).includes('保存しました'), { timeout: 15000, interval: 200, description: '元に戻して保存しましたの表示' });
    it.check((await d.page.inputValue('#field-eventName')) === original, '手順3: 元の名前に戻して保存しても「保存しました」が出る');
  });

  await rec.item('RGH-06', '公開ページの表示（交流戦・練習）は変わらない', async (it) => {
    const p = h.page;
    const v = await device('pc');
    it.watch(v.page);
    await switchTop(p, 'practice');
    await openViewer(v.page, teamH.teamId);
    await waitViewer(v.page, 'practice');
    await v.page.click('#open-picker');
    await v.page.locator('button.name-button[data-name="山田"]').click();
    await sleep(500);
    const today = await v.page.evaluate(() => ({
      round: document.querySelector('.practice-round-title')?.textContent ?? '',
      heads: [...document.querySelectorAll('table.practice-round-table thead th')].map((t) => t.textContent),
      courts: document.querySelectorAll('table.practice-round-table tbody tr').length,
    }));
    it.check(/^ラウンド \d+$/.test(today.round) && today.heads.join() === 'コート,ペア1,結果,ペア2' && today.courts >= 1, `手順1: 「今日の試合」にラウンド番号（${today.round}）とコート表（${today.courts}コート）が出る`);
    await it.shot(v.page, '公開ページ・今日の試合');
    await v.page.click('#practice-show-total');
    await v.page.locator('table.practice-standings, .practice-empty').first().waitFor({ timeout: 10000 });
    if ((await v.page.locator('table.practice-standings').count()) === 0) {
      throw new Error(`期待と不一致: 通算成績に表がない（結果なしの表示: 「${((await v.page.locator('.practice-empty').textContent()) ?? '').trim()}」）。結果が入っていない（RGH-04 の点数入力が反映されていない）可能性`);
    }
    const total = await v.page.evaluate(() => [...document.querySelectorAll('table.practice-standings thead th')].map((t) => t.textContent));
    it.check(total.join() === '順位,名前,勝,敗,分,得点,失点,得失点差', `手順1: 「通算成績」の表の見出し（${total.join('・')}）`);
    await it.shot(v.page, '公開ページ・通算成績');
    const m = await device('pc');
    it.watch(m.page);
    await openViewer(m.page, teamM.teamId);
    await waitViewer(m.page, 'match');
    await m.page.click('#open-picker');
    await m.page.locator('button.name-button[data-name="山田"]').click();
    await sleep(500);
    const text = await bodyText(m.page);
    it.check(text.includes('次の試合') || text.includes('休憩') || text.includes('現在ラウンド'), '手順2: 交流戦の「次の試合」「現在ラウンド」の表示が出る');
    it.check((await m.page.locator('header.viewer-header .now-banner').count()) === 1 && (await m.page.locator('nav.practice-toggles').count()) === 0, '交流戦の画面に現在ラウンドのバナーがあり、練習の表示は出ない');
    await it.shot(m.page, '公開ページ・交流戦');
    it.scope('「変更前と同じ」かどうかは、表示部品と見出しの構成（変更前の仕様どおり）で確認した。変更前の画面との画像比較は実施していない');
  });

  await rec.item('RGH-07', '組み合わせの作り方と成績の計算・並び順は変わらない', async (it) => {
    const d = await device('phone');
    const p = d.page;
    it.watch(p);
    await enter(p, team7);
    await seedRoster(p, [...ROSTER8, ['途中', '男', false]]);
    await openBottom(p, '試合');
    await startRound(p);
    const first = await latestRoundSnapshot(p);
    await p.click('#practice-redo');
    await sleep(800);
    const redone = await latestRoundSnapshot(p);
    it.check(first.length === 2 && redone.length === 2 && (await p.locator('.practice-round.latest #practice-redo').count()) === 1, '手順1・2: ラウンドが作られ、最新ラウンドの「作り直し」で組み直せる（コート 2）');
    await p.click('#practice-swap-start');
    const hint1 = await mainText(p);
    const names = p.locator('.practice-round.latest .practice-pair .name-button');
    const a = (await names.nth(0).textContent()) ?? '';
    const bName = (await names.nth(4).textContent()) ?? '';
    await names.nth(0).click();
    const hint2 = await mainText(p);
    await names.nth(4).click();
    await sleep(500);
    const after = await latestRoundSnapshot(p);
    const flat = after.flatMap((c) => [...c.names.left, ...c.names.right]);
    it.check(hint1.includes('入れ替える1人目を選んでください') && hint2.includes('2人目を選んでください') && flat[0] === bName && flat.includes(a), `手順3: 「入れ替える1人目を選んでください」→「2人目を選んでください」に従って2人（${a}・${bName}）を入れ替えられる`);
    await p.click('#practice-swap-start');
    await p.click('#practice-swap-cancel');
    it.check((await p.locator('#practice-swap-start').count()) === 1, '「入れ替え」を押してから「取消」を押すと元に戻る');
    await startRound(p);
    it.check((await p.locator('.practice-round.past #practice-redo').count()) === 0 && (await p.locator('.practice-round.past #practice-swap-start').count()) === 0, '作り直し・入れ替えは最新ラウンドにだけ出る');
    await openBottom(p, '名簿');
    await toggleOf(p, '渡辺').click();
    await toggleOf(p, '途中').click();
    await openBottom(p, '試合');
    await startRound(p);
    const joined = (await latestRoundSnapshot(p)).flatMap((c) => [...c.names.left, ...c.names.right]);
    it.check(joined.includes('途中') && !joined.includes('渡辺'), `手順4: 途中参加の人（途中）が次のラウンドから組み合わせに入る（参加の人: ${joined.join('・')}）`);
    const c1 = courtCard(p, 1);
    const c2 = courtCard(p, 2);
    await setDrum(c1, 'A', 11);
    await setDrum(c1, 'B', 9);
    await setDrum(c2, 'A', 5);
    await setDrum(c2, 'B', 11);
    const n1 = await courtNames(c1);
    const n2 = await courtNames(c2);
    await waitSaved(p);
    await openBottom(p, '成績');
    const rows = await standingsRows(p);
    const rowOf = (name) => rows.find((r) => r[1] === name);
    const expectRow = (name, w, l, pf, pa, diff) => {
      const r = rowOf(name);
      return r !== undefined && r[2] === String(w) && r[3] === String(l) && r[4] === '0' && r[5] === String(pf) && r[6] === String(pa) && r[7] === diff;
    };
    const allOk =
      n1.left.every((n) => expectRow(n, 1, 0, 11, 9, '+2')) &&
      n1.right.every((n) => expectRow(n, 0, 1, 9, 11, '−2')) &&
      n2.left.every((n) => expectRow(n, 0, 1, 5, 11, '−6')) &&
      n2.right.every((n) => expectRow(n, 1, 0, 11, 5, '+6'));
    it.check(allOk, `手順5: 11対9の勝者は「勝1・得点11・失点9・得失点差+2」など、勝敗・得点・失点・得失点差が計算どおり（${JSON.stringify(rows)}）`);
    const diffs = rows.map((r) => Number(r[7].replace('−', '-').replace('+', '')));
    const wins = rows.map((r) => Number(r[2]));
    // 製品の並びは名前のコードポイント順（読み順ではない。AC-097）。localeCompare('ja') だと「中村」「伊藤」が逆になる。
    const byCodePoint = (a, b) => {
      const l = Array.from(a);
      const r2 = Array.from(b);
      for (let k = 0; k < Math.min(l.length, r2.length); k += 1) {
        const d = l[k].codePointAt(0) - r2[k].codePointAt(0);
        if (d !== 0) {
          return d;
        }
      }
      return l.length - r2.length;
    };
    const sorted = rows.every((r, i) => i === 0 || wins[i - 1] > wins[i] || (wins[i - 1] === wins[i] && (diffs[i - 1] > diffs[i] || (diffs[i - 1] === diffs[i] && byCodePoint(rows[i - 1][1], r[1]) <= 0))));
    it.check(sorted, '並びは「勝数・得失点差・名前」の順');
    await it.shot(p, '成績の表');
  });

  await rec.item('RGH-08', 'コート数・日付ごとのラウンド番号・名簿の追加・ログイン・ログアウトは変わらない', async (it) => {
    const d = await device('phone');
    const p = d.page;
    it.watch(p);
    await enter(p, team8);
    await seedRoster(p, ROSTER8);
    await openBottom(p, '試合');
    await p.fill('#practice-court-count', '2');
    await p.click('#practice-round-start');
    await p.locator('.practice-round').first().waitFor({ timeout: 10000 });
    await p.click('#practice-round-start');
    await waitUntil(async () => (await p.locator('.practice-round').count()) === 2, { timeout: 10000, description: '2ラウンド' });
    const titles = await p.locator('.practice-round .card-title, .practice-round summary').allTextContents();
    const courts = await p.locator('.practice-round.latest .court-card').count();
    it.check(courts === 2 && titles.join() === 'ラウンド 2,ラウンド 1', `手順1: コート数 2 でラウンドが組まれ、ラウンド番号が「ラウンド 1」→「ラウンド 2」と順に増える（${titles.join('・')}）`);
    await it.shot(p, '2ラウンド');
    await openBottom(p, '名簿');
    await addMember(p, '己', '女');
    it.check((await p.locator('.practice-member', { hasText: '己' }).locator('.badge').textContent()) === '女', '手順2: 「己」が名簿に追加され、性別表示が「女」になる');
    await waitSaved(p);
    // 直前の再描画で入力欄が差し替わると、ファイルが古い欄に入って取り込まれない。結果の表示が出るまで選び直す（最大3回）。
    for (let attempt = 0; attempt < 3 && (await p.locator('.practice-import .notice').count()) === 0; attempt += 1) {
      await p.setInputFiles('#practice-csv-file', join(here, 'data', 'practice-roster-2col.csv'));
      await p.locator('.practice-import .notice').waitFor({ timeout: 5000 }).catch(() => undefined);
    }
    await p.locator('.practice-import .notice').waitFor({ timeout: 5000 });
    const summary = (await p.locator('.practice-import .notice').textContent()) ?? '';
    const counts = await rosterCounts(p);
    it.check(/追加 \d+ 件・飛ばした \d+ 件/.test(summary) && !(await isParticipating(p, '山田太郎')), `手順3: 「${summary.trim()}」と出て、取り込んだ人が不参加で名簿に入る（${counts.text}）`);
    await it.shot(p, 'CSV 取込後の名簿');
    await waitSaved(p);
    await logout(p);
    it.check((await p.getByRole('heading', { name: '運営ログイン' }).count()) === 1, '手順4: ログアウトでログイン画面（「運営ログイン」）に戻る');
    const outcome = await login(p, team8.teamId, team8.operatorPin);
    it.check(outcome.ok, 'チームIDと運営PINで再ログインできる');
    await it.shot(p, '再ログイン後');
  });

  await rec.item('RGH-09', '交流戦の各画面の機能・結果が変わらない', async (it) => {
    const d = await device('phone');
    const p = d.page;
    it.watch(p);
    await enter(p, teamM, 'match');
    it.check((await bottomLabels(p)).join() === MATCH_BOTTOM.join(), '交流戦の下部タブ: 進行・編集・取込・設定・共有');
    await openBottom(p, '進行');
    const progress = await mainText(p);
    it.check(progress.includes('現在ラウンド') && progress.includes('山田'), '進行: 現在ラウンドの表示とコート表（組み合わせの名前）が出る');
    await it.shot(p, '進行');
    await openBottom(p, '編集');
    const edit = await mainText(p);
    it.check(edit.includes('VS') && edit.includes('山田'), '編集: ラウンドの切り替えと編集の画面（VS・名前）が出る');
    await it.shot(p, '編集');
    await openBottom(p, '取込');
    it.check((await mainText(p)).includes('試合表のファイル（CSV・xlsx）'), '取込: ファイル選択の画面が出る');
    await openBottom(p, '設定');
    it.check((await p.locator('#field-eventName').count()) === 1 && (await p.locator('form[data-form=settings] button.save-button').count()) === 1, '設定: イベント名などの入力と保存ボタンが出る');
    await openBottom(p, '共有');
    await sleep(800);
    const share = await mainText(p);
    it.check(share.includes('参加者へ案内する') && (await p.locator('input[readonly], .url-row input').count()) >= 1 && (await p.locator('canvas').count()) === 1, '共有: 公開ページのURLとQRコード（canvas）が出る');
    await it.shot(p, '共有');
    await p.click('a.event-button');
    await p.getByRole('heading', { name: 'イベント管理' }).waitFor({ timeout: 10000 });
    it.check((await bodyText(p)).includes('回帰確認大会') && (await p.locator('button[data-action=new-event]').count()) === 1, 'イベント名ボタンからイベント管理が開き、イベントの一覧と「新規イベント作成」が出る');
    await it.shot(p, 'イベント管理');
    const v = await device('pc');
    await openViewer(v.page, teamM.teamId);
    await waitViewer(v.page, 'match');
    it.check((await viewerState(v.page)) === 'match', '公開ページの表示も変わらない（交流戦）');
  });

  await rec.item('RGH-10', '運営ページの全画面が白背景で、文字と部品が見やすい', async (it) => {
    const d = await device('phone');
    const p = d.page;
    it.watch(p);
    await openAdmin(p);
    const white = 'rgb(255, 255, 255)';
    const check = async (where) => {
      const info = await p.evaluate(() => {
        const bg = (el) => getComputedStyle(el).backgroundColor;
        const lin = (v) => {
          const c = v / 255;
          return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        };
        const lumOf = (css) => {
          const c = /rgba?\((\d+), (\d+), (\d+)/.exec(css);
          return 0.2126 * lin(+c[1]) + 0.7152 * lin(+c[2]) + 0.0722 * lin(+c[3]);
        };
        // 祖先を辿って、最初に塗られている背景（透明でない）の色を返す。なければ白（body の白）。
        const paintedBg = (el) => {
          for (let a = el; a !== null; a = a.parentElement) {
            if (bg(a) !== 'rgba(0, 0, 0, 0)') {
              return bg(a);
            }
          }
          return 'rgb(255, 255, 255)';
        };
        let min = 21;
        for (const el of document.querySelectorAll('main *, header *, nav *')) {
          const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim() !== '');
          const r = el.getBoundingClientRect();
          if (!own || r.width === 0) {
            continue;
          }
          // 選択中のタブ・主ボタンの中の文字（<b> など）は、塗られた祖先の背景（アクセント色）に対して測る。
          const a = lumOf(getComputedStyle(el).color);
          const b = lumOf(paintedBg(el));
          min = Math.min(min, (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05));
        }
        return { body: bg(document.body), html: bg(document.documentElement), min: Math.round(min * 10) / 10 };
      });
      // html は背景なし（透明）でよい。キャンバスの背景は body の白が使われるため、body が白で html が白または透明なら白背景とみなす。
      it.check(info.body === white && (info.html === white || info.html === 'rgba(0, 0, 0, 0)') && info.min >= 4.5, `${where}: 背景が白（body ${info.body}）で、背景なしの文字の最小コントラスト比 ${info.min}:1`);
    };
    await check('ログイン画面');
    await it.shot(p, 'ログイン画面');
    await loginAndSettle(p, teamH.teamId, teamH.operatorPin);
    await switchTop(p, 'practice');
    for (const label of PRACTICE_BOTTOM) {
      await openBottom(p, label);
      await check(`練習・${label}`);
    }
    await it.shot(p, '練習の成績');
    await logout(p);
    await loginAndSettle(p, teamM.teamId, teamM.operatorPin);
    await switchTop(p, 'match');
    for (const label of MATCH_BOTTOM) {
      await openBottom(p, label);
      await check(`交流戦・${label}`);
    }
    await p.click('a.event-button');
    await p.getByRole('heading', { name: 'イベント管理' }).waitFor({ timeout: 10000 });
    await check('イベント管理');
    await it.shot(p, 'イベント管理');
    it.scope('明るい屋外での見え方（実機）は確認していない。コントラスト比は、各文字の色と、祖先をたどって最初に塗られている背景色（なければ白）で計算した値');
  });

  rec.skip('RGH-A1', '【自動検査】混入検査の「リポジトリのファイル（追跡＋未追跡）」が OK、「git の全履歴」の検出1件は既知として残る', '本番の運営PINの実値（環境変数 ADMIN_PIN_VALUE / DEV_PIN_VALUE）を持つ開発者が、開発者の PC で実行する検査のため（CI の使い捨て DB の乱数 PIN では本番の混入を検査できない）。実値は記録しない');

  await rec.item('RGH-A2', '【自動検査】差し替えた試験用ダミーの公開キーは数字の連番を含まず、ダミーと分かる値である', async (it) => {
    const source = readFileSync(join(repoRoot(), 'tests', 'infrastructure', 'supabase', 'supabase-client-factory.test.ts'), 'utf8');
    const match = /const\s+PUBLISHABLE_KEY\s*=\s*'(sb_publishable_[^']*)'/.exec(source);
    it.check(match !== null, 'ダミーの公開キーの定数（sb_publishable_ で始まる PUBLISHABLE_KEY）がある');
    const value = match[1];
    const digits = value.match(/\d+/g) ?? [];
    const sequential = /012|123|234|345|456|567|678|789|890|987|876|765|654|543|432|321|210/.test(value);
    it.check(!sequential && digits.every((d) => d.length < 3), `数字の連番を含まない（数字の塊の数: ${digits.length}）。値そのものは記録しない`);
    it.check(/dummy|fake|test|example/i.test(value) && value.length > 'sb_publishable_'.length + 4, 'ダミーと分かる語（dummy / test など）を含む文字列である');
  });

  await rec.item('RGH-A3', '【自動検査】差し替えた試験（supabase-client-factory.test.ts）が引き続き成功する', async (it) => {
    await expectCliPass(it, 'npm test -- supabase-client-factory.test', 'npm', vitestUnit('supabase-client-factory.test'), { timeoutMs: 600000 });
  });

  await rec.item('RGH-A5', '【自動検査】運営ページ各画面の白背景とコントラスト比', async (it) => {
    await expectCliPass(it, 'npm test -- contrast', 'npm', vitestUnit('contrast'), { timeoutMs: 600000 });
    await expectCliPass(it, 'npm run test:browser -- all-screens-theme', 'npm', vitestBrowser('all-screens-theme'), { timeoutMs: 900000 });
  });

  await rec.item('RGH-A4', '【自動検査】1万試合に達したときの古い順の自動削除と、名簿・設定の保持（DB 試験・統合試験）', async (it) => {
    it.scope('1万試合の状態は pgTAP（13_practice_v2.test.sql）と統合試験が試験データで作る。手操作では作らない');
    const integration = await expectCliPass(it, 'npm run test:integration', 'npm', ['run', 'test:integration'], { timeoutMs: 1200000 }).catch((error) => {
      it.observe(`統合試験: ${error.message}`);
      return null;
    });
    // pgTAP は空の DB 前提（開発者PIN未設定・kpc-yokohama の運営PIN未設定）。統合試験と動作確認試験が DB に残した開発者PIN等を外してから実行する。
    await clearDbTestResidue();
    let dbError = null;
    try {
      await expectCliPass(it, 'npm run test:db', 'npm', ['run', 'test:db'], { timeoutMs: 900000 });
    } catch (error) {
      dbError = error;
    } finally {
      await setDevPin(seed.devPin).catch(() => undefined);
    }
    if (dbError !== null) {
      throw dbError;
    }
    if (integration === null) {
      throw new Error('期待と不一致: npm run test:integration が成功しなかった');
    }
  });
} finally {
  rec.finish();
  for (const ctx of contexts) {
    await ctx.close().catch(() => undefined);
  }
  await browser.close();
}
