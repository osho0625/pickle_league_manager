// 動作確認試験書 test-admin-header-v2-test-plan.md（HDR-01〜13・HDR-06A・HDR-A1〜A3）の証跡取得。項目ごとに専用チームを作って画面操作する。
// 実機スマホ・本番環境が必要な HDR-13 は「未実施（理由）」。マウスを合わせたときのポップアップ表示は title 属性の確認にとどまる（HDR-04）。
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRecorder, launchBrowser, newDevice, sleep, waitUntil } from './lib/harness.mjs';
import { createFreshTeam, createTeam, randomPin, randomTeamId, readSeedFromEnv, setDevPin } from './lib/seed.mjs';
import { clearDbTestResidue, runCli, seedMatchEvent } from './lib/db.mjs';
import { expectCliPass, vitestBrowser, vitestUnit } from './lib/cli-checks.mjs';
import {
  HEADER_FORBIDDEN_TEXTS, MATCH_BOTTOM, PRACTICE_BOTTOM, UNSYNCED_NOTICE,
  activeInfo, addMember, bodyText, bottomLabels, canScroll, clickLogout, clickMode, confirmDialogText, contrastRatio, hasHorizontalScroll, headerInfo,
  hashOf, holdViewer, importCsv, isAdminScreen, isLoginScreen, loginAndSettle, logout, logoutInfo, luminance, modeOptionHitTargets, modeOptions, modeToggleGroup,
  noticeText, openAdmin, openBottom, openDialogCount, openViewer, rectsOverlap, reloadAdmin, saveStatusText, scrollToBottom, scrollY, selectedBottom,
  selectedMode, setHash, settle, switchMode, tablistCount, teamNameInfo, timeUntilViewer, topTabCount, waitViewer,
} from './lib/admin-ui.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const ROSTER_22 = join(here, 'data', 'roster-22.csv');
const seed = readSeedFromEnv();
const rec = createRecorder('test-admin-header-v2-test-plan');
const browser = await launchBrowser();
const contexts = [];
async function device(kind) {
  const ctx = await newDevice(browser, kind);
  contexts.push(ctx);
  return { ctx, page: await ctx.newPage() };
}
/** 試験用チームを作る。matchEvent が真なら交流戦のイベント「テスト」（2ラウンド×2コート）を入れる（モードは match になる）。 */
async function makeTeam(label, { matchEvent = false } = {}) {
  const team = await createFreshTeam(seed.devPin, label);
  if (matchEvent) {
    await seedMatchEvent(team.teamId, 'テスト');
  }
  return team;
}
/** 新しい端末でチームにログインして落ち着くまで待つ。 */
async function session(team, kind = 'phone') {
  const d = await device(kind);
  await openAdmin(d.page);
  await loginAndSettle(d.page, team.teamId, team.operatorPin);
  return d;
}
const modeLabel = (mode) => (mode === 'practice' ? '練習' : '交流戦');

/** ヘッダーが「チーム名・切替・ログアウトのアイコン」の3部品だけで、旧ヘッダーの要素がないことを確かめる。 */
async function checkThreeParts(it, page, where, expectedMode, teamDisplayName) {
  const info = await headerInfo(page);
  it.check(info !== null, `${where}: ヘッダーがある`);
  const [name, toggle, logoutPart] = info.children;
  it.check(
    info.children.length === 3 && name.className === 'team-name' && toggle.className === 'mode-toggle' && logoutPart.className.includes('header-logout'),
    `${where}: ヘッダー直下は「チーム名・切替・ログアウトのアイコン」の3つだけ（実際: ${info.children.map((c) => c.className).join(' / ')}）`,
  );
  it.check(name.rect.right <= toggle.rect.left + 1 && toggle.rect.right <= logoutPart.rect.left + 1, `${where}: 左から チーム名 → 切替 → ログアウト の順に並ぶ`);
  if (teamDisplayName !== undefined) {
    it.check(name.text === teamDisplayName, `${where}: チーム名は「${teamDisplayName}」（実際: ${name.text}）`);
  }
  const options = await modeOptions(page);
  it.check(options.map((o) => o.text).join() === '練習,交流戦', `${where}: 切替は「練習」「交流戦」の2つ（実際: ${options.map((o) => o.text).join()}）`);
  const on = options.find((o) => o.pressed);
  const off = options.find((o) => !o.pressed);
  it.check(on?.mode === expectedMode && on.mark === '✓ ' && off?.mark === '', `${where}: 選択中は「✓ ${modeLabel(expectedMode)}」で、もう一方には「✓」がない`);
  it.check(info.interactive.length === 3 && info.interactive.every((c) => c.tag === 'button'), `${where}: 押せる部品は 切替2つ＋ログアウト の3つだけ（イベント名ボタン・リンクなし。実際: ${info.interactive.length}個）`);
  it.check(!HEADER_FORBIDDEN_TEXTS.some((word) => info.text.includes(word)), `${where}: ヘッダーに ${HEADER_FORBIDDEN_TEXTS.join('・')} の文字がない（実際の文字: ${info.text}）`);
  const out = await logoutInfo(page);
  it.check(out.ariaLabel === 'ログアウト' && out.visibleText === '' && out.hasSvg && out.svgHidden, `${where}: ログアウトのアイコンは見える文字がなく、読み上げ名「ログアウト」、絵は読み上げ対象外`);
  it.check(!(await page.locator('a.event-button').count()), `${where}: イベント名のボタン（a.event-button）がない`);
  it.check((await topTabCount(page)) === 0 && (await tablistCount(page)) === 1, `${where}: 旧仕様の上部タブ（nav.top-tabs）がなく、タブの並び（tablist）は下部タブバーの1つだけ`);
}

