// 試験書 test-名簿-test-plan.md の AI 実施項目（RS-01〜07・09〜14）を実画面で実行する。
import { addMember, assert, createRecorder, importCsv, launchBrowser, startServer, tab, toShiftJis, toggleParticipant, openParticipants, readRounds } from './lib/harness.mjs';

const members = (page) =>
  page.evaluate(() => [...document.querySelectorAll('.practice-member:not(.editing)')].map((li) => ({ name: li.querySelector('.practice-name').textContent, badge: li.querySelector('.badge').textContent })));
const summary = (page) => page.textContent('.practice-import [role=status], .practice-import [role=alert]');
const count = (page) => page.textContent('.practice-roster-count');
const same = (actual, expected, label) => assert(JSON.stringify(actual) === JSON.stringify(expected), `${label}: 実際 ${JSON.stringify(actual)} / 期待 ${JSON.stringify(expected)}`);
const toRoster = (page) => tab(page, 'roster');
/** 新しい練習会（名簿は引き継がない）を始めて名簿タブを開く。 */
async function freshSession(page) {
  await tab(page, 'sessions');
  await page.uncheck('#practice-carry-roster');
  await page.click('#practice-session-new');
  await toRoster(page);
}

const stop = await startServer();
const external = [];
const rec = createRecorder('roster');
const browser = await launchBrowser();
try {
  await rec.run('RS-01', browser, external, async (page) => {
    await toRoster(page);
    await addMember(page, '山口', '男');
    await addMember(page, '佐藤', '女');
    await addMember(page, '田中', '未');
    same(await members(page), [{ name: '山口', badge: '男' }, { name: '佐藤', badge: '女' }, { name: '田中', badge: '未設定' }], '一覧');
    assert((await count(page)).includes('3 / 100名'), `人数表示 ${await count(page)}`);
  });
  await rec.run('RS-02', browser, external, async (page) => {
    await toRoster(page);
    await importCsv(page, '山口,男\n佐藤,女\n');
    same(await members(page), [{ name: '山口', badge: '男' }, { name: '佐藤', badge: '女' }], '一覧');
    assert((await summary(page)) === '追加 2 件・飛ばした 0 件', await summary(page));
  });
  await rec.run('RS-03', browser, external, async (page) => {
    await toRoster(page);
    await importCsv(page, '山口\n佐藤\n');
    same(await members(page), [{ name: '山口', badge: '未設定' }, { name: '佐藤', badge: '未設定' }], '一覧');
    assert((await summary(page)) === '追加 2 件・飛ばした 0 件', await summary(page));
  });
  await rec.run('RS-04', browser, external, async (page) => {
    await toRoster(page);
    await importCsv(page, '名前,性別\n山口,男\n佐藤,女\n');
    const first = await members(page);
    const s1 = await summary(page);
    await freshSession(page);
    await importCsv(page, '山口,男\n佐藤,女\n');
    const second = await members(page);
    const s2 = await summary(page);
    same(first, [{ name: '山口', badge: '男' }, { name: '佐藤', badge: '女' }], '見出し付き');
    same(second, first, '見出しなし');
    assert(s1 === s2 && s1 === '追加 2 件・飛ばした 0 件', `${s1} / ${s2}`);
  });
  await rec.run('RS-05', browser, external, async (page) => {
    await toRoster(page);
    await importCsv(page, '山口,\n');
    same(await members(page), [{ name: '山口', badge: '未設定' }], '一覧');
  });
  await rec.run('RS-06', browser, external, async (page) => {
    await toRoster(page);
    const rows = [['a1', '男'], ['a2', '男性'], ['a3', 'M'], ['a4', 'm'], ['b1', '女'], ['b2', '女性'], ['b3', 'F'], ['b4', 'f']];
    await importCsv(page, rows.map((r) => r.join(',')).join('\n') + '\n');
    const list = await members(page);
    same(list.map((m) => m.badge), ['男', '男', '男', '男', '女', '女', '女', '女'], '性別');
    assert((await summary(page)) === '追加 8 件・飛ばした 0 件', await summary(page));
  });
  await rec.run('RS-07', browser, external, async (page) => {
    await toRoster(page);
    const text = '山口,男\n佐藤,女\n田中太郎\n';
    await importCsv(page, Buffer.from(text, 'utf8'));
    const utf8 = await members(page);
    await freshSession(page);
    const sjis = toShiftJis(text);
    assert(sjis.length > 0 && !sjis.equals(Buffer.from(text, 'utf8')), 'Shift_JIS のバイト列が作れていません');
    await importCsv(page, sjis);
    const sj = await members(page);
    same(sj, utf8, 'Shift_JIS と UTF-8 の名簿');
    same(sj.map((m) => m.name), ['山口', '佐藤', '田中太郎'], '名前');
    return `Shift_JIS ${sjis.length} バイトを取込`;
  });
  await rec.run('RS-09', browser, external, async (page) => {
    await toRoster(page);
    await addMember(page, '山口', '男');
    await addMember(page, '山口', '男');
    const err = await page.textContent('#practice-member-error');
    assert(err === '同じ名前の人がすでにいます', `手動の理由 ${err}`);
    await importCsv(page, '山口,男\n');
    same((await members(page)).map((m) => m.name), ['山口'], '一覧');
    const s = await summary(page);
    assert(s === '追加 0 件・飛ばした 1 件', s);
    return `手動の理由「${err}」`;
  });
  await rec.run('RS-10', browser, external, async (page) => {
    await toRoster(page);
    await addMember(page, '既存', '男');
    await importCsv(page, '正常1,男\n正常2,女\n正常3\n,男\n不明さん,不明\n既存,男\n');
    same((await members(page)).map((m) => m.name), ['既存', '正常1', '正常2', '正常3'], '一覧');
    const s = await summary(page);
    assert(s === '追加 3 件・飛ばした 3 件', s);
    await addMember(page, '続き', '女');
    assert((await members(page)).some((m) => m.name === '続き'), '取込後に続けて追加できない');
  });
  await rec.run('RS-11', browser, external, async (page) => {
    await toRoster(page);
    const n20 = 'あ'.repeat(20);
    await addMember(page, n20, '男');
    assert((await members(page)).some((m) => m.name === n20), '20文字が追加されていない');
    await page.evaluate(() => document.querySelector('#practice-member-name').removeAttribute('maxlength'));
    await addMember(page, 'い'.repeat(21), '男');
    const e21 = await page.textContent('#practice-member-error');
    await page.fill('#practice-member-name', '');
    await page.click('#practice-member-add');
    const e0 = await page.textContent('#practice-member-error');
    assert((await members(page)).length === 1, '範囲外の名前が追加された');
    assert(e21 === '名前は20文字以内にしてください' && e0 === '名前を入力してください', `${e21} / ${e0}`);
    return `21文字:「${e21}」空:「${e0}」（画面の入力欄は maxlength=20。21文字は fill で直接入れた）`;
  });
  await rec.run('RS-12', browser, external, async (page) => {
    await toRoster(page);
    const names = Array.from({ length: 100 }, (_, i) => `n${String(i + 1).padStart(3, '0')}`);
    await importCsv(page, names.join('\n') + '\n');
    assert((await count(page)).includes('100 / 100名'), await count(page));
    await addMember(page, '101人目', '男');
    const err = await page.textContent('#practice-member-error');
    await importCsv(page, 'x1\nx2\nx3\n');
    const s = await summary(page);
    assert(err === '名簿がいっぱい（100名）です', err);
    assert(s === '追加 0 件・飛ばした 3 件', s);
    assert((await count(page)).includes('100 / 100名'), await count(page));
  });
  await rec.run('RS-13', browser, external, async (page) => {
    await toRoster(page);
    await importCsv(page, '山口,男\n佐藤,女\n');
    await page.click('button[aria-label="山口を修正"]');
    await page.fill('#practice-edit-name', '山口A');
    await page.selectOption('#practice-edit-gender', 'FEMALE');
    await page.click('#practice-edit-save');
    same(await members(page), [{ name: '山口A', badge: '女' }, { name: '佐藤', badge: '女' }], '修正後');
    await page.click('button[aria-label="佐藤を修正"]');
    await page.fill('#practice-edit-name', '山口A');
    await page.click('#practice-edit-save');
    const e2 = await page.textContent('#practice-edit-error');
    await page.evaluate(() => document.querySelector('#practice-edit-name').removeAttribute('maxlength'));
    await page.fill('#practice-edit-name', 'い'.repeat(21));
    await page.click('#practice-edit-save');
    const e3 = await page.textContent('#practice-edit-error');
    await page.click('#practice-edit-cancel');
    same(await members(page), [{ name: '山口A', badge: '女' }, { name: '佐藤', badge: '女' }], '拒否後も元のまま');
    assert(e2 === '同じ名前の人がすでにいます' && e3 === '名前は20文字以内にしてください', `${e2} / ${e3}`);
  });
  await rec.run('RS-14', browser, external, async (page) => {
    await tab(page, 'roster');
    const names = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
    await importCsv(page, names.join('\n') + '\n');
    await tab(page, 'play');
    await openParticipants(page);
    await page.click('#practice-participants-all');
    await page.fill('#practice-court-count', '2');
    await page.click('#practice-round-start');
    const r1 = await readRounds(page);
    const target = r1[0].matches[0].a[0];
    await tab(page, 'roster');
    await page.click(`button[aria-label="${target}を名簿から削除"]`);
    assert(!(await members(page)).some((m) => m.name === target), '名簿に残っている');
    await tab(page, 'play');
    await openParticipants(page);
    assert((await page.locator(`button[data-action=practice-participant][aria-label="${target}"]`).count()) === 0, '参加者の選択肢に残っている');
    const r1after = await readRounds(page);
    same(r1after[0], r1[0], 'ラウンド1');
    await page.click('#practice-round-start');
    const r2 = (await readRounds(page))[1];
    const all = [...r2.matches.flatMap((m) => [...m.a, ...m.b]), ...r2.resting];
    assert(!all.includes(target), 'ラウンド2に削除した人が出ている');
    return `削除した人: ${target}。ラウンド2の出場${all.length - r2.resting.length}人・休み${r2.resting.length}人`;
  });
  void toggleParticipant;
} finally {
  await browser.close();
  stop();
  rec.finish({ externalRequests: external });
}

