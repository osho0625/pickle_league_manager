// 試験書 test-手直しと点数の記録-test-plan.md の AI 実施項目（HS-01〜20）を実画面で実行する。
import { assert, createRecorder, importCsv, launchBrowser, readRounds, setupRoster, startOrNext, startServer, tab } from './lib/harness.mjs';

const letters = (n) => Array.from({ length: n }, (_, i) => String.fromCharCode(65 + i));
const same = (actual, expected, label) => assert(JSON.stringify(actual) === JSON.stringify(expected), `${label}: 実際 ${JSON.stringify(actual)} / 期待 ${JSON.stringify(expected)}`);
const namesOf = (round) => [...round.matches.flatMap((m) => [...m.a, ...m.b]), ...round.resting];
const EMPTY = '—';
const scoreId = (r, c, side) => `#practice-score-r${r}-c${c}-${side}`;
const nameButton = (page, name) => page.locator('button.name-button').filter({ hasText: new RegExp(`^${name}$`) });
const hint = (page) => page.textContent('.practice-round-ops [role=status]');
const drawText = (round) => JSON.stringify(round.matches.map((m) => [m.a, m.b]));

/** 点数を目標の値にする（ボタンのタップだけ。未入力から0にするときは＋1→−1）。 */
async function setScore(page, r, c, side, target) {
  const id = scoreId(r, c, side);
  const text = await page.textContent(`${id}-value`);
  let cur = text.trim() === EMPTY ? null : Number(text);
  if (cur === null && target === 0) {
    await page.click(`${id}-p1`);
    await page.click(`${id}-m1`);
    return;
  }
  cur = cur ?? 0;
  while (cur < target) {
    const step = target - cur >= 5 ? 5 : 1;
    await page.click(`${id}-p${step}`);
    cur += step;
  }
  while (cur > target) {
    const step = cur - target >= 5 ? 5 : 1;
    await page.click(`${id}-m${step}`);
    cur -= step;
  }
}
const valueOf = async (page, r, c, side) => (await page.textContent(`${scoreId(r, c, side)}-value`)).trim();
const setMatch = async (page, r, c, a, b) => {
  await setScore(page, r, c, 'A', a);
  await setScore(page, r, c, 'B', b);
};
const openPast = async (page, n) => {
  const open = await page.evaluate((x) => document.querySelector(`details[data-round-number="${x}"]`).open, n);
  if (!open) await page.click(`details[data-round-number="${n}"] > summary`);
};
async function standingsRows(page) {
  await tab(page, 'standings');
  return page.evaluate(() => [...document.querySelectorAll('table.practice-standings tbody tr')].map((tr) => [...tr.children].map((c) => c.textContent.trim())));
}
const fmt = (rows) => rows.map((r) => r.join(' ')).join(' | ');
/** 8人（A〜H）・2コートでラウンド1を作る。 */
async function round8(page) {
  await setupRoster(page, letters(8), 2);
  await startOrNext(page);
  return (await readRounds(page))[0];
}
async function swap(page, first, second) {
  await nameButton(page, first).click();
  await nameButton(page, second).click();
}

