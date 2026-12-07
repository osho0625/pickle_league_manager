// 試験書 test-ペア決めの条件と優先順位-test-plan.md の AI 実施項目（PR-01〜07・09〜23）を実画面で実行する。
// 結果は画面（ラウンドの表示）から読み取って判定する。乱数があるため、組み合わせの条件は複数回（REPEAT 回）繰り返して確かめる。
import { assert, createRecorder, importCsv, launchBrowser, makeRounds, openParticipants, playCounts, readRounds, spread, startOrNext, startServer, tab, toggleParticipant } from './lib/harness.mjs';

const REPEAT = 4;
const letters = (n, from = 0) => Array.from({ length: n }, (_, i) => String.fromCharCode(65 + from + i));
const M = (names) => names.map((n) => [n, '男']);
const F = (names) => names.map((n) => [n, '女']);
const U = (names) => names.map((n) => [n, '']);

/** 名簿を CSV で取り込み、参加者を選び（省略時は全員）、コート数を入れる。 */
async function setup(page, members, courts, participants) {
  await tab(page, 'roster');
  await importCsv(page, members.map(([n, g]) => `${n},${g}`).join('\n') + '\n');
  await tab(page, 'play');
  await openParticipants(page);
  if (participants === undefined) {
    await page.click('#practice-participants-all');
  } else {
    for (const n of participants) await toggleParticipant(page, n);
  }
  await page.fill('#practice-court-count', String(courts));
}

const genderMap = (members) => Object.fromEntries(members.map(([n, g]) => [n, g === '女' ? 'F' : 'M']));
const pairKind = (gm, pair) => {
  const f = pair.filter((n) => gm[n] === 'F').length;
  return f === 0 ? 'MM' : f === 2 ? 'FF' : 'MX';
};
const matchupOf = (gm, m) => [pairKind(gm, m.a), pairKind(gm, m.b)].sort().join('_');
const key = (pair) => [...pair].sort().join('+');
const allMatches = (rounds) => rounds.flatMap((r) => r.matches.map((m) => ({ ...m, round: r.number })));

const settingsTab = (page) => tab(page, 'settings');
const openMember = async (page, name) => {
  await settingsTab(page);
  const picker = page.locator('button[data-action="practice-settings-open"]', { hasText: new RegExp(`^${name}$`) });
  if ((await picker.getAttribute('aria-pressed')) !== 'true') await picker.click();
};
const memberBtn = (page, action, name) => page.locator(`.practice-member-setting button[data-action="${action}"]`, { hasText: new RegExp(`^${name}$`) });
const forbidMatchup = async (page, kinds) => {
  await settingsTab(page);
  for (const k of kinds) await page.click(`#practice-switch-${k}`);
};
const switchState = async (page, sel) => ({ text: await page.textContent(sel), on: await page.getAttribute(sel, 'aria-pressed') });

/** 同じ設定で REPEAT 回、新しい画面を作って check する。結果の要約を返す。 */
async function repeated(browser, external, rec, id, body) {
  const lines = [];
  await rec.run(id, browser, external, async (page) => {
    for (let i = 0; i < REPEAT; i += 1) {
      const p = i === 0 ? page : await (async () => {
        const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, locale: 'ja-JP' });
        const pg = await ctx.newPage();
        await pg.route('**/*', (route) => (new URL(route.request().url()).hostname === 'localhost' ? route.continue() : (external.push(route.request().url()), route.abort())));
        await pg.goto(page.url());
        await pg.waitForSelector('#practice-tab-play');
        pg.__ctx = ctx;
        return pg;
      })();
      try {
        lines.push(`回${i + 1}: ${await body(p, i)}`);
      } finally {
        if (p.__ctx) await p.__ctx.close();
      }
    }
    return lines.join(' / ');
  });
}

