// 試験書 test-qr-tab-test-plan.md（QRT-01〜08）の自動化。結果は results/test-qr-tab-test-plan.json、スクリーンショットは shots/QRT-xx-n.png。
// 1項目で例外が出ても次へ進む（createRecorder.item が NG として記録する）。PIN は書かない・出さない（環境変数と DB 経由でだけ扱う）。
import { readFileSync } from 'node:fs';
import { BASE_URL, adminUrl, createRecorder, launchBrowser, newDevice, sleep, waitUntil } from './lib/harness.mjs';
import { readFixturesFromEnv, readSeedFromEnv, createFreshTeam } from './lib/seed.mjs';
import { countPracticeMatches, seedMatchEvent } from './lib/db.mjs';
import {
  MATCH_BOTTOM, NO_EVENT_ADMIN, PRACTICE_BOTTOM, bodyText, bottomMemory, bottomTabs, canScroll, clickBottom, contrastRatio,
  hasHorizontalScroll, isLoginScreen, latestRoundSnapshot, loginAndSettle, logout, mainText, noticeText, openAdmin, openBottom,
  openViewer, rosterRows, scrollToBottom, scrollY, selectedBottom, selectedMode, settle, switchMode, tablistCount, viewerState, waitViewer,
} from './lib/admin-ui.mjs';
import { makeRounds, setCourtCount } from './lib/play-ui.mjs';

const seed = readSeedFromEnv();
const fixtures = readFixturesFromEnv();
const browser = await launchBrowser();
const contexts = [];
const rec = createRecorder('test-qr-tab-test-plan');

const QR_ERROR_MESSAGE = 'QRコードを作成できませんでした。URLをコピーして共有してください';
const NO_QR_SAVE_MESSAGE = 'QRコードがないため保存できません。URLをコピーして共有してください';
const COPIED = 'URLをコピーしました';
const MEMORY_KEY = 'pickle.admin.bottomScreen.v1';

/* ---------- 補助 ---------- */
async function device(kind = 'pc') {
  const ctx = await newDevice(browser, kind);
  contexts.push(ctx);
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE_URL }).catch(() => undefined);
  return ctx;
}
/** 新しい端末でログインして落ち着くまで待つ。 */
async function loggedIn(teamId, pin, kind = 'pc') {
  const ctx = await device(kind);
  const page = await ctx.newPage();
  await openAdmin(page);
  await loginAndSettle(page, teamId, pin);
  return { ctx, page };
}
async function ensureMode(page, mode) {
  if ((await selectedMode(page)) !== mode) {
    await switchMode(page, mode);
  }
}
async function appears(page, selector, timeout = 8000) {
  const limit = Date.now() + timeout;
  while (Date.now() < limit) {
    if ((await page.locator(selector).count()) > 0) {
      return true;
    }
    await sleep(250);
  }
  return false;
}
/** QR の canvas が描かれている（黒い点が十分ある）か。 */
async function qrState(page) {
  return page.evaluate(() => {
    const c = document.getElementById('qr-canvas');
    if (c === null) {
      return { exists: false };
    }
    const base = { exists: true, hidden: c.hidden, width: c.width, height: c.height };
    const ctx = c.getContext('2d');
    if (ctx === null || c.hidden) {
      return { ...base, dark: 0 };
    }
    const d = ctx.getImageData(0, 0, c.width, c.height).data;
    let dark = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i] < 60 && d[i + 1] < 60 && d[i + 2] < 60 && d[i + 3] > 200) {
        dark += 1;
      }
    }
    return { ...base, dark };
  });
}
async function waitQrDrawn(page, timeout = 10000) {
  await waitUntil(async () => {
    const s = await qrState(page);
    return s.exists && !s.hidden && s.dark > 500;
  }, { timeout, description: 'QRコードが描かれる' });
}
async function urlVisible(page, teamId) {
  const input = page.locator('#public-url');
  if (!(await input.isVisible())) {
    throw new Error('URL の表示欄が見えません');
  }
  const url = await input.inputValue();
  if (!(url.startsWith('http') && url.includes(`team=${encodeURIComponent(teamId)}`))) {
    throw new Error(`URL に ?team=<チームID> が付いていません（${url.replace(/\?.*$/, '?…')}）`);
  }
  return url;
}
/** 「QR」の画面の基本内容（URL・QR・前日確認の案内）を確かめる。 */
async function checkShareBasics(it, page, teamId) {
  const url = await urlVisible(page, teamId);
  it.check(true, `URL が表示され ?team=<チームID> が付いている（${url.split('?')[0]}?team=…）`);
  await waitQrDrawn(page);
  const q = await qrState(page);
  it.check(q.dark > 500, `QRコードが描かれている（canvas ${q.width}x${q.height}、黒点 ${q.dark}）`);
  const text = await bodyText(page);
  it.check(text.includes('前日確認') && text.includes('1週間アクセスがない'), '前日確認の案内が出ている');
  return url;
}
async function checkCopyAndSave(it, page, url) {
  await page.click('[data-action=copy-url]');
  await waitUntil(async () => ((await page.locator('#copy-status').textContent()) ?? '').trim() !== '', { timeout: 5000, description: 'コピーの通知' });
  const status = ((await page.locator('#copy-status').textContent()) ?? '').trim();
  it.check(status === COPIED, `コピーの通知「${status}」`);
  const clip = await page.evaluate(() => navigator.clipboard.readText()).catch(() => null);
  if (clip !== null) {
    it.check(clip === url, 'クリップボードの内容が表示中の URL と一致');
  }
  const [download] = await Promise.all([page.waitForEvent('download', { timeout: 10000 }), page.click('[data-action=save-qr]')]);
  const file = await download.path();
  const head = readFileSync(file).subarray(0, 8).toString('hex');
  it.check(head === '89504e470d0a1a0a', `PNG がダウンロードされる（ファイル名 ${download.suggestedFilename()}、PNG 署名一致）`);
}

