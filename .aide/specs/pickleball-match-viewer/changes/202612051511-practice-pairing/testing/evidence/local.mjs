// 試験書 test-練習画面の入口と端末への保存-test-plan.md の AI 実施項目のうち、偽サーバーなしで確かめられるもの（LC-01〜12・14〜16）を実画面で実行する。
import { addMember, assert, createRecorder, importCsv, launchBrowser, makeRounds, openParticipants, readRounds, startOrNext, startServer, tab, toggleParticipant } from './lib/harness.mjs';

const ADMIN_URL = 'http://localhost:5199/pickle_league_manager/admin/index.html';
const letters = (n) => Array.from({ length: n }, (_, i) => String.fromCharCode(65 + i));
const same = (a, b, label) => assert(JSON.stringify(a) === JSON.stringify(b), `${label}: 前 ${JSON.stringify(a)} / 後 ${JSON.stringify(b)}`);
const heading = (page) => page.textContent('.practice-heading h2');
const status = (page) => page.textContent('#practice-save-status');

async function rename(page, name, date) {
  await tab(page, 'sessions');
  await page.fill('#practice-session-name', name);
  if (date !== undefined) await page.fill('#practice-session-date', date);
  await page.click('#practice-session-info-save');
}
async function roster8(page, names = letters(8)) {
  await tab(page, 'roster');
  await importCsv(page, names.map((n) => `${n},男`).join('\n') + '\n');
}
/** 各タブの表示（文字・入力欄の値・選択状態）を読む。 */
async function snapshot(page) {
  const out = {};
  for (const v of ['sessions', 'roster', 'play', 'settings', 'standings']) {
    await tab(page, v);
    if (v === 'settings') {
      const a = page.locator('button[data-action="practice-settings-open"]', { hasText: /^A$/ });
      if ((await a.getAttribute('aria-pressed')) !== 'true') await a.click();
    }
    out[v] = await page.evaluate(() => {
      const p = document.querySelector('#practice-panel');
      const vals = [...p.querySelectorAll('input,select')].filter((i) => i.type !== 'file').map((i) => `${i.id}=${i.type === 'checkbox' ? i.checked : i.value}`);
      const pressed = [...p.querySelectorAll('[aria-pressed]')].map((b) => `${b.id || b.textContent}:${b.getAttribute('aria-pressed')}`);
      return { text: p.innerText.replace(/追加 \d+ 件・飛ばした \d+ 件\n?/, '').replace(/\n{3,}/g, '\n\n'), vals, pressed };
    });
  }
  out.heading = await heading(page);
  return out;
}
async function score(page, ids) {
  for (const id of ids) await page.click(`#practice-score-r1-c1-${id}`);
}

