// 変更WF 202612041629 の動作確認試験（AI実施分）を実行する。読み取りのみ。本番 Supabase には書き込まない。
// 前提: `npm run dev -- --port 5199` が起動している。使い方: node ai-run.mjs <結果JSONの出力パス>
// get_snapshot の応答だけを、ブラウザ内（page.route）で書き換えて、OPEN・長い名前などを再現する。
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const BASE = 'http://localhost:5199/pickle_league_manager/';
const EVI = import.meta.dirname;
const OUT = process.argv[2];
const SELECTED_KEY = 'pickle.viewer.selectedName.v1';
const results = [];
const rec = (id, ok, detail) => results.push({ id, ok, detail });
const shot = (page, name) => page.screenshot({ path: resolve(EVI, `${name}.png`), fullPage: true });
let realSnapshot = null;

/** 画面を開く。mutate があれば get_snapshot の応答を書き換える。 */
async function openPage(browser, { width, hash = '#/round', mutate = null, selected = null, abort = false, url = BASE }) {
  const context = await browser.newContext({ viewport: { width, height: 900 } });
  if (selected !== null) {
    await context.addInitScript(([key, name]) => localStorage.setItem(key, name), [SELECTED_KEY, selected]);
  }
  const page = await context.newPage();
  const log = { snapshotCalls: 0, failed: [], errors: [], iconResponses: [] };
  page.on('response', (r) => {
    if (r.url().includes('/rpc/get_snapshot')) log.snapshotCalls += 1;
    if (r.url().includes('/icons/')) log.iconResponses.push(`${r.status()} ${r.url()}`);
    if (r.status() >= 400 && !abort) log.failed.push(`${r.status()} ${r.url()}`);
  });
  page.on('console', (m) => m.type() === 'error' && !abort && log.errors.push(m.text()));
  page.on('pageerror', (e) => log.errors.push(String(e)));
  // get_snapshot の応答は、ページ内の fetch を包んで書き換える（端末内のみ。本番には何も送らない）
  await context.exposeFunction('__mutateSnapshot', (json) => {
    if (realSnapshot === null) realSnapshot = structuredClone(json);
    return mutate === null ? json : mutate(structuredClone(json));
  });
  await context.addInitScript((failAll) => {
    const original = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      const target = typeof input === 'string' ? input : (input.url ?? String(input));
      if (!target.includes('/rpc/get_snapshot')) return original(input, init);
      if (failAll) throw new TypeError('Failed to fetch');
      const res = await original(input, init);
      const body = await res.clone().json();
      const changed = await window.__mutateSnapshot(body);
      return new Response(JSON.stringify(changed), { status: res.status, statusText: res.statusText, headers: { 'content-type': 'application/json' } });
    };
  }, abort);
  await page.goto(url + hash);
  await page.waitForTimeout(2500);
  return { context, page, log };
}

/** 画面の表を測る（ブラウザ内で実行）。 */
const measureTable = () => {
  const table = document.querySelector('table.round-table');
  if (table === null) return null;
  const rect = (el) => el.getBoundingClientRect();
  const rows = [...table.tBodies[0].rows].map((row) => ({
    court: row.dataset.court,
    h: Math.round(rect(row).height * 10) / 10,
    cells: [...row.cells].map((c) => ({
      tag: c.tagName,
      cls: c.className,
      text: c.textContent.trim(),
      colspan: c.colSpan,
      title: c.getAttribute('title'),
      x: Math.round(rect(c).x * 10) / 10,
      w: Math.round(rect(c).width * 10) / 10,
      h: Math.round(rect(c).height * 10) / 10,
    })),
  }));
  const ancestors = [];
  for (let el = table.parentElement; el !== null; el = el.parentElement) ancestors.push(getComputedStyle(el).overflowX);
  return {
    caption: table.caption === null ? null : table.caption.textContent.trim(),
    headings: [...table.tHead.rows[0].cells].map((c) => `${c.textContent.trim()}|${c.scope}`),
    rows,
    doc: [document.documentElement.scrollWidth, document.documentElement.clientWidth],
    table: [table.scrollWidth, table.clientWidth],
    ancestorsOverflowX: ancestors,
  };
};