/* ---------- 試験用チーム ---------- */
const matchTeam = await createFreshTeam(seed.devPin, 'qrm');
await seedMatchEvent(matchTeam.teamId);

/* ================= QRT-01 ================= */
await rec.item('QRT-01', '交流戦の下部タブ5つ目が「QR」で「共有」がない', async (it) => {
  const { page } = await loggedIn(matchTeam.teamId, matchTeam.operatorPin);
  it.watch(page);
  await ensureMode(page, 'match');
  const tabs = await bottomTabs(page);
  const labels = tabs.map((t) => t.text);
  it.observe(`下部タブ(左から): ${tabs.map((t) => `${t.icon}${t.text}`).join(' / ')}`);
  it.check(JSON.stringify(labels) === JSON.stringify(MATCH_BOTTOM), `左から ${MATCH_BOTTOM.join('・')} の5項目`);
  it.check(tabs[4].icon === '▣', '5つ目のアイコンは従来どおり（▣）');
  await it.shot(page, '交流戦の下部タブ');
  for (const label of MATCH_BOTTOM) {
    await openBottom(page, label);
    const all = `${await bodyText(page)} ${await page.locator('[aria-label],[title]').evaluateAll((els) => els.map((e) => `${e.getAttribute('aria-label') ?? ''} ${e.getAttribute('title') ?? ''}`).join(' '))}`;
    it.check(!all.includes('共有'), `「${label}」の画面（属性の読み上げ名含む）に「共有」の文字がない`);
  }
  await it.shot(page, 'QR タブ');
});

