// 動作確認試験書 test-practice-bottom-nav-test-plan.md（PBN-01〜05・PBN-A1）の証跡取得。専用チーム（交流戦の試合表つき。名簿は試験の中で作る）を使う。
import { createRecorder, launchBrowser, newDevice, sleep } from './lib/harness.mjs';
import { createFreshTeam, readSeedFromEnv } from './lib/seed.mjs';
import { seedMatchEvent } from './lib/db.mjs';
import { expectCliPass, vitestBrowser } from './lib/cli-checks.mjs';
import {
  MATCH_BOTTOM, MATCH_ICONS, PRACTICE_BOTTOM, PRACTICE_ICONS,
  bottomTabs, clickBottom, hasHorizontalScroll, loginAndSettle, mainText, openAdmin, openBottom, rosterCounts, seedRoster, selectedBottom, selectedTopMode,
  startRound, switchTop, tabbarGeometry,
} from './lib/admin-ui.mjs';

const seed = readSeedFromEnv();
const rec = createRecorder('test-practice-bottom-nav-test-plan');
const browser = await launchBrowser();
const team = await createFreshTeam(seed.devPin, 'pbn');
await seedMatchEvent(team.teamId, '下部タブ大会');
const ctx = await newDevice(browser, 'phone');
const page = await ctx.newPage();

/** 選択中・未選択の下部タブの見た目（色・文字・高さ）。練習と交流戦の見た目の比較に使う。 */
async function tabLook() {
  return page.evaluate(() => {
    const pick = (el) => {
      const s = getComputedStyle(el);
      const b = getComputedStyle(el.querySelector('b'));
      return { bg: s.backgroundColor, color: s.color, weight: s.fontWeight, size: s.fontSize, height: Math.round(el.getBoundingClientRect().height), iconDisplay: b.display, iconSize: b.fontSize };
    };
    const tabs = [...document.querySelectorAll('nav.tabbar [role=tab]')];
    return { selected: pick(tabs.find((t) => t.getAttribute('aria-selected') === 'true')), plain: pick(tabs.find((t) => t.getAttribute('aria-selected') !== 'true')), navPosition: getComputedStyle(document.querySelector('nav.tabbar')).position };
  });
}

