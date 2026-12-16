// 試験書 test-admin-header-paddle-test-plan.md（PDL-01〜04）の自動化。run-all.mjs から環境変数つきで実行される。
// PIN は環境変数と乱数でだけ扱い、記録・ログには出さない（harness の伏せ字を通る）。
import { createRecorder, launchBrowser, newDevice, sleep, viewerUrl, waitUntil } from './lib/harness.mjs';
import { createTeam, randomPin, randomTeamId, readSeedFromEnv } from './lib/seed.mjs';
import { seedMatchEvent } from './lib/db.mjs';
import {
  contrastRatio, headerInfo, hasHorizontalScroll, isAdminScreen, isLoginScreen, loginAndSettle, logout,
  mainText, noticeText, openAdmin, reloadAdmin, selectedMode, settle, switchMode, teamNameInfo, logoutInfo, modeOptions,
} from './lib/admin-ui.mjs';
import { openPractice } from './lib/play-ui.mjs';

const PADDLE = '.admin-header .paddle-icon';
const WINDOW_WAIT_MS = 5200;
const LONG_NAME = '一二三四五六七八九十一二三四五六七八九十'; // 20文字
const seed = readSeedFromEnv();
const browser = await launchBrowser();
const env = { seed, browser, contexts: [] };
const rec = createRecorder('admin-header-paddle');

/** パドルの中心を count 回クリックする（マウス。間隔なし）。 */
async function tapPaddle(page, count) {
  const box = await page.locator(PADDLE).boundingBox();
  if (box === null) {
    throw new Error('パドルが見えません');
  }
  for (let i = 0; i < count; i += 1) {
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  }
}
const isDevPage = (page) => new URL(page.url()).pathname.includes('/dev/');
const isAdminPath = (page) => new URL(page.url()).pathname.includes('/admin/');
/** ヘッダーの状態（HTML・見える文字・URL・通知）。画面比較の材料。 */
async function snapshot(page) {
  return {
    headerHtml: await page.locator('header.admin-header').evaluate((el) => el.outerHTML),
    headerShot: await page.locator('header.admin-header').screenshot(),
    body: await page.evaluate(() => document.body.innerText),
    url: page.url(),
    notice: await noticeText(page),
  };
}

/** 切替・ログアウトなどの矩形から、ヘッダーが1段か（全部品の縦位置がヘッダーの内側で、高さが近い）を判定する。 */
const oneRow = (info) => info.children.every((c) => c.rect.top >= info.rect.top - 0.5 && c.rect.bottom <= info.rect.bottom + 0.5);