/* ================= QRT-02 ================= */
await rec.item('QRT-02', '交流戦の「QR」でURL・QR・コピー・保存・案内', async (it) => {
  const { page } = await loggedIn(matchTeam.teamId, matchTeam.operatorPin);
  it.watch(page);
  await ensureMode(page, 'match');
  await openBottom(page, 'QR');
  const url = await checkShareBasics(it, page, matchTeam.teamId);
  await it.shot(page, '手順1: QRタブ');
  await checkCopyAndSave(it, page, url);
  await it.shot(page, '手順2・3: コピー・保存後');

  // 手順4: QR 生成失敗。まず qrcode の動的 import（assets/*.js）を abort する
  const { page: p2 } = await loggedIn(matchTeam.teamId, matchTeam.operatorPin);
  it.watch(p2);
  await ensureMode(p2, 'match');
  await openBottom(p2, '進行');
  const failed = [];
  const aborted = [];
  p2.on('requestfailed', (r) => failed.push(r.url()));
  await p2.route('**/assets/*.js', (route) => {
    aborted.push(route.request().url());
    return route.abort();
  });
  await clickBottom(p2, 'QR');
  let reproduced = await appears(p2, '[data-qr-error]:not([hidden])', 8000);
  it.observe(`方法1(assets/*.js を abort): 中止した要求 ${aborted.length} 件、requestfailed ${failed.length} 件、qrcode を含む URL: ${[...aborted, ...failed].filter((u) => u.includes('qrcode')).map((u) => u.split('/').pop()).join(',') || 'なし'}、js 名: ${[...new Set(aborted.map((u) => u.split('/').pop()))].join(',') || 'なし'}`);
  let page4 = p2;
  if (!reproduced) {
    // 補助: 画面上で getContext を null にして toCanvas を失敗させる
    const { page: p3 } = await loggedIn(matchTeam.teamId, matchTeam.operatorPin);
    it.watch(p3);
    await ensureMode(p3, 'match');
    await openBottom(p3, '進行');
    await p3.evaluate(() => {
      HTMLCanvasElement.prototype.getContext = () => null;
    });
    await clickBottom(p3, 'QR');
    reproduced = await appears(p3, '[data-qr-error]:not([hidden])', 8000);
    it.observe(`方法2(getContext を null): 失敗案内の表示 ${reproduced}`);
    page4 = p3;
  }
  if (!reproduced) {
    await it.shot(page4, '手順4: 失敗を再現できなかった画面');
    it.scope('手順4・5は QR 生成失敗を再現できなかったため未実施（単体／ブラウザ試験の合格結果で代替判定が必要）。手順1〜3は実施。');
    return;
  }
  const alertText = ((await page4.locator('[data-qr-error]').textContent()) ?? '').trim();
  const role = await page4.locator('[data-qr-error]').getAttribute('role');
  it.check(alertText === QR_ERROR_MESSAGE && role === 'alert', `案内文「${alertText}」が role=alert で出る`);
  const q = await qrState(page4);
  it.check(q.hidden === true || q.dark === 0, 'QRコードが消えている');
  const u = await urlVisible(page4, matchTeam.teamId);
  await page4.click('[data-action=copy-url]');
  await waitUntil(async () => ((await page4.locator('#copy-status').textContent()) ?? '').trim() === COPIED, { timeout: 5000, description: '失敗時もコピーの通知' });
  it.check(u.length > 0, '手順5: URL の表示とコピーが使える');
  await page4.click('[data-action=save-qr]');
  await waitUntil(async () => (await noticeText(page4)) !== null, { timeout: 5000, description: '保存失敗の通知' });
  const n = await noticeText(page4);
  it.check(n?.includes(NO_QR_SAVE_MESSAGE) === true, `QRなしで保存を押すと通知「${n}」`);
  await it.shot(page4, '手順4・5: QR生成失敗の画面');
});

/* ================= QRT-03 ================= */
await rec.item('QRT-03', 'イベントなしでもURLとQRが出る', async (it) => {
  const team = fixtures.teams.noEvent;
  const { page } = await loggedIn(team.teamId, fixtures.pin);
  it.watch(page);
  await ensureMode(page, 'match');
  await openBottom(page, 'QR');
  await checkShareBasics(it, page, team.teamId);
  const qrMain = await mainText(page);
  it.check(!qrMain.includes(NO_EVENT_ADMIN), 'QRタブは「現在のイベントがありません」に置き換わっていない');
  await it.shot(page, '手順1: イベントなしチームの QR');
  for (const label of ['進行', '編集', '取込', '設定']) {
    await openBottom(page, label);
    const t = await mainText(page);
    it.check(t.includes(NO_EVENT_ADMIN), `「${label}」は「${NO_EVENT_ADMIN}」の案内`);
    it.check((await page.locator('#qr-canvas').count()) === 0, `「${label}」に QR は出ない`);
    await it.shot(page, `手順2: ${label}`);
  }
});