/** 色・文字の大きさ・背景を測る（ブラウザ内で実行）。 */
const measureStyle = () => {
  const parse = (s) => (s.match(/[\d.]+/g) ?? []).map(Number);
  const channel = (v) => {
    const x = v / 255;
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  };
  const lum = ([r, g, b]) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
  const ratio = (a, b) => {
    const [hi, lo] = [lum(a), lum(b)].sort((p, q) => q - p);
    return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
  };
  const bgOf = (el) => {
    for (let e = el; e !== null; e = e.parentElement) {
      const p = parse(getComputedStyle(e).backgroundColor);
      if (p.length >= 3 && (p.length < 4 || p[3] > 0)) return p.slice(0, 3);
    }
    return [255, 255, 255];
  };
  const fg = (el) => parse(getComputedStyle(el).color).slice(0, 3);
  const sizes = [...document.querySelectorAll('.round-table .name-cell, .round-table .vs-cell, .round-table .court-badge, .round-table .open, .round-rest')].map((el) => parseFloat(getComputedStyle(el).fontSize));
  const out = { bodyBg: getComputedStyle(document.body).backgroundColor, minFontPx: Math.min(...sizes), textContrast: {}, borderContrast: {}, nowHere: document.documentElement.outerHTML.includes('今ここ') || document.body.innerText.includes('今ここ') };
  const cell = document.querySelector('.round-table .name-cell');
  if (cell !== null) {
    out.textContrast.name = ratio(fg(cell), bgOf(cell));
    const cs = getComputedStyle(cell);
    out.borderContrast.cellBottom = { width: cs.borderBottomWidth, style: cs.borderBottomStyle, ratio: ratio(parse(cs.borderBottomColor).slice(0, 3), bgOf(cell)) };
  }
  const vs = document.querySelector('.round-table .vs-cell');
  if (vs !== null) out.textContrast.vs = ratio(fg(vs), bgOf(vs));
  const open = document.querySelector('.round-table .open');
  if (open !== null) {
    const cs = getComputedStyle(open);
    out.textContrast.open = ratio(fg(open), bgOf(open));
    out.borderContrast.open = { width: cs.borderTopWidth, style: cs.borderTopStyle, ratio: ratio(parse(cs.borderTopColor).slice(0, 3), bgOf(open.parentElement)) };
  }
  return out;
};

/** OPEN の枠の収まりを測る（ブラウザ内で実行）。 */
const measureOpen = () =>
  [...document.querySelectorAll('.round-table .open')].map((open) => {
    const cell = open.closest('td').getBoundingClientRect();
    const box = open.getBoundingClientRect();
    const cs = getComputedStyle(open);
    const range = document.createRange();
    range.selectNodeContents(open);
    return {
      text: open.textContent,
      insideCell: box.left >= cell.left - 0.5 && box.right <= cell.right + 0.5,
      box: [Math.round(box.left * 10) / 10, Math.round(box.right * 10) / 10],
      cell: [Math.round(cell.left * 10) / 10, Math.round(cell.right * 10) / 10],
      lineBoxes: range.getClientRects().length,
      whiteSpace: cs.whiteSpace,
      borderStyle: cs.borderTopStyle,
      borderWidth: cs.borderTopWidth,
    };
  });

const approx = (a, b, tol = 0.6) => Math.abs(a - b) <= tol;
const letters = (rows) => rows.map((r) => r.court).join('');

const browser = await chromium.launch({ channel: 'chrome' });
mkdirSync(EVI, { recursive: true });

