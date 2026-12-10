// 動作確認試験書 test-regression-test-plan.md（REG-01〜08・REG-A1〜A2）の証跡取得。項目ごとに専用チームを作る。
// 交流戦の下部タブ・各画面は、lib/db.mjs の seedMatchEvent（イベント「テスト」・2ラウンド×2コート）を使う。オフラインは context.setOffline。
// 変更前の画面（本番・前のバージョン）との見比べ・屋外の明るさ・実機スマホは scope に注記する。
import { createRecorder, launchBrowser, newDevice, sleep, waitUntil } from './lib/harness.mjs';
import { createFreshTeam, randomPin, readSeedFromEnv, setDevPin } from './lib/seed.mjs';
import { clearDbTestResidue, seedMatchEvent } from './lib/db.mjs';
import {
  MATCH_BOTTOM, PRACTICE_BOTTOM, addMember, bodyText, bottomLabels, clickMode, closeModalByButton, confirmDialogText, contrastRatio, hasHorizontalScroll, headerInfo, isAdminScreen, isLoginScreen,
  isParticipating, login, loginAndSettle, loginMessage, logout, mainText, modeOptions, openAdmin, openBottom, openDialogCount, openEdit, openGear, parseColor, reloadAdmin, rosterCounts,
  rosterNames, saveStatusText, seedRoster, selectedBottom, selectedMode, settle, startRound, styleOf, switchMode, tapName, toggleOf, waitSaved,
} from './lib/admin-ui.mjs';
import { TEN, TEN_MEMBERS, cachedCliPass, contrastAudit, latestNameButtons, roundErrorText, setCourtCount, tabbarMetrics } from './lib/play-ui.mjs';

const seed = readSeedFromEnv();
const rec = createRecorder('test-regression-test-plan');
const browser = await launchBrowser();
const contexts = [];
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const WHITE = 'rgb(255, 255, 255)';

/** 試験専用チーム（交流戦のイベント「テスト」入り）の運営ページに、新しい端末でログインして落ち着くまで待つ。モードは交流戦。 */
async function matchSession(label, kind = 'phone') {
  const team = await createFreshTeam(seed.devPin, label);
  await seedMatchEvent(team.teamId, 'テスト');
  const ctx = await newDevice(browser, kind);
  contexts.push(ctx);
  const page = await ctx.newPage();
  await openAdmin(page);
  await loginAndSettle(page, team.teamId, team.operatorPin);
  return { team, ctx, page };
}
/** 試験専用チーム（練習。名簿入り）の運営ページ。 */
async function practiceSession(label, members, kind = 'pc', screen = '名簿') {
  const team = await createFreshTeam(seed.devPin, label);
  const ctx = await newDevice(browser, kind);
  contexts.push(ctx);
  const page = await ctx.newPage();
  await openAdmin(page);
  await loginAndSettle(page, team.teamId, team.operatorPin);
  if ((await selectedMode(page)) !== 'practice') {
    await switchMode(page, 'practice');
  }
  await seedRoster(page, members);
  await waitSaved(page);
  await openBottom(page, screen);
  return { team, ctx, page };
}
/** ヘッダーが3部品（チーム名・切替・ログアウト）だけか。 */
async function threePartHeader(page) {
  const info = await headerInfo(page);
  return info !== null && info.children.length === 3 && info.children[0].className === 'team-name' && info.children[1].className === 'mode-toggle' && info.children[2].className.includes('header-logout');
}
const hasAll = (text, words) => words.every((word) => text.includes(word));
const reddish = (css) => {
  const [r, g, b] = parseColor(css);
  return r > g + 40 && r > b + 40;
};