/* ================= QRT-04 ================= */
const BOARD_RE = /\/rest\/v1\/(events|matches|roster_members)(\?|\/|$)/;
async function loadingAndFailure(it, page, teamId, { pattern, openHash }) {
  // 遅延: 12 秒止めて、その間に URL と QR が出ることを見る
  let released = false;
  let delayed = 0;
  await page.route(pattern, async (route) => {
    delayed += 1;
    await sleep(12000);
    released = true;
    await route.continue().catch(() => undefined);
  });
  await openHash();
  const found = await appears(page, '#public-url', 9000);
  const early = !released;
  await it.shot(page, '取得を遅延させた間の画面');
  it.observe(`遅延: 止めた要求 ${delayed} 件、URL 表示欄が出た=${found}、取得完了前=${early}`);
  if (!found) {
    throw new Error('取得を遅延させた間に URL・QR が出ない（ログイン画面になった可能性: ' + (await isLoginScreen(page)) + '）');
  }
  await waitQrDrawn(page, 5000);
  await urlVisible(page, teamId);
  it.check(early && delayed > 0, '取得が終わる前の状態で URL と QR が出ている');
  await page.unroute(pattern);
  await sleep(13000);
  // 失敗: 通信を abort
  const abortedUrls = [];
  await page.route(pattern, (route) => {
    abortedUrls.push(new URL(route.request().url()).pathname);
    return route.abort();
  });
  await openHash();
  const found2 = await appears(page, '#public-url', 12000);
  await sleep(1500);
  await it.shot(page, '取得を失敗させた画面');
  it.observe(`失敗: 中止した要求 ${abortedUrls.length} 件（${[...new Set(abortedUrls)].join(',')}）、URL 表示欄が出た=${found2}`);
  if (!found2) {
    throw new Error('取得失敗の状態で URL・QR が出ない');
  }
  await waitQrDrawn(page, 5000);
  await urlVisible(page, teamId);
  it.check(abortedUrls.length > 0, '取得失敗を実際に起こせた（中止した要求がある）');
  it.check(true, '取得失敗でも URL と QR が出ている');
}
await rec.item('QRT-04', '試合表の読み込み中・失敗でも「QR」が出る', async (it) => {
  const { page } = await loggedIn(matchTeam.teamId, matchTeam.operatorPin);
  it.watch(page);
  await ensureMode(page, 'match');
  await openBottom(page, 'QR');
  await loadingAndFailure(it, page, matchTeam.teamId, {
    pattern: BOARD_RE,
    openHash: async () => {
      await page.reload({ waitUntil: 'domcontentloaded' });
    },
  });
});

