// 試験書 test-試合開始とラウンド進行-test-plan.md の AI 実施項目（SG-01〜12）を実画面で実行する。
import { assert, createRecorder, importCsv, launchBrowser, openParticipants, participantCount, readRounds, setupRoster, startServer, tab, toggleParticipant } from './lib/harness.mjs';

const letters = (n) => Array.from({ length: n }, (_, i) => String.fromCharCode(65 + i));
const same = (actual, expected, label) => assert(JSON.stringify(actual) === JSON.stringify(expected), `${label}: 実際 ${JSON.stringify(actual)} / 期待 ${JSON.stringify(expected)}`);
const start = (page) => page.click('#practice-round-start');
const namesOf = (round) => [...round.matches.flatMap((m) => [...m.a, ...m.b]), ...round.resting];
const summaryText = (page) => page.textContent('#practice-participants > summary');

const stop = await startServer();
const external = [];
const rec = createRecorder('game');
const browser = await launchBrowser();
try {
  await rec.run('SG-01', browser, external, async (page) => {
    await tab(page, 'roster');
    await importCsv(page, letters(8).join('\n') + '\n');
    await tab(page, 'play');
    await openParticipants(page);
    for (const n of ['A', 'B', 'C', 'D']) await page.click(`button[aria-label="${n}"]`);
    const s4 = await summaryText(page);
    const marks = await page.evaluate(() => [...document.querySelectorAll('button[data-action=practice-participant]')].map((b) => `${b.textContent}:${b.getAttribute('aria-pressed')}`));
    await page.click('#practice-participants-all');
    const s8 = await summaryText(page);
    await page.click('#practice-participants-none');
    const s0 = await summaryText(page);
    same(marks, ['✓ A:true', '✓ B:true', '✓ C:true', '✓ D:true', 'E:false', 'F:false', 'G:false', 'H:false'], '選択中の印');
    assert(s4 === '参加者 4名を選択中' && s8 === '参加者 8名を選択中' && s0 === '参加者 0名を選択中', `${s4} / ${s8} / ${s0}`);
  });
  await rec.run('SG-02', browser, external, async (page) => {
    await page.fill('#practice-court-count', '2');
    assert((await page.inputValue('#practice-court-count')) === '2', '欄の値が 2 でない');
  });
  await rec.run('SG-03', browser, external, async (page) => {
    await setupRoster(page, letters(8), 2);
    await start(page);
    const rounds = await readRounds(page);
    const title = await page.textContent('[data-round-number="1"] h3');
    const r = rounds[0];
    assert(title === 'ラウンド 1' && rounds.length === 1, `見出し ${title}`);
    assert(r.matches.length === 2 && r.matches.every((m) => m.a.length === 2 && m.b.length === 2), 'コートの人数');
    const all = namesOf(r);
    assert(all.length === 8 && new Set(all).size === 8 && r.resting.length === 0, `出場 ${all.join(',')} 休み ${r.resting.length}`);
    return `コート表示: ${r.matches.map((m) => `${m.court}:${m.a.join('・')} vs ${m.b.join('・')}`).join(' / ')}`;
  });
  await rec.run('SG-04', browser, external, async (page) => {
    await setupRoster(page, letters(9), 2);
    await start(page);
    const r = (await readRounds(page))[0];
    const all = namesOf(r);
    const restText = await page.textContent('.practice-resting');
    assert(r.matches.length === 2 && r.resting.length === 1 && new Set(all).size === 9, `コート ${r.matches.length} 休み ${r.resting.length}`);
    return `休みの表示「${restText}」`;
  });
  for (const [id, people, courts] of [['SG-05a', 8, 2], ['SG-05b', 9, 2], ['SG-05c', 12, 3]]) {
    await rec.run(id, browser, external, async (page) => {
      await setupRoster(page, letters(people), courts);
      await start(page);
      const r = (await readRounds(page))[0];
      assert(r.matches.length === courts && r.matches.every((m) => m.a.length + m.b.length === 4), `${people}人・${courts}コート: コート ${r.matches.length}`);
      return `${people}人・${courts}コートで ${r.matches.length} コートが各4人`;
    });
  }
  await rec.run('SG-06', browser, external, async (page) => {
    await setupRoster(page, letters(10), 3);
    await start(page);
    await start(page);
    const rounds = await readRounds(page);
    assert(rounds.length === 2, 'ラウンド数');
    for (const r of rounds) assert(r.matches.length === 2 && r.resting.length === 2, `ラウンド${r.number}: コート ${r.matches.length} 休み ${r.resting.length}`);
  });
  await rec.run('SG-07', browser, external, async (page) => {
    await setupRoster(page, letters(3), 1);
    await start(page);
    const body = await page.textContent('#practice-panel');
    assert(body.includes('参加者が4人未満のため、ラウンドを作れません'), '理由が出ない');
    assert((await readRounds(page)).length === 0, 'ラウンドが作られた');
  });
  await rec.run('SG-08', browser, external, async (page) => {
    await setupRoster(page, letters(8), 2);
    await start(page);
    const before = await readRounds(page);
    for (const n of ['A', 'B', 'C', 'D', 'E']) await toggleParticipant(page, n);
    assert((await participantCount(page)) === 3, `参加者 ${await participantCount(page)}`);
    await start(page);
    const body = await page.textContent('#practice-panel');
    const after = await readRounds(page);
    assert(body.includes('参加者が4人未満のため、ラウンドを作れません'), '理由が出ない');
    assert(after.length === 1, `ラウンド数 ${after.length}`);
    same(after, before, 'ラウンド1');
  });
  await rec.run('SG-09', browser, external, async (page) => {
    await setupRoster(page, letters(8), 2);
    await start(page);
    const r1 = (await readRounds(page))[0];
    await start(page);
    const rounds = await readRounds(page);
    const latest = await page.textContent('section.practice-round.latest h3');
    const pastIsDetails = await page.evaluate(() => document.querySelector('details[data-round-number="1"]') !== null);
    await page.click('details[data-round-number="1"] > summary');
    const opened = await page.evaluate(() => document.querySelector('details[data-round-number="1"]').open);
    assert(latest === 'ラウンド 2' && rounds.length === 2, `最新 ${latest}`);
    assert(pastIsDetails && opened, '過去のラウンドが開けない');
    same(rounds[0], r1, 'ラウンド1の組み合わせ');
  });
  await rec.run('SG-10', browser, external, async (page) => {
    await tab(page, 'roster');
    await importCsv(page, letters(10).join('\n') + '\n');
    await tab(page, 'play');
    for (const n of letters(8)) await toggleParticipant(page, n);
    await page.fill('#practice-court-count', '2');
    await start(page);
    const r1 = (await readRounds(page))[0];
    await toggleParticipant(page, 'I');
    same((await readRounds(page))[0], r1, '追加直後のラウンド1');
    await start(page);
    const r2 = (await readRounds(page))[1];
    assert(namesOf(r2).includes('I'), 'ラウンド2に I がいない');
    return `ラウンド2: ${r2.matches.map((m) => `${m.a.join('・')} vs ${m.b.join('・')}`).join(' / ')} 休み ${r2.resting.join(',')}`;
  });
  await rec.run('SG-11', browser, external, async (page) => {
    await setupRoster(page, letters(8), 2);
    await start(page);
    await toggleParticipant(page, 'H');
    await start(page);
    const r2 = (await readRounds(page))[1];
    assert(!namesOf(r2).includes('H'), 'H が出ている');
    assert(r2.matches.length === 1 && r2.resting.length === 3, `コート ${r2.matches.length} 休み ${r2.resting.length}`);
  });
  await rec.run('SG-12', browser, external, async (page) => {
    await tab(page, 'roster');
    await importCsv(page, letters(9).join('\n') + '\n');
    await tab(page, 'play');
    for (const n of letters(8)) await toggleParticipant(page, n);
    await page.fill('#practice-court-count', '2');
    await start(page);
    for (const id of ['A-p5', 'A-p5', 'A-p1', 'B-p5', 'B-p1', 'B-p1']) await page.click(`#practice-score-r1-c1-${id}`);
    const before = (await readRounds(page))[0];
    assert(before.matches[0].scoreA === '11' && before.matches[0].scoreB === '7', `点数 ${before.matches[0].scoreA}/${before.matches[0].scoreB}`);
    await toggleParticipant(page, 'I');
    await toggleParticipant(page, 'H');
    same((await readRounds(page))[0], before, '操作後のラウンド1（点数を含む）');
    return '点数 11 対 7 を入力後、I 追加・H 抜けでラウンド1が不変';
  });
} finally {
  await browser.close();
  stop();
  rec.finish({ externalRequests: external });
}