try {
  /* ---------- PDL-01 ---------- */
  await rec.item('PDL-01', 'ヘッダー左端にパドルがあり、従来の3部品がその右に並ぶ', async (it) => {
    const { team, page } = await openPractice(env, 'pdl1', { members: [] });
    it.watch(page);
    await seedMatchEvent(team.teamId, '証跡イベント');
    // seedMatchEvent はモードを match にするため、運営ページを開き直して両モードを切替で確認する
    await reloadAdmin(page);
    await settle(page);
    const viewer = await (await env.browser.newContext({ locale: 'ja-JP', viewport: { width: 390, height: 844 } })).newPage();
    env.contexts.push(viewer.context());
    await viewer.goto(viewerUrl(team.teamId));
    await viewer.waitForSelector('.paddle-icon', { timeout: 20000 });
    const viewerSvg = await viewer.locator('.paddle-icon svg').first().evaluate((el) => el.outerHTML);
    const viewerBox = await viewer.locator('.paddle-icon').first().boundingBox();
    for (const mode of ['practice', 'match']) {
      if ((await selectedMode(page)) !== mode) {
        await switchMode(page, mode);
      }
      const info = await headerInfo(page);
      it.check(info !== null, `${mode}: ヘッダーがある`);
      const classes = info.children.map((c) => String(c.className).split(' ')[0]);
      it.observe(`${mode}: ヘッダー直下の部品（左から）: ${classes.join(' → ')}`);
      const lefts = info.children.map((c) => c.rect.left);
      it.check(String(info.children[0]?.className).includes('paddle-icon'), `${mode}: 左端の部品はパドル`);
      it.check(info.children.some((c) => String(c.className).includes('team-name')), `${mode}: チーム名がある`);
      it.check(info.children.some((c) => String(c.className).includes('mode-toggle')), `${mode}: 練習／交流戦の切替がある`);
      it.check(info.children.some((c) => String(c.className).includes('header-logout')), `${mode}: ログアウトのアイコンがある`);
      it.check(lefts.every((left, i) => i === 0 || left >= lefts[i - 1]), `${mode}: 部品が左から右へ並ぶ（左端の座標が昇順）`);
      const idx = (name) => info.children.findIndex((c) => String(c.className).includes(name));
      it.check(idx('paddle-icon') < idx('team-name') && idx('team-name') < idx('mode-toggle') && idx('mode-toggle') < idx('header-logout'), `${mode}: 順序はパドル→チーム名→切替→ログアウト`);
      const box = await page.locator(PADDLE).boundingBox();
      it.check(box.width >= 48 && box.height >= 48, `${mode}: パドルの大きさ ${Math.round(box.width)}x${Math.round(box.height)}px（48px 以上）`);
      const adminSvg = await page.locator(`${PADDLE} svg`).evaluate((el) => el.outerHTML);
      it.check(adminSvg === viewerSvg, `${mode}: 公開ページのパドルと SVG の絵が同一（outerHTML 一致）`);
      it.observe(`${mode}: 公開ページのパドルの大きさ ${Math.round(viewerBox.width)}x${Math.round(viewerBox.height)}px`);
      const byRole = await page.getByRole('button', { name: 'ピックルボール', exact: true }).count();
      it.check(byRole === 1, `${mode}: getByRole('button',{name:'ピックルボール'}) が ${byRole} 件（1件）`);
      await it.shot(page, `${mode}: ヘッダー`);
    }
    await it.shot(viewer, '公開ページのパドル（比較用）');
    await logout(page);
    it.check(await isLoginScreen(page), 'ログアウト後はログイン画面');
    it.check((await page.locator('.paddle-icon').count()) === 0, 'ログイン画面にパドルがない');
    it.check((await page.getByRole('button', { name: 'ピックルボール' }).count()) === 0, 'ログイン画面に「ピックルボール」のボタンがない');
    await it.shot(page, 'ログイン画面（パドルなし）');
  });

  /* ---------- PDL-02 ---------- */
  await rec.item('PDL-02', 'タップが10回未満・5秒超過では何も起きない', async (it) => {
    const { page } = await openPractice(env, 'pdl2', { members: [] });
    it.watch(page);
    // 手順1: 9回タップしても見た目・内容・URL が変わらない
    const before = await snapshot(page);
    const mainBefore = await mainText(page);
    await it.shot(page, '9回タップ前');
    await tapPaddle(page, 9);
    await sleep(500);
    const after = await snapshot(page);
    await it.shot(page, '9回タップ後');
    it.check(after.url === before.url && isAdminPath(page), '9回タップ後も運営ページのまま（URL 不変）');
    it.check(after.headerHtml === before.headerHtml, '9回タップ前後でヘッダーの HTML が同一（色・枠・属性の変化なし）');
    it.check(Buffer.compare(after.headerShot, before.headerShot) === 0, '9回タップ前後でヘッダーのスクリーンショットが同一（画素一致）');
    it.check(after.body === before.body, '9回タップ前後で画面の文字が同一');
    it.check(after.notice === before.notice && after.notice === null, '通知が出ていない');
    await reloadAdmin(page);
    await settle(page);
    it.check((await mainText(page)) === mainBefore, '再読み込み後の本文がタップ前と同じ');
    // 手順2: 1回→5秒超→9回（合計10回）で開かない
    await tapPaddle(page, 1);
    await sleep(WINDOW_WAIT_MS);
    await tapPaddle(page, 9);
    await sleep(1000);
    it.check(!isDevPage(page) && isAdminPath(page), '1回→5.2秒待ち→9回（合計10回・最初から5秒超）では開発者ページへ移動しない');
    // 手順3: 数え直しの確認（正の側）。再読み込みで数えを初期化してから行う
    await reloadAdmin(page);
    await settle(page);
    await tapPaddle(page, 1);
    await sleep(WINDOW_WAIT_MS);
    await tapPaddle(page, 10);
    await waitUntil(async () => isDevPage(page), { timeout: 10000, description: '数え直しの10回目で開発者ページへ移動' });
    it.check(true, '1回→5.2秒待ち→10回（待つ前を含め通算11回）で、5秒を過ぎたタップから数え直して10回目に開発者ページが開く');
    it.check((await page.locator('#dev-pin-input').count()) > 0, '開いた画面は開発者PINの入力画面');
    it.scope('補足（試験用DBへの書き込みが起きていないことの確認）は実施していない。判定は上の画面比較で行う（試験書の記載どおり）');
    await it.shot(page, '数え直しの10回目で開いた開発者ページ');
  });

  /* ---------- PDL-03 ---------- */
  await rec.item('PDL-03', '5秒以内に10回タップすると開発者ページが開く', async (it) => {
    const { team, page } = await openPractice(env, 'pdl3', { members: [] });
    it.watch(page);
    const adminPageUrl = page.url();
    // 手順1
    await tapPaddle(page, 10);
    await waitUntil(async () => isDevPage(page), { timeout: 10000, description: '10回目で開発者ページへ移動' });
    it.check(true, '5秒以内の10回目で開発者ページ（/dev/）が開く');
    it.check((await page.locator('#dev-pin-input').count()) > 0, '開発者PINの入力画面が出る');
    // 手順2: 運営PINでは入れない（1回だけ試す）
    await page.fill('#dev-pin-input', team.operatorPin);
    await page.click('#dev-login-submit');
    await waitUntil(async () => (await page.locator('#dev-login-message:not([hidden])').count()) > 0, { timeout: 15000, description: '運営PINの拒否の表示' });
    it.check((await page.locator('#dev-pin-input').count()) > 0, '運営PINでは開発者ページに入れない（入力画面のまま・拒否のメッセージあり）');
    await it.shot(page, '運営PINを入れた開発者ページ');
    // 手順3: 運営ページへ戻り、1回タップ
    await page.goto(adminPageUrl);
    await page.waitForSelector('#login-submit, header.admin-header', { timeout: 20000 });
    it.check(await isAdminScreen(page), '運営ページへ戻ってもログイン状態が残っている');
    await tapPaddle(page, 1);
    // 手順4: 続けて8回（計9回）で開かない→さらに1回（計10回）で開く
    await tapPaddle(page, 8);
    await sleep(500);
    it.check(!isDevPage(page) && isAdminPath(page), '戻ってから1回＋8回（計9回）では開かない（移動前の回数が持ち越されていない）');
    await tapPaddle(page, 1);
    await waitUntil(async () => isDevPage(page), { timeout: 10000, description: '戻ってから計10回目で再び開発者ページへ移動' });
    it.check(true, '戻ってから計10回目（5秒以内）で再び開発者ページが開く');
    await it.shot(page, '2回目に開いた開発者ページ');
  });

  /* ---------- PDL-04 ---------- */
  await rec.item('PDL-04', '幅 320px でもヘッダーが1行・64px以下で、チーム名は省略表示', async (it) => {
    const pin = randomPin();
    const team = await createTeam({ devPin: seed.devPin, teamId: randomTeamId('pdl4'), displayName: LONG_NAME, operatorPin: pin });
    const ctx = await newDevice(browser, 'pc');
    env.contexts.push(ctx);
    const page = await ctx.newPage();
    it.watch(page);
    await page.setViewportSize({ width: 1024, height: 800 });
    await openAdmin(page);
    await loginAndSettle(page, team.teamId, pin);
    if ((await selectedMode(page)) !== 'practice') {
      await switchMode(page, 'practice');
    }
    for (const width of [1024, 360, 320]) {
      await page.setViewportSize({ width, height: width === 1024 ? 800 : 740 });
      await sleep(400);
      const tag = `幅${width}px`;
      const info = await headerInfo(page);
      it.check(info.rect.height <= 64, `${tag}: ヘッダーの高さ ${info.rect.height.toFixed(1)}px（64px 以下）`);
      it.check(oneRow(info), `${tag}: 全部品がヘッダーの内側にあり1段`);
      it.check(!(await hasHorizontalScroll(page)), `${tag}: 横スクロールがない`);
      const name = await teamNameInfo(page);
      it.check(name.text === LONG_NAME && name.text.length === 20, `${tag}: チーム名は20文字`);
      it.check(name.whiteSpace === 'nowrap' && name.textOverflow === 'ellipsis' && name.overflow === 'hidden', `${tag}: チーム名は1行・末尾「…」の省略指定（nowrap/ellipsis/hidden）`);
      it.observe(`${tag}: チーム名の枠 ${name.clientWidth}px、文字の全幅 ${name.scrollWidth}px、省略されている=${name.truncated}`);
      if (width <= 360) {
        it.check(name.truncated, `${tag}: チーム名が実際に省略表示されている`);
      }
      it.check(name.title === LONG_NAME && name.ariaLabel === LONG_NAME, `${tag}: title と aria-label に全文`);
      const paddleBox = await page.locator(PADDLE).boundingBox();
      it.check(paddleBox.width >= 48 && paddleBox.height >= 48, `${tag}: パドル ${Math.round(paddleBox.width)}x${Math.round(paddleBox.height)}px`);
      const options = await modeOptions(page);
      it.check(options.every((o) => o.width >= 48 && o.height >= 48), `${tag}: 切替 ${options.map((o) => `${o.text}:${Math.round(o.width)}x${Math.round(o.height)}`).join(' / ')}（48px 以上）`);
      const logoutBox = await logoutInfo(page);
      it.check(logoutBox.width >= 48 && logoutBox.height >= 48, `${tag}: ログアウト ${Math.round(logoutBox.width)}x${Math.round(logoutBox.height)}px（48px 以上）`);
      // コントラスト（getComputedStyle から算出）
      const colors = await page.evaluate(() => {
        const bgOf = (el) => {
          for (let node = el; node !== null; node = node.parentElement) {
            const c = getComputedStyle(node).backgroundColor;
            if (c !== 'rgba(0, 0, 0, 0)' && c !== 'transparent') {
              return c;
            }
          }
          return 'rgb(255, 255, 255)';
        };
        const border = (el) => {
          const s = getComputedStyle(el);
          return { width: parseFloat(s.borderTopWidth), color: s.borderTopColor, style: s.borderTopStyle };
        };
        const header = document.querySelector('header.admin-header');
        const headerBg = bgOf(header);
        const iconColor = (btn) => {
          const shape = btn.querySelector('svg path, svg ellipse, svg circle, svg line, svg rect');
          const s = getComputedStyle(btn.querySelector('svg'));
          const fill = shape === null ? 'none' : getComputedStyle(shape).fill;
          const stroke = shape === null ? 'none' : getComputedStyle(shape).stroke;
          const pick = [fill, stroke, s.stroke, s.fill, getComputedStyle(btn).color].find((c) => c.startsWith('rgb'));
          return pick ?? getComputedStyle(btn).color;
        };
        const paddle = header.querySelector('.paddle-icon');
        const logoutBtn = header.querySelector('.header-logout');
        return {
          headerBg,
          teamName: { color: getComputedStyle(header.querySelector('.team-name')).color },
          paddle: { icon: iconColor(paddle), border: border(paddle), bg: bgOf(paddle) },
          logout: { icon: iconColor(logoutBtn), border: border(logoutBtn), bg: bgOf(logoutBtn) },
          options: [...header.querySelectorAll('.mode-toggle-option')].map((el) => ({ text: el.textContent.trim(), color: getComputedStyle(el).color, bg: bgOf(el), border: border(el) })),
        };
      });
      const ratio = (a, b) => contrastRatio(a, b);
      const rows = [];
      const need = (label, value, min) => {
        rows.push(`${label}=${value.toFixed(2)}:1`);
        it.check(value >= min, `${tag}: ${label} ${value.toFixed(2)}:1（${min}:1 以上）`);
      };
      need('チーム名の文字と背景', ratio(colors.teamName.color, colors.headerBg), 4.5);
      for (const o of colors.options) {
        need(`切替「${o.text}」の文字と背景`, ratio(o.color, o.bg), 4.5);
        need(`切替「${o.text}」のボタン境界とヘッダー背景`, ratio(o.border.color, colors.headerBg), 3);
      }
      need('パドルのアイコンと背景', ratio(colors.paddle.icon, colors.headerBg), 3);
      need('ログアウトのアイコンと背景', ratio(colors.logout.icon, colors.headerBg), 3);
      const noBorder = (b) => b.width === 0 || b.style === 'none' || b.color === 'rgba(0, 0, 0, 0)';
      for (const [label, part] of [['パドル', colors.paddle], ['ログアウト', colors.logout]]) {
        if (noBorder(part.border)) {
          it.observe(`${tag}: ${label}のボタン境界: 枠線なし（透明ボタン。操作部品の識別はアイコンのコントラストで判定）`);
        } else {
          need(`${label}のボタン境界とヘッダー背景`, ratio(part.border.color, colors.headerBg), 3);
        }
      }
      it.observe(`${tag}: コントラスト計測値（ヘッダー背景 ${colors.headerBg}）: ${rows.join(', ')}`);
      await it.shot(page, `${tag}: 運営ヘッダー`);
    }
    it.scope('実機（幅 320px 相当）での確認は任意のため未実施。Chromium の幅 320px で代替した');
  });
} finally {
  rec.finish();
  for (const ctx of env.contexts) {
    await ctx.close().catch(() => undefined);
  }
  await browser.close();
}