try {
  await rec.item('REG-01', '交流戦の下部タブは「進行」「編集」「取込」「設定」「共有」で変わらない', async (it) => {
    const { page } = await matchSession('reg01', 'phone');
    it.watch(page);
    it.check((await selectedMode(page)) === 'match', '準備: ヘッダーの切替で「交流戦」を選んでいる');
    const first = await tabbarMetrics(page);
    it.check(first.tabs.map((t) => t.text).join() === MATCH_BOTTOM.join() && first.tabs.map((t) => t.icon).join('') === '▶✎⇪⚙▣', `手順1: 左から「▶ 進行」「✎ 編集」「⇪ 取込」「⚙ 設定」「▣ 共有」の5項目（実際: ${first.tabs.map((t) => t.icon + t.text).join(' ')}）`);
    const screens = {
      進行: async () => hasAll(await bodyText(page), ['現在ラウンド', 'ラウンドを直接選ぶ']),
      編集: async () => (await page.locator('.court-card').count()) > 0 && (await page.locator('[data-action=select-edit-round]').count()) === 2,
      取込: async () => (await page.locator('#import-file').count()) === 1,
      設定: async () => (await page.locator('#field-eventName').count()) === 1,
      共有: async () => (await page.locator('#qr-canvas').count()) === 1,
    };
    for (const label of MATCH_BOTTOM) {
      await openBottom(page, label);
      const m = await tabbarMetrics(page);
      const on = m.tabs.filter((t) => t.selected);
      const off = m.tabs.filter((t) => !t.selected);
      it.check(on.length === 1 && on[0].text === label && off.every((t) => t.background !== on[0].background), `手順2: 「${label}」を押すと、その画面が表示され、選択中の項目は背景が反転する（選択 ${on[0].background}／未選択 ${off[0].background}）`);
      it.check(await screens[label](), `「${label}」の画面の内容が表示される`);
    }
    await it.shot(page, '交流戦の下部タブバー（共有を選択）');
    await page.setViewportSize({ width: 320, height: 640 });
    await sleep(400);
    for (const label of MATCH_BOTTOM) {
      await openBottom(page, label);
      const m = await tabbarMetrics(page);
      const clipped = m.tabs.filter((t) => t.scrollWidth > t.clientWidth + 1 || t.left < -1 || t.right > 321 || !t.centerHitsSelf);
      it.check(clipped.length === 0 && m.tabs.length === 5, `手順3: 幅320px「${label}」: 5項目とも文字が欠けず画面内に収まる（${m.tabs.map((t) => `${t.text}:${Math.round(t.left)}-${Math.round(t.right)}`).join(' ')}）`);
      it.check(!(await hasHorizontalScroll(page)), `幅320px「${label}」: 横にスクロールしない`);
    }
    await it.shot(page, '幅320px の交流戦のタブバー');
    await page.setViewportSize({ width: 390, height: 844 });
    await sleep(300);
    await openBottom(page, '進行');
    const match = await tabbarMetrics(page);
    await switchMode(page, 'practice');
    const practice = await tabbarMetrics(page);
    it.check(same(practice.tabs.map((t) => t.text), PRACTICE_BOTTOM), `手順4: 練習のタブバーは「試合」「名簿」「対戦設定」（実際: ${practice.tabs.map((t) => t.text).join('/')}）`);
    const sel = (m) => m.tabs.find((t) => t.selected);
    const props = (m) => ({ position: m.position, barHeight: Math.round(m.height), bottomGap: Math.round(m.vh - m.bottom), tabHeight: Math.round(m.tabs[0].height), display: m.tabs[0].display, flexDirection: m.tabs[0].flexDirection, iconDisplay: m.tabs[0].iconDisplay, selBackground: sel(m).background, selColor: sel(m).color, selWeight: sel(m).fontWeight, offBackground: m.tabs.find((t) => !t.selected).background });
    it.check(same(props(match), props(practice)), `1項目の高さ・アイコンと文字の縦並び・選択中の表し方・画面下部への固定が練習と同じ（交流戦 ${JSON.stringify(props(match))}／練習 ${JSON.stringify(props(practice))}）`);
    it.check(['fixed', 'sticky'].includes(match.position) && Math.abs(match.bottom - match.vh) <= 1, `タブバーは画面の下端に固定（position=${match.position}）`);
    await it.shot(page, '練習のタブバー（交流戦と見比べる）');
    it.scope('実機スマホでの確認は不要な項目を、幅 390px・320px の画面幅の設定と寸法・色の測定で確認した');
  });

  await rec.item('REG-02', '交流戦の各画面の機能は、ヘッダーの変更を除いて変わらない', async (it) => {
    const { page } = await matchSession('reg02', 'pc');
    it.watch(page);
    await openBottom(page, '進行');
    let text = await bodyText(page);
    it.check(hasAll(text, ['現在ラウンド', '◀ 前へ', '次へ ▶', 'ラウンドを直接選ぶ', 'このラウンドの組み合わせ（読み取り）']) && (await threePartHeader(page)), '手順1: 「進行」に現在ラウンド・前へ/次へ・ラウンドを直接選ぶ・組み合わせが表示され、ヘッダーは3部品だけ');
    await it.shot(page, '交流戦「進行」');
    await openBottom(page, '編集');
    const slot = page.locator('button[data-action=slot-menu]').first();
    const slotName = ((await slot.textContent()) ?? '').trim();
    await slot.click();
    await page.locator('#admin-dialog[open]').waitFor({ timeout: 10000 });
    let dialog = (await confirmDialogText(page)) ?? '';
    it.check(hasAll(dialog, [slotName, '名前を変更', '消してOPENにする', '閉じる']), `手順2: 選手名のボタン（${slotName}）を押すと、メニュー（「名前を変更」「消してOPENにする」「閉じる」）が出る（${dialog}）`);
    await it.shot(page, '選手名のメニュー');
    await page.locator('#admin-dialog').getByRole('button', { name: '名前を変更' }).click();
    await sleep(500);
    dialog = (await confirmDialogText(page)) ?? '';
    it.check(hasAll(dialog, ['名前を変更', '現在の名前', '新しい名前', '保存', 'キャンセル']) && (await page.locator('#dialog-input').count()) === 1, `「名前を変更」の画面（「現在の名前」「新しい名前」の入力欄と「保存」「キャンセル」）が出る（${dialog}）`);
    await it.shot(page, '「名前を変更」の画面');
    await page.locator('#admin-dialog').getByRole('button', { name: 'キャンセル' }).click();
    await sleep(500);
    it.check((await openDialogCount(page)) === 0 && (await page.locator('button[data-action=slot-menu]').first().textContent())?.trim() === slotName, '保存せずに「キャンセル」で閉じた（名前は変わっていない）');
    await openBottom(page, '取込');
    text = await bodyText(page);
    it.check(hasAll(text, ['取込先: テスト', '試合表のファイル（CSV・xlsx）', '雛形（CSV）をダウンロード', '名簿は取り込んだ試合表の名前から自動で作ります', '取込を確定']), '手順3: 「取込」の見出し・項目・ボタン（取込先・ファイル選択・雛形・名簿の注記・取込を確定）が表示される');
    await it.shot(page, '交流戦「取込」');
    await openBottom(page, '設定');
    text = await bodyText(page);
    it.check(hasAll(text, ['イベント名', 'チーム1の名前', 'チーム2の名前', '開始時刻', '1試合の長さ（分）', 'コート数（1〜6）', '時刻プレビュー', '保存']), '「設定」の項目（6つの入力欄・時刻プレビュー・保存）が表示される');
    await it.shot(page, '交流戦「設定」');
    await openBottom(page, '共有');
    text = await bodyText(page);
    it.check(hasAll(text, ['参加者へ案内する', 'コピー', 'QR画像を保存（PNG）', '前日確認']) && (await page.locator('#qr-canvas').count()) === 1, '「共有」の項目（QR・URL・コピー・QR画像を保存・前日確認）が表示される');
    await it.shot(page, '交流戦「共有」');
    await openBottom(page, '設定');
    await page.fill('#field-eventName', 'テスト（書き換え）');
    await clickMode(page, 'practice');
    await page.locator('#admin-dialog[open]').waitFor({ timeout: 10000 });
    dialog = (await confirmDialogText(page)) ?? '';
    it.check(hasAll(dialog, ['保存していない変更があります', 'とどまる', '破棄して移動']) && (await page.locator('#admin-dialog button').count()) === 2, `手順4: 確認ダイアログ「保存していない変更があります」に「とどまる」「破棄して移動」の2つのボタンがある（${dialog}）`);
    await it.shot(page, '未保存の確認ダイアログ');
    await page.locator('#admin-dialog').getByRole('button', { name: 'とどまる' }).click();
    await sleep(500);
    it.check((await openDialogCount(page)) === 0 && (await selectedMode(page)) === 'match' && (await selectedBottom(page)) === '設定' && (await page.inputValue('#field-eventName')) === 'テスト（書き換え）', '手順5: ダイアログが閉じ、交流戦の「設定」に留まり、入力中の値が残っている');
    it.scope('「変更前の画面と見比べる」ことは、変更前の画面（本番または前のバージョン）が必要なため、各画面の見出し・項目・ボタンの存在と、操作の結果の確認で代替した');
  });

  await rec.item('REG-03', 'ログイン・ログアウトの動作は変わらない', async (it) => {
    const team = await createFreshTeam(seed.devPin, 'reg03');
    const ctx = await newDevice(browser, 'phone');
    contexts.push(ctx);
    const page = await ctx.newPage();
    it.watch(page);
    await openAdmin(page);
    it.check(await isLoginScreen(page), '準備: ログイン画面が出ている');
    const wrong = await login(page, team.teamId, randomPin());
    it.check(!wrong.ok && wrong.message === 'PINが確認できませんでした。再度入力してください' && (await isLoginScreen(page)), `手順1: 誤った PIN は「PINが確認できませんでした。再度入力してください」と表示され、ログインできない（実際: ${wrong.message}）`);
    await it.shot(page, '誤った PIN の拒否');
    const right = await login(page, team.teamId, team.operatorPin);
    await settle(page);
    it.check(right.ok && (await isAdminScreen(page)) && (await threePartHeader(page)), '手順2: 正しい PIN でログインでき、運営ページの画面が開く。ヘッダーは3部品だけ');
    const mode = await selectedMode(page);
    it.check(['practice', 'match'].includes(mode) && (await bottomLabels(page)).join() === (mode === 'practice' ? PRACTICE_BOTTOM : MATCH_BOTTOM).join(), `運営ページの画面（${mode === 'practice' ? '練習' : '交流戦'}）が開いている`);
    await it.shot(page, 'ログイン後の運営ページ');
    await logout(page);
    it.check((await isLoginScreen(page)) && !(await isAdminScreen(page)) && (await loginMessage(page)) === null, '手順3: ログアウトのアイコンを押すと、ログイン画面に戻る');
    await it.shot(page, 'ログアウト後のログイン画面');
  });

  await rec.item('REG-04', '練習の保存状態の表示は変わらない（うまくいっているときは何も出さない）', async (it) => {
    const { ctx, page } = await practiceSession('reg04', TEN_MEMBERS, 'pc', '名簿');
    it.watch(page);
    try {
      const start = (await rosterCounts(page)).total;
      await addMember(page, '回帰A', '男');
      let seen = 0;
      for (let i = 0; i < 6; i += 1) {
        seen += await page.locator('#practice-save-status').count();
        await sleep(500);
      }
      it.check(seen === 0 && (await saveStatusText(page)) === null, `手順1: 通信できているとき、「回帰A」を追加しても保存の状態表示は出ない（開始時の人数 N=${start}）`);
      await ctx.setOffline(true);
      await addMember(page, '回帰B', '女');
      await waitUntil(async () => ((await saveStatusText(page)) ?? '').includes('未送信'), { timeout: 20000, description: '「未送信」の表示' });
      const status = (await saveStatusText(page)) ?? '';
      it.check(/未送信 1 件（通信できていません）/.test(status) && (await page.locator('#practice-sync-retry').count()) === 1, `手順2〜3: 通信を切って追加すると「未送信 1 件（通信できていません）」と「再送する」が出る（${status}）`);
      it.check((await rosterNames(page)).includes('回帰B'), '追加した人は一覧に出ている');
      await it.shot(page, '通信を切って追加した直後（未送信の表示）');
      await ctx.setOffline(false);
      const limit = Date.now() + 40000;
      let retried = false;
      while ((await page.locator('#practice-save-status').count()) > 0 && Date.now() < limit) {
        if (!retried && Date.now() > limit - 32000 && (await page.locator('#practice-sync-retry').count()) > 0) {
          await page.click('#practice-sync-retry');
          retried = true;
        }
        await sleep(1000);
      }
      it.check((await page.locator('#practice-save-status').count()) === 0, `手順4: 通信を戻すと、未送信の表示が消えた（再送するを押した: ${retried}）`);
      const counts = await rosterCounts(page);
      const names = await rosterNames(page);
      it.check(counts.total === start + 2 && names.includes('回帰A') && names.includes('回帰B'), `追加した「回帰A」「回帰B」が名簿に残り、人数は N+2（${counts.total}。N=${start}）`);
      await it.shot(page, '通信が戻ったあと');
      await page.click('button[aria-label="回帰Aを名簿から削除"]');
      await page.click('button[aria-label="回帰Bを名簿から削除"]');
      await sleep(500);
      const after = await rosterCounts(page);
      it.check((await openDialogCount(page)) === 0 && !(await rosterNames(page)).some((n) => n.startsWith('回帰')) && after.total === start, `手順5: 確認のダイアログは出ずに2人が消え、人数が開始時（N=${start}）に戻る（${after.total}）`);
      await waitSaved(page);
    } finally {
      await ctx.setOffline(false);
    }
  });

  await rec.item('REG-05', '名簿の追加・CSV・削除（確認なし）・参加トグルは変わらない', async (it) => {
    const { page } = await practiceSession('reg05', TEN_MEMBERS, 'phone', '名簿');
    it.watch(page);
    const start = await rosterCounts(page);
    it.check(/^\d+ \/ 100名（参加 \d+ 名）$/.test(start.text) && start.total === 10 && start.participating === 10, `手順1: 「N / 100名（参加 M 名）」が表示される（${start.text}）`);
    await addMember(page, '試験太郎', '男');
    const added = await rosterCounts(page);
    it.check((await rosterNames(page)).includes('試験太郎') && added.total === start.total + 1, `手順2: 一覧に「試験太郎」が追加され、人数が N+1 になる（${added.text}）`);
    const p = added.participating;
    await toggleOf(page, '山口').click();
    await sleep(400);
    let c = await rosterCounts(page);
    it.check(c.participating === p - 1 && !(await isParticipating(page, '山口')), `手順3: 山口のトグルを1回押すと参加数が P−1（${c.participating}）になり、不参加の表示に変わる`);
    await it.shot(page, '山口を不参加にした名簿');
    await toggleOf(page, '山口').click();
    await sleep(400);
    c = await rosterCounts(page);
    it.check(c.participating === p && (await isParticipating(page, '山口')), `もう一度押すと参加数が P（${c.participating}）に戻る`);
    await page.click('button[aria-label="試験太郎を名簿から削除"]');
    await sleep(500);
    c = await rosterCounts(page);
    it.check((await openDialogCount(page)) === 0 && !(await rosterNames(page)).includes('試験太郎') && c.total === start.total, `手順4: 確認のダイアログは出ず、「試験太郎」が消えて人数が N（${c.total}）に戻る`);
    await it.shot(page, '「試験太郎」を削除したあと');
  });

  await rec.item('REG-06', '「次の試合を組む」とコート数の入力は変わらない', async (it) => {
    const members = TEN.map((name, i) => [name, i % 2 === 0 ? '男' : '女', i < 3]);
    const { page } = await practiceSession('reg06', members, 'pc', '試合');
    it.watch(page);
    const rounds = async () => page.locator('.practice-round').count();
    let text = await mainText(page);
    it.check(text.includes('参加者が4人未満のため、ラウンドを作れません'), '手順1: 参加者が3人のとき「参加者が4人未満のため、ラウンドを作れません」が出る');
    await page.click('#practice-round-start');
    await sleep(500);
    const error = await roundErrorText(page);
    const style = await styleOf(page, '#practice-round-error');
    it.check(error === '参加者が4人未満のため、ラウンドを作れません' && reddish(style.color) && (await rounds()) === 0, `手順2: 同じ理由が赤い文字で表示され、ラウンドは作られない（${error}、色 ${style.color}）`);
    await it.shot(page, '参加者が4人未満の理由');
    await openBottom(page, '名簿');
    await toggleOf(page, '鈴木').click();
    await sleep(400);
    it.check((await rosterCounts(page)).participating === 4, '手順3の準備: 名簿の参加者を4人にした');
    await openBottom(page, '試合');
    await setCourtCount(page, '0');
    await page.click('#practice-round-start');
    await sleep(500);
    it.check((await roundErrorText(page)) === 'コート数は1〜25の整数で指定してください' && (await rounds()) === 0, `手順3: コート数「0」は「コート数は1〜25の整数で指定してください」と表示され、ラウンドは作られない（${await roundErrorText(page)}）`);
    await it.shot(page, 'コート数が範囲外');
    await setCourtCount(page, '1');
    await startRound(page);
    text = await mainText(page);
    const cards = await page.locator('.practice-round.latest .court-card').count();
    const names = await page.locator('.practice-round.latest button[data-action=practice-swap-pick]').count();
    it.check(text.includes('ラウンド 1') && cards === 1 && names === 4, `手順4: 「ラウンド 1」が作られ、コート1に4人が入る（コート ${cards}・名前 ${names}）`);
    await it.shot(page, '4人でコート1つのラウンド');
  });

  await rec.item('REG-07', '対戦設定は試合全体の6つのスイッチだけで、押すと許可／禁止が切り替わる', async (it) => {
    const { page } = await practiceSession('reg07', TEN_MEMBERS, 'phone', '対戦設定');
    it.watch(page);
    const labels = ['男子ペア同士', '女子ペア同士', 'ミックス同士', '男子ペアと女子ペア', '男子ペアとミックス', '女子ペアとミックス'];
    const switches = async () => page.locator('button.practice-switch').allTextContents().then((list) => list.map((t) => t.trim()));
    const heading = ((await page.locator('.practice-matchups h3').textContent()) ?? '').trim();
    const note = ((await page.locator('.practice-matchups p.sub').textContent()) ?? '').trim();
    it.check(heading === '対戦の種類' && note === '条件を満たせないときは、人ごとの設定より先に、ここを破ります。' && same(await switches(), labels.map((l) => `${l}: ○ 許可`)), `手順1: 見出し「対戦の種類」・注記・6つのスイッチ（それぞれ「: ○ 許可」）が並ぶ（${(await switches()).join(' / ')}）`);
    await it.shot(page, '対戦設定の初期表示');
    await page.click('#practice-switch-MM_MM');
    await sleep(400);
    it.check((await switches())[0] === '男子ペア同士: × 禁止', `手順2: 「男子ペア同士」を押すと「男子ペア同士: × 禁止」に変わる（実際: ${(await switches())[0]}）`);
    await it.shot(page, '「男子ペア同士: × 禁止」');
    await page.click('#practice-switch-MM_MM');
    await sleep(400);
    it.check((await switches())[0] === '男子ペア同士: ○ 許可', 'もう一度押すと「○ 許可」に戻る');
    await page.click('#practice-switch-MM_MM');
    await waitSaved(page);
    await reloadAdmin(page);
    await settle(page);
    if ((await selectedBottom(page)) !== '対戦設定') {
      await openBottom(page, '対戦設定');
    }
    it.check((await switches())[0] === '男子ペア同士: × 禁止', `手順3: 禁止にして再読み込みしたあとも、最後に押した状態（× 禁止）のまま（実際: ${(await switches())[0]}）`);
    await it.shot(page, '再読み込みのあとの対戦設定');
    await page.click('#practice-switch-MM_MM');
    await waitSaved(page);
    it.check((await switches())[0] === '男子ペア同士: ○ 許可', '後片付け: 「○ 許可」に戻した');
  });

  await rec.item('REG-08', '運営ページの各画面が白背景で、文字と操作部品が読みやすい', async (it) => {
    const results = [];
    const audit = async (page, where, { shotLabel = null } = {}) => {
      const a = await contrastAudit(page);
      results.push({ where, minText: a.minText });
      it.check(a.bodyLuminance >= 0.9, `${where}: 背景が白（輝度 ${a.bodyLuminance.toFixed(2)}）`);
      it.check(a.textFails.length === 0 && a.controlFails.length === 0, `${where}: 文字 ${a.textCount} 個（最小のコントラスト比 ${a.minText.toFixed(1)}。基準 4.5）と、枠・塗りのある操作部品 ${a.controlCount} 個（基準 3）が基準を満たす${a.textFails.length + a.controlFails.length === 0 ? '' : `。不足: ${[...a.textFails, ...a.controlFails].join(' / ')}`}`);
      if (shotLabel !== null) {
        await it.shot(page, shotLabel);
      }
    };
    const loginCtx = await newDevice(browser, 'phone');
    contexts.push(loginCtx);
    const loginPage = await loginCtx.newPage();
    it.watch(loginPage);
    await openAdmin(loginPage);
    await audit(loginPage, '手順1 ログイン画面', { shotLabel: 'ログイン画面' });
    const { page } = await matchSession('reg08', 'phone');
    it.watch(page);
    for (const label of MATCH_BOTTOM) {
      await openBottom(page, label);
      await audit(page, `手順4 交流戦「${label}」`, { shotLabel: `交流戦「${label}」` });
    }
    await switchMode(page, 'practice');
    await seedRoster(page, TEN_MEMBERS);
    await waitSaved(page);
    await openBottom(page, '試合');
    await startRound(page);
    const snap = await page.evaluate(() => document.querySelector('.practice-round.latest button[data-action=practice-swap-pick]')?.textContent.trim());
    await tapName(page, snap);
    const names = await latestNameButtons(page);
    const on = names.find((b) => b.pressed);
    const off = names.find((b) => !b.pressed);
    it.check(on.mark.includes('✓') && on.borderWidth > off.borderWidth && contrastRatio(on.borderColor, WHITE) >= 3 && contrastRatio(off.borderColor, WHITE) >= 3, `手順2: 選択した名前のボタンは「✓」と太い枠（${on.borderWidth}px）で、未選択（${off.borderWidth}px）と区別でき、枠は背景と 3:1 以上（${contrastRatio(on.borderColor, WHITE).toFixed(1)}／${contrastRatio(off.borderColor, WHITE).toFixed(1)}）`);
    await audit(page, '手順2 練習「試合」（名前を選択した状態）', { shotLabel: '練習「試合」（名前を選択）' });
    await openBottom(page, '名簿');
    await audit(page, '手順2 練習「名簿」', { shotLabel: '練習「名簿」' });
    await openGear(page, '山口');
    await audit(page, '手順3 ⚙のモーダル', { shotLabel: '⚙のモーダル' });
    await closeModalByButton(page);
    await openEdit(page, '山口');
    await audit(page, '手順3 ✐のモーダル', { shotLabel: '✐のモーダル' });
    await closeModalByButton(page);
    await openBottom(page, '対戦設定');
    await audit(page, '手順2 練習「対戦設定」', { shotLabel: '練習「対戦設定」' });
    const options = await modeOptions(page);
    const selected = options.find((o) => o.pressed);
    const unselected = options.find((o) => !o.pressed);
    it.check(selected.mark.includes('✓') && unselected.mark === '' && selected.background !== unselected.background, `手順5: 切替は選択中（「✓」付き・背景 ${selected.background}）と未選択（背景 ${unselected.background}）がはっきり区別できる`);
    it.check(contrastRatio(selected.color, selected.background) >= 4.5 && contrastRatio(unselected.color, unselected.background) >= 4.5, `切替の文字のコントラスト比は選択中 ${contrastRatio(selected.color, selected.background).toFixed(1)}・未選択 ${contrastRatio(unselected.color, unselected.background).toFixed(1)}（4.5 以上）`);
    await it.shot(page, 'ヘッダーの切替');
    it.observe(`測定した画面: ${results.map((r) => `${r.where}（最小 ${r.minText.toFixed(1)}）`).join('、')}`);
    it.scope('屋外の明るさ・実機スマホでの見え方は実機が必要。計算後の色から、背景の白さ・コントラスト比（通常文字 4.5:1 以上、操作部品の枠か塗り 3:1 以上）を測って確認した');
  });

  const BROWSER = ['npm', ['run', 'test:browser'], { timeoutMs: 1500000 }];
  const UNIT = ['npm', ['test'], { timeoutMs: 900000 }];
  await rec.item('REG-A1', '【自動検査】白背景とコントラスト基準', async (it) => {
    await cachedCliPass(it, 'unit', 'npm test（単体試験の全体）', ...UNIT);
    await cachedCliPass(it, 'browser', 'npm run test:browser（全体）', ...BROWSER, ['all-screens-theme', 'contrast']);
  });

  await rec.item('REG-A2', '【自動検査】全体の検査・ビルド・試験（既存動作の回帰）', async (it) => {
    await cachedCliPass(it, 'typecheck', 'npm run typecheck', 'npm', ['run', 'typecheck'], { timeoutMs: 600000 });
    await cachedCliPass(it, 'lint', 'npm run lint', 'npm', ['run', 'lint'], { timeoutMs: 600000 });
    await cachedCliPass(it, 'unit', 'npm test（単体試験の全体）', ...UNIT);
    await cachedCliPass(it, 'browser', 'npm run test:browser（全体）', ...BROWSER);
    await cachedCliPass(it, 'build', 'npm run build', 'npm', ['run', 'build'], { timeoutMs: 900000 });
    // pgTAP は空の DB 前提のため、試験が作った開発者PINを外してから実行し、終わったら戻す（HDR-A3 と同じ手順）。
    await clearDbTestResidue();
    let dbError = null;
    try {
      await cachedCliPass(it, 'db', 'npm run test:db', 'npm', ['run', 'test:db'], { timeoutMs: 900000 });
    } catch (error) {
      dbError = error;
    } finally {
      await setDevPin(seed.devPin).catch(() => undefined);
    }
    if (dbError !== null) {
      throw dbError;
    }
    it.observe('既存の試験（交流戦の下部タブ・練習の保存状態・名簿・組み合わせ・ログイン）は、上記の全体の試験に含まれる。CI の最新の実行の成否の確認は、ワークフローの実行結果の側で行う');
  });
} finally {
  rec.finish();
  for (const ctx of contexts) {
    await ctx.setOffline(false).catch(() => undefined);
    await ctx.close().catch(() => undefined);
  }
  await browser.close();
}
