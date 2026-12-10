// 動作確認試験書 test-viewer-practice-no-result-test-plan.md（VNR-01〜05・VNR-A1〜A2）の証跡取得。項目ごとに専用チームを作る。
// 運営は PC の端末、公開ページは別端末（スマホの画面サイズの別ブラウザ）で開く。実機スマホ・本番環境が必要な部分は scope に注記する。
// VNR-02 の「以前の版で結果を入れた記録」は、試験専用チームの DB に点数つきの試合を直接入れて再現する（lib/play-ui.mjs の injectPracticeScores）。
import { createRecorder, launchBrowser, newDevice, sleep, viewerUrl, waitUntil } from './lib/harness.mjs';
import { createFreshTeam, readSeedFromEnv } from './lib/seed.mjs';
import { seedMatchEvent } from './lib/db.mjs';
import {
  addMember, latestRoundSnapshot, loginAndSettle, openAdmin, openBottom, openViewer, selectedMode, setHash, startRound, toggleOf, viewerHasModeSwitch, viewerState, waitSaved, waitViewer,
} from './lib/admin-ui.mjs';
import {
  TEN, TEN_MEMBERS, adminCourts, cachedCliPass, gitRead, injectPracticeScores, makeRounds, openPractice, practiceMatchRows, viewerCourts, viewerPractice, viewerRestNames, waitViewerPractice,
} from './lib/play-ui.mjs';

const seed = readSeedFromEnv();
const rec = createRecorder('test-viewer-practice-no-result-test-plan');
const browser = await launchBrowser();
const contexts = [];
const env = { seed, browser, contexts };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** 公開ページに出てはいけない文字（結果・成績・切替）。 */
const FORBIDDEN = ['結果あり', '結果なし', '結果', '勝', '敗', '得失点差', '順位', '通算成績', '今日の試合', '—'];
const SCORE_PATTERN = /\d\s*[−–-]\s*\d/;

/** 公開ページ用の別端末を作り、チームの公開ページを開いて練習の表示になるまで待つ。 */
async function openPracticeViewer(teamId, kind = 'phone') {
  const ctx = await newDevice(browser, kind);
  contexts.push(ctx);
  const page = await ctx.newPage();
  await openViewer(page, teamId);
  await waitViewer(page, 'practice', 60000);
  return { ctx, page };
}
/** 公開ページの練習の本文に、結果・成績・切替に当たる文字・部品がないことを確かめる。 */
function expectNoResult(it, view, where) {
  const found = FORBIDDEN.filter((word) => view.mainText.includes(word));
  it.check(found.length === 0 && !SCORE_PATTERN.test(view.mainText), `${where}: 結果・通算成績・切替の文字（${FORBIDDEN.join('・')}・点数の形）が出ない（見つかった: ${found.join('・') || 'なし'}）`);
  it.check(view.toggles === 0 && view.totals === 0, `${where}: 「今日の試合」「通算成績」の切替・通算成績の表と注記がない`);
  it.check(same(view.heads, ['コート', 'ペア1', 'ペア2']) && view.tableCount === 1, `${where}: 表は1つで、列は「コート」「ペア1」「ペア2」の3つだけ（実際: ${view.heads.join('・')}）`);
}