/* ================= QRT-05 ================= */
async function tabMetrics(page) {
  return page.evaluate(() => {
    const effectiveBg = (el) => {
      for (let n = el; n !== null; n = n.parentElement) {
        const m = /rgba?\(([^)]*)\)/.exec(getComputedStyle(n).backgroundColor);
        if (m !== null) {
          const parts = m[1].split(/[ ,/]+/).filter(Boolean);
          const a = parts.length > 3 ? Number(parts[3]) : 1;
          if (a > 0.5) {
            return `rgb(${parts[0]}, ${parts[1]}, ${parts[2]})`;
          }
        }
      }
      return 'rgb(255, 255, 255)';
    };
    const nav = document.querySelector('nav.tabbar');
    const nr = nav.getBoundingClientRect();
    const tabs = [...nav.querySelectorAll('[role=tab]')].map((el) => {
      const r = el.getBoundingClientRect();
      const node = [...el.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim() !== '');
      const range = document.createRange();
      if (node !== undefined) {
        range.selectNodeContents(node);
      }
      const tr = node === undefined ? null : range.getBoundingClientRect();
      const s = getComputedStyle(el);
      return {
        text: el.lastChild?.textContent ?? '',
        icon: el.querySelector('b')?.textContent ?? '',
        iconVisible: el.querySelector('b') !== null && el.querySelector('b').getBoundingClientRect().width > 0,
        selected: el.getAttribute('aria-selected') === 'true',
        height: r.height,
        left: r.left,
        right: r.right,
        textLeft: tr?.left ?? null,
        textRight: tr?.right ?? null,
        clipped: el.scrollWidth > el.clientWidth + 1 || (tr !== null && (tr.left < r.left - 0.5 || tr.right > r.right + 0.5 || tr.left < nr.left - 0.5 || tr.right > nr.right + 0.5)),
        fontWeight: s.fontWeight,
        border: `${s.borderTopWidth}/${s.borderBottomWidth}/${s.borderLeftWidth} ${s.borderBottomStyle}`,
        textDecoration: s.textDecorationLine,
        boxShadow: s.boxShadow,
        background: effectiveBg(el),
        color: s.color,
        fontSize: s.fontSize,
      };
    });
    const ns = getComputedStyle(nav);
    return { nav: { left: nr.left, right: nr.right, top: nr.top, bottom: nr.bottom, position: ns.position, innerHeight: window.innerHeight, innerWidth: window.innerWidth }, tabs };
  });
}
async function grayShot(it, page, label) {
  await page.addStyleTag({ content: 'html{filter:grayscale(1) !important}' }).then(async (handle) => {
    await sleep(200);
    await it.shot(page, `${label}（白黒化）`);
    await handle.evaluate((el) => el.remove());
  });
}
await rec.item('QRT-05', '練習の下部タブが4項目・「QR」で同じ内容', async (it) => {
  const team = fixtures.teams.r20;
  const { page } = await loggedIn(team.teamId, fixtures.pin);
  it.watch(page);
  await ensureMode(page, 'practice');
  await openBottom(page, '試合');
  const problems = [];
  for (const [width, height] of [[1024, 800], [360, 740], [320, 640]]) {
    await page.setViewportSize({ width, height });
    await sleep(400);
    for (const select of ['QR', '名簿']) {
      await openBottom(page, select);
      const m = await tabMetrics(page);
      const labels = m.tabs.map((t) => t.text);
      const scroll = await hasHorizontalScroll(page);
      const minH = Math.min(...m.tabs.map((t) => t.height));
      const sel = m.tabs.find((t) => t.selected);
      const others = m.tabs.filter((t) => !t.selected);
      let ratio = null;
      try {
        ratio = Math.min(...others.map((o) => contrastRatio(sel.background, o.background)));
      } catch {
        ratio = null;
      }
      const noncolor = others.map((o) => `${o.text}:weight=${o.fontWeight},border=${o.border},deco=${o.textDecoration},shadow=${o.boxShadow === 'none' ? 'none' : 'あり'}`).join(' | ');
      it.observe(`幅${width} 選択=${select}: 項目 ${labels.join('・')}、全項目に文字とアイコン=${m.tabs.every((t) => t.text !== '' && t.icon !== '' && t.iconVisible)}、欠け=${m.tabs.some((t) => t.clipped)}、横スクロール=${scroll}、最小高さ=${minH.toFixed(1)}px、tabbar position=${m.nav.position}`);
      it.observe(`幅${width} 選択=${select}: 選択タブ weight=${sel?.fontWeight},border=${sel?.border},deco=${sel?.textDecoration},shadow=${sel?.boxShadow === 'none' ? 'none' : 'あり'},背景=${sel?.background} / 他タブ ${noncolor} / 背景輝度比(白黒でも不変)=${ratio === null ? '不明' : ratio.toFixed(2)}`);
      if (JSON.stringify(labels) !== JSON.stringify(PRACTICE_BOTTOM)) problems.push(`幅${width}: 項目が ${labels.join('・')}`);
      if (m.tabs.some((t) => t.clipped)) problems.push(`幅${width}: 文字が欠ける`);
      if (scroll) problems.push(`幅${width}: 横スクロールあり`);
      if (minH < 56) problems.push(`幅${width}: 高さ ${minH.toFixed(1)}px < 56`);
      if (!m.tabs.every((t) => t.text !== '' && t.icon !== '')) problems.push(`幅${width}: アイコンか文字がない項目`);
      if (m.nav.position !== 'fixed') problems.push(`幅${width}: 固定されていない(${m.nav.position})`);
      if (ratio === null || ratio < 3) problems.push(`幅${width} 選択=${select}: 白黒にすると選択中を区別しにくい（背景輝度比 ${ratio === null ? '不明' : ratio.toFixed(2)} < 3）`);
      await it.shot(page, `幅${width} 選択=${select}`);
      await grayShot(it, page, `幅${width} 選択=${select}`);
    }
  }
  // 手順2: QR の内容と操作
  await page.setViewportSize({ width: 1024, height: 800 });
  await openBottom(page, 'QR');
  const url = await checkShareBasics(it, page, team.teamId);
  await checkCopyAndSave(it, page, url);
  // 手順3: スクロールしても固定
  await page.setViewportSize({ width: 360, height: 740 });
  await openBottom(page, '名簿');
  const can = await canScroll(page);
  const gap = async () => page.evaluate(() => window.innerHeight - document.querySelector('nav.tabbar').getBoundingClientRect().bottom);
  const before = await gap();
  await scrollToBottom(page);
  const after = await gap();
  const y = await scrollY(page);
  it.observe(`スクロール: 縦にスクロール可=${can}、scrollY=${y}、下端からの距離 前=${before.toFixed(1)} 後=${after.toFixed(1)}`);
  await it.shot(page, '下までスクロールした後');
  if (!can || y <= 0) problems.push('スクロール試験: ページが縦にスクロールできなかった');
  else if (Math.abs(before - after) > 1) problems.push(`スクロールで下部タブの位置が動いた（${before.toFixed(1)} → ${after.toFixed(1)}）`);
  // 手順4: アクセシビリティ
  await openBottom(page, '試合');
  const tl = await tablistCount(page);
  const tabsBefore = await page.getByRole('tab').count();
  const selBefore = await page.getByRole('tab', { selected: true }).allTextContents();
  await clickBottom(page, 'QR');
  const selAfter = await page.getByRole('tab', { selected: true }).allTextContents();
  const snap = await page.locator('nav.tabbar').ariaSnapshot().catch(() => '(ariaSnapshot 取得不可)');
  it.observe(`アクセシビリティ: tablist=${tl}、tab=${tabsBefore}、選択状態 前=[${selBefore.map((t) => t.trim())}] 後=[${selAfter.map((t) => t.trim())}]`);
  it.observe(`ariaSnapshot: ${snap.replace(/\s+/g, ' ')}`);
  if (tl !== 1 || tabsBefore !== 4) problems.push(`tablist ${tl} 個・tab ${tabsBefore} 個`);
  if (selBefore.length !== 1 || !selBefore[0].includes('試合') || selAfter.length !== 1 || !selAfter[0].includes('QR')) problems.push('選択状態(aria-selected)が「試合」→「QR」へ移らない');
  if (problems.length > 0) {
    throw new Error(`期待と不一致: ${problems.join(' ／ ')}`);
  }
  it.check(true, '各幅で4項目が欠けず並び、横スクロールなし・高さ56px以上・白黒でも選択が分かり・固定・tablist/aria-selected が通知される');
});

