// 動作確認試験書 test-practice-play-v2-test-plan.md（PPL-01〜11・PPL-A1）の証跡取得。専用チーム2つ（練習タブ・名簿8人。PPL-08 は成績が空の別チーム）を使う。
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createRecorder, launchBrowser, newDevice, sleep, waitUntil } from './lib/harness.mjs';
import { createFreshTeam, readSeedFromEnv, resetOperatorPin, randomPin } from './lib/seed.mjs';
import { repoRoot } from './lib/db.mjs';
import { expectCliPass, vitestBrowser } from './lib/cli-checks.mjs';
import {
  bodyText, courtCard, courtNames, drum, drumValue, hasHorizontalScroll, loginAndSettle, loginMessage, mainText, openAdmin, openBottom, reloadAdmin, seedRoster,
  setDrum, standingsRows, startRound, switchTop, toggleOf, waitSaved, isLoginScreen, settle, TOKEN_REJECTED_MESSAGE, PRACTICE_BOTTOM,
} from './lib/admin-ui.mjs';

const seed = readSeedFromEnv();
const rec = createRecorder('test-practice-play-v2-test-plan');
const browser = await launchBrowser();
const LONG = 'あいうえおかきくけこさしすせそたちつてと';
const ROSTER = [['山田', '男'], ['佐藤', '女'], ['鈴木', '男'], ['高橋', '女'], ['田中', '男'], ['伊藤', '女'], ['渡辺', '男'], [LONG, '女']].map(([n, g]) => [n, g, true]);
const ROSTER2 = [['子', '男'], ['丑', '女'], ['寅', '男'], ['卯', '女'], ['辰', '男'], ['巳', '女'], ['午', '男'], ['未', '女']].map(([n, g]) => [n, g, true]);
const team = await createFreshTeam(seed.devPin, 'ppl');
const team2 = await createFreshTeam(seed.devPin, 'pp2');
const ctx = await newDevice(browser, 'phone');
const page = await ctx.newPage();
const ctx2 = await newDevice(browser, 'phone');
const page2 = await ctx2.newPage();

/** 全画面に出ない文字の確認（練習の4画面を巡る）。 */
async function textsOfPracticeScreens() {
  const texts = [];
  for (const label of PRACTICE_BOTTOM) {
    await openBottom(page, label);
    texts.push(await bodyText(page));
  }
  return texts;
}
/** 保存完了の文字が一定時間（既定 2 秒）まったく出ないことを確かめる。 */
async function noSavedText(it, where, ms = 2000) {
  const limit = Date.now() + ms;
  while (Date.now() < limit) {
    const text = await bodyText(page);
    if (text.includes('保存しました')) {
      throw new Error(`期待と不一致: ${where}で「保存しました」が表示された`);
    }
    await sleep(200);
  }
  it.check(true, `${where}: 「保存しました」は出ない`);
}
/** コメント（ブロック・行・HTML の各コメント）を除く。画面に出る文言だけを検査するため（内部名・説明コメントは対象外）。 */
function stripComments(text) {
  return text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
}
function scanSource(dir, needles) {
  const found = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      found.push(...scanSource(path, needles));
    } else if (/\.(ts|css|html)$/.test(name)) {
      const text = stripComments(readFileSync(path, 'utf8'));
      for (const needle of needles) {
        if (text.includes(needle)) {
          found.push(`${path}:${needle}`);
        }
      }
    }
  }
  return found;
}