// ---- RT-01/02/04/05/09/10: 本番の「テスト」イベント（読み取りのみ・書き換えなし）幅360px・320px ----
const baseline = {};
for (const width of [360, 320]) {
  const { context, page, log } = await openPage(browser, { width });
  const t = await page.evaluate(measureTable);
  const s = await page.evaluate(measureStyle);
  const aria = await page.locator('table.round-table').ariaSnapshot();
  const text = await page.evaluate(() => document.body.innerText);
  const rest = await page.locator('.round-rest').innerText();
  baseline[width] = t;
  await shot(page, `RT-01-real-${width}`);
  writeFileSync(resolve(EVI, `RT-10-aria-${width}.txt`), aria, 'utf8');
  const members = realSnapshot.roster.members;
  const cur = realSnapshot.event.current_round;
  const rowsOk = t.rows.length === 3 && letters(t.rows) === 'ABC';
  const cellsOk = t.rows.every((r) => r.cells.length === 6 && r.cells[0].tag === 'TH' && [1, 2, 4, 5].every((i) => r.cells[i].cls.includes('name-cell') && members.includes(r.cells[i].text)));
  rec(`RT-01@${width}`, rowsOk && cellsOk, { round: cur, rows: t.rows.map((r) => [r.court, ...r.cells.slice(1).map((c) => c.text)]), snapshotCalls: log.snapshotCalls });
  const vsOk = t.rows.every((r) => r.cells[3].text === 'vs');
  const taiAt = [...text.matchAll(/対/g)].map((m) => text.slice(Math.max(0, m.index - 6), m.index + 6));
  rec(`RT-02@${width}`, vsOk && taiAt.length === 0, { vs: t.rows.map((r) => r.cells[3].text), taiOccurrences: taiAt });
  const playing = new Set(realSnapshot.matches.filter((m) => m.round === cur).flatMap((m) => m.slots));
  const restExpected = members.filter((n) => !playing.has(n));
  rec(`RT-04a@${width}`, rest.startsWith('休憩') && restExpected.every((n) => rest.includes(n)) && rest.includes('、'), { rest, expectedCount: restExpected.length });
  const scrollOk = t.doc[0] <= t.doc[1] && t.table[0] <= t.table[1] && t.doc[1] === width && !t.ancestorsOverflowX.some((v) => v === 'auto' || v === 'scroll');
  rec(`RT-05@${width}`, scrollOk, { doc: t.doc, table: t.table, ancestorsOverflowX: [...new Set(t.ancestorsOverflowX)] });
  const styleOk = s.bodyBg === 'rgb(255, 255, 255)' && s.minFontPx >= 16 && s.textContrast.name >= 4.5 && s.textContrast.vs >= 4.5 && !s.nowHere && (parseFloat(s.borderContrast.cellBottom.width) === 0 || s.borderContrast.cellBottom.ratio >= 3);
  rec(`RT-09@${width}`, styleOk, s);
  const count = (re) => (aria.match(re) ?? []).length;
  const ariaOk = t.caption !== null && t.caption.length > 0 && t.headings.length === 6 && t.headings.every((h) => h.endsWith('|col')) && count(/columnheader/g) === 6 && count(/rowheader/g) === 3 && count(/\bcell\b/g) >= 12;
  rec(`RT-10@${width}`, ariaOk, { caption: t.caption, headings: t.headings, columnheader: count(/columnheader/g), rowheader: count(/rowheader/g), cell: count(/\bcell\b/g) });
  rec(`RG-06b@${width}`, log.snapshotCalls >= 1 && log.failed.length === 0 && log.errors.length === 0, { snapshotCalls: log.snapshotCalls, failed: log.failed, errors: log.errors });
  await context.close();
}

// ---- RT-03: コート C の試合を無しにする ----
for (const width of [360, 320]) {
  const cur = realSnapshot.event.current_round;
  const { context, page } = await openPage(browser, { width, mutate: (j) => ((j.matches = j.matches.filter((m) => !(m.round === cur && m.court === 'C'))), j) });
  const t = await page.evaluate(measureTable);
  await shot(page, `RT-03-courtC-none-${width}`);
  const c = t.rows.find((r) => r.court === 'C');
  const a = t.rows.find((r) => r.court === 'A');
  const ok = c !== undefined && c.cells.length === 2 && c.cells[0].tag === 'TH' && c.cells[0].text.includes('C') && c.cells[1].text === '—' && c.cells[1].colspan === 5 && approx(c.h, a.h, 1) && letters(t.rows) === 'ABC';
  rec(`RT-03@${width}`, ok, { rowC: c, heightA: a.h });
  await context.close();
}