let stop = await startServer();
const alive = async () => {
  try {
    return (await fetch('http://localhost:5199/pickle_league_manager/admin/index.html')).ok;
  } catch {
    return false;
  }
};
const external = [];
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const rec = createRecorder(process.env.OUT ?? 'pairing');
const origRun = rec.run.bind(rec);
rec.run = async (id, ...rest) => {
  if (ONLY !== null && !ONLY.includes(id)) return;
  if (!(await alive())) {
    stop();
    stop = await startServer();
    console.log('vite を再起動');
  }
  await origRun(id, ...rest);
};
const browser = await launchBrowser();
try {
  await repeated(browser, external, rec, 'PR-01', async (page) => {
    const names = letters(9);
    await setup(page, M(names), 2);
    const diffs = [];
    await makeRounds(page, 6, (rounds) => diffs.push(spread(playCounts(rounds, names))));
    assert(diffs.every((d) => d <= 1), `各ラウンド直後の差 ${diffs.join(',')}`);
    return `差 ${diffs.join(',')}`;
  });
  await rec.run('PR-02', browser, external, async (page) => {
    await setup(page, M(letters(4)), 1);
    await settingsTab(page);
    const kinds = ['MM_MM', 'FF_FF', 'MX_MX', 'MM_FF', 'MM_MX', 'FF_MX'];
    for (const k of kinds) {
      const before = await Promise.all(kinds.map((x) => switchState(page, `#practice-switch-${x}`)));
      await page.click(`#practice-switch-${k}`);
      const mid = await Promise.all(kinds.map((x) => switchState(page, `#practice-switch-${x}`)));
      const i = kinds.indexOf(k);
      assert(mid[i].on === 'false' && mid[i].text.includes('× 禁止'), `${k} が禁止にならない: ${mid[i].text}`);
      assert(mid.every((s, j) => j === i || (s.text === before[j].text && s.on === before[j].on)), `${k}: 他の行が変わった`);
      await page.click(`#practice-switch-${k}`);
      const after = await switchState(page, `#practice-switch-${k}`);
      assert(after.on === 'true' && after.text.includes('○ 許可'), `${k} が許可に戻らない`);
    }
    return '6行とも 許可→禁止→許可 を確認（他の行は不変）';
  });
  await rec.run('PR-03', browser, external, async (page) => {
    await settingsTab(page);
    const states = await page.evaluate(() => [...document.querySelectorAll('button[data-action=practice-matchup]')].map((b) => b.textContent));
    assert(states.length === 6 && states.every((t) => t.endsWith('○ 許可')), `表示 ${states.join(' | ')}`);
    return states.join(' | ');
  });
  await repeated(browser, external, rec, 'PR-04', async (page) => {
    const members = [...M(letters(4)), ...F(letters(4, 4))];
    const gm = genderMap(members);
    await setup(page, members, 2);
    await forbidMatchup(page, ['MM_FF']);
    await tab(page, 'play');
    const rounds = await makeRounds(page, 10);
    const kinds = allMatches(rounds).map((m) => matchupOf(gm, m));
    assert(!kinds.includes('FF_MM'), '男子ペア対女子ペアが作られた');
    return `20試合の種類: ${[...new Set(kinds)].join(',')}`;
  });
  await repeated(browser, external, rec, 'PR-05', async (page) => {
    const members = [...M(letters(4)), ...F(letters(4, 4))];
    const gm = genderMap(members);
    await setup(page, members, 2);
    await forbidMatchup(page, ['MM_FF', 'MM_MX', 'FF_MX']);
    await tab(page, 'play');
    const rounds = await makeRounds(page, 10);
    const shapes = rounds.map((r) => r.matches.map((m) => matchupOf(gm, m)).sort().join('+'));
    assert(shapes.every((s) => s === 'FF_FF+MM_MM' || s === 'MX_MX+MX_MX'), `形 ${shapes.join(' / ')}`);
    return `形: ${[...new Set(shapes)].join(' / ')}`;
  });
  await repeated(browser, external, rec, 'PR-06', async (page) => {
    await setup(page, M(letters(8)), 2);
    const rounds = await makeRounds(page, 3);
    const pairs = allMatches(rounds).flatMap((m) => [key(m.a), key(m.b)]);
    const matchups = allMatches(rounds).map((m) => [key(m.a), key(m.b)].sort().join(' vs '));
    assert(new Set(pairs).size === pairs.length, `同じペア: ${pairs.join(',')}`);
    assert(new Set(matchups).size === matchups.length, `同じ対戦: ${matchups.join(',')}`);
    return `ペア ${pairs.length} 組すべて異なる・対戦 ${matchups.length} 件すべて異なる`;
  });
  await repeated(browser, external, rec, 'PR-07', async (page) => {
    await setup(page, M(letters(12)), 3);
    const rounds = await makeRounds(page, 5);
    const count = {};
    for (const m of allMatches(rounds)) for (const p of [key(m.a), key(m.b)]) count[p] = (count[p] ?? 0) + 1;
    const max = Math.max(...Object.values(count));
    assert(max <= 2, `同じペア ${max} 回`);
    return `同じペアの最大回数 ${max}`;
  });
  await repeated(browser, external, rec, 'PR-09', async (page) => {
    const names = letters(5);
    await setup(page, M(names), 1);
    await openMember(page, 'E');
    await page.click('.practice-member-setting button[data-action="practice-pair-kind"][data-kind="MM"]');
    assert((await page.getAttribute('.practice-member-setting button[data-action="practice-pair-kind"][data-kind="MM"]', 'aria-pressed')) === 'false', 'E の男子ペアが禁止にならない');
    await tab(page, 'play');
    const rounds = await makeRounds(page, 5);
    const c = playCounts(rounds, names);
    assert(spread(c) <= 1 && c.E === 4, `出場回数 ${JSON.stringify(c)}`);
    return `出場回数 ${JSON.stringify(c)}`;
  });
  await repeated(browser, external, rec, 'PR-10', async (page) => {
    await setup(page, [...U(['A', 'B']), ...F(['C', 'D'])], 1);
    await forbidMatchup(page, ['MX_MX']);
    await tab(page, 'play');
    const [r] = await makeRounds(page, 1);
    const m = r.matches[0];
    const sets = [key(m.a), key(m.b)].sort();
    assert(sets[0] === 'A+B' && sets[1] === 'C+D', `組 ${sets.join(' vs ')}`);
    return `${sets.join(' vs ')}`;
  });
  await rec.run('PR-11', browser, external, async (page) => {
    await setup(page, [...M(['A', 'B']), ...F(['C'])], 1);
    await openMember(page, 'A');
    const sel = (k) => `.practice-member-setting button[data-action="practice-pair-kind"][data-kind="${k}"]`;
    const kinds = ['MM', 'FF', 'MX'];
    const read = () => Promise.all(kinds.map((k) => switchState(page, sel(k))));
    const init = await read();
    assert(init.every((s) => s.on === 'true' && s.text.includes('○ 許可')), `初期 ${init.map((s) => s.text).join('|')}`);
    for (const k of kinds) {
      const before = await read();
      await page.click(sel(k));
      const mid = await read();
      const i = kinds.indexOf(k);
      assert(mid[i].on === 'false' && mid[i].text.includes('× 禁止'), `${k} 禁止にならない`);
      assert(mid.every((s, j) => j === i || s.text === before[j].text), `${k}: 他が変わった`);
      await page.click(sel(k));
      assert((await switchState(page, sel(k))).on === 'true', `${k} 許可に戻らない`);
    }
    return `初期 ${init.map((s) => s.text).join(' | ')}。3つとも 許可→禁止→許可`;
  });
  await repeated(browser, external, rec, 'PR-12', async (page) => {
    const members = [...M(letters(4)), ...F(letters(4, 4))];
    await setup(page, members, 2);
    await openMember(page, 'A');
    await page.click('.practice-member-setting button[data-action="practice-pair-kind"][data-kind="MX"]');
    await tab(page, 'play');
    const rounds = await makeRounds(page, 6);
    const partners = [];
    for (const m of allMatches(rounds)) for (const p of [m.a, m.b]) if (p.includes('A')) partners.push(p.find((n) => n !== 'A'));
    assert(partners.length >= 4 && partners.every((p) => ['B', 'C', 'D'].includes(p)), `A の相手 ${partners.join(',')}`);
    return `A の相手 ${partners.join(',')}`;
  });
  await repeated(browser, external, rec, 'PR-13', async (page) => {
    await setup(page, M(letters(8)), 2);
    await openMember(page, 'A');
    await memberBtn(page, 'practice-avoid-pair', 'B').click();
    await tab(page, 'play');
    const rounds = await makeRounds(page, 6);
    const together = allMatches(rounds).filter((m) => [m.a, m.b].some((p) => p.includes('A') && p.includes('B')));
    assert(together.length === 0, `A・B が同じペア ${together.length} 回`);
    await openMember(page, 'B');
    const pressed = await memberBtn(page, 'practice-avoid-pair', 'A').getAttribute('aria-pressed');
    const note = await page.textContent('.practice-member-setting .sub');
    assert(pressed === 'true', 'B の設定で A が指定済みでない');
    return `A・B のペア 0 回。B の設定で A: 指定済み、注記「${note}」`;
  });
  await repeated(browser, external, rec, 'PR-14', async (page) => {
    await setup(page, M(letters(8)), 2);
    await openMember(page, 'A');
    await memberBtn(page, 'practice-avoid-opponent', 'B').click();
    await tab(page, 'play');
    const rounds = await makeRounds(page, 6);
    const bad = allMatches(rounds).filter((m) => (m.a.includes('A') && m.b.includes('B')) || (m.b.includes('A') && m.a.includes('B')));
    assert(bad.length === 0, `A・B が敵どうし ${bad.length} 回`);
    const withA = allMatches(rounds).filter((m) => [...m.a, ...m.b].includes('A')).length;
    return `A・B の敵どうし 0 回（A の出場 ${withA} 試合）`;
  });
  await repeated(browser, external, rec, 'PR-15', async (page) => {
    await setup(page, M(letters(8)), 2);
    await openMember(page, 'A');
    await memberBtn(page, 'practice-fixed-partner', 'B').click();
    await tab(page, 'play');
    const rounds = await makeRounds(page, 6);
    let both = 0;
    for (const r of rounds) {
      const played = r.matches.flatMap((m) => [...m.a, ...m.b]);
      if (played.includes('A') && played.includes('B')) {
        both += 1;
        assert(r.matches.some((m) => [m.a, m.b].some((p) => p.includes('A') && p.includes('B'))), `ラウンド${r.number}: A・B が別ペア`);
      }
    }
    return `A・B がともに出たラウンド ${both} 回、すべて同じペア`;
  });
  await repeated(browser, external, rec, 'PR-16', async (page) => {
    const names = letters(8);
    await setup(page, M(names), 2);
    await openMember(page, 'A');
    await memberBtn(page, 'practice-fixed-partner', 'B').click();
    await tab(page, 'play');
    await makeRounds(page, 1);
    await toggleParticipant(page, 'B');
    await startOrNext(page);
    await startOrNext(page);
    const rounds = await readRounds(page);
    assert(rounds.length === 3, `ラウンド数 ${rounds.length}`);
    const others = names.filter((n) => n !== 'B');
    const c = playCounts(rounds, others, 2);
    assert(spread(c) <= 1, `出場回数 ${JSON.stringify(c)}`);
    const aRest = rounds.slice(1).filter((r) => r.resting.includes('A')).length;
    return `ラウンド2・3の出場 ${JSON.stringify(c)}（A の休み ${aRest} 回）`;
  });
  await rec.run('PR-17', browser, external, async (page) => {
    await setup(page, M(letters(4)), 1);
    await openMember(page, 'A');
    await memberBtn(page, 'practice-fixed-partner', 'B').click();
    await memberBtn(page, 'practice-avoid-pair', 'B').click();
    const alertText = await page.textContent('#practice-settings-error');
    const pressed = await memberBtn(page, 'practice-avoid-pair', 'B').getAttribute('aria-pressed');
    assert(pressed === 'false' && alertText.includes('同時に設定できません'), `${pressed} / ${alertText}`);
    await page.reload();
    await page.waitForSelector('#practice-tab-play');
    await openMember(page, 'A');
    const after = await memberBtn(page, 'practice-avoid-pair', 'B').getAttribute('aria-pressed');
    const fixed = await memberBtn(page, 'practice-fixed-partner', 'B').getAttribute('aria-pressed');
    assert(after === 'false' && fixed === 'true', `再読込後 ペアにしない=${after} 固定=${fixed}`);
    return `理由「${alertText}」。再読み込み後も B は「ペアにしない」でなく固定のまま`;
  });
  await repeated(browser, external, rec, 'PR-18', async (page) => {
    await setup(page, M(letters(6)), 1, letters(5));
    await makeRounds(page, 1);
    await toggleParticipant(page, 'F');
    await startOrNext(page);
    const r2 = (await readRounds(page))[1];
    assert(r2.matches[0] && [...r2.matches[0].a, ...r2.matches[0].b].includes('F'), `ラウンド2に F がいない（休み ${r2.resting.join(',')}）`);
    return `ラウンド2: ${r2.matches[0].a.join('・')} 対 ${r2.matches[0].b.join('・')}`;
  });
  await repeated(browser, external, rec, 'PR-19', async (page) => {
    const names = letters(6);
    await setup(page, M(names), 1, letters(5));
    await makeRounds(page, 3);
    await toggleParticipant(page, 'F');
    await startOrNext(page);
    await startOrNext(page);
    const rounds = await readRounds(page);
    const r4 = rounds[3];
    assert([...r4.matches[0].a, ...r4.matches[0].b].includes('F'), 'F が最初のラウンドに出ていない');
    const c = playCounts(rounds, names, 4);
    assert(spread(c) <= 1, `出場回数 ${JSON.stringify(c)}`);
    return `追加後2ラウンドの出場 ${JSON.stringify(c)}`;
  });
  await rec.run('PR-20', browser, external, async (page) => {
    await setup(page, M(letters(4)), 1);
    await forbidMatchup(page, ['MM_MM']);
    await tab(page, 'play');
    await startOrNext(page);
    const rounds = await readRounds(page);
    const alerts = await page.evaluate(() => [...document.querySelectorAll('[role=alert], .warn, .notice.error')].map((e) => e.textContent.trim()).filter(Boolean));
    assert(rounds.length === 1 && rounds[0].matches.length === 1 && rounds[0].matches[0].a.length + rounds[0].matches[0].b.length === 4, 'ラウンド1が1コート4人でない');
    assert(alerts.length === 0, `警告表示: ${alerts.join('|')}`);
    return '1コート4人のラウンド1が作られ、警告表示は0件';
  });
  await rec.run('PR-21', browser, external, async (page) => {
    await settingsTab(page);
    const text = await page.textContent('#practice-panel');
    assert(text.includes('条件を満たせないときは、人ごとの設定より先に、ここを破ります。'), '注記が出ない');
    return '「条件を満たせないときは、人ごとの設定より先に、ここを破ります。」を表示（見出し「対戦の種類」の下）';
  });
  await repeated(browser, external, rec, 'PR-22', async (page) => {
    await setup(page, M(letters(4)), 1);
    await openMember(page, 'A');
    await memberBtn(page, 'practice-fixed-partner', 'B').click();
    await openMember(page, 'C');
    await memberBtn(page, 'practice-avoid-opponent', 'A').click();
    await tab(page, 'play');
    const [r] = await makeRounds(page, 1);
    const sets = [key(r.matches[0].a), key(r.matches[0].b)].sort();
    assert(sets[0] === 'A+B' && sets[1] === 'C+D', `組 ${sets.join(' vs ')}`);
    return sets.join(' vs ');
  });
  await repeated(browser, external, rec, 'PR-23', async (page) => {
    const members = [...M(['A', 'B']), ...F(['C', 'D'])];
    await setup(page, members, 1);
    await forbidMatchup(page, ['MM_FF', 'MX_MX']);
    await openMember(page, 'A');
    await page.click('.practice-member-setting button[data-action="practice-pair-kind"][data-kind="MM"]');
    await tab(page, 'play');
    const [r] = await makeRounds(page, 1);
    const m = r.matches[0];
    const pairA = [m.a, m.b].find((p) => p.includes('A'));
    assert(pairA.some((n) => n === 'C' || n === 'D'), `A のペア ${pairA.join('・')}`);
    return `${m.a.join('・')} 対 ${m.b.join('・')}`;
  });
} finally {
  await browser.close();
  stop();
  rec.finish({ externalRequests: external, repeat: REPEAT });
}