/* ================= QRT-06 ================= */
const PRACTICE_STATE_RE = /\/rest\/v1\/rpc\/practice_get_state/;
await rec.item('QRT-06', '練習の「QR」は読み込み状態やイベントの有無に左右されない', async (it) => {
  const team = await createFreshTeam(seed.devPin, 'qrp');
  const { page } = await loggedIn(team.teamId, team.operatorPin);
  it.watch(page);
  await ensureMode(page, 'practice');
  await openBottom(page, 'QR');
  await loadingAndFailure(it, page, team.teamId, {
    pattern: PRACTICE_STATE_RE,
    openHash: async () => {
      await page.reload({ waitUntil: 'domcontentloaded' });
    },
  });
  // 手順3: 交流戦イベントなしのチーム
  const ne = fixtures.teams.noEvent;
  const { page: p2 } = await loggedIn(ne.teamId, fixtures.pin);
  it.watch(p2);
  await ensureMode(p2, 'practice');
  await openBottom(p2, 'QR');
  await checkShareBasics(it, p2, ne.teamId);
  await it.shot(p2, '手順3: 交流戦イベントなしチームの練習 QR');
});

/* ================= QRT-07 ================= */
function stripVolatile(text) {
  return text.split('\n').map((l) => l.trim()).filter((l) => l !== '' && !/更新|\d{1,2}:\d{2}/.test(l)).join('\n');
}
async function adminSnap(page) {
  await openBottom(page, '名簿');
  const names = (await rosterRows(page)).map((r) => `${r.name}:${r.participating}`);
  await openBottom(page, '試合');
  const round = JSON.stringify(await latestRoundSnapshot(page));
  return { names: names.join(','), round };
}
await rec.item('QRT-07', '「QR」を開閉してもデータと公開ページのモードを変えない', async (it) => {
  const team = await createFreshTeam(seed.devPin, 'qrv');
  const { page } = await loggedIn(team.teamId, team.operatorPin);
  it.watch(page);
  await ensureMode(page, 'practice');
  const members = ['山口', '田中', '佐藤', '鈴木', '高橋', '伊藤', '渡辺', '中村'];
  await openBottom(page, '名簿');
  for (const name of members) {
    await page.fill('#practice-member-name', name);
    await page.click('#practice-member-add');
    await page.locator('.practice-member-list .practice-name', { hasText: name }).first().waitFor({ timeout: 10000 });
  }
  for (const name of members) {
    await page.locator(`button[role=switch][aria-label="${name}の参加"]`).click();
  }
  await sleep(1500);
  await makeRounds(page, 1);
  const vctx = await device('pc');
  const viewer = await vctx.newPage();
  it.watch(viewer);
  await openViewer(viewer, team.teamId);
  await waitViewer(viewer, 'practice', 60000);
  const viewerBefore = stripVolatile(await viewer.innerText('body'));
  const adminBefore = await adminSnap(page);
  const matchesBefore = await countPracticeMatches(team.teamId);
  await it.shot(viewer, '手順1: 公開ページ（QRを開く前）');
  await it.shot(page, '手順1: 運営（QRを開く前）');
  // 手順2・3
  await setCourtCount(page, '4');
  await openBottom(page, '名簿');
  await page.fill('#practice-member-name', '入力途中');
  await openBottom(page, 'QR');
  await sleep(800);
  await openBottom(page, '名簿');
  const kept = await page.inputValue('#practice-member-name');
  await openBottom(page, '試合');
  const court = await page.inputValue('#practice-court-count');
  await it.shot(page, '手順3: QRを開いて試合へ戻った後');
  it.check(kept === '入力途中', `名簿の入力途中の文字が残る（「${kept}」）`);
  it.check(court === '4', `コート数 4 が残る（${court}）`);
  // 手順4
  await sleep(20000);
  const stateAuto = await viewerState(viewer);
  const autoText = stripVolatile(await viewer.innerText('body'));
  await it.shot(viewer, '手順4: 公開ページ（再読み込みなし）');
  await openViewer(viewer, team.teamId);
  await waitViewer(viewer, 'practice', 60000);
  const reloadText = stripVolatile(await viewer.innerText('body'));
  await it.shot(viewer, '手順4: 公開ページ（再読み込み後）');
  it.check(stateAuto === 'practice', '公開ページは練習のまま（再読み込みなし）');
  it.check(autoText === viewerBefore, '公開ページの表示が1と同じ（再読み込みなし）');
  it.check(reloadText === viewerBefore, '公開ページの表示が1と同じ（再読み込み後）');
  // 手順5
  await openAdmin(page);
  await settle(page);
  const adminAfter = await adminSnap(page);
  await it.shot(page, '手順5: 運営（再読み込み後）');
  it.check(adminAfter.names === adminBefore.names, '運営の名簿の表示が1と同じ');
  it.check(adminAfter.round === adminBefore.round, '運営のラウンドの表示が1と同じ');
  const matchesAfter = await countPracticeMatches(team.teamId);
  it.observe(`補足(DB): 練習の記録(試合)件数 前=${matchesBefore} 後=${matchesAfter}`);
  it.check(matchesBefore === matchesAfter, '練習の記録の件数が変わっていない');
});