// ---- RT-06: OPEN の枠（コート B の1人目とペア1…ペア2の2人目を OPEN） ----
const cur0 = realSnapshot.event.current_round;
const openMutate = (j) => {
  const m = j.matches.find((x) => x.round === cur0 && x.court === 'B');
  m.slots[0] = null;
  m.slots[3] = null;
  return j;
};
for (const width of [360, 320]) {
  const { context, page } = await openPage(browser, { width, mutate: openMutate });
  const open = await page.evaluate(measureOpen);
  const t = await page.evaluate(measureTable);
  const s = await page.evaluate(measureStyle);
  await shot(page, `RT-06-open-${width}`);
  const openTitles = await page.evaluate(() => [...document.querySelectorAll('.round-table .open')].map((o) => o.closest('td').getAttribute('title')));
  rec(`NF-03c@${width}`, openTitles.length === 2 && openTitles.every((x) => x === null), { openTitles });
  const ok = open.length === 2 && open.every((o) => o.text === 'OPEN' && o.insideCell && o.lineBoxes === 1 && o.whiteSpace === 'nowrap' && o.borderStyle === 'dashed' && parseFloat(o.borderWidth) >= 3) && t.doc[0] <= t.doc[1] && s.borderContrast.open.ratio >= 3;
  rec(`RT-06@${width}`, ok, { rowHeights: t.rows.map((r) => [r.court, r.h]), open, doc: t.doc, openBorder: s.borderContrast.open, openTextContrast: s.textContrast.open });
  await context.close();
}

// ---- RT-07: 自分の名前の強調（マスの中・休憩者の中） ----
const playing0 = realSnapshot.matches.filter((m) => m.round === cur0).flatMap((m) => m.slots);
const selfPlaying = playing0[1];
const selfRest = realSnapshot.roster.members.find((n) => !playing0.includes(n));
const selfInfo = () => {
  const els = [...document.querySelectorAll('[data-self="true"]')];
  return els.map((el) => {
    const cs = getComputedStyle(el);
    return { text: el.textContent, inCell: el.closest('td') !== null, inRest: el.closest('.round-rest') !== null, weight: cs.fontWeight, underline: cs.textDecorationLine, bg: cs.backgroundColor };
  });
};
for (const [label, name] of [['cell', selfPlaying], ['rest', selfRest]]) {
  const { context, page } = await openPage(browser, { width: 360, selected: name });
  const info = await page.evaluate(selfInfo);
  await shot(page, `RT-07-self-${label}`);
  const ok = info.length === 1 && info[0].text === name && (label === 'cell' ? info[0].inCell : info[0].inRest) && Number(info[0].weight) >= 700 && info[0].underline.includes('underline') && info[0].bg !== 'rgba(0, 0, 0, 0)';
  rec(`RT-07-${label}`, ok, { name, info });
  await context.close();
}