try {
  await rec.item('VNR-01', '練習の公開ページには、組み合わせだけが出る', async (it) => {
    const { team, page } = await openPractice(env, 'vnr01', { kind: 'pc', members: TEN_MEMBERS, screen: '試合' });
    it.watch(page);
    await makeRounds(page, 2);
    const latest = await latestRoundSnapshot(page);
    const viewer = await openPracticeViewer(team.teamId);
    it.watch(viewer.page);
    await waitViewerPractice(viewer.page, (v) => v.title === `ラウンド ${latest.round}`, { timeout: 45000, description: '公開ページに最新ラウンドが出る' });
    const view = await viewerPractice(viewer.page);
    it.check(view.button === '名前を選ぶ', `手順1: 「名前を選ぶ」ボタンがある（実際: ${view.button}）`);
    it.check(view.title === 'ラウンド 2', `最新の見出し「ラウンド 2」が出る（実際: ${view.title}）`);
    it.check(view.selfLines.length === 0, '名前を選んでいない状態（自分のカードは出ない）');
    expectNoResult(it, view, '手順2〜3');
    it.check(same(viewerCourts(view), adminCourts(latest)), `コート表の各行が「コートN」・左ペア2人・右ペア2人で、運営の最新ラウンドと一致する（${JSON.stringify(viewerCourts(view))}）`);
    it.check(view.rows.every((r) => /^コート\d+$/.test(r.court) && r.cells.length === 2 && r.cells.every((c) => c.split('・').length === 2)), '各行は「コートN」と、「山口・田中」の形の2つのペア');
    it.check((latest.resting.length === 0 ? view.rest === null : view.rest.startsWith('休み: ')) && same([...viewerRestNames(view)].sort(), [...latest.resting].sort()), `休みの人が「休み: …」の形で出る（実際: ${view.rest}）`);
    await it.shot(viewer.page, '練習の公開ページ（名前を選ぶ前）');
  });

  await rec.item('VNR-02', '結果が記録済みの試合があっても、公開ページに結果が出ない', async (it) => {
    const { team, page } = await openPractice(env, 'vnr02', { kind: 'pc', members: TEN_MEMBERS, screen: '試合' });
    it.watch(page);
    await makeRounds(page, 3);
    const latest = await latestRoundSnapshot(page);
    const injected = await injectPracticeScores(team.teamId);
    const rows = await practiceMatchRows(team.teamId);
    it.observe(`手段: DB補助確認。試験専用チームの試合 ${injected} 件に点数を直接入れた（以前の版で結果を入れた記録の再現。運営ページからは作れない）。DB で点数が入っている試合: ${rows.filter((r) => r.score1 !== null && r.score2 !== null).length}／${rows.length}`);
    it.check(injected >= 3 && rows.every((r) => r.score1 !== null && r.score2 !== null), '準備: 記録済みの結果（点数）がある試合が DB にある');
    const viewer = await openPracticeViewer(team.teamId);
    it.watch(viewer.page);
    await waitViewerPractice(viewer.page, (v) => v.title === `ラウンド ${latest.round}`, { timeout: 45000, description: '公開ページに最新ラウンドが出る' });
    let view = await viewerPractice(viewer.page);
    expectNoResult(it, view, '手順1〜2');
    it.check(same(viewerCourts(view), adminCourts(latest)), 'コート表は組み合わせだけで、運営の最新ラウンドと一致する');
    await it.shot(viewer.page, '結果が記録済みのラウンドの公開ページ');
    await setHash(viewer.page, '#/total');
    await sleep(500);
    view = await viewerPractice(viewer.page);
    expectNoResult(it, view, '手順3（#/total に書き換え）');
    it.check(view.title === `ラウンド ${latest.round}` && same(viewerCourts(view), adminCourts(latest)), '#/total でも「今日の試合」と同じ内容（ラウンドの見出しとコート表）が表示される');
    const fresh = await newDevice(browser, 'phone');
    contexts.push(fresh);
    const fp = await fresh.newPage();
    await fp.goto(`${viewerUrl(team.teamId)}#/total`);
    await waitViewer(fp, 'practice', 60000);
    view = await viewerPractice(fp);
    expectNoResult(it, view, '#/total で新しく開いた画面');
    await it.shot(fp, '#/total で新しく開いた公開ページ');
    it.scope('結果入りの記録は、試験専用チームの DB に点数を直接入れて再現した。本番の kpc-yokohama のような実際の記録での確認は実環境が必要');
  });

  await rec.item('VNR-03', '名前を選ぶと、自分のコート・パートナー・相手が出る（結果の行はない）', async (it) => {
    const { team, page } = await openPractice(env, 'vnr03', { kind: 'pc', members: TEN_MEMBERS, screen: '試合' });
    it.watch(page);
    await makeRounds(page, 2);
    let snap = await latestRoundSnapshot(page);
    const playing = (s) => s.courts.some((c) => [...c.left, ...c.right].includes('山口'));
    for (let i = 0; i < 12 && !playing(snap); i += 1) {
      await startRound(page);
      snap = await latestRoundSnapshot(page);
    }
    await waitSaved(page);
    it.check(playing(snap), `準備: 最新の「ラウンド ${snap.round}」で山口がコートに入っている`);
    const court = snap.courts.find((c) => [...c.left, ...c.right].includes('山口'));
    const mineLeft = court.left.includes('山口');
    const mate = (mineLeft ? court.left : court.right).find((n) => n !== '山口');
    const opponents = (mineLeft ? court.right : court.left).join('・');
    const viewer = await openPracticeViewer(team.teamId);
    const vp = viewer.page;
    it.watch(vp);
    await waitViewerPractice(vp, (v) => v.title === `ラウンド ${snap.round}`, { timeout: 45000, description: '公開ページに最新ラウンドが出る' });
    await vp.click('#open-picker');
    await vp.locator('dialog#picker[open]').waitFor({ timeout: 10000 });
    await vp.locator('#picker button[data-action=pick-name][data-name="山口"]').click();
    await waitUntil(async () => (await vp.locator('dialog[open]').count()) === 0, { timeout: 10000, description: 'シートが閉じる' });
    let view = await viewerPractice(vp);
    it.check(same(view.selfLines, [`コート${court.court}　パートナー: ${mate}`, `相手: ${opponents}`]), `手順1〜2: カードに「コート${court.court}　パートナー: ${mate}」「相手: ${opponents}」の2行だけが出る（実際: ${view.selfLines.join(' / ')}）`);
    it.check(!view.selfLines.some((line) => line.includes('結果')) && !view.mainText.includes('結果'), '「結果」の行は出ない');
    it.check(view.rows.some((r) => r.mine.includes('山口')), 'コート表の山口の名前が強調される（data-self）');
    it.check(view.button === '山口さん　名前を変更', `手順3: ボタンは「山口さん　名前を変更」（実際: ${view.button}）`);
    await it.shot(vp, '山口を選んだ公開ページ');
    // 手順4: 不参加
    await openBottom(page, '名簿');
    await toggleOf(page, '山口').click();
    await waitSaved(page);
    await vp.reload();
    await waitViewerPractice(vp, (v) => v.selfLines.join() === '今日は不参加です', { timeout: 45000, description: 'カードに「今日は不参加です」が出る' });
    view = await viewerPractice(vp);
    it.check(view.selfLines.join() === '今日は不参加です', `手順4: 山口を不参加にすると、カードに「今日は不参加です」が出る（実際: ${view.selfLines.join(' / ')}）`);
    await it.shot(vp, '不参加のカード');
    // 手順5: 休み
    await toggleOf(page, '山口').click();
    await waitSaved(page);
    await openBottom(page, '試合');
    let resting = await latestRoundSnapshot(page);
    for (let i = 0; i < 15 && !resting.resting.includes('山口'); i += 1) {
      await startRound(page);
      resting = await latestRoundSnapshot(page);
    }
    await waitSaved(page);
    it.check(resting.resting.includes('山口'), `手順5の準備: 山口が「休み」のラウンド（ラウンド ${resting.round}）がある`);
    await vp.reload();
    await waitViewerPractice(vp, (v) => v.title === `ラウンド ${resting.round}` && v.selfLines.join() === '休み', { timeout: 45000, description: 'カードに「休み」が出る' });
    view = await viewerPractice(vp);
    it.check(view.selfLines.join() === '休み', `手順5: 山口が休みのラウンドでは、カードに「休み」が出る（実際: ${view.selfLines.join(' / ')}）`);
    await it.shot(vp, '休みのカード');
    // ラウンドに出ていない人
    await openBottom(page, '名簿');
    await addMember(page, '新人', '男');
    await toggleOf(page, '新人').click();
    await waitSaved(page);
    await vp.reload();
    await vp.click('#open-picker');
    await vp.locator('#picker button[data-action=pick-name][data-name="新人"]').click();
    await waitUntil(async () => (await vp.locator('dialog[open]').count()) === 0, { timeout: 10000, description: 'シートが閉じる' });
    view = await viewerPractice(vp);
    it.check(view.selfLines.join() === 'このラウンドには出ていません', `ラウンドの作成後に参加にした人（新人）では、カードに「このラウンドには出ていません」が出る（実際: ${view.selfLines.join(' / ')}）`);
    await it.shot(vp, 'ラウンドに出ていない人のカード');
  });

  await rec.item('VNR-04', '交流戦の公開ページは、変更前と同じ表示', async (it) => {
    const team = await createFreshTeam(seed.devPin, 'vnr04');
    await seedMatchEvent(team.teamId, 'テスト');
    const admCtx = await newDevice(browser, 'pc');
    contexts.push(admCtx);
    const adm = await admCtx.newPage();
    it.watch(adm);
    await openAdmin(adm);
    await loginAndSettle(adm, team.teamId, team.operatorPin);
    it.check((await selectedMode(adm)) === 'match', '準備: 運営のヘッダーの切替は「交流戦」');
    const vctx = await newDevice(browser, 'phone');
    contexts.push(vctx);
    const vp = await vctx.newPage();
    it.watch(vp);
    await openViewer(vp, team.teamId);
    await waitViewer(vp, 'match', 60000);
    await vp.getByRole('link', { name: '現在ラウンドを見る →' }).click();
    await vp.locator('section.round-view').waitFor({ timeout: 15000 });
    const expected = {
      1: { A: ['山田', '佐藤', '鈴木', '高橋'], B: ['田中', '伊藤', '渡辺', '中村'] },
      2: { A: ['山田', '田中', '鈴木', '渡辺'], B: ['佐藤', '伊藤', '高橋', '中村'] },
    };
    const roundView = async () =>
      vp.evaluate(() => {
        const section = document.querySelector('section.round-view');
        return {
          round: section?.getAttribute('data-round') ?? null,
          current: section?.getAttribute('data-current') ?? null,
          heading: section?.querySelector('.round-heading')?.textContent.replace(/\s+/g, '') ?? null,
          courts: [...(section?.querySelectorAll('tr.round-court') ?? [])].map((tr) => ({ court: tr.getAttribute('data-court'), names: [...tr.querySelectorAll('td.name-cell')].map((td) => td.textContent.trim()) })),
          back: document.querySelector('#round-nav-back')?.textContent.trim() ?? null,
          footer: document.querySelector('.viewer-footer')?.textContent.replace(/\s+/g, ' ') ?? '',
          header: document.querySelector('.viewer-header')?.textContent.replace(/\s+/g, ' ') ?? '',
          prevDisabled: document.querySelector('#round-nav-prev')?.getAttribute('aria-disabled') === 'true',
          nextDisabled: document.querySelector('#round-nav-next')?.getAttribute('aria-disabled') === 'true',
          position: document.querySelector('.round-nav-position')?.textContent.replace(/\s+/g, '') ?? '',
        };
      });
    const tableMatches = (view, round) => view.courts.every((c) => same(c.names, expected[round][c.court])) && view.courts.length === 2;
    let view = await roundView();
    await openBottom(adm, '進行');
    const adminRound = ((await adm.locator('.current-card output.big').textContent()) ?? '').trim();
    it.check(view.round === '1' && view.current === 'true' && view.heading.includes(adminRound) && adminRound === 'R1', `手順1〜2: 現在ラウンドの画面は運営の「進行」と同じ現在ラウンド（運営: ${adminRound}、公開: ラウンド${view.round}・見出し ${view.heading}）`);
    it.check(tableMatches(view, 1), `運営に取り込んだ試合表と同じ組み合わせが表示される（${JSON.stringify(view.courts)}）`);
    it.check(/試合表更新 (\d{2}:\d{2}|--:--)/.test(view.footer), `手順3: 「試合表更新 HH:MM」が表示される（実際: ${view.footer}）`);
    it.check(view.header.includes('チームA') && view.header.includes('チームB') && view.header.includes('R1'), `交流戦のヘッダー（チーム名・現在ラウンド）が出る（${view.header}）`);
    it.check(view.back === null, '現在ラウンドを見ている間は「現在ラウンドに戻る」は出ない');
    await it.shot(vp, '交流戦の現在ラウンドの画面');
    const useNext = view.prevDisabled;
    await vp.click(useNext ? '#round-nav-next' : '#round-nav-prev');
    await waitUntil(async () => (await roundView()).current === 'false', { timeout: 10000, description: '別のラウンドに変わる' });
    view = await roundView();
    const other = view.round;
    it.check(other !== '1' && tableMatches(view, Number(other)), `手順4: 「${useNext ? '次 →' : '← 前'}」で別のラウンド（ラウンド${other}）の試合表に変わる（現在ラウンドが最初のため次を使用: ${useNext}）`);
    it.check(view.back === '現在ラウンドに戻る', `現在ラウンド以外を見ている間だけ「現在ラウンドに戻る」が出る（実際: ${view.back}）`);
    await it.shot(vp, '別のラウンドを見ている画面（「現在ラウンドに戻る」が出る）');
    await vp.click('#round-nav-back');
    await waitUntil(async () => (await roundView()).current === 'true', { timeout: 10000, description: '現在ラウンドに戻る' });
    view = await roundView();
    it.check(view.round === '1' && tableMatches(view, 1) && view.back === null, '「現在ラウンドに戻る」を押すと現在ラウンドの試合表に戻り、ボタンが消える');
    it.check(!(await viewerHasModeSwitch(vp)) && (await viewerState(vp)) === 'match', '交流戦の表示が欠けたり変わったりしていない（交流戦のヘッダーのまま）');
    await it.shot(vp, '現在ラウンドに戻った画面');
    it.scope('「変更前と同じ」との比較は、変更前の画面（本番または前のバージョン）が必要なため、運営の「進行」との一致と、取り込んだ試合表との一致で確認した');
  });

  await rec.item('VNR-05', '練習の公開ページの名前の選択シート・不参加の表示は変わらない', async (it) => {
    const { team, page } = await openPractice(env, 'vnr05', { kind: 'pc', members: TEN_MEMBERS, screen: '名簿' });
    it.watch(page);
    await toggleOf(page, '佐藤').click();
    await waitSaved(page);
    it.check((await toggleOf(page, '佐藤').getAttribute('aria-checked')) === 'false', '準備: 佐藤を不参加にした');
    const viewer = await openPracticeViewer(team.teamId);
    const vp = viewer.page;
    it.watch(vp);
    await vp.click('#open-picker');
    await vp.locator('dialog#picker[open]').waitFor({ timeout: 10000 });
    const title = ((await vp.locator('#picker-title').textContent()) ?? '').trim();
    const names = (await vp.locator('#picker button[data-action=pick-name]').allTextContents()).map((t) => t.trim());
    it.check(title === '自分の名前を選んでください', `手順1〜2: シートの見出しは「自分の名前を選んでください」（実際: ${title}）`);
    const expectedNames = TEN.map((n) => (n === '佐藤' ? '佐藤（不参加）' : n));
    it.check(same([...names].sort(), [...expectedNames].sort()), `名簿の10人が並び、佐藤だけ「佐藤（不参加）」と表示される（実際: ${names.join('・')}）`);
    await it.shot(vp, '名前を選ぶシート');
    await vp.click('#close-picker');
    await sleep(500);
    it.check((await vp.locator('dialog[open]').count()) === 0, '手順3: 「閉じる」でシートが閉じる');
    await it.shot(vp, 'シートを閉じたあと');
  });

  await rec.item('VNR-A1', '【自動検査】公開ページの描画・ルーティング', async (it) => {
    await cachedCliPass(it, 'browser', 'npm run test:browser（全体）', 'npm', ['run', 'test:browser'], { timeoutMs: 1500000 }, ['render-app', 'render-practice', 'render-practice-today', 'render-practice-no-result', 'routing', 'handlers']);
  });
  await rec.item('VNR-A2', '【自動検査】結果の表示・通算成績のコードと試験が残っている', async (it) => {
    const listed = await gitRead(['ls-files', 'src/presentation/viewer', 'tests/presentation/viewer']);
    const lines = listed.all.split(/\r?\n/);
    it.observe(`手段: CLI実行。git ls-files src/presentation/viewer tests/presentation/viewer（読み取り専用）: 終了コード ${listed.code}`);
    it.check(listed.code === 0 && lines.includes('src/presentation/viewer/render-practice-standings.ts'), '通算成績の表（render-practice-standings.ts）が追跡されている');
    it.check(lines.some((l) => l.startsWith('tests/presentation/viewer/') && l.includes('practice-standings')) || lines.some((l) => l.startsWith('tests/presentation/viewer/') && l.includes('render-practice')), '公開ページの練習の描画の試験が追跡されている');
    const source = await gitRead(['grep', '-n', '-e', 'viewToggle', '-e', 'renderTotal', '--', 'src/presentation/viewer/render-practice.ts']);
    it.check(source.code === 0 && source.all.includes('viewToggle') && source.all.includes('renderTotal'), '切替（viewToggle）と通算成績の描画（renderTotal）のコードが残っている');
    await cachedCliPass(it, 'browser', 'npm run test:browser（全体）', 'npm', ['run', 'test:browser'], { timeoutMs: 1500000 });
  });
} finally {
  rec.finish();
  for (const ctx of contexts) {
    await ctx.close().catch(() => undefined);
  }
  await browser.close();
}