try {
  /* ---------- HDR-01 ---------- */
  await rec.item('HDR-01', '練習のヘッダーは「チーム名・切替・ログアウトのアイコン」の3部品だけ', async (it) => {
    const team = await makeTeam('hdr01');
    const { page } = await session(team, 'phone');
    it.watch(page);
    await switchMode(page, 'practice');
    await checkThreeParts(it, page, '練習・幅390px', 'practice', team.displayName);
    it.check((await bottomLabels(page)).join() === PRACTICE_BOTTOM.join(), `下部タブは ${PRACTICE_BOTTOM.join('・')}`);
    const group = await modeToggleGroup(page);
    it.check(group.role === 'group' && group.ariaLabel === '表示の切替', '切替は role=group・読み上げ名「表示の切替」');
    const info = await headerInfo(page);
    it.check(info.rect.height <= 64, `ヘッダーは1段で高さ ${Math.round(info.rect.height)}px（64px以内）`);
    await it.shot(page, '練習のヘッダー（390px）');
  });

  /* ---------- HDR-02 ---------- */
  await rec.item('HDR-02', '交流戦のヘッダーも3部品だけで、イベント名ボタンと状態表示がない', async (it) => {
    const team = await makeTeam('hdr02', { matchEvent: true });
    const { page } = await session(team, 'phone');
    it.watch(page);
    await switchMode(page, 'match');
    for (const label of MATCH_BOTTOM) {
      await openBottom(page, label);
      await checkThreeParts(it, page, `交流戦・${label}`, 'match', team.displayName);
      const info = await headerInfo(page);
      it.check(!info.text.includes('テスト'), `交流戦・${label}: ヘッダーにイベント名「テスト」の文字がない`);
      if (label === '進行') {
        const before = JSON.stringify({ hash: await hashOf(page), bottom: await selectedBottom(page), mode: await selectedMode(page), dialogs: await openDialogCount(page) });
        await page.locator('header.admin-header .team-name').click();
        await sleep(500);
        const after = JSON.stringify({ hash: await hashOf(page), bottom: await selectedBottom(page), mode: await selectedMode(page), dialogs: await openDialogCount(page) });
        it.check(before === after, `チーム名を押しても何も起きない（画面・ハッシュ・ダイアログとも変化なし: ${after}）`);
        await it.shot(page, '交流戦の進行（ヘッダー3部品）');
      }
    }
    await it.shot(page, '交流戦の共有（ヘッダー3部品）');
  });

  /* ---------- HDR-03 ---------- */
  await rec.item('HDR-03', 'ヘッダーが小さく、幅 320px でも1行に収まり重ならない', async (it) => {
    const team = await makeTeam('hdr03', { matchEvent: true });
    const { page } = await session(team, 'pc');
    it.watch(page);
    for (const mode of ['practice', 'match']) {
      await switchMode(page, mode);
      for (const width of [1024, 360, 320]) {
        await page.setViewportSize({ width, height: 800 });
        await sleep(400);
        const where = `${modeLabel(mode)}・幅${width}px`;
        const info = await headerInfo(page);
        const [a, b, c] = info.children;
        const centers = info.children.map((child) => (child.rect.top + child.rect.bottom) / 2);
        it.check(info.children.length === 3 && Math.max(...centers) - Math.min(...centers) <= 8, `${where}: 3部品が1行（1段）に並ぶ（縦の中心のずれ ${Math.round(Math.max(...centers) - Math.min(...centers))}px）`);
        it.check(!rectsOverlap(a.rect, b.rect) && !rectsOverlap(b.rect, c.rect) && !rectsOverlap(a.rect, c.rect), `${where}: 3部品が重ならない`);
        it.check(info.rect.height <= 64, `${where}: ヘッダーの高さ ${Math.round(info.rect.height)}px（64px以内）`);
        const options = await modeOptions(page);
        const out = await logoutInfo(page);
        it.check(options.every((o) => o.height >= 48 && o.width >= 48) && out.width >= 48 && out.height >= 48, `${where}: 切替・ログアウトは 48px 四方以上（切替 ${options.map((o) => `${Math.round(o.width)}x${Math.round(o.height)}`).join(' / ')}、ログアウト ${Math.round(out.width)}x${Math.round(out.height)}）`);
        it.check(!(await hasHorizontalScroll(page)), `${where}: 画面が横にスクロールしない`);
        if (width !== 1024) {
          await it.shot(page, `${where}のヘッダー`);
        }
      }
      await page.setViewportSize({ width: 1024, height: 800 });
    }
    it.scope('前WFの4段ヘッダーとの高さの比較は、現在の版だけで確認できる範囲（高さ 64px 以内）で代替した。実機の小さいスマホでは未確認');
  });

  /* ---------- HDR-04 ---------- */
  await rec.item('HDR-04', '長いチーム名は1行で「…」に省略され、全文を確認できる', async (it) => {
    // 表示名は DB で 1〜20 文字に制限されている（試験書の「全角30文字」は作れないため、上限の全角20文字で確認する）。
    const longName = 'ＫＰＣ横浜ピックルボール練習会の長い名前';
    it.check([...longName].length === 20, `準備: 全角${[...longName].length}文字のチーム名（DB の上限 20 文字）`);
    const teamId = randomTeamId('hdr04');
    const operatorPin = randomPin();
    await createTeam({ devPin: seed.devPin, teamId, displayName: longName, operatorPin });
    const { page } = await session({ teamId, operatorPin }, 'pc');
    it.watch(page);
    await switchMode(page, 'practice');
    await page.setViewportSize({ width: 320, height: 700 });
    await sleep(400);
    let info = await teamNameInfo(page);
    it.check(info.text === longName, `チーム名の全文が入っている（${info.text}）`);
    it.check(info.truncated && info.textOverflow === 'ellipsis' && info.whiteSpace === 'nowrap' && info.overflow === 'hidden', `幅320px: 1行で末尾が「…」になる（text-overflow=${info.textOverflow}、white-space=${info.whiteSpace}、省略あり=${info.truncated}、枠 ${Math.round(info.clientWidth)}px に対し文字 ${info.scrollWidth}px）`);
    it.check(info.height <= info.fontSize * 2, `幅320px: チーム名は1行（高さ ${Math.round(info.height)}px、文字の大きさ ${info.fontSize}px）`);
    it.check(info.title === longName && info.ariaLabel === longName, 'マウスを合わせると出るポップアップ（title 属性）と読み上げ名（aria-label）が全文');
    const header = await headerInfo(page);
    const options = await modeOptions(page);
    const out = await logoutInfo(page);
    it.check(options.every((o) => o.width >= 48 && o.height >= 48) && out.width >= 48 && out.height >= 48, '幅320px: 切替・ログアウトは押せる大きさ（48px以上）のまま');
    it.check(!rectsOverlap(header.children[0].rect, header.children[1].rect) && !rectsOverlap(header.children[1].rect, header.children[2].rect), '幅320px: チーム名が切替・ログアウトに重ならない');
    it.check(!(await hasHorizontalScroll(page)), '幅320px: 画面が横にスクロールしない');
    await it.shot(page, '幅320pxで長いチーム名が「…」で省略される');
    await page.locator('header.admin-header .team-name').hover();
    await sleep(1200);
    await page.setViewportSize({ width: 1024, height: 700 });
    await sleep(400);
    info = await teamNameInfo(page);
    it.check(!info.truncated, `幅1024px: チーム名が省略されず全文表示される（枠 ${Math.round(info.clientWidth)}px、文字 ${info.scrollWidth}px）`);
    await it.shot(page, '幅1024pxでチーム名が全文表示');
    it.scope('試験書の「全角30文字」は DB の表示名の上限（20文字）で作れないため全角20文字で確認した。マウスを合わせたポップアップは画面に写らないため、title 属性が全文であることで確認した');
  });

  /* ---------- HDR-05 ---------- */
  await rec.item('HDR-05', '切替の選択中の側が、色以外でも区別できる', async (it) => {
    const team = await makeTeam('hdr05', { matchEvent: true });
    const { ctx, page } = await session(team, 'phone');
    it.watch(page);
    for (const mode of ['practice', 'match']) {
      await switchMode(page, mode);
      const options = await modeOptions(page);
      const on = options.find((o) => o.pressed);
      const off = options.find((o) => !o.pressed);
      it.check(on.mode === mode && on.mark === '✓ ' && off.mark === '', `${modeLabel(mode)}を選択: 選択中だけ「✓」が付く（選択中 ${on.text}、もう一方 ${off.text}）`);
      it.check(on.background !== off.background, `${modeLabel(mode)}を選択: 背景が反転している（${on.background} / ${off.background}）`);
      const ratio = contrastRatio(on.background, off.background);
      it.check(ratio >= 3, `${modeLabel(mode)}を選択: 選択中と非選択の背景の明るさの差（コントラスト比 ${ratio.toFixed(2)}）が 3 以上で、白黒でも見分けられる`);
      it.check(options.every((o) => o.height >= 48 && o.width >= 48), `${modeLabel(mode)}を選択: 各選択肢が 48px 四方以上（${options.map((o) => `${Math.round(o.width)}x${Math.round(o.height)}`).join(' / ')}）`);
      const gap = options[1].left - options[0].right;
      it.check(gap >= 2, `${modeLabel(mode)}を選択: 2つの選択肢の間に隙間 ${Math.round(gap)}px がある`);
      const hits = await modeOptionHitTargets(page);
      it.check(hits.every((h) => h.mode === h.hitMode), '各選択肢の中心を押すと、その選択肢に当たる（隣に当たらない）');
      await it.shot(page, `${modeLabel(mode)}を選択した切替`);
    }
    try {
      const cdp = await ctx.newCDPSession(page);
      await cdp.send('Emulation.setEmulatedVisionDeficiency', { type: 'achromatopsia' });
      await it.shot(page, '白黒表示（色覚シミュレーション achromatopsia）でも「✓」と明暗で選択中が分かる');
      await cdp.send('Emulation.setEmulatedVisionDeficiency', { type: 'none' });
    } catch (error) {
      it.observe(`白黒表示の撮影はできませんでした: ${String(error.message ?? error).split('\n')[0]}`);
    }
    it.scope('指での押し間違いの体感は実機スマホが必要。ここでは寸法と押した位置の当たり判定で確認した');
  });

  /* ---------- HDR-06 / HDR-06A / HDR-07 / HDR-08 ---------- */
  await rec.item('HDR-06', '切替を押すと運営の画面と公開ページが切り替わる', async (it) => {
    const team = await makeTeam('hdr06', { matchEvent: true });
    const adm = await session(team, 'phone');
    const viewer = await device('pc');
    it.watch(adm.page);
    it.watch(viewer.page);
    await switchMode(adm.page, 'practice');
    await openViewer(viewer.page, team.teamId);
    await waitViewer(viewer.page, 'practice', 60000);
    await switchMode(adm.page, 'match');
    it.check((await bottomLabels(adm.page)).join() === MATCH_BOTTOM.join(), '「交流戦」を押すと、運営は交流戦の画面（下部に 進行・編集・取込・設定・共有）がすぐ表示される');
    const toMatch = await timeUntilViewer(viewer.page, 'match', 60000);
    it.check(toMatch <= 40, `公開ページが交流戦の表示（現在ラウンドの試合表）に変わった（${toMatch}秒）。自動更新は30秒ごとのため、40秒以内を合格とした`);
    await it.shot(viewer.page, '公開ページ（交流戦）');
    await switchMode(adm.page, 'practice');
    it.check((await bottomLabels(adm.page)).join() === PRACTICE_BOTTOM.join(), '「練習」を押すと、運営は練習の画面（下部に 試合・名簿・対戦設定）がすぐ表示される');
    const toPractice = await timeUntilViewer(viewer.page, 'practice', 60000);
    it.check(toPractice <= 40, `公開ページが練習の表示に変わった（${toPractice}秒）`);
    await it.shot(viewer.page, '公開ページ（練習）');
    for (const label of ['名簿', '対戦設定', '試合']) {
      await openBottom(adm.page, label);
      await holdViewer(viewer.page, 'practice', 4000);
    }
    await holdViewer(viewer.page, 'practice', 35000);
    it.check(true, '下部タブ（名簿→対戦設定→試合）を切り替えても、公開ページは練習のまま変わらない（35秒確認）');
  });

  await rec.item('HDR-06A', '同じ側の再押下では何も起きず、交流戦の設定に未保存の変更があるときは確認が出る', async (it) => {
    const team = await makeTeam('hdr06a', { matchEvent: true });
    const adm = await session(team, 'pc');
    const viewer = await device('pc');
    it.watch(adm.page);
    it.watch(viewer.page);
    await switchMode(adm.page, 'match');
    await openBottom(adm.page, '設定');
    await openViewer(viewer.page, team.teamId);
    await waitViewer(viewer.page, 'match', 60000);
    await clickMode(adm.page, 'match');
    it.check((await selectedMode(adm.page)) === 'match' && (await selectedBottom(adm.page)) === '設定' && (await openDialogCount(adm.page)) === 0, '手順1: 選択中の「✓ 交流戦」をもう一度押しても、運営は交流戦の「設定」のまま（ダイアログも出ない）');
    await holdViewer(viewer.page, 'match', 6000);
    await adm.page.fill('#field-eventName', 'テスト（書き換え）');
    await clickMode(adm.page, 'practice');
    await adm.page.locator('#admin-dialog[open]').waitFor({ timeout: 10000 });
    const dialog = (await confirmDialogText(adm.page)) ?? '';
    it.check(dialog.includes('保存していない変更があります') && dialog.includes('移動すると、入力した内容は破棄されます') && dialog.includes('とどまる') && dialog.includes('破棄して移動'), `手順3: 確認ダイアログが出る（${dialog}）`);
    const focus = await activeInfo(adm.page);
    it.check(focus.text === 'とどまる', `初期フォーカスは「とどまる」（実際: ${focus.text}）`);
    it.check((await selectedMode(adm.page)) === 'match', 'この時点で画面は交流戦のまま');
    await it.shot(adm.page, '未保存の変更の確認ダイアログ');
    await adm.page.locator('#admin-dialog').getByRole('button', { name: 'とどまる' }).click();
    await sleep(500);
    it.check((await openDialogCount(adm.page)) === 0 && (await selectedMode(adm.page)) === 'match' && (await selectedBottom(adm.page)) === '設定', '手順4: 「とどまる」でダイアログが閉じ、交流戦の「設定」に留まる（切替は「✓ 交流戦」のまま）');
    it.check((await adm.page.inputValue('#field-eventName')) === 'テスト（書き換え）', '書き換えた値が残っている');
    await clickMode(adm.page, 'practice');
    await adm.page.locator('#admin-dialog[open]').waitFor({ timeout: 10000 });
    await adm.page.locator('#admin-dialog').getByRole('button', { name: '破棄して移動' }).click();
    await waitUntil(async () => (await selectedMode(adm.page)) === 'practice', { timeout: 15000, description: '練習への切り替え' });
    it.check((await bottomLabels(adm.page)).join() === PRACTICE_BOTTOM.join(), '手順5: 「破棄して移動」で練習の画面に移り、切替は「✓ 練習」になる');
    const seconds = await timeUntilViewer(viewer.page, 'practice', 60000);
    it.check(seconds <= 40, `公開ページが練習の表示になった（${seconds}秒）`);
    await switchMode(adm.page, 'match');
    await openBottom(adm.page, '設定');
    it.check((await adm.page.inputValue('#field-eventName')) === 'テスト', '交流戦の設定を開き直すと、書き換えた値は保存されていない（イベント名「テスト」）');
    await it.shot(adm.page, '破棄後に開き直した設定');
  });

  await rec.item('HDR-07', '切替ごとに、最後に開いていた下部画面が戻る', async (it) => {
    const team = await makeTeam('hdr07', { matchEvent: true });
    const { page } = await session(team, 'phone');
    it.watch(page);
    await switchMode(page, 'practice');
    await openBottom(page, '名簿');
    await switchMode(page, 'match');
    await openBottom(page, '編集');
    await switchMode(page, 'practice');
    it.check((await selectedBottom(page)) === '名簿', `手順3: 練習は「名簿」が開く（実際: ${await selectedBottom(page)}）`);
    await switchMode(page, 'match');
    it.check((await selectedBottom(page)) === '編集', `手順4: 交流戦は「編集」が開く（実際: ${await selectedBottom(page)}）`);
    await sleep(1500);
    await reloadAdmin(page);
    await settle(page);
    it.check((await selectedMode(page)) === 'match' && (await selectedBottom(page)) === '編集', '手順5: 再読み込み後も「✓ 交流戦」と「編集」が開く');
    await switchMode(page, 'practice');
    it.check((await selectedBottom(page)) === '名簿', '再読み込み後、練習に切り替えると「名簿」が開く');
    await sleep(1500);
    await logout(page);
    await loginAndSettle(page, team.teamId, team.operatorPin);
    it.check((await selectedMode(page)) === 'practice' && (await selectedBottom(page)) === '名簿', '再ログイン後も、最後に使った「練習」と「名簿」が開く');
    await it.shot(page, '再ログイン後（練習・名簿）');
    // 手順6: 記憶がない状態（新しい端末・初めてログインするチーム）
    const freshTeam = await makeTeam('hdr07f');
    const fresh = await session(freshTeam, 'phone');
    it.watch(fresh.page);
    const options = await modeOptions(fresh.page);
    it.check((await selectedMode(fresh.page)) === 'practice' && options.find((o) => o.pressed).mark === '✓ ' && (await selectedBottom(fresh.page)) === '試合', '手順6: 初めてログインするチームは「✓ 練習」の「試合」から始まる');
    await switchMode(fresh.page, 'match');
    it.check((await selectedBottom(fresh.page)) === '進行', '「交流戦」を押すと「進行」から始まる');
    await it.shot(fresh.page, '記憶なし（交流戦・進行）');
  });

  await rec.item('HDR-08', '通信できないときも切替ができ、通知が出る（公開ページは通信が戻ってから変わる）', async (it) => {
    const team = await makeTeam('hdr08', { matchEvent: true });
    const adm = await session(team, 'pc');
    const viewer = await device('pc');
    it.watch(adm.page);
    it.watch(viewer.page);
    await switchMode(adm.page, 'practice');
    await openViewer(viewer.page, team.teamId);
    await waitViewer(viewer.page, 'practice', 60000);
    await adm.ctx.setOffline(true);
    await clickMode(adm.page, 'match');
    await waitUntil(async () => (await selectedMode(adm.page)) === 'match', { timeout: 8000, description: 'オフラインでの交流戦への切り替え' });
    it.check((await bottomLabels(adm.page)).join() === MATCH_BOTTOM.join(), '手順2: 通信なしでも運営の画面は交流戦に切り替わる');
    await waitUntil(async () => (await noticeText(adm.page)) !== null, { timeout: 8000, description: '通知の表示' });
    const notice = await noticeText(adm.page);
    it.check(notice === UNSYNCED_NOTICE, `通知「${UNSYNCED_NOTICE}」が出る（実際: ${notice}）`);
    await it.shot(adm.page, 'オフラインで交流戦へ切り替えた直後の通知');
    await waitUntil(async () => (await noticeText(adm.page)) === null, { timeout: 12000, description: '通知が自動で消える' });
    it.check(true, '通知は約6秒で消える');
    await holdViewer(viewer.page, 'practice', 35000);
    it.check(true, '手順3: 公開ページは30秒以上たっても練習の表示のまま変わらない');
    await adm.ctx.setOffline(false);
    const seconds = await timeUntilViewer(viewer.page, 'match', 90000);
    it.check(seconds <= 40, `手順5: 通信が戻ってから ${seconds} 秒で公開ページが交流戦の表示になった（自動更新30秒＋再送の余裕で40秒以内を合格）`);
    await it.shot(viewer.page, '通信回復後の公開ページ（交流戦）');
  });

  /* ---------- HDR-09 / HDR-10 ---------- */
  await rec.item('HDR-09', 'ログアウトのアイコンを押すと、確認なしですぐログアウトする', async (it) => {
    const team = await makeTeam('hdr09');
    const { page } = await session(team, 'phone');
    it.watch(page);
    const out = await logoutInfo(page);
    it.check(out.visibleText === '' && out.ariaLabel === 'ログアウト' && out.width >= 44 && out.height >= 44, `アイコンには見える文字がなく、読み上げ名は「ログアウト」、大きさ ${Math.round(out.width)}x${Math.round(out.height)}px`);
    it.check((await page.getByRole('button', { name: 'ログアウト' }).count()) === 1, 'アクセシビリティ上の名前「ログアウト」のボタンがちょうど1つある');
    await it.shot(page, 'ログアウトのアイコン');
    await clickLogout(page);
    await page.waitForSelector('#login-submit', { timeout: 10000 });
    it.check((await openDialogCount(page)) === 0 && (await isLoginScreen(page)) && !(await isAdminScreen(page)), '押すと確認ダイアログなしで、すぐログイン画面（PIN の入力欄）に変わる');
    await it.shot(page, 'ログアウト後のログイン画面');
  });

  await rec.item('HDR-10', '未送信のデータがあるときだけ、ログアウトの確認が出る', async (it) => {
    const team = await makeTeam('hdr10');
    const { ctx, page } = await session(team, 'pc');
    it.watch(page);
    await openBottom(page, '名簿');
    await ctx.setOffline(true);
    try {
      await addMember(page, '未送信太郎', '男');
      await waitUntil(async () => ((await saveStatusText(page)) ?? '').includes('未送信'), { timeout: 20000, description: '「未送信」の表示' });
      const status = (await saveStatusText(page)) ?? '';
      const count = /未送信 (\d+) 件（通信できていません）/.exec(status)?.[1];
      it.check(count !== undefined, `手順1: 保存状態に「未送信 N 件（通信できていません）」が出る（${status}）`);
      await it.shot(page, '未送信の表示');
      await clickLogout(page);
      await page.locator('#admin-dialog[open]').waitFor({ timeout: 10000 });
      const dialog = (await confirmDialogText(page)) ?? '';
      it.check(dialog.includes(`未送信の変更が ${count} 件あります。ログアウトしても端末に残り、同じチームで再ログインすると送られます`) && dialog.includes('キャンセル') && dialog.includes('ログアウトする'), `手順2: 確認ダイアログが出る（${dialog}）`);
      it.check((await activeInfo(page)).text === 'キャンセル', '初期フォーカスは「キャンセル」');
      await it.shot(page, 'ログアウトの確認ダイアログ');
      await page.locator('#admin-dialog').getByRole('button', { name: 'キャンセル' }).click();
      await sleep(500);
      it.check((await openDialogCount(page)) === 0 && (await isAdminScreen(page)) && !(await isLoginScreen(page)), '手順3: 「キャンセル」でダイアログが閉じ、ログインしたまま元の画面に戻る');
      await clickLogout(page);
      await page.locator('#admin-dialog[open]').waitFor({ timeout: 10000 });
      await page.locator('#admin-dialog').getByRole('button', { name: 'ログアウトする' }).click();
      await page.waitForSelector('#login-submit', { timeout: 15000 });
      it.check(await isLoginScreen(page), '手順4: 「ログアウトする」でログイン画面に変わる');
    } finally {
      await ctx.setOffline(false);
    }
  });

  /* ---------- HDR-11 / HDR-12 / HDR-13 ---------- */
  await rec.item('HDR-11', 'ヘッダーは画面の上部に固定される', async (it) => {
    const team = await makeTeam('hdr11', { matchEvent: true });
    const { page } = await session(team, 'phone');
    it.watch(page);
    await switchMode(page, 'practice');
    await openBottom(page, '名簿');
    await importCsv(page, ROSTER_22);
    it.check(await canScroll(page), '準備: 名簿に22人が入り、画面が縦にスクロールできる');
    const before = await headerInfo(page);
    await scrollToBottom(page);
    const after = await headerInfo(page);
    const y = await scrollY(page);
    it.check(y > 0 && Math.abs(after.rect.top) <= 1 && after.position === 'sticky', `名簿: 一番下までスクロール（${Math.round(y)}px）しても、ヘッダーは画面の上端に残る（上端 ${Math.round(after.rect.top)}px、position=${after.position}）`);
    it.check(Math.abs(after.rect.height - before.rect.height) <= 1, 'スクロールしてもヘッダーの高さは変わらない');
    const ratio = contrastRatio(after.color, after.background);
    it.check(ratio >= 4.5 && luminance(after.background) > 0.9, `ヘッダーは白い背景（${after.background}）で、文字色との差（コントラスト比 ${ratio.toFixed(1)}）が十分（4.5以上）`);
    it.check((await logoutInfo(page)) !== null && (await teamNameInfo(page)) !== null, 'スクロール後もチーム名・切替・ログアウトのアイコンが見える');
    await it.shot(page, '名簿を一番下までスクロールしたヘッダー');
    await switchMode(page, 'match');
    await openBottom(page, '編集');
    await page.setViewportSize({ width: 390, height: 420 });
    await sleep(400);
    const scrollable = await canScroll(page);
    await scrollToBottom(page);
    const matchHeader = await headerInfo(page);
    it.check(Math.abs(matchHeader.rect.top) <= 1, `交流戦の編集: ${scrollable ? `スクロール（${Math.round(await scrollY(page))}px）しても` : '（画面が短くスクロール不要でも）'}ヘッダーは画面の上端にある（上端 ${Math.round(matchHeader.rect.top)}px）`);
    it.check(scrollable, '交流戦の編集: 高さ420pxの表示で画面がスクロールできる');
    await it.shot(page, '交流戦の編集（スクロール後のヘッダー）');
  });

  await rec.item('HDR-12', 'イベント管理の画面へ行く手段がない', async (it) => {
    const team = await makeTeam('hdr12', { matchEvent: true });
    const { page } = await session(team, 'pc');
    it.watch(page);
    await switchMode(page, 'match');
    const entrySelector = 'a.event-button, a[href="#/events"], button[data-action=new-event], button[data-action=make-current], button[data-action=review-event]';
    for (const label of MATCH_BOTTOM) {
      await openBottom(page, label);
      const text = await bodyText(page);
      it.check((await page.locator(entrySelector).count()) === 0 && !['イベント管理', '新しいイベント', 'イベントを選ぶ', '新規イベント'].some((word) => text.includes(word)), `交流戦・${label}: イベント管理・新しいイベント・イベントを選ぶ に当たる部品がない`);
    }
    await openBottom(page, '編集');
    await setHash(page, '#/events');
    const matchText = await bodyText(page);
    it.check(!matchText.includes('イベント管理') && (await page.locator('h1:has-text("イベント管理")').count()) === 0, '手順2: 交流戦で #/events を入れても、イベント管理の画面は開かない');
    it.check((await selectedMode(page)) === 'match' && (await selectedBottom(page)) === '編集', `交流戦の最後に開いていた画面「編集」が表示される（実際: ${await selectedBottom(page)}。ハッシュ: ${await hashOf(page)}）`);
    await it.shot(page, '交流戦で #/events を入れた結果');
    await switchMode(page, 'practice');
    await openBottom(page, '名簿');
    await setHash(page, '#/events');
    const practiceText = await bodyText(page);
    it.check(!practiceText.includes('イベント管理') && (await selectedMode(page)) === 'practice' && (await bottomLabels(page)).join() === PRACTICE_BOTTOM.join(), '手順3: 練習で #/events を入れても、イベント管理は開かず練習の画面のまま');
    await it.shot(page, '練習で #/events を入れた結果');
  });

  rec.skip('HDR-13', '交流戦は現在のイベント「テスト」を使い続け、データは残っている', '本番環境（GitHub Pages・kpc-yokohama の変更前から保存されている試合表・名簿・設定）と別端末の公開ページが必要で、使い捨てのローカル環境では再現できないため。ローカルでは、イベント「テスト」を入れたチームで交流戦の5画面が開くことを HDR-02・HDR-12 で確認している');

  /* ---------- HDR-A1〜A3（CLI 実行） ---------- */
  await rec.item('HDR-A1', '【自動検査】ヘッダーの構造・寸法・属性（npm run test:browser の絞り込み実行）', async (it) => {
    await expectCliPass(it, 'npm run test:browser（render-admin-app・admin-layout・render-tab-bars・icon-button・handler-tabs・all-screens-theme）', 'npm', vitestBrowser('render-admin-app', 'admin-layout', 'render-tab-bars', 'icon-button', 'handler-tabs', 'all-screens-theme'), { timeoutMs: 900000 });
    await expectCliPass(it, 'npm test（routing の単体試験）', 'npm', vitestUnit('routing'), { timeoutMs: 600000 });
  });

  await rec.item('HDR-A2', '【自動検査】イベント管理のコードと試験が残っている', async (it) => {
    const listed = await runCli('git', ['ls-files', 'src/presentation/admin/render-events.ts', 'tests']);
    it.observe(`手段: CLI実行。git ls-files（読み取り専用）: 終了コード ${listed.code}`);
    it.check(listed.code === 0 && listed.all.includes('src/presentation/admin/render-events.ts') && listed.all.includes('tests/presentation/admin/render-events.browser.test.ts'), 'render-events.ts と、その試験（render-events.browser.test.ts）が追跡されている');
    await expectCliPass(it, 'npm run test:browser（全体）', 'npm', ['run', 'test:browser'], { timeoutMs: 1500000 });
    await expectCliPass(it, 'npm test（単体試験の全体）', 'npm', ['test'], { timeoutMs: 900000 });
  });

  const baseRef = await (async () => {
    for (const ref of ['main', 'origin/main']) {
      const check = await runCli('git', ['rev-parse', '--verify', '--quiet', ref]);
      if (check.code === 0) {
        return ref;
      }
    }
    return null;
  })();
  if (baseRef === null) {
    rec.skip('HDR-A3', '【自動検査】保存済みのイベント・試合表・名簿・設定が変わらない（DB 試験）', '比較元のブランチ main をこの環境で取得できなかったため、git diff（main...HEAD）を実行できない。DB 試験（npm run test:db）はワークフローの取得範囲（fetch-depth: 0）で実行する想定');
  } else {
    await rec.item('HDR-A3', '【自動検査】保存済みのイベント・試合表・名簿・設定が変わらない（DB 試験）', async (it) => {
      // 例外: D-032（動作確認で見つかった既存不具合の修正。入れ替えの保存で人が変わらない試合の結果を消さない。AC-042・U-1）の1ファイルだけは差分を許す。他に差分が出たら NG。
      const d032File = 'src/application/admin/practice/practice-change-factory.ts';
      const diff = await runCli('git', ['diff', '--stat', `${baseRef}...HEAD`, '--', 'src/domain', 'src/application', 'src/infrastructure', 'supabase', `:(exclude)${d032File}`]);
      it.observe(`手段: CLI実行。git diff --stat ${baseRef}...HEAD -- src/domain src/application src/infrastructure supabase（D-032 の ${d032File} だけ除外。読み取り専用）: 終了コード ${diff.code}。出力: ${diff.tail.join(' | ') || '（空）'}`);
      const d032 = await runCli('git', ['diff', '--name-only', `${baseRef}...HEAD`, '--', 'src/domain', 'src/application', 'src/infrastructure', 'supabase']);
      it.observe(`参考: 4つの対象の全差分ファイル（除外前）: ${d032.all.trim().split(/\r?\n/).filter((l) => l !== '').join(' | ') || '（空）'}`);
      it.check(diff.code === 0 && diff.all.trim() === '', `ドメイン層・アプリケーション層・インフラ層・DB（マイグレーション）に差分がない（例外: D-032 の ${d032File} のみ）`);
      // pgTAP は空の DB 前提のため、試験が作った開発者PINを外してから実行し、終わったら戻す。
      await clearDbTestResidue();
      let dbError = null;
      try {
        await expectCliPass(it, 'npm run test:db', 'npm', ['run', 'test:db'], { timeoutMs: 900000 });
      } catch (error) {
        dbError = error;
      } finally {
        await setDevPin(seed.devPin).catch(() => undefined);
      }
      if (dbError !== null) {
        throw dbError;
      }
    });
  }
} finally {
  rec.finish();
  for (const ctx of contexts) {
    await ctx.setOffline(false).catch(() => undefined);
    await ctx.close().catch(() => undefined);
  }
  await browser.close();
}