// ---- RT-08 / RG-03 / NF-03(実データ全ラウンド): 現在ラウンドの印・切替・戻る・title ----
{
  const { context, page } = await openPage(browser, { width: 360 });
  const heading = () => page.locator('.round-heading').innerText();
  const state = () => page.evaluate(() => { const s = document.querySelector('.round-view'); return { current: s.dataset.current, ariaCurrent: s.getAttribute('aria-current'), round: s.dataset.round, back: document.querySelectorAll('#round-nav-back').length, prevDisabled: document.getElementById('round-nav-prev').getAttribute('aria-disabled'), nextDisabled: document.getElementById('round-nav-next').getAttribute('aria-disabled'), prevNativeDisabled: document.getElementById('round-nav-prev').disabled }; });
  const titles = () => page.evaluate(() => [...document.querySelectorAll('.round-table td.name-cell')].map((td) => ({ open: td.querySelector('.open') !== null, text: td.textContent.trim(), title: td.getAttribute('title') })));
  const h0 = await heading();
  const s0 = await state();
  const nowHere = await page.evaluate(() => document.documentElement.outerHTML.includes('今ここ'));
  rec('RT-08a', h0.includes('▶') && s0.current === 'true' && s0.ariaCurrent === 'true' && s0.back === 0 && !nowHere, { heading: h0, state: s0, nowHere });
  await page.click('#round-nav-next');
  await page.waitForTimeout(300);
  const h1 = await heading();
  const s1 = await state();
  await shot(page, 'RT-08-other-round');
  await page.click('#round-nav-back');
  await page.waitForTimeout(300);
  const h2 = await heading();
  rec('RT-08b', !h1.includes('▶') && s1.current === 'false' && s1.back === 1 && h2 === h0, { other: h1, otherState: s1, afterBack: h2 });
  await page.click('#round-nav-prev');
  await page.waitForTimeout(300);
  const sP = await state();
  await page.click('#round-nav-prev', { force: true });
  await page.waitForTimeout(300);
  const sP2 = await state();
  rec('RG-03a', sP.round === '1' && sP.prevDisabled === 'true' && sP2.round === '1' && !sP.prevNativeDisabled, { atRound1: sP, afterSecondClick: sP2 });
  const allTitles = [];
  let bad = [];
  for (let r = 1; r <= 16; r += 1) {
    const st = await state();
    const ts = await titles();
    allTitles.push({ round: st.round, cells: ts.length });
    bad = bad.concat(ts.filter((c) => (c.open ? c.title !== null : c.title !== c.text)).map((c) => ({ round: st.round, ...c })));
    if (r < 16) { await page.click('#round-nav-next'); await page.waitForTimeout(150); }
  }
  const sLast = await state();
  rec('NF-03a', bad.length === 0 && allTitles.every((x) => x.cells === 12), { rounds: allTitles.length, nameCellsPerRound: [...new Set(allTitles.map((x) => x.cells))], mismatches: bad });
  rec('RG-03b', sLast.round === '16' && sLast.nextDisabled === 'true' && sLast.back === 1, { atLast: sLast });
  await page.click('#round-nav-back');
  await page.waitForTimeout(300);
  rec('RG-03c', (await heading()) === h0, { afterBack: await heading() });
  await context.close();
}
{
  const { context, page } = await openPage(browser, { width: 360, mutate: (j) => ((j.event.current_round = 0), j) });
  const h = await page.locator('.round-heading').innerText();
  await shot(page, 'RT-08-notstarted');
  rec('RT-08c', h.includes('R1') && h.includes('未開始') && !h.includes('▶'), { heading: h });
  await context.close();
}
{
  const { context, page } = await openPage(browser, { width: 360, mutate: (j) => ((j.matches = []), j) });
  const text = await page.evaluate(() => document.body.innerText);
  const tables = await page.evaluate(() => document.querySelectorAll('table').length);
  await shot(page, 'RT-08-no-matchtable');
  rec('RT-08d', text.includes('試合表はまだ登録されていません') && tables === 0, { tables, snippet: text.slice(0, 120) });
  await context.close();
}

// ---- RT-11 欠席者 / RT-04b 休憩者なし ----
{
  const target = playing0[3];
  const mutate = (j) => {
    // UR-036: 欠席開始ラウンド以降の同じ名前の枠は、すべて OPEN にする
    for (const m of j.matches) {
      if (m.round >= cur0) m.slots = m.slots.map((s) => (s === target ? null : s));
    }
    j.roster.absent = [{ name: target, from_round: cur0 }];
    return j;
  };
  const { context, page } = await openPage(browser, { width: 360, mutate });
  const rest = await page.evaluate(() => document.querySelector('.round-rest')?.innerText ?? `(.round-rest なし) ${document.body.innerText.slice(0, 200)}`);
  const open = await page.evaluate(measureOpen);
  await shot(page, 'RT-11-absent');
  rec('RT-11', !rest.includes(target) && open.length === 1 && open[0].text === 'OPEN', { absent: target, rest, openCount: open.length });
  await context.close();
}
{
  const mutate = (j) => {
    // 1ラウンドだけのイベントにして、全員が出場する（休憩者がいない）状態にする
    j.matches = j.matches.filter((m) => m.round === cur0).map((m) => ({ ...m, round: 1 }));
    j.event.round_count = 1;
    j.event.current_round = 1;
    j.roster.members = [...new Set(j.matches.flatMap((m) => m.slots))];
    j.roster.team1 = j.roster.members;
    return j;
  };
  const { context, page } = await openPage(browser, { width: 360, mutate });
  const rest = await page.evaluate(() => document.querySelector('.round-rest')?.innerText ?? `(.round-rest なし) ${document.body.innerText.slice(0, 200)}`);
  await shot(page, 'RT-04-no-rest');
  rec('RT-04b', rest.trim() === '休憩者なし', { rest });
  await context.close();
}