/* ================= QRT-08 ================= */
async function relogin(page, team) {
  await logout(page);
  await openAdmin(page);
  await loginAndSettle(page, team.teamId, team.operatorPin);
}
await rec.item('QRT-08', '最後に開いた下部画面として「QR」が記憶される', async (it) => {
  const team = await createFreshTeam(seed.devPin, 'qrr');
  await seedMatchEvent(team.teamId);
  const { page } = await loggedIn(team.teamId, team.operatorPin);
  it.watch(page);
  await ensureMode(page, 'match');
  // 交流戦
  await openBottom(page, 'QR');
  await openAdmin(page);
  await settle(page);
  it.check((await selectedBottom(page)) === 'QR', '交流戦: 再読み込み後に「QR」で開く');
  await relogin(page, team);
  it.check((await selectedMode(page)) === 'match' && (await selectedBottom(page)) === 'QR', '交流戦: 再ログイン後に「QR」で開く');
  await it.shot(page, '交流戦: 再ログイン後');
  // 練習
  await switchMode(page, 'practice');
  await openBottom(page, 'QR');
  await openAdmin(page);
  await settle(page);
  it.check((await selectedMode(page)) === 'practice' && (await selectedBottom(page)) === 'QR', '練習: 再読み込み後に「QR」で開く');
  await relogin(page, team);
  it.check((await selectedMode(page)) === 'practice' && (await selectedBottom(page)) === 'QR', '練習: 再ログイン後に「QR」で開く');
  const memory = await bottomMemory(page);
  it.observe(`記憶(${MEMORY_KEY}): ${JSON.stringify(memory === null ? null : memory[team.teamId] ?? memory)}`);
  await it.shot(page, '練習: 再ログイン後');
  // 許可外の値
  await page.evaluate(([key, teamId]) => localStorage.setItem(key, JSON.stringify({ [teamId]: { practice: 'foo', match: 'foo' } })), [MEMORY_KEY, team.teamId]);
  await openAdmin(page);
  await settle(page);
  it.check((await selectedMode(page)) === 'practice' && (await selectedBottom(page)) === '試合', `許可外の記憶値: 練習は「試合」で開く（選択=${await selectedBottom(page)}）`);
  await it.shot(page, '許可外の値: 練習');
  await switchMode(page, 'match');
  await page.evaluate(([key, teamId]) => localStorage.setItem(key, JSON.stringify({ [teamId]: { practice: 'foo', match: 'foo' } })), [MEMORY_KEY, team.teamId]);
  await openAdmin(page);
  await settle(page);
  it.check((await selectedMode(page)) === 'match' && (await selectedBottom(page)) === '進行', `許可外の記憶値: 交流戦は「進行」で開く（選択=${await selectedBottom(page)}）`);
  await it.shot(page, '許可外の値: 交流戦');
});

/* ---------- 後始末 ---------- */
rec.finish();
for (const ctx of contexts) {
  await ctx.close().catch(() => undefined);
}
await browser.close();