try {
  await openAdmin(page);
  await loginAndSettle(page, team.teamId, team.operatorPin);
  await switchTop(page, 'practice');
  await seedRoster(page, ROSTER);
  await waitSaved(page);
  await openBottom(page, '試合');
  await startRound(page);
  await sleep(1000);

  await rec.item('PPL-01', '結果入力が「左のペア｜ドラムロール｜vs｜ドラムロール｜右のペア」の1行に並ぶ', async (it) => {
    it.watch(page);
    for (const court of [1, 2]) {
      const card = courtCard(page, court);
      const row = await card.locator('.practice-score-row').evaluate((el) => ({
        order: [...el.children].map((c) => (c.classList.contains('practice-side') ? `side-${c.dataset.side}` : c.classList.contains('drum-roll') ? `drum-${c.dataset.side}` : c.classList.contains('practice-vs') ? 'vs' : c.className)),
        centers: [...el.children].map((c) => Math.round(c.getBoundingClientRect().top + c.getBoundingClientRect().height / 2)),
        names: [...el.querySelectorAll('.practice-side')].map((s) => s.querySelectorAll('.practice-name').length),
      }));
      it.check(JSON.stringify(row.order) === JSON.stringify(['side-A', 'drum-A', 'vs', 'drum-B', 'side-B']), `コート${court}: 左から 左のペア名・ドラムロール・vs・ドラムロール・右のペア名 の順（${row.order.join(' | ')}）`);
      it.check(Math.max(...row.centers) - Math.min(...row.centers) < 40 && row.names.every((n) => n === 2), `コート${court}: 5つの部品が1行（縦に積まれていない）で、各ペアの名前は2人（上下2行）`);
      it.check((await card.locator('.court-badge').count()) === 1, `コート${court}: 左端にコート番号のバッジがある`);
    }
    await it.shot(page, '試合の画面（コートのカード2つ）');
  });

  await rec.item('PPL-02', 'ドラムロールと「vs」は中央に固定され、名前の長さで位置が変わらない', async (it) => {
    it.watch(page);
    const metrics = (court) =>
      courtCard(page, court).evaluate((card) => {
        const base = card.getBoundingClientRect();
        const pick = (el) => {
          const r = el.getBoundingClientRect();
          return { left: Math.round(r.left - base.left), width: Math.round(r.width), height: Math.round(r.height) };
        };
        return { a: pick(card.querySelector('.drum-roll[data-side=A]')), b: pick(card.querySelector('.drum-roll[data-side=B]')), vs: pick(card.querySelector('.practice-vs')), card: Math.round(base.width) };
      });
    const names = { 1: await courtNames(courtCard(page, 1)), 2: await courtNames(courtCard(page, 2)) };
    const longCourt = [1, 2].find((c) => [...names[c].left, ...names[c].right].includes(LONG));
    const shortCourt = longCourt === 1 ? 2 : 1;
    const m1 = await metrics(longCourt);
    const m2 = await metrics(shortCourt);
    it.observe(`長い名前のコート${longCourt}: ${JSON.stringify(m1)} / 短い名前のコート${shortCourt}: ${JSON.stringify(m2)}`);
    const same = (x, y) => Math.abs(x.left - y.left) <= 1 && Math.abs(x.width - y.width) <= 1;
    it.check(same(m1.a, m2.a) && same(m1.b, m2.b) && same(m1.vs, m2.vs), '2つのドラムロールと「vs」の左右の位置・幅が、長い名前のカードと短い名前のカードでそろっている');
    const centerOffset = Math.abs((m1.a.left + (m1.b.left + m1.b.width)) / 2 - m1.card / 2);
    it.check(centerOffset <= 6, `ドラムロール2つと「vs」はカードの中央に並ぶ（中心のずれ ${centerOffset.toFixed(1)}px）`);
    await it.shot(page, '長い名前を含むカードと短い名前のカード');
  });

  await rec.item('PPL-03', '幅 360px では5つの部品が1行に並び、幅 320px でも横スクロールがない', async (it) => {
    it.watch(page);
    const drumHeight = () => drum(courtCard(page, 1), 'A').locator('.drum-roll__window').evaluate((el) => ({ h: Math.round(el.getBoundingClientRect().height), items: el.querySelectorAll('.drum-roll__item').length, itemH: Math.round(el.querySelector('.drum-roll__item').getBoundingClientRect().height) }));
    const base = await drumHeight();
    await page.setViewportSize({ width: 360, height: 760 });
    await sleep(400);
    const oneLine = await courtCard(page, 1).locator('.practice-score-row').evaluate((el) => {
      const tops = [...el.children].map((c) => c.getBoundingClientRect().top + c.getBoundingClientRect().height / 2);
      return Math.max(...tops) - Math.min(...tops);
    });
    it.check(oneLine < 60 && !(await hasHorizontalScroll(page)), `幅360px: 5つの部品が縦に積まれず1行に並び（中心の高さの差 ${Math.round(oneLine)}px）、横スクロールがない`);
    const at360 = await drumHeight();
    it.check(JSON.stringify(base) === JSON.stringify(at360) && at360.h === at360.itemH * 3, `ドラムロールの高さ・数字の見え方は変わらない（窓の高さ ${at360.h}px = 数字1つ ${at360.itemH}px × 3）`);
    await it.shot(page, '幅360px');
    await page.setViewportSize({ width: 320, height: 700 });
    await sleep(400);
    it.check(!(await hasHorizontalScroll(page)), '幅320px: 横スクロールが出ない');
    await it.shot(page, '幅320px');
    await page.setViewportSize({ width: 390, height: 844 });
  });

  await rec.item('PPL-04', '長い名前は全文が表示され、「…」で省略されない', async (it) => {
    it.watch(page);
    await page.setViewportSize({ width: 360, height: 760 });
    await sleep(400);
    const found = page.locator('.practice-round.latest .practice-name', { hasText: LONG }).first();
    const info = await found.evaluate((el) => {
      const s = getComputedStyle(el);
      const lines = Math.round(el.getBoundingClientRect().height / parseFloat(s.lineHeight === 'normal' ? `${parseFloat(s.fontSize) * 1.4}` : s.lineHeight));
      return { text: el.textContent, ellipsis: s.textOverflow === 'ellipsis', clipped: el.scrollWidth > el.clientWidth + 1, lines };
    });
    it.check(info.text === LONG && !info.ellipsis && !info.clipped, `名前が全文（${info.text.length}文字）読め、省略記号（text-overflow: ellipsis）も切れもない`);
    it.observe(`長い名前の行数: 約${info.lines}行（要件の「2行まで」は名前を省略しないことを優先する既知の懸念 D-C1 のため、行数では判定しない）`);
    const drumSize = await drum(courtCard(page, 1), 'A').evaluate((el) => Math.round(el.getBoundingClientRect().width));
    it.check(drumSize >= 56, `ドラムロールの幅は変わらない（${drumSize}px）`);
    await it.shot(page, '幅360pxの長い名前');
    await page.setViewportSize({ width: 390, height: 844 });
  });

  await rec.item('PPL-05', '画面に表示される文字は「vs」とペアの名前（とコート番号）だけで、点数の説明の文字がない', async (it) => {
    it.watch(page);
    const allowed = new Set([...ROSTER.map((r) => r[0]), 'vs']);
    for (const court of [1, 2]) {
      const lines = (await courtCard(page, court).innerText()).split(/\n+/).map((l) => l.trim()).filter((l) => l !== '');
      const odd = lines.filter((l) => !allowed.has(l) && !/^\d+$/.test(l));
      it.check(odd.length === 0, `コート${court}のカードの見える文字は、コート番号・ペアの名前・vs・数字だけ（余分: ${odd.join('・') || 'なし'}）`);
    }
    const text = await mainText(page);
    it.check(!/（点数）|点数|得点/.test(await courtCard(page, 1).innerText()) && /ラウンド/.test(text), '「（点数）」「点数」「得点」などの説明の文字がない');
    await it.shot(page, 'コートのカードの見える文字');
  });

  await rec.item('PPL-06', 'ドラムロールの操作（スワイプ・キー・0〜30・確定・保存）は従来どおり', async (it) => {
    it.watch(page);
    const card = courtCard(page, 1);
    const left = drum(card, 'A');
    await left.hover();
    for (let i = 0; i < 11; i += 1) {
      await page.mouse.wheel(0, 100);
      await sleep(30);
    }
    await sleep(800);
    it.check((await drumValue(card, 'A')) === 11, 'ホイールで左のドラムロールを 11 にして止めると 11 で確定する');
    await setDrum(card, 'B', 9);
    it.check((await drumValue(card, 'B')) === 9, '右のドラムロールを ↑↓キー（ArrowUp/ArrowDown）で 9 にできる');
    const itemH = await card.locator('.drum-roll__item').first().evaluate((el) => el.getBoundingClientRect().height);
    const box = await left.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 - itemH * 2, { steps: 8 });
    await page.mouse.up();
    await sleep(900);
    it.check((await drumValue(card, 'A')) > 11, `ドラッグ（スワイプ）で数字が動く（上へ数字2つぶん以上: 11 → ${await drumValue(card, 'A')}。勢いで少し進むことがある）`);
    await setDrum(card, 'A', 11);
    await left.focus();
    // 確定は DRUM_COMMIT_DELAY_MS（400ms）遅れる。固定待ちではなく、期待値になるまで待つ（時間切れなら観察値で判定する）。
    const reachValue = async (key, expected) => {
      await page.keyboard.press(key);
      await waitUntil(async () => (await drumValue(card, 'A')) === expected, { timeout: 5000, interval: 100, description: `${key} で ${expected} になる` }).catch(() => undefined);
      return drumValue(card, 'A');
    };
    const max = await reachValue('End', 30);
    const min = await reachValue('Home', 0);
    it.check(max === 30 && min === 0 && (await left.getAttribute('aria-valuemin')) === '0' && (await left.getAttribute('aria-valuemax')) === '30', `数字は 0 から 30 まで（End で ${max}、Home で ${min}）。それを超えては動かない`);
    await page.keyboard.press('ArrowUp');
    await left.focus();
    await setDrum(card, 'A', 11);
    await waitSaved(page);
    await reloadAdmin(page);
    await openBottom(page, '試合');
    const reloaded = courtCard(page, 1);
    it.check((await drumValue(reloaded, 'A')) === 11 && (await drumValue(reloaded, 'B')) === 9, `再読み込み後も 左 ${await drumValue(reloaded, 'A')}・右 ${await drumValue(reloaded, 'B')} が残っている（保存ボタンなしで保存済み）`);
    await it.shot(page, '再読み込み後（左11・右9）');
  });

  await rec.item('PPL-07', '「結果あり」「結果なし」の表示と「結果を消す」ボタンがない', async (it) => {
    it.watch(page);
    await openBottom(page, '試合');
    for (const court of [1, 2]) {
      const text = await courtCard(page, court).innerText();
      it.check(!/結果あり|結果なし|引き分け/.test(text), `コート${court}（${court === 1 ? '点数あり' : '未入力'}）のカードに「結果あり」「結果なし」の表示がない`);
    }
    const texts = await textsOfPracticeScreens();
    it.check(texts.every((t) => !/結果を消す|結果あり|結果なし/.test(t)), '練習の4画面のどこにも「結果を消す」「結果あり」「結果なし」の文字がない');
    await openBottom(page, '試合');
    const controls = await page.evaluate(() => [...document.querySelectorAll('button, a, summary, [role=menuitem]')].map((el) => (el.textContent || el.getAttribute('aria-label') || '').trim()).filter((t) => /消す|クリア|リセット|取り消|削除/.test(t)));
    it.check(controls.length === 0 || controls.every((c) => /名簿から削除/.test(c)), `記録済みの点数を戻す操作（ボタン・メニュー）がない（見つかった操作: ${controls.join('・') || 'なし'}。名簿の「削除」は対象外）`);
    it.scope('長押しの操作は画面にその案内・部品がないことを DOM 検査で確認した（長押しの手動操作そのものは実施していない）');
    await it.shot(page, '試合の画面');
  });

  await rec.item('PPL-08', '一度動かした試合は0対0に戻しても引き分けとして成績に数えられ、一度も動かしていない試合は数えられない', async (it) => {
    it.watch(page2);
    await openAdmin(page2);
    await loginAndSettle(page2, team2.teamId, team2.operatorPin);
    await switchTop(page2, 'practice');
    const p = page2;
    await seedRoster(p, ROSTER2);
    await openBottom(p, '成績');
    it.check((await mainText(p)).includes('まだ結果が入っていません'), '手順1: 成績に「まだ結果が入っていません」と表示される');
    await openBottom(p, '試合');
    await startRound(p);
    const card = courtCard(p, 1);
    await setDrum(card, 'A', 1);
    await setDrum(card, 'A', 0);
    const four = await courtNames(card);
    const rest = await courtNames(courtCard(p, 2));
    await waitSaved(p);
    await openBottom(p, '成績');
    const rows = await standingsRows(p);
    const inCourt1 = [...four.left, ...four.right].sort();
    it.check(rows.length === 4 && JSON.stringify(rows.map((r) => r[1]).sort()) === JSON.stringify(inCourt1), `手順3: コート1にいた4人（${inCourt1.join('・')}）だけが表に載る（${rows.length}行）`);
    it.check(rows.every((r) => r[2] === '0' && r[3] === '0' && r[4] === '1' && r[5] === '0' && r[6] === '0' && r[7] === '0'), `4人とも 勝0・敗0・分1・得点0・失点0・得失点差0（0対0の引き分け）: ${JSON.stringify(rows)}`);
    it.check([...rest.left, ...rest.right].every((n) => !rows.some((r) => r[1] === n)), 'コート2（一度も動かしていない）にいた人は表に載らない');
    await it.shot(p, '成績（引き分けの4人）');
  });

  await rec.item('PPL-09', '保存が成功しても「保存しました」が出ず、空の帯も残らない', async (it) => {
    it.watch(page);
    await openBottom(page, '試合');
    await setDrum(courtCard(page, 1), 'A', 12);
    await noSavedText(it, '試合でドラムロールを動かしたあと');
    await openBottom(page, '名簿');
    await toggleOf(page, LONG).click();
    await noSavedText(it, '名簿でスイッチを切り替えたあと');
    await toggleOf(page, LONG).click();
    await openBottom(page, '対戦設定');
    await page.locator('#practice-switch-MM_FF').click();
    await noSavedText(it, '対戦設定でスイッチを押したあと');
    await page.locator('#practice-switch-MM_FF').click();
    await openBottom(page, '成績');
    await noSavedText(it, '成績を開いたあと');
    await openBottom(page, '試合');
    await startRound(page);
    await noSavedText(it, '「次の試合を組む」を押したあと');
    for (const label of PRACTICE_BOTTOM) {
      await openBottom(page, label);
      const shape = await page.evaluate(() => {
        const section = document.querySelector('section.practice');
        const nav = document.querySelector('nav.tabbar').getBoundingClientRect();
        const panel = document.querySelector('#practice-panel').getBoundingClientRect();
        return { children: section.children.length, statusBars: document.querySelectorAll('.save-status, #practice-save-status').length, emptyBlocks: [...section.children].filter((c) => c.textContent.trim() === '' && c.children.length === 0).length, gapToBar: Math.round(document.documentElement.scrollHeight - panel.bottom), navH: Math.round(nav.height) };
      });
      it.check(shape.children === 1 && shape.statusBars === 0 && shape.emptyBlocks === 0, `${label}: 保存状態の空の帯・枠が残らない（本文の部品 ${shape.children} 個・保存状態の部品 ${shape.statusBars} 個）。本文の下の余白 ${shape.gapToBar}px（下部タブバー ${shape.navH}px 込み）`);
    }
    await it.shot(page, '成績の画面の下部（空の帯なし）');
  });

  await rec.item('PPL-10', '通信できないときは「未送信 N 件（通信できていません）」と「再送する」が出て、回復すると消える', async (it) => {
    it.watch(page);
    await openBottom(page, '試合');
    const latest = page.locator('.practice-round.latest');
    const card1 = latest.locator('.court-card').nth(0);
    const card2 = latest.locator('.court-card').nth(1);
    await ctx.setOffline(true);
    await setDrum(card1, 'A', 5);
    const status = page.locator('#practice-save-status');
    await waitUntil(async () => (await status.count()) > 0, { timeout: 15000, description: '未送信の表示' });
    it.check((await status.innerText()).includes('未送信 1 件（通信できていません）') && (await page.locator('#practice-sync-retry', { hasText: '再送する' }).count()) === 1, `手順3: 「未送信 1 件（通信できていません）」と「再送する」ボタンが表示される（${(await status.innerText()).replace(/\s+/g, ' ')}）`);
    await setDrum(card2, 'A', 7);
    await waitUntil(async () => (await status.innerText()).includes('未送信 2 件'), { timeout: 15000, description: '未送信 2 件' });
    it.check((await drumValue(card1, 'A')) === 5 && (await drumValue(card2, 'A')) === 7, '手順4: 「未送信 2 件（通信できていません）」になり、入力した点数は画面から消えない');
    await it.shot(page, '未送信 2 件');
    await page.click('#practice-sync-retry');
    await sleep(2500);
    it.check((await status.count()) > 0 && (await status.innerText()).includes('未送信'), '手順5: 通信がないまま「再送する」を押しても、この表示が残る');
    await ctx.setOffline(false);
    await waitUntil(async () => (await page.locator('#practice-save-status').count()) === 0, { timeout: 60000, interval: 1000, description: '未送信の表示が消える' }).catch(async () => {
      if ((await page.locator('#practice-sync-retry').count()) > 0) {
        await page.click('#practice-sync-retry');
      }
      await waitUntil(async () => (await page.locator('#practice-save-status').count()) === 0, { timeout: 30000, interval: 1000, description: '未送信の表示が消える（再送後）' });
      it.observe('通信回復後に自動では消えなかったため「再送する」を押して送信した（自動再送の待ち 60 秒を超過）');
    });
    it.check(!(await bodyText(page)).includes('保存しました'), '手順6: 通信が戻ると表示が消え、「保存しました」など代わりの文字は出ない');
    await it.shot(page, '通信回復後');
  });

  await rec.item('PPL-11', 'ログインが無効になったときの画面の動きが今と同じで、未送信の点数が失われない', async (it) => {
    it.watch(page);
    await openBottom(page, '試合');
    const newPin = randomPin();
    await resetOperatorPin({ devPin: seed.devPin, teamId: team.teamId, newPin });
    const card1 = page.locator('.practice-round.latest .court-card').nth(0);
    await setDrum(card1, 'A', 13);
    await waitUntil(async () => isLoginScreen(page), { timeout: 30000, interval: 500, description: 'ログイン画面への切り替え' });
    const message = await loginMessage(page);
    it.check(message === TOKEN_REJECTED_MESSAGE, `手順3: 運営ページがログイン画面に切り替わり、「${TOKEN_REJECTED_MESSAGE}」が出る（実際: ${message}）`);
    it.check(!(await bodyText(page)).includes('保存しました'), '「保存しました」は出ない');
    await it.shot(page, 'ログイン画面（有効期限切れの案内）');
    await loginAndSettle(page, team.teamId, newPin);
    await openBottom(page, '試合').catch(() => undefined);
    const after = page.locator('.practice-round.latest .court-card').nth(0);
    await after.waitFor({ timeout: 20000 });
    it.check((await drumValue(after, 'A')) === 13, `手順4: 再ログイン後、コート1の左のドラムロールは 13 のまま（0 に戻らない）`);
    await waitUntil(async () => (await page.locator('#practice-save-status').count()) === 0, { timeout: 40000, interval: 1000, description: '未送信の表示の消失' });
    await waitSaved(page);
    await reloadAdmin(page);
    await settle(page);
    await openBottom(page, '試合');
    it.check((await drumValue(page.locator('.practice-round.latest .court-card').nth(0), 'A')) === 13, '未送信だった点数は再ログイン後に自動で送られ、再読み込みしても 13 が残っている');
    it.scope('サーバーが内容を拒否したときの表示（AC-062）は PPL-A1 で確認する');
    await it.shot(page, '再ログイン後（点数が残っている）');
  });

  await rec.item('PPL-A1', '【自動検査】保存状態の表示の出し分けと結果入力の配置', async (it) => {
    await expectCliPass(it, 'npm test（単体試験）', 'npm', ['test'], { timeoutMs: 900000 });
    await expectCliPass(it, 'npm run test:browser -- render-save-status render-practice admin-layout', 'npm', vitestBrowser('render-save-status', 'render-practice', 'admin-layout'), { timeoutMs: 900000 });
    const found = scanSource(join(repoRoot(), 'src'), ['結果を消す', '結果あり', '結果なし']);
    it.check(found.length === 0, `ソース（src/）に「結果あり」「結果なし」「結果を消す」がない（見つかった数: ${found.length}）`);
  });
} finally {
  rec.finish();
  await ctx.close().catch(() => undefined);
  await ctx2.close().catch(() => undefined);
  await browser.close();
}