// ---- NF-01/02/03b: 20文字の名前×4（コート A）。OPEN には title が無い（コート B の1枚を OPEN） ----
const LONG_TAIL = 'あいうえおかきくけこさしすせそたちつて';
const longNames = [0, 1, 2, 3].map((i) => `${i}${LONG_TAIL}`);
for (const width of [360, 320]) {
  const mutate = (j) => {
    const a = j.matches.find((x) => x.round === cur0 && x.court === 'A');
    a.slots = [...longNames];
    j.roster.members = [...j.roster.members, ...longNames];
    j.roster.team1 = j.roster.members;
    return j;
  };
  const { context, page } = await openPage(browser, { width, mutate });
  const t = await page.evaluate(measureTable);
  const names = await page.evaluate(() => [...document.querySelectorAll('.round-table tr[data-court="A"] .name')].map((el) => { const cs = getComputedStyle(el); return { text: el.textContent, len: el.textContent.length, title: el.closest('td').getAttribute('title'), clientH: el.clientHeight, scrollH: el.scrollHeight, lineHeight: cs.lineHeight, lineClamp: cs.webkitLineClamp, overflow: cs.overflow }; }));
  const openTitle = [null];
  await shot(page, `NF-01-long-${width}`);
  const base = baseline[width];
  const same = ['B', 'C'].every((court) => {
    const r = t.rows.find((x) => x.court === court);
    const b = base.rows.find((x) => x.court === court);
    return approx(r.h, b.h, 0.6) && r.cells.every((c, i) => approx(c.x, b.cells[i].x) && approx(c.w, b.cells[i].w));
  });
  const rowA = t.rows.find((x) => x.court === 'A');
  const colsOk = rowA.cells.every((c, i) => approx(c.x, base.rows[0].cells[i].x) && approx(c.w, base.rows[0].cells[i].w));
  const lh = parseFloat(names[0].lineHeight);
  const clamped = names.every((n) => n.lineClamp === '2' && n.overflow === 'hidden' && n.clientH <= lh * 2 + 1);
  rec(`NF-01@${width}`, same && colsOk && clamped && t.doc[0] <= t.doc[1], { rowHeights: t.rows.map((r) => [r.court, r.h]), baselineHeights: base.rows.map((r) => [r.court, r.h]), rowsBCUnchanged: same, columnsOfRowAUnchanged: colsOk, names, doc: t.doc });
  rec(`NF-02@${width}`, names.length === 4 && names.every((n, i) => n.len === 20 && n.text === longNames[i]), { lengths: names.map((n) => n.len), truncatedVisually: names.map((n) => n.scrollH > n.clientH) });
  rec(`NF-03b@${width}`, names.every((n, i) => n.title === longNames[i]), { titles: names.map((n) => n.title) });
  await context.close();
}