try {
  await openAdmin(page);
  await loginAndSettle(page, team.teamId, team.operatorPin);
  await switchTop(page, 'practice');

  await rec.item('PBN-01', '練習の画面の下部に「試合」「名簿」「対戦設定」「成績」の順でタブバーが出る', async (it) => {
    it.watch(page);
    const tabs = await bottomTabs(page);
    it.check(tabs.map((t) => t.text).join() === PRACTICE_BOTTOM.join(), `左から ${tabs.map((t) => t.text).join('・')} の順に並ぶ`);
    it.check(tabs.map((t) => t.icon).join() === PRACTICE_ICONS.join(), `各項目にアイコン ${tabs.map((t) => t.icon).join(' ')} と文字がある（アイコンの下に文字）`);
    it.check(tabs.filter((t) => t.selected).map((t) => t.text).join() === '試合', '初期は「試合」だけが選択中（aria-selected=true）');
    const look = await tabLook();
    it.check(look.selected.bg !== look.plain.bg, `選択中は背景が反転している（${look.selected.bg} と ${look.plain.bg}）`);
    it.check((await page.locator('#practice-round-start', { hasText: '次の試合を組む' }).count()) === 1 && (await page.locator('#practice-court-count').count()) === 1, '本文に「次の試合を組む」ボタンとコート数の入力が見える');
    await it.shot(page, '練習の初期画面（試合が選択中）');
  });

  await seedRoster(page, [['甲', '男', true], ['乙', '女', true], ['丙', '男', true], ['丁', '女', true], ['戊', '未設定', false]]);
  await openBottom(page, '試合');
  await startRound(page);
  await sleep(1500);

  await rec.item('PBN-02', '画面の中に「名簿・試合・対戦設定・成績」の切替ボタンの列がない', async (it) => {
    it.watch(page);
    for (const label of PRACTICE_BOTTOM) {
      await openBottom(page, label);
      const inMain = await page.evaluate(() => {
        const main = document.querySelector('main');
        return {
          tablists: main.querySelectorAll('[role=tablist]').length,
          viewButtons: main.querySelectorAll('[data-action=practice-view], [role=tab]').length,
          sequence: ['名簿', '試合', '対戦設定', '成績'].filter((t) => [...main.querySelectorAll('button, a')].some((b) => b.textContent.trim() === t)).length,
        };
      });
      it.check(inMain.tablists === 0 && inMain.viewButtons === 0 && inMain.sequence === 0, `${label}: 本文の中に切替ボタンの列（tablist・practice-view・「名簿」「試合」などの文字ボタン）がない`);
    }
    await it.shot(page, '成績の画面（本文上部に切替ボタンの列なし）');
  });

  await rec.item('PBN-03', '4つの項目のどれを押しても、押した画面だけが表示される', async (it) => {
    it.watch(page);
    const has = async (selector) => (await page.locator(selector).count()) > 0;
    const showOnly = async (label) => {
      const probes = { 試合: '#practice-round-start', 名簿: '#practice-member-name', 対戦設定: '.practice-matchups', 成績: '.practice-standings-panel' };
      for (const [name, selector] of Object.entries(probes)) {
        it.check((await has(selector)) === (name === label), `${label}: ${name} の部品が${name === label ? '出ている' : '同時には出ていない'}`);
      }
      it.check((await selectedBottom(page)) === label, `${label}: 押した項目が選択中の見た目になる`);
    };
    await openBottom(page, '試合');
    await showOnly('試合');
    it.check((await has('#practice-court-count')) && (await has('.practice-round.latest')), '試合: コート数の入力・「次の試合を組む」・今日のラウンドのカードが出る');
    await it.shot(page, '試合');
    await openBottom(page, '名簿');
    await showOnly('名簿');
    const counts = await rosterCounts(page);
    it.check(counts.text === '5 / 100名（参加 4 名）', `名簿: 人数表示 ${counts.text}`);
    it.check((await page.getByText('CSV から取り込む').count()) === 1 && (await page.locator('#practice-member-add', { hasText: '追加' }).count()) === 1 && (await page.locator('label', { hasText: '名前（最大20文字）' }).count()) === 1, '名簿: 追加欄（名前（最大20文字）・追加）と「CSV から取り込む」が出る');
    await it.shot(page, '名簿');
    await openBottom(page, '対戦設定');
    await showOnly('対戦設定');
    it.check((await page.locator('.practice-matchups .practice-switch').count()) === 6 && (await page.getByRole('heading', { name: '対戦の種類' }).count()) === 1, '対戦設定: 「対戦の種類」の6つのスイッチだけが出る');
    await it.shot(page, '対戦設定');
    await openBottom(page, '成績');
    await showOnly('成績');
    const text = await mainText(page);
    it.check(text.includes('まだ結果が入っていません') && text.includes('結果が入っている試合だけを数えています。並びは勝数・得失点差・名前の順です。'), '成績: 「まだ結果が入っていません」（結果がないため）と注記が出る');
    await it.shot(page, '成績');
    for (const label of ['試合', '名簿', '成績', '対戦設定']) {
      await openBottom(page, label);
      await showOnly(label);
    }
  });

  await rec.item('PBN-04', '幅 320px でも4項目の文字が欠けず、横スクロールがない', async (it) => {
    it.watch(page);
    await page.setViewportSize({ width: 320, height: 700 });
    await sleep(300);
    for (const label of PRACTICE_BOTTOM) {
      await openBottom(page, label);
      const fit = await page.evaluate(() => [...document.querySelectorAll('nav.tabbar [role=tab]')].map((el) => ({ text: el.lastChild.textContent, fits: el.scrollWidth <= el.clientWidth + 1, ellipsis: getComputedStyle(el).textOverflow === 'ellipsis' })));
      it.check(fit.map((f) => f.text).join() === PRACTICE_BOTTOM.join() && fit.every((f) => f.fits && !f.ellipsis), `${label}: 幅320pxで4項目の文字が欠けず、「…」で省略されない`);
      it.check(!(await hasHorizontalScroll(page)), `${label}: 画面が横にスクロールしない`);
      await it.shot(page, `${label}（幅320px）`);
    }
    await page.setViewportSize({ width: 390, height: 844 });
  });

  await rec.item('PBN-05', '交流戦の下部タブバーは変わらず、練習と同じ見た目', async (it) => {
    it.watch(page);
    await openBottom(page, '試合');
    const practiceLook = await tabLook();
    const practiceGeo = await tabbarGeometry(page);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const practiceScrolled = await tabbarGeometry(page);
    await switchTop(page, 'match');
    const tabs = await bottomTabs(page);
    it.check(tabs.map((t) => t.text).join() === MATCH_BOTTOM.join() && tabs.map((t) => t.icon).join() === MATCH_ICONS.join(), `交流戦の下部タブバー: ${tabs.map((t) => `${t.icon}${t.text}`).join(' ')}`);
    for (const label of MATCH_BOTTOM) {
      await clickBottom(page, label);
      it.check((await selectedBottom(page)) === label, `「${label}」を押すとその画面に切り替わり、選択中になる`);
    }
    await openBottom(page, '進行');
    const matchLook = await tabLook();
    const matchGeo = await tabbarGeometry(page);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const matchScrolled = await tabbarGeometry(page);
    // 高さは行間の継承の違い（button は line-height: normal、a は本文の 1.5）で 1〜2px 差が出る。高さは差を別に記録し、色・文字・アイコンは厳密に比べる。
    const strip = (look) => JSON.stringify({ selected: { ...look.selected, height: 0 }, plain: { ...look.plain, height: 0 }, navPosition: look.navPosition });
    it.check(strip(practiceLook) === strip(matchLook), `練習と交流戦で、アイコンと文字の縦並び・文字の大きさと太さ・選択中の背景反転の見た目がそろっている（${JSON.stringify(matchLook.selected)}）`);
    const heightGap = Math.abs(practiceLook.selected.height - matchLook.selected.height);
    it.check(heightGap <= 3, `項目の高さ 練習 ${practiceLook.selected.height}px・交流戦 ${matchLook.selected.height}px（差 ${heightGap}px。差の原因: .tabbar button に line-height の指定がなく、a は本文の行間 1.5 を継承する）`);
    it.check(practiceGeo.position === 'fixed' && matchGeo.position === 'fixed' && practiceScrolled.bottomGap === 0 && matchScrolled.bottomGap === 0, '練習・交流戦ともスクロールしてもタブバーは画面の下に固定されたまま');
    await it.shot(page, '交流戦（進行）の下部タブバー');
    it.check((await selectedTopMode(page)) === 'match', '（上部タブは交流戦）');
  });

  await rec.item('PBN-A1', '【自動検査】下部タブバーの属性と大きさ（test:browser の admin-layout・練習の描画）', async (it) => {
    await expectCliPass(it, 'npm run test:browser -- admin-layout render-practice', 'npm', vitestBrowser('admin-layout', 'render-practice'), { timeoutMs: 900000 });
    await switchTop(page, 'practice');
    const attrs = await page.evaluate(() => {
      const nav = document.querySelector('nav.tabbar');
      return { role: nav.getAttribute('role'), tabs: [...nav.querySelectorAll('[role=tab]')].map((el) => [el.getAttribute('aria-selected'), Math.round(el.getBoundingClientRect().height)]) };
    });
    it.check(attrs.role === 'tablist' && attrs.tabs.filter(([s]) => s === 'true').length === 1 && attrs.tabs.every(([, h]) => h >= 56), `実画面でも role=tablist・選択中が aria-selected=true・1項目の高さ 56px 以上（${JSON.stringify(attrs.tabs)}）`);
  });
} finally {
  rec.finish();
  await ctx.close().catch(() => undefined);
  await browser.close();
}