const stop = await startServer();
const external = [];
const rec = createRecorder('hand');
const browser = await launchBrowser();
try {
  await rec.run('HS-01', browser, external, async (page) => {
    const r0 = await round8(page);
    let tries = 0;
    let r = r0;
    while (drawText(r) === drawText(r0) && tries < 5) {
      await page.click('#practice-redo');
      r = (await readRounds(page))[0];
      tries += 1;
    }
    const rounds = await readRounds(page);
    const title = await page.textContent('[data-round-number="1"] h3');
    assert(drawText(r) !== drawText(r0), `5回作り直しても組み合わせが変わらない`);
    assert(rounds.length === 1 && title === 'ラウンド 1', `見出し ${title}`);
    same([...namesOf(r)].sort(), letters(8), '参加者');
    assert(r.resting.length === r0.resting.length, '休みの人数が変わった');
    return `作り直し${tries}回目で変化。見出し「${title}」。前 ${drawText(r0)} → 後 ${drawText(r)}`;
  });
  await rec.run('HS-02', browser, external, async (page) => {
    const r0 = await round8(page);
    await page.click('#practice-swap-start');
    const h1 = await hint(page);
    const p1 = r0.matches[0].a[0];
    const p2 = r0.matches[1].a[0];
    await nameButton(page, p1).click();
    const h2 = await hint(page);
    await nameButton(page, p2).click();
    const r = (await readRounds(page))[0];
    assert(h1 === '入れ替える1人目を選んでください' && h2 === '2人目を選んでください', `案内 ${h1} / ${h2}`);
    assert(r.matches[0].a[0] === p2 && r.matches[1].a[0] === p1, `位置 ${drawText(r)}`);
    assert(JSON.stringify(r.matches[0].a.slice(1)) === JSON.stringify(r0.matches[0].a.slice(1)), '他の人が動いた');
    return `案内「${h1}」→「${h2}」。${p1}（コート1）と ${p2}（コート2）が入れ替わった`;
  });
  await rec.run('HS-03', browser, external, async (page) => {
    await setupRoster(page, letters(9), 2);
    await startOrNext(page);
    const r0 = (await readRounds(page))[0];
    const rest = r0.resting[0];
    const p = r0.matches[0].b[1];
    await page.click('#practice-swap-start');
    await nameButton(page, rest).click();
    await nameButton(page, p).click();
    const r = (await readRounds(page))[0];
    assert(r.resting.length === 1 && r.resting[0] === p, `休み ${r.resting}`);
    assert(r.matches[0].b[1] === rest, `コート1 ${drawText(r)}`);
    return `休みだった ${rest} がコート1に入り、${p} が「休み」に表示`;
  });
  await rec.run('HS-04', browser, external, async (page) => {
    await round8(page);
    await page.click('#practice-redo');
    const r1 = (await readRounds(page))[0];
    await page.click('#practice-swap-start');
    await swap(page, r1.matches[0].a[0], r1.matches[1].b[1]);
    const before = await readRounds(page);
    await page.reload();
    await page.waitForSelector('#practice-tab-play');
    await tab(page, 'play');
    const after = await readRounds(page);
    same(after, before, '再読み込み後');
    assert(drawText(before[0]) !== drawText(r1), '入れ替えが反映されていない');
    return `作り直し＋入れ替え後 ${drawText(before[0])} が再読み込み後も同じ`;
  });
  await rec.run('HS-05', browser, external, async (page) => {
    await setupRoster(page, letters(8), 2);
    await startOrNext(page);
    await startOrNext(page);
    await openPast(page, 1);
    const pastRedo = await page.locator('details[data-round-number="1"] #practice-redo').count();
    const pastSwap = await page.locator('details[data-round-number="1"] #practice-swap-start').count();
    const latestRedo = await page.locator('section.practice-round.latest #practice-redo').count();
    const latestSwap = await page.locator('section.practice-round.latest #practice-swap-start').count();
    const total = await page.locator('#practice-redo').count();
    assert(pastRedo === 0 && pastSwap === 0, `ラウンド1にボタンがある ${pastRedo}/${pastSwap}`);
    assert(latestRedo === 1 && latestSwap === 1 && total === 1, `最新のボタン ${latestRedo}/${latestSwap}/${total}`);
    return 'ラウンド1（開いた状態）に作り直し・入れ替えなし。最新のラウンド2にだけ各1個';
  });
  await rec.run('HS-06', browser, external, async (page) => {
    await tab(page, 'roster');
    await importCsv(page, letters(8).map((n, i) => `${n},${i < 4 ? '男' : '女'}`).join('\n') + '\n');
    await tab(page, 'play');
    await page.evaluate(() => (document.querySelector('#practice-participants').open = true));
    await page.click('#practice-participants-all');
    await page.fill('#practice-court-count', '2');
    await tab(page, 'settings');
    if ((await page.getAttribute('#practice-switch-MM_FF', 'aria-pressed')) === 'true') await page.click('#practice-switch-MM_FF');
    const sw = await page.textContent('#practice-switch-MM_FF');
    await tab(page, 'play');
    const male = new Set(letters(4));
    const isMen = (arr) => arr.every((n) => male.has(n));
    const isWomen = (arr) => arr.every((n) => !male.has(n));
    let r = null;
    let tries = 0;
    await startOrNext(page);
    let narrowed = false;
    for (; tries < 40; tries += 1) {
      if (tries === 15 && !narrowed) {
        // 条件が MM_FF だけの禁止では目的の並び（男男対男男・女女対女女）が出にくいため、混合の対戦も禁止して並びを絞る
        narrowed = true;
        await tab(page, 'settings');
        for (const k of ['MX_MX', 'MM_MX', 'FF_MX']) {
          if ((await page.getAttribute('#practice-switch-' + k, 'aria-pressed')) === 'true') await page.click('#practice-switch-' + k);
        }
        await tab(page, 'play');
      }
      r = (await readRounds(page))[0];
      if (r.matches.some((m) => isMen(m.a) && isMen(m.b)) && r.matches.some((m) => isWomen(m.a) && isWomen(m.b))) break;
      await page.click('#practice-redo');
    }
    assert(r.matches.some((m) => isMen(m.a) && isMen(m.b)), `男男 対 男男 のラウンドにならない（${tries}回）`);
    const mm = r.matches.find((m) => isMen(m.a) && isMen(m.b));
    const ff = r.matches.find((m) => isWomen(m.a) && isWomen(m.b));
    await page.click('#practice-swap-start');
    await swap(page, mm.b[0], ff.a[0]);
    const alerts1 = await page.locator('[role=alert], dialog[open]').count();
    await page.click('#practice-swap-start');
    await swap(page, mm.b[1], ff.a[1]);
    const alerts2 = await page.locator('[role=alert], dialog[open]').count();
    const after = (await readRounds(page))[0];
    assert(alerts1 === 0 && alerts2 === 0, `警告・確認が出た ${alerts1}/${alerts2}`);
    const hasForbidden = after.matches.some((m) => (isMen(m.a) && isWomen(m.b)) || (isWomen(m.a) && isMen(m.b)));
    assert(hasForbidden, `禁止の対戦（男子対女子）が表示されない ${drawText(after)}`);
    return `スイッチ「${sw}」。${tries}回目で 男男対男男・女女対女女。2人ずつ入れ替え（2回）。${narrowed ? "（MM_FF だけの禁止では目的の並びが15回では出ず、混合の3種も禁止して並びを絞った）" : ""}警告・確認 0 件。結果 ${drawText(after)}（男子ペア対女子ペアが表示）`;
  });
  await rec.run('HS-07', browser, external, async (page) => {
    await setupRoster(page, letters(9), 2);
    await startOrNext(page);
    const r0 = (await readRounds(page))[0];
    await setMatch(page, 1, 1, 11, 7);
    await setMatch(page, 1, 2, 15, 9);
    const rest = r0.resting[0];
    const p = r0.matches[0].a[0];
    await page.click('#practice-swap-start');
    await swap(page, p, rest);
    const r = (await readRounds(page))[0];
    assert(r.matches[0].scoreA === EMPTY && r.matches[0].scoreB === EMPTY, `コート1 ${r.matches[0].scoreA}/${r.matches[0].scoreB}`);
    assert(r.matches[1].scoreA === '15' && r.matches[1].scoreB === '9', `コート2 ${r.matches[1].scoreA}/${r.matches[1].scoreB}`);
    return `${p}（コート1）と休みの ${rest} を入れ替え: コート1 ${EMPTY} 対 ${EMPTY}、コート2 15 対 9 のまま`;
  });
  await rec.run('HS-08', browser, external, async (page) => {
    await setupRoster(page, letters(8), 2);
    await startOrNext(page);
    await setMatch(page, 1, 1, 11, 7);
    await setMatch(page, 1, 2, 15, 9);
    await startOrNext(page);
    await setMatch(page, 2, 1, 12, 8);
    await setMatch(page, 2, 2, 13, 6);
    await page.click('#practice-redo');
    await openPast(page, 1);
    const rounds = await readRounds(page);
    const r1 = rounds[0].matches.map((m) => `${m.scoreA}-${m.scoreB}`);
    const r2 = rounds[1].matches.map((m) => `${m.scoreA}-${m.scoreB}`);
    same(r1, ['11-7', '15-9'], 'ラウンド1の点数');
    same(r2, [`${EMPTY}-${EMPTY}`, `${EMPTY}-${EMPTY}`], 'ラウンド2の点数');
    return `ラウンド2を作り直し → ラウンド2 ${r2.join(' / ')}、ラウンド1 ${r1.join(' / ')} のまま`;
  });
  await rec.run('HS-09', browser, external, async (page) => {
    await round8(page);
    for (const t of ['A-p5', 'A-p5', 'A-p1']) await page.click(`${scoreId(1, 1, '')}${t}`.replace('--', '-'));
    for (const t of ['B-p5', 'B-p1', 'B-p1']) await page.click(`${scoreId(1, 1, '')}${t}`.replace('--', '-'));
    const a1 = await valueOf(page, 1, 1, 'A');
    const b1 = await valueOf(page, 1, 1, 'B');
    const badge = await page.textContent('[data-match-court="1"] .practice-match-head');
    await page.click(`${scoreId(1, 1, 'A')}-m1`);
    const a2 = await valueOf(page, 1, 1, 'A');
    assert(a1 === '11' && b1 === '7' && a2 === '10', `点数 ${a1}/${b1}/${a2}`);
    assert(badge.includes('記録済み'), `バッジ「${badge}」`);
    return `A ${a1}・B ${b1}、バッジ「${badge.trim()}」。A の −1 で ${a2}`;
  });
  await rec.run('HS-10', browser, external, async (page) => {
    await setupRoster(page, letters(8), 2);
    await startOrNext(page);
    await setMatch(page, 1, 1, 11, 7);
    await startOrNext(page);
    await openPast(page, 1);
    await page.click(`${scoreId(1, 1, 'A')}-p1`);
    const a = await valueOf(page, 1, 1, 'A');
    assert(a === '12', `ラウンド1のA ${a}`);
    return `ラウンド1（過去）のペアAを ＋1 で 11 → ${a}`;
  });
  await rec.run('HS-11', browser, external, async (page) => {
    await round8(page);
    await setMatch(page, 1, 1, 21, 15);
    await setMatch(page, 1, 2, 9, 0);
    const before = await readRounds(page);
    await page.reload();
    await page.waitForSelector('#practice-tab-play');
    await tab(page, 'play');
    const after = await readRounds(page);
    same(after, before, '再読み込み後');
    assert(after[0].matches[0].scoreA === '21' && after[0].matches[1].scoreB === '0', '値');
    return `コート1 21-15・コート2 9-0 が再読み込み後も同じ`;
  });
  await rec.run('HS-12', browser, external, async (page) => {
    await setupRoster(page, ['山口', '田中', '佐藤', '鈴木'], 1);
    await startOrNext(page);
    let r = (await readRounds(page))[0];
    let tries = 0;
    const together = (m) => [m.a, m.b].some((p) => p.includes('山口') && p.includes('田中'));
    while (!together(r.matches[0]) && tries < 30) {
      await page.click('#practice-redo');
      r = (await readRounds(page))[0];
      tries += 1;
    }
    assert(together(r.matches[0]), '山口・田中が同じペアにならない');
    const yamaSide = r.matches[0].a.includes('山口') ? 'A' : 'B';
    const other = yamaSide === 'A' ? 'B' : 'A';
    await setScore(page, 1, 1, yamaSide, 21);
    await setScore(page, 1, 1, other, 15);
    const rows = await standingsRows(page);
    const by = Object.fromEntries(rows.map((x) => [x[1], x]));
    same(by['山口'].slice(2), ['1', '0', '21', '15', '+6'], '山口');
    same(by['田中'].slice(2), ['1', '0', '21', '15', '+6'], '田中');
    same(by['佐藤'].slice(2), ['0', '1', '15', '21', '−6'], '佐藤');
    same(by['鈴木'].slice(2), ['0', '1', '15', '21', '−6'], '鈴木');
    return `成績 ${fmt(rows)}`;
  });
  await rec.run('HS-13', browser, external, async (page) => {
    await setupRoster(page, ['山口', '田中', '佐藤', '鈴木'], 1);
    await startOrNext(page);
    let r = (await readRounds(page))[0];
    let tries = 0;
    const together = (m) => [m.a, m.b].some((p) => p.includes('山口') && p.includes('田中'));
    while (!together(r.matches[0]) && tries < 30) {
      await page.click('#practice-redo');
      r = (await readRounds(page))[0];
      tries += 1;
    }
    const yamaSide = r.matches[0].a.includes('山口') ? 'A' : 'B';
    const other = yamaSide === 'A' ? 'B' : 'A';
    await setScore(page, 1, 1, yamaSide, 21);
    await setScore(page, 1, 1, other, 15);
    await tab(page, 'play');
    await setScore(page, 1, 1, yamaSide, 10);
    const rows = await standingsRows(page);
    const by = Object.fromEntries(rows.map((x) => [x[1], x]));
    same(by['山口'].slice(2), ['0', '1', '10', '15', '−5'], '山口');
    same(by['田中'].slice(2), ['0', '1', '10', '15', '−5'], '田中');
    same(by['佐藤'].slice(2), ['1', '0', '15', '10', '+5'], '佐藤');
    same(by['鈴木'].slice(2), ['1', '0', '15', '10', '+5'], '鈴木');
    return `修正後の成績 ${fmt(rows)}`;
  });
  await rec.run('HS-14', browser, external, async (page) => {
    await setupRoster(page, ['山口', '田中', '佐藤', '鈴木'], 1);
    await startOrNext(page);
    await startOrNext(page);
    await setMatch(page, 2, 1, 11, 7);
    const rows1 = await standingsRows(page);
    const sum = (rows, col) => rows.reduce((s, x) => s + Number(x[col]), 0);
    assert(sum(rows1, 4) === 36 && sum(rows1, 5) === 36, `ラウンド2だけの得点 ${sum(rows1, 4)}`);
    await tab(page, 'play');
    await openPast(page, 1);
    await setScore(page, 1, 1, 'A', 5);
    const badge = await page.textContent('details[data-round-number="1"] [data-match-court="1"] .practice-match-head');
    const rows2 = await standingsRows(page);
    same(rows2, rows1, '片方だけ入力後の成績');
    assert(!badge.includes('記録済み'), `バッジ「${badge}」`);
    return `ラウンド2 の 11-7 だけが成績（4人の得点合計 36（=(11+7)×2）・失点合計 36）。ラウンド1 は片方だけ 5 点を入れても「記録済み」にならず成績も不変。成績 ${fmt(rows2)}`;
  });
  await rec.run('HS-15', browser, external, async (page) => {
    await setupRoster(page, letters(4), 1);
    await startOrNext(page);
    await tab(page, 'standings');
    const text = await page.textContent('#practice-panel');
    assert(text.includes('まだ点数が入っていません'), `表示 ${text.slice(0, 80)}`);
    return '「まだ点数が入っていません」を表示';
  });
  await rec.run('HS-16', browser, external, async (page) => {
    await setupRoster(page, letters(4), 1);
    await startOrNext(page);
    const initial = await valueOf(page, 1, 1, 'A');
    const inputs = await page.locator('.practice-score input, .practice-match input').count();
    assert(initial === EMPTY && inputs === 0, `初期 ${initial} 入力欄 ${inputs}`);
    const seen = [];
    for (const v of [0, 1, 6, 37, 99]) {
      await setScore(page, 1, 1, 'A', v);
      seen.push(await valueOf(page, 1, 1, 'A'));
    }
    same(seen, ['0', '1', '6', '37', '99'], 'タップで作った値');
    return `入力前「${initial}」・点数部品内の文字入力欄 ${inputs}個。タップだけで ${seen.join('・')} を表示`;
  });
  await rec.run('HS-17', browser, external, async (page) => {
    await setupRoster(page, letters(4), 1);
    await startOrNext(page);
    const seq = [];
    for (const t of ['p1', 'p5', 'm1', 'm5']) {
      await page.click(`${scoreId(1, 1, 'A')}-${t}`);
      seq.push(await valueOf(page, 1, 1, 'A'));
    }
    same(seq, ['1', '6', '5', '0'], '押すたびの値');
    return `＋1→＋5→−1→−5 で ${seq.join(' → ')}`;
  });
  await rec.run('HS-18', browser, external, async (page) => {
    await setupRoster(page, letters(4), 1);
    await startOrNext(page);
    await setScore(page, 1, 1, 'A', 0);
    await page.click(`${scoreId(1, 1, 'A')}-m1`);
    const a = await valueOf(page, 1, 1, 'A');
    await page.click(`${scoreId(1, 1, 'A')}-m5`);
    const b = await valueOf(page, 1, 1, 'A');
    await setScore(page, 1, 1, 'A', 99);
    await page.click(`${scoreId(1, 1, 'A')}-p1`);
    const c = await valueOf(page, 1, 1, 'A');
    await page.click(`${scoreId(1, 1, 'A')}-p5`);
    const d = await valueOf(page, 1, 1, 'A');
    same([a, b, c, d], ['0', '0', '99', '99'], '範囲');
    return `0 で −1 → ${a}、−5 → ${b}。99 で ＋1 → ${c}、＋5 → ${d}`;
  });
  await rec.run('HS-19', browser, external, async (page) => {
    await setupRoster(page, letters(4), 1);
    await startOrNext(page);
    await setMatch(page, 1, 1, 10, 10);
    const badge = await page.textContent('[data-match-court="1"] .practice-match-head');
    const rows = await standingsRows(page);
    assert(badge.includes('同点'), `バッジ「${badge}」`);
    assert(rows.length === 4 && rows.every((x) => x.slice(2).join(',') === '0,0,10,10,0'), `成績 ${fmt(rows)}`);
    return `コートのバッジ「${badge.trim()}」。成績 ${fmt(rows)}`;
  });
  await rec.run('HS-20', browser, external, async (page) => {
    // 検証データ投入: 6人（田中=1・山口=2・佐藤=3・鈴木=4・伊藤=5・加藤=6）・4ラウンド・1コート。端末の保存領域へ書き込んで再読み込みする
    const id = '11111111-2222-4333-8444-555555555555';
    const members = [['田中', 1], ['山口', 2], ['佐藤', 3], ['鈴木', 4], ['伊藤', 5], ['加藤', 6]].map(([name, mid]) => ({ id: mid, name, gender: 'M', active: true }));
    const all = [1, 2, 3, 4, 5, 6];
    const rd = (number, a, b, sa, sb) => ({ number, participants: all, resting: all.filter((x) => ![...a, ...b].includes(x)), matches: [{ court: 1, a, b, scoreA: sa, scoreB: sb }] });
    const session = {
      schemaVersion: 1, id, name: '成績並び', date: '2026-12-07', courtCount: 1, members, nextMemberId: 7, participants: all,
      matchupRules: { MM_MM: true, FF_FF: true, MX_MX: true, MM_FF: true, MM_MX: true, FF_MX: true }, memberSettings: [],
      rounds: [rd(1, [2, 1], [5, 6], 11, 9), rd(2, [2, 1], [6, 4], 11, 8), rd(3, [3, 4], [5, 6], 11, 10), rd(4, [3, 5], [6, 4], 11, 9)],
    };
    const index = { schemaVersion: 1, lastOpenedId: id, entries: [{ id, name: '成績並び', date: '2026-12-07', memberCount: 6, roundCount: 4, scoredMatchCount: 4, savedAt: '2026-12-07T04:00:00.000Z' }] };
    await page.evaluate(([k1, v1, k2, v2]) => { localStorage.setItem(k1, v1); localStorage.setItem(k2, v2); }, ['pickle.practice.index.v1', JSON.stringify(index), `pickle.practice.session.${id}.v1`, JSON.stringify(session)]);
    await page.reload();
    await page.waitForSelector('#practice-tab-play');
    const rows = await standingsRows(page);
    same(rows.map((x) => x[1]), ['山口', '田中', '佐藤', '伊藤', '鈴木', '加藤'], '並び');
    same(rows.slice(0, 3).map((x) => x.slice(2).join(',')), ['2,0,22,17,+5', '2,0,22,17,+5', '2,0,22,19,+3'], '山口・田中・佐藤の数字');
    return `投入データの成績 ${fmt(rows)}（山口と田中は同じ勝数・得失点差で名前の昇順。勝数が多い順→得失点差の順）`;
  });
} finally {
  await browser.close();
  stop();
  rec.finish({ externalRequests: external });
}