// ---- RG-01/02/04/05: 既存機能 ----
{
  const { context, page } = await openPage(browser, { width: 360, hash: '#/' });
  const r = await page.evaluate(() => ({ tabs: [...document.querySelectorAll('[role=tab]')].map((t) => t.textContent.trim()), tables: document.querySelectorAll('table').length, hasPickBtn: document.body.innerText.includes('名前を選ぶ'), footer: document.querySelector('footer')?.innerText ?? '', header: document.querySelector('header')?.innerText ?? '', scroll: [document.documentElement.scrollWidth, document.documentElement.clientWidth], bg: getComputedStyle(document.body).backgroundColor }));
  await shot(page, 'RG-01-home');
  rec('RG-01', r.tabs.join('/') === '自分の試合/現在ラウンド' && r.tables === 0 && r.hasPickBtn && r.footer.includes('更新') && r.scroll[0] <= r.scroll[1] && r.bg === 'rgb(255, 255, 255)', r);
  await context.close();
}
{
  const { context, page } = await openPage(browser, { width: 360, hash: '#/', selected: playing0[1] });
  const r = await page.evaluate(() => ({ text: document.querySelector('main')?.innerText ?? '', badges: document.querySelectorAll('.court-badge').length, tables: document.querySelectorAll('table').length, scroll: [document.documentElement.scrollWidth, document.documentElement.clientWidth] }));
  await shot(page, 'RG-02-home-selected');
  rec('RG-02', r.text.includes(playing0[1]) && r.badges >= 1 && r.tables === 0 && r.scroll[0] <= r.scroll[1], { name: playing0[1], badges: r.badges, tables: r.tables, textHead: r.text.slice(0, 200) });
  await context.close();
}
{
  const { context, page } = await openPage(browser, { width: 360, hash: '#/', abort: true });
  await page.waitForTimeout(2500);
  const text = await page.evaluate(() => document.body.innerText);
  await shot(page, 'RG-04-fetch-failed');
  rec('RG-04', text.trim().length > 0 && !text.includes('undefined') && !text.includes('TypeError'), { text: text.slice(0, 200) });
  await context.close();
}
{
  const { context, page, log } = await openPage(browser, { width: 360, hash: '', url: `${BASE}admin/` });
  const r = await page.evaluate(() => ({ text: document.body.innerText.slice(0, 300), inputs: document.querySelectorAll('input').length, buttons: document.querySelectorAll('button').length, scroll: [document.documentElement.scrollWidth, document.documentElement.clientWidth], bg: getComputedStyle(document.body).backgroundColor, title: document.title }));
  await shot(page, 'RG-05-admin-login');
  rec('RG-05', r.inputs >= 1 && r.buttons >= 1 && r.scroll[0] <= r.scroll[1] && r.bg === 'rgb(255, 255, 255)' && log.errors.length === 0, { ...r, errors: log.errors });
  await context.close();
}

// ---- IC-01/02/03: アイコンの参照と取得 ----
const iconLinks = {};
for (const [label, url] of [['viewer', BASE], ['admin', `${BASE}admin/`]]) {
  const { context, page, log } = await openPage(browser, { width: 360, hash: '', url });
  const links = await page.evaluate(() => [...document.querySelectorAll('link[rel~="icon"], link[rel="apple-touch-icon"]')].map((l) => ({ rel: l.rel, sizes: l.sizes.value, type: l.type, href: l.href, attr: l.getAttribute('href') })));
  const fetched = [];
  for (const l of links) {
    const res = await page.request.get(l.href);
    const dims = await page.evaluate((src) => new Promise((ok) => { const im = new Image(); im.onload = () => ok([im.naturalWidth, im.naturalHeight]); im.onerror = () => ok(null); im.src = src; }), l.href);
    fetched.push({ ...l, status: res.status(), contentType: res.headers()['content-type'], bytes: (await res.body()).length, dims });
  }
  iconLinks[label] = fetched;
  const icons = fetched.filter((f) => f.rel === 'icon');
  const touch = fetched.filter((f) => f.rel === 'apple-touch-icon');
  const want = (f) => f.status === 200 && f.contentType === 'image/png' && f.dims !== null && `${f.dims[0]}x${f.dims[1]}` === f.sizes;
  rec(`IC-0${label === 'viewer' ? 1 : 2}`, icons.length === 2 && icons.every(want) && log.failed.length === 0 && log.errors.length === 0, { icons, failedRequests: log.failed, consoleErrors: log.errors, iconResponses: log.iconResponses, title: await page.title() });
  rec(`IC-03-${label}`, touch.length === 1 && touch.every(want) && touch[0].sizes === '180x180', { touch });
  await context.close();
}
rec('IC-03-diff', iconLinks.viewer.find((f) => f.rel === 'apple-touch-icon').attr !== iconLinks.admin.find((f) => f.rel === 'apple-touch-icon').attr, { viewer: iconLinks.viewer.find((f) => f.rel === 'apple-touch-icon').attr, admin: iconLinks.admin.find((f) => f.rel === 'apple-touch-icon').attr });