const stop = await startServer();
const external = [];
const rec = createRecorder('local');
const browser = await launchBrowser();
try {
  await rec.run('LC-01', browser, external, async (page) => {
    await page.goto(ADMIN_URL + '#/login');
    await page.reload();
    await page.waitForSelector('#pin-input');
    await page.click('text=練習（PINなしで使えます）');
    await page.waitForSelector('#practice-tab-play');
    const body = await page.textContent('body');
    assert(!(await page.$('#pin-input')), 'PIN 欄が出ている');
    assert(body.includes('練習（運営PINなしで使えます）') && body.includes('← ログイン画面へ'), `表示 ${body.slice(0, 80)}`);
    return 'PIN 欄なしで練習画面が開き、「練習（運営PINなしで使えます）」「← ログイン画面へ」が表示';
  });
  await rec.run('LC-02', browser, external, async (page) => {
    await page.click('text=← ログイン画面へ');
    await page.waitForSelector('#pin-input');
    assert((await page.textContent('h1')).includes('運営ログイン'), '見出し');
    return '運営ログイン（PIN 欄あり）に戻った';
  });
  await rec.run('LC-04', browser, external, async (page) => {
    await roster8(page);
    await tab(page, 'play');
    await openParticipants(page);
    await page.click('#practice-participants-all');
    await page.fill('#practice-court-count', '2');
    await startOrNext(page);
    await score(page, ['A-p5', 'A-p5', 'A-p1', 'B-p5', 'B-p1', 'B-p1']);
    const r = (await readRounds(page))[0];
    assert(r.matches[0].scoreA === '11' && r.matches[0].scoreB === '7', `点数 ${r.matches[0].scoreA}/${r.matches[0].scoreB}`);
    assert((await status(page)) === '端末に保存しました', `保存表示 ${await status(page)}`);
    assert(!(await page.$('#pin-input')), 'PIN 入力が出た');
    return '名簿8人取込→試合開始→点数 11 対 7。PIN 入力なし、「端末に保存しました」表示';
  });
  await rec.run('LC-05', browser, external, async (page) => {
    await roster8(page);
    await tab(page, 'play');
    await openParticipants(page);
    for (const n of letters(6)) await toggleParticipant(page, n);
    await page.fill('#practice-court-count', '2');
    await tab(page, 'settings');
    await page.click('#practice-switch-MM_FF');
    await page.locator('button[data-action="practice-settings-open"]', { hasText: /^A$/ }).click();
    await page.click('.practice-member-setting button[data-action="practice-pair-kind"][data-kind="MX"]');
    await page.locator('.practice-member-setting button[data-action="practice-avoid-pair"]', { hasText: /^B$/ }).click();
    await tab(page, 'play');
    await startOrNext(page);
    await score(page, ['A-p5', 'A-p5', 'A-p1', 'B-p5', 'B-p1', 'B-p1']);
    await startOrNext(page);
    await rename(page, '朝練', '2026-12-01');
    const before = await snapshot(page);
    await page.reload();
    await page.waitForSelector('#practice-tab-play');
    const after = await snapshot(page);
    for (const k of Object.keys(before)) {
      const b = JSON.stringify(before[k]);
      const a = JSON.stringify(after[k]);
      assert(a === b, `${k} が違う: 前 ${b.slice(0, 600)} / 後 ${a.slice(0, 600)}`);
    }
    return `朝練 2026-12-01・名簿8・参加6・コート2・禁止1・人ごと設定2・ラウンド2・点数入りを設定し、再読み込み後に5タブの表示・入力欄・選択状態が一致（見出し「${after.heading}」）`;
  });
  await rec.run('LC-06', browser, external, async (page) => {
    await roster8(page);
    await tab(page, 'play');
    await openParticipants(page);
    await page.click('#practice-participants-all');
    await page.fill('#practice-court-count', '2');
    await startOrNext(page);
    await score(page, ['A-p5', 'A-p5', 'A-p1', 'B-p5', 'B-p1', 'B-p1']);
    await startOrNext(page);
    const before = await readRounds(page);
    const ctx = page.context();
    const page2 = await ctx.newPage();
    await page.close();
    await page2.goto(ADMIN_URL + '#/practice');
    await page2.waitForSelector('#practice-tab-play');
    same(await readRounds(page2), before, '開き直し後のラウンド');
    await startOrNext(page2);
    const rounds = await readRounds(page2);
    assert(rounds.length === 3, `ラウンド数 ${rounds.length}`);
    for (const id of ['A-p5', 'A-p5', 'A-p1']) await page2.click(`#practice-score-r3-c1-${id}`);
    const r3 = (await readRounds(page2))[2];
    assert(r3.matches[0].scoreA === '11', `点数 ${r3.matches[0].scoreA}`);
    return 'タブを閉じて新しいタブで開き直し、ラウンド1・2と点数が復元。ラウンド3を作り点数 11 を入力できた';
  });
  await rec.run('LC-07', browser, external, async (page) => {
    const n0 = external.length;
    await roster8(page);
    await tab(page, 'play');
    await openParticipants(page);
    await page.click('#practice-participants-all');
    await page.fill('#practice-court-count', '2');
    await startOrNext(page);
    await score(page, ['A-p5', 'A-p5']);
    await tab(page, 'settings');
    await page.click('#practice-switch-MM_FF');
    const body = await page.textContent('body');
    assert(!body.includes('アップロードしました'), '通知が出た');
    assert(external.length === n0, `外向き通信 ${external.slice(n0).join(',')}`);
    return `名簿・試合開始・点数・設定変更の間に外向き通信 0 件（外向きは全て遮断・記録。偽 Supabase は使わず、書き込みの呼び出し自体が無いことで確認）。「アップロードしました」の通知なし`;
  });
  await rec.run('LC-08', browser, external, async (page) => {
    await page.addInitScript(() => {
      Storage.prototype.setItem = () => {
        throw new DOMException('quota', 'QuotaExceededError');
      };
    });
    await page.reload();
    await tab(page, 'roster');
    await addMember(page, '甲', '男');
    const alertText = await page.textContent('#practice-save-status');
    const role = await page.getAttribute('#practice-save-status', 'role');
    await addMember(page, '乙', '女');
    await tab(page, 'roster');
    const text = await page.textContent('#practice-panel');
    assert(role === 'alert' && alertText.includes('端末に保存できませんでした'), `警告 ${role} ${alertText}`);
    assert(text.includes('甲') && text.includes('乙'), '操作を続けられない');
    return `警告（role=alert）「${alertText}」。甲・乙の追加は画面上で続けられた`;
  });
  await rec.run('LC-09', browser, external, async (page) => {
    const page2 = await page.context().newPage();
    await page2.goto(ADMIN_URL + '#/practice');
    await page2.waitForSelector('#practice-tab-roster');
    await tab(page, 'roster');
    await addMember(page, '甲', '男');
    await tab(page2, 'roster');
    await addMember(page2, '乙', '女');
    await page.reload();
    await page.waitForSelector('#practice-tab-roster');
    await tab(page, 'roster');
    const text = await page.textContent('#practice-panel');
    assert(text.includes('乙') && !text.includes('甲'), `名簿 ${text.slice(0, 120)}`);
    const alerts = await page.evaluate(() => [...document.querySelectorAll('[role=alert]')].map((e) => e.textContent.trim()).filter(Boolean));
    assert(alerts.length === 0, `通知 ${alerts.join('|')}`);
    await page2.close();
    return 'タブ1を再読み込みすると、最後に保存したタブ2の内容（乙のみ）が表示。統合・通知なし';
  });
  await rec.run('LC-10', browser, external, async (page) => {
    await tab(page, 'sessions');
    const value = await page.inputValue('#practice-session-date');
    const today = await page.evaluate(() => {
      const d = new Date();
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    });
    assert(value === today, `日付 ${value} / 当日 ${today}`);
    return `日付欄 ${value}（当日）`;
  });
  await rec.run('LC-11', browser, external, async (page) => {
    await rename(page, '練習', '2026-12-01');
    const h1 = await heading(page);
    await page.reload();
    await page.waitForSelector('#practice-tab-sessions');
    await tab(page, 'sessions');
    const v = await page.inputValue('#practice-session-date');
    const h2 = await heading(page);
    assert(h1.includes('2026-12-01') && h2.includes('2026-12-01') && v === '2026-12-01', `${h1} / ${h2} / ${v}`);
    return `見出し「${h2}」、日付欄 ${v}。再読み込み後も残る`;
  });
  await rec.run('LC-12', browser, external, async (page) => {
    await rename(page, '朝練', '2026-12-01');
    await page.click('#practice-session-new');
    await rename(page, '夕練', '2026-12-01');
    const rows = await page.$$eval('.practice-session-row .practice-name', (e) => e.map((x) => x.textContent));
    assert(rows.length === 2 && rows.some((r) => r.includes('朝練')) && rows.some((r) => r.includes('夕練')) && rows.every((r) => r.startsWith('2026-12-01')), `一覧 ${rows.join(' | ')}`);
    return `一覧: ${rows.join(' | ')}`;
  });
  await rec.run('LC-14', browser, external, async (page) => {
    await roster8(page, letters(8));
    await tab(page, 'play');
    await openParticipants(page);
    await page.click('#practice-participants-all');
    await page.fill('#practice-court-count', '2');
    await makeRounds(page, 1);
    await score(page, ['A-p5', 'A-p5', 'A-p1']);
    await rename(page, '朝練', '2026-12-01');
    await tab(page, 'play');
    const asa = await readRounds(page);
    await tab(page, 'sessions');
    await page.click('#practice-session-new');
    await rename(page, '夕練', '2026-12-01');
    await page.click('#practice-session-new');
    await rename(page, '別の日', '2026-12-02');
    await page.click('button[aria-label="朝練を開く"]');
    await tab(page, 'roster');
    const rosterText = await page.textContent('#practice-panel');
    assert(letters(8).every((n) => rosterText.includes(n)), '名簿が復元されない');
    await tab(page, 'play');
    const t0 = Date.now();
    let got = await readRounds(page);
    while (got.length === 0 && Date.now() - t0 < 10000) {
      await page.waitForTimeout(250);
      got = await readRounds(page);
    }
    console.log('LC-14 復元までの待ち(ms)', Date.now() - t0, '回数', got.length);
    same(got, asa, '朝練のラウンド・点数');
    await startOrNext(page);
    assert((await readRounds(page)).length === 2, 'ラウンドが追加できない');
    await tab(page, 'sessions');
    const rows = await page.$$eval('.practice-session-row .practice-name', (e) => e.map((x) => x.textContent));
    return `朝練を開く→名簿8人・ラウンド1・点数が復元、ラウンド2を追加。一覧 ${rows.join(' | ')}`;
  });
  await rec.run('LC-15', browser, external, async (page) => {
    await roster8(page);
    await tab(page, 'play');
    await openParticipants(page);
    await page.click('#practice-participants-all');
    await page.fill('#practice-court-count', '2');
    await makeRounds(page, 1);
    await rename(page, '朝練', '2026-12-01');
    await tab(page, 'play');
    const asa = await readRounds(page);
    await tab(page, 'sessions');
    const checked = await page.isChecked('#practice-carry-roster');
    if (checked) await page.uncheck('#practice-carry-roster');
    await page.click('#practice-session-new');
    await tab(page, 'roster');
    const emptyRoster = await page.evaluate(() => document.querySelectorAll('#practice-panel .practice-member, #practice-panel li').length);
    await tab(page, 'play');
    assert((await readRounds(page)).length === 0, '新しい練習会にラウンドがある');
    await tab(page, 'sessions');
    const rows = await page.$$eval('.practice-session-row .practice-name', (e) => e.map((x) => x.textContent));
    assert(rows.length === 2 && rows.some((r) => r.includes('朝練')), `一覧 ${rows.join('|')}`);
    await page.click('button[aria-label="朝練を開く"]');
    await tab(page, 'roster');
    const t = await page.textContent('#practice-panel');
    assert(letters(8).every((n) => t.includes(n)), '朝練の名簿が戻らない');
    await tab(page, 'play');
    const t0 = Date.now();
    let got = await readRounds(page);
    while (got.length === 0 && Date.now() - t0 < 10000) {
      await page.waitForTimeout(250);
      got = await readRounds(page);
    }
    console.log('LC-15 復元までの待ち(ms)', Date.now() - t0, '回数', got.length);
    same(got, asa, '朝練のラウンド');
    return `引き継ぎの初期チェック=${checked}→外して新規作成。新規の名簿の人数要素 ${emptyRoster}、ラウンド0。一覧 ${rows.join(' | ')}。朝練に戻ると名簿8人・ラウンド1が元のまま`;
  });
  await rec.run('LC-16', browser, external, async (page) => {
    await roster8(page);
    await tab(page, 'play');
    await openParticipants(page);
    await page.click('#practice-participants-all');
    await page.fill('#practice-court-count', '2');
    await makeRounds(page, 1);
    await rename(page, '朝練', '2026-12-01');
    await tab(page, 'sessions');
    if (!(await page.isChecked('#practice-carry-roster'))) await page.check('#practice-carry-roster');
    await page.click('#practice-session-new');
    await tab(page, 'roster');
    const t = await page.textContent('#practice-panel');
    assert(letters(8).every((n) => t.includes(n)), `名簿 ${t.slice(0, 100)}`);
    await tab(page, 'play');
    assert((await readRounds(page)).length === 0, 'ラウンドが空でない');
    return '名簿8人が引き継がれ、ラウンドは空';
  });
} finally {
  await browser.close();
  stop();
  rec.finish({ externalRequests: external });
}