// ---- IC-04/05/06: 画像の見え方・地色・コントラスト ----
{
  const { context, page } = await openPage(browser, { width: 360, hash: '', url: BASE });
  const names = ['viewer-32', 'viewer-180', 'viewer-192', 'admin-32', 'admin-180', 'admin-192'];
  const info = await page.evaluate(async (list) => {
    const out = {};
    for (const n of list) {
      const im = new Image();
      im.src = `/pickle_league_manager/icons/${n}.png`;
      await im.decode();
      const c = document.createElement('canvas');
      c.width = im.naturalWidth;
      c.height = im.naturalHeight;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(im, 0, 0);
      const d = ctx.getImageData(0, 0, c.width, c.height).data;
      const hist = new Map();
      let transparent = 0;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 255) transparent += 1;
        const k = `${d[i]},${d[i + 1]},${d[i + 2]}`;
        hist.set(k, (hist.get(k) ?? 0) + 1);
      }
      const top = [...hist.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
      const px = (x, y) => [...ctx.getImageData(x, y, 1, 1).data];
      out[n] = { w: c.width, h: c.height, transparent, corner: px(1, 1), top };
    }
    return out;
  }, names);
  const ratio = (a, b) => {
    const ch = (v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
    const lum = ([r, g, b]) => 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
    const [hi, lo] = [lum(a), lum(b)].sort((p, q) => q - p);
    return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
  };
  const rgb = (k) => k.split(',').map(Number);
  const sizes = {};
  const dir = resolve(EVI, '../../../../../../../public/icons');
  const { statSync } = await import('node:fs');
  for (const n of names) sizes[n] = statSync(resolve(dir, `${n}.png`)).size;
  const total = Object.values(sizes).reduce((a, b) => a + b, 0);
  const cAdmin = ratio(rgb(info['admin-192'].top[0][0]), rgb(info['admin-192'].top[1][0]));
  const cViewer = ratio(rgb(info['viewer-192'].top[0][0]), rgb(info['viewer-192'].top[1][0]));
  rec('IC-05', info['admin-180'].corner.join() !== info['viewer-180'].corner.join() && info['admin-32'].corner.join() !== info['viewer-32'].corner.join(), { admin180corner: info['admin-180'].corner, viewer180corner: info['viewer-180'].corner, admin32corner: info['admin-32'].corner, viewer32corner: info['viewer-32'].corner });
  rec('IC-06', Object.values(sizes).every((s) => s <= 50 * 1024) && total <= 200 * 1024 && cAdmin >= 4.5 && cViewer >= 3, { sizes, total, adminTop2: info['admin-192'].top.slice(0, 2), adminContrast: cAdmin, viewerTop2: info['viewer-192'].top.slice(0, 2), viewerContrast: cViewer, transparentPixels: Object.fromEntries(names.map((n) => [n, info[n].transparent])) });
  const sheet = names.map((n) => `<figure style="display:inline-block;margin:8px;font:12px sans-serif"><img src="${BASE}icons/${n}.png" width="${n.endsWith('180') ? 180 : n.endsWith('192') ? 192 : 32}"><figcaption>${n}</figcaption></figure>`).join('');
  const small = ['viewer', 'admin'].map((k) => `<img src="${BASE}icons/${k}-32.png" width="32" style="margin:8px"><img src="${BASE}icons/${k}-32.png" width="48" style="margin:8px">`).join('');
  await page.setContent(`<body style="background:#fff">${sheet}<div>${small}</div></body>`);
  await page.waitForTimeout(800);
  await shot(page, 'IC-04-contact-sheet');
  await context.close();
}

await browser.close();
writeFileSync(OUT, JSON.stringify(results, null, 1), 'utf8');
console.log(`done: ${results.length} records, NG: ${results.filter((r) => !r.ok).map((r) => r.id).join(',') || 'none'}`);
