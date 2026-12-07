// 動作確認試験: test-practice-play-test-plan.md（TP-001〜TP-037）。ローカル Supabase + vite preview に対する実動作確認。
// 実行: run-all.mjs から（環境変数 EV_* と BASE_URL が必要）。PIN は画面の入力欄へ渡すだけで、記録・ログに出さない。
// 各項目は試験専用のチームを作り、他の項目と状態を共有しない（TP-029〜032 だけは複数日の記録を1チームで共有する）。
import {
  adminUrl, createRecorder, launchBrowser, sleep, viewerUrl, waitUntil,
} from './lib/harness.mjs';
import {
  TOKEN_REJECTED_MESSAGE, isLoginScreen, login, openAdmin, reloadAdmin, writeOp,
} from './lib/admin-ui.mjs';
import { createFreshTeam, randomPin, readSeedFromEnv, resetOperatorPin } from './lib/seed.mjs';
import {
  MEMBER_GENDERS, MEMBER_NAMES, PENDING_PATTERN, REJECTED_PATTERN, SAVED_TEXT, SHORT_MESSAGE,
  addMembers, allParticipate, dbMatchCount, dbMatches, dbShiftPlayDatesBack, drum, drumValue, dragDrum, enterPractice, enterScore,
  expectedStandings, goTab, isApiUrl, isZeroRow, jstToday, matchCard, newPracticeDevice, openPracticeAdmin, openViewerPractice,
  readAdminStandings, readRoster, readViewerToday, readViewerTotal, roundCount, roundSnapshot,
  rowOf, sameStanding, seedBulkMatches, seedSmallTeam, selectedIsCentered, setDrumByKeys, setParticipation,
  startRound, statusText, waitAdminStandings, waitPending, waitSaved, waitViewer, wheelDrum,
} from './lib/practice-play-ui.mjs';

const PLAN_ID = 'test-practice-play-test-plan';
const seed = readSeedFromEnv();
const rec = createRecorder(PLAN_ID);
const browser = await launchBrowser();
const contexts = [];
const DAY_MS = 24 * 60 * 60 * 1000;

/** 端末（独立した保存領域）と最初のタブを開く。 */
async function openDevice({ kind = 'phone', fixedTime, storageState } = {}) {
  const context = await newPracticeDevice(browser, { kind, fixedTime, storageState });
  contexts.push(context);
  return { context, page: await context.newPage() };
}

/** 試験専用のチームを作り、運営ログインして練習の画面を出し、名簿を入れる（既定は8人・全員参加）。 */
async function preparedTeam(label, { kind = 'phone', names = MEMBER_NAMES, genders = MEMBER_GENDERS, participate = true, fixedTime } = {}) {
  const team = await createFreshTeam(seed.devPin, label);
  const dev = await openDevice({ kind, fixedTime });
  await openAdmin(dev.page);
  const result = await login(dev.page, team.teamId, team.operatorPin);
  if (!result.ok) {
    throw new Error(`ログインできませんでした（${result.message}）`);
  }
  if ((await writeOp(dev.page, 'practice')) !== 'accepted') {
    throw new Error('「練習」を選べませんでした');
  }
  await enterPractice(dev.page);
  if (names.length > 0) {
    await addMembers(dev.page, names, genders);
    if (participate) {
      await allParticipate(dev.page);
    }
    await waitSaved(dev.page);
  }
  return { team, ...dev };
}

/** 閲覧ページ（公開）を別の端末で開く。 */
async function openViewer(team) {
  const dev = await openDevice({ kind: 'pc' });
  await openViewerPractice(dev.page, viewerUrl(team.teamId));
  return dev;
}

const played = (snap) => snap.matches.flatMap((m) => [...m.a.names, ...m.b.names]);
const everyone = (snap) => [...played(snap), ...snap.rest];
const distinct = (list) => new Set(list).size === list.length;
const sameJson = (x, y) => JSON.stringify(x) === JSON.stringify(y);
const scoredOf = (snap) => snap.matches.filter((m) => m.status.startsWith('結果あり')).map((m) => ({ a: m.a.names, b: m.b.names, sa: m.a.value, sb: m.b.value }));

/** ログイン画面か運営画面かを問わず、再読み込みして練習の画面まで戻す。 */
async function reloadPractice(page) {
  await reloadAdmin(page);
  await enterPractice(page);
}

/** 期待成績（Map）と画面の表が、期待に出てくる人全員で一致するか。 */
function standingsMatch(rows, expected) {
  return [...expected.entries()].every(([name, value]) => sameStanding(rowOf(rows, name), value));
}

await rec.item('TP-001', '最初のラウンドを「次の試合を組む」で作る（コート数はボタンの横）', async (it) => {
  const { page } = await preparedTeam('p001', { kind: 'pc' });
  it.watch(page);
  await goTab(page, 'play');
  const start = page.locator('.practice-start');
  it.check((await start.locator('#practice-round-start').count()) === 1 && (await start.locator('#practice-court-count').count()) === 1, '「次の試合を組む」ボタンと同じ並びにコート数の入力欄がある');
  it.check((await start.locator('button').count()) === 1, 'この並びのボタンは「次の試合を組む」の1つだけ（最初のラウンド専用のボタンは無い）');
  it.check((await page.locator('#practice-round-start').innerText()).includes('次の試合を組む'), 'ボタンの文言が「次の試合を組む」');
  const input = await page.locator('#practice-court-count').boundingBox();
  const button = await page.locator('#practice-round-start').boundingBox();
  it.observe(`入力欄とボタンの位置: 入力欄 y=${Math.round(input.y)} x=${Math.round(input.x)}、ボタン y=${Math.round(button.y)} x=${Math.round(button.x)}`);
  await it.shot(page, 'ラウンド作成前の試合タブ');
  it.check((await roundCount(page)) === 0, 'ラウンドは0件');
  const round = await startRound(page, 2);
  it.check(round === 1, '新しいラウンドは「ラウンド 1」');
  const snap = await roundSnapshot(page, 1);
  it.check(snap.matches.length === 2 && snap.matches.every((m) => m.a.names.length === 2 && m.b.names.length === 2), 'コート1・コート2に各2組（4人）が入る');
  it.check(distinct(played(snap)) && played(snap).length === 8, '8人が重ならずに入る');
  it.check((await page.locator('section.practice-round.latest h3').innerText()).includes('ラウンド 1'), '見出し「ラウンド 1」');
  await it.shot(page, 'ラウンド1の表示');
});

await rec.item('TP-002', '参加者が4人未満のときはラウンドが作られない', async (it) => {
  const { page } = await preparedTeam('p002', { participate: false });
  it.watch(page);
  for (const name of MEMBER_NAMES.slice(0, 3)) {
    await setParticipation(page, name, true);
  }
  await goTab(page, 'play');
  await page.fill('#practice-court-count', '1');
  await page.click('#practice-round-start');
  await page.waitForSelector('#practice-round-error', { timeout: 10000 });
  it.check((await page.locator('#practice-round-error').innerText()).trim() === SHORT_MESSAGE, `3人のとき「${SHORT_MESSAGE}」と表示される`);
  it.check((await roundCount(page)) === 0, '新しいラウンドは増えない');
  await it.shot(page, '3人のときの表示');
  await setParticipation(page, MEMBER_NAMES[3], true);
  await goTab(page, 'play');
  await page.fill('#practice-court-count', '1');
  await page.click('#practice-round-start');
  await waitUntil(async () => (await roundCount(page)) === 1, { timeout: 15000, description: '4人でラウンドが作られること' });
  it.check((await page.locator('#practice-round-error').count()) === 0, '4人にして押すとラウンドが作られ、人数不足の表示は消える');
  await it.shot(page, '4人にした後');
});

await rec.item('TP-003', '不参加の人はコートにも「休みの人」にも出ない', async (it) => {
  const { page } = await preparedTeam('p003');
  it.watch(page);
  const off = [MEMBER_NAMES[0], MEMBER_NAMES[1]];
  for (const name of off) {
    await setParticipation(page, name, false);
  }
  await startRound(page, 1);
  const snap = await roundSnapshot(page, 1);
  const on = MEMBER_NAMES.filter((name) => !off.includes(name));
  it.check(played(snap).length === 4 && distinct(played(snap)) && played(snap).every((n) => on.includes(n)), `コートに入る4人は参加ONの人だけ（${played(snap).join('・')}）`);
  it.check(snap.rest.length === 2 && snap.rest.every((n) => on.includes(n)), `「休み」にはコートに入らなかった参加ONの2人だけ（${snap.rest.join('、')}）`);
  const text = await page.locator('section.practice-round.latest').innerText();
  it.check(off.every((n) => !text.includes(n)), '不参加にした2人はラウンドの表示のどこにも出ない');
  await it.shot(page, 'ラウンド1');
});

await rec.item('TP-004', 'トグル変更は次に作るラウンドから反映され、作成済みラウンド・結果は変わらない', async (it) => {
  const { page } = await preparedTeam('p004');
  it.watch(page);
  await startRound(page, 1);
  await enterScore(page, 1, 1, 11, 5);
  const before = await roundSnapshot(page, 1);
  const person = before.matches[0].a.names[0];
  it.check(before.matches[0].a.value === 11 && before.matches[0].b.value === 5, 'ラウンド1に結果 11対5 を入力済み');
  await setParticipation(page, person, false);
  await goTab(page, 'play');
  const after = await roundSnapshot(page, 1);
  it.check(sameJson(before, after), `${person}を不参加にしても、ラウンド1の組み合わせ・結果は変わらない`);
  await startRound(page, 1);
  const second = await roundSnapshot(page, 2);
  it.check(!everyone(second).includes(person), `ラウンド2に${person}は入らず、「休み」にも出ない`);
  const first = await roundSnapshot(page, 1);
  it.check(sameJson(before, first), 'ラウンド2を作った後もラウンド1の組み合わせ・結果は変わらない');
  await it.shot(page, 'ラウンド2作成後');
});

await rec.item('TP-005', '途中参加の人は参加後の最初のラウンドで必ず試合に入る', async (it) => {
  const names = MEMBER_NAMES.slice(0, 6);
  const { page } = await preparedTeam('p005', { names, genders: MEMBER_GENDERS.slice(0, 6), participate: false });
  it.watch(page);
  for (const name of names.slice(0, 5)) {
    await setParticipation(page, name, true);
  }
  await startRound(page, 1);
  await startRound(page, 1);
  const newcomer = names[5];
  await setParticipation(page, newcomer, true);
  const restCount = new Map(names.map((n) => [n, 0]));
  const rows = [];
  for (let n = 3; n <= 6; n += 1) {
    const round = await startRound(page, 1);
    const snap = await roundSnapshot(page, round);
    rows.push({ round, played: played(snap), rest: snap.rest });
    snap.rest.forEach((name) => restCount.set(name, (restCount.get(name) ?? 0) + 1));
    it.observe(`ラウンド${round}: 試合 ${played(snap).join('・')} ／ 休み ${snap.rest.join('、')}`);
  }
  it.check(rows[0].round === 3, '途中参加後の最初のラウンドは「ラウンド 3」');
  it.check(rows[0].played.includes(newcomer) && !rows[0].rest.includes(newcomer), `ラウンド3で途中参加の${newcomer}は必ず試合に入る`);
  it.check(rows.every((r) => distinct([...r.played, ...r.rest]) && r.played.length + r.rest.length === 6), 'ラウンド3〜6とも6人が試合か休みのどちらかに1回ずつ出る');
  const lastThree = rows.slice(1);
  it.check(names.every((name) => !lastThree.every((r) => r.rest.includes(name))), 'ラウンド4〜6を連続で休み続ける人はいない');
  const counts = [...restCount.values()];
  it.observe(`ラウンド3〜6の休み回数: ${[...restCount.entries()].map(([n, c]) => `${n}=${c}`).join(' ')}`);
  it.check(Math.max(...counts) - Math.min(...counts) <= 2, '休みの回数が特定の人に偏らない（最大と最小の差が2以内）');
  await it.shot(page, 'ラウンド6');
});

await rec.item('TP-006', '前回の練習の組み合わせの決まりが維持されている', async (it) => {
  const { page } = await preparedTeam('p006');
  it.watch(page);
  await goTab(page, 'settings');
  const matchupSwitch = page.locator('#practice-switch-MM_FF');
  const initial = await matchupSwitch.getAttribute('aria-pressed');
  await matchupSwitch.click();
  await waitUntil(async () => (await page.locator('#practice-switch-MM_FF').getAttribute('aria-pressed')) !== initial, { timeout: 10000, description: '対戦の種類のスイッチが切り替わること' });
  it.observe(`対戦の種類「男子ペアと女子ペア」: ${await page.locator('#practice-switch-MM_FF').innerText()}`);
  await page.locator('#practice-switch-MM_FF').click();
  await waitUntil(async () => (await page.locator('#practice-switch-MM_FF').getAttribute('aria-pressed')) === initial, { timeout: 10000, description: 'スイッチを元に戻すこと' });
  const [a, b] = [MEMBER_NAMES[0], MEMBER_NAMES[1]];
  await page.click(`button[data-action="practice-settings-open"]:text-is("${a}")`);
  await page.click(`.practice-member-setting button[data-action="practice-fixed-partner"]:text-is("${b}")`);
  await waitUntil(
    async () => (await page.locator(`.practice-member-setting button[data-action="practice-fixed-partner"]:text-is("${b}")`).getAttribute('aria-pressed')) === 'true',
    { timeout: 10000, description: '固定ペアの設定が反映されること' },
  );
  it.check(true, `${a}と${b}を「必ずペアにする」に設定できた`);
  for (let n = 1; n <= 3; n += 1) {
    await startRound(page, 2);
    const snap = await roundSnapshot(page, n);
    const together = snap.matches.some((m) => (m.a.names.includes(a) && m.a.names.includes(b)) || (m.b.names.includes(a) && m.b.names.includes(b)));
    it.check(together, `ラウンド${n}で${a}と${b}は必ず同じペアになる（固定ペア）`);
  }
  await page.click('#practice-redo');
  await waitUntil(async () => (await page.locator('#practice-redo').count()) > 0, { timeout: 10000, description: '作り直しの後の再描画' });
  it.check((await roundCount(page)) === 3, '「作り直し」でラウンドの数は増えない（最新ラウンドを作り直すだけ）');
  const redone = await roundSnapshot(page, 3);
  it.check(redone.matches.some((m) => (m.a.names.includes(a) && m.a.names.includes(b)) || (m.b.names.includes(a) && m.b.names.includes(b))), '作り直し後も固定ペアが守られる');
  await page.click('#practice-swap-start');
  await page.waitForSelector('#practice-swap-cancel', { timeout: 10000 });
  it.check((await page.locator('.practice-round-ops p[role=status]').innerText()).includes('入れ替える1人目を選んでください'), '入れ替えを始めると「入れ替える1人目を選んでください」と出る');
  const x = redone.matches[0].a.names.find((n) => n !== a && n !== b) ?? redone.matches[0].b.names.find((n) => n !== a && n !== b);
  const y = redone.matches[1].a.names.find((n) => n !== a && n !== b) ?? redone.matches[1].b.names.find((n) => n !== a && n !== b);
  await page.click(`section.practice-round.latest button.name-button:text-is("${x}")`);
  await page.click(`section.practice-round.latest button.name-button:text-is("${y}")`);
  await waitUntil(
    async () => (await page.locator('#practice-swap-cancel').count()) === 0 || (await page.locator('#practice-round-error').count()) > 0,
    { timeout: 10000, description: '入れ替えの結果表示' },
  );
  if ((await page.locator('#practice-round-error').count()) > 0) {
    it.check((await page.locator('#practice-round-error').innerText()).includes('この2人は入れ替えられません'), `入れ替えできない組は理由が表示される（${x}と${y}）`);
    await page.click('#practice-swap-cancel');
  } else {
    const swapped = await roundSnapshot(page, 3);
    const where = (snap, name) => snap.matches.findIndex((m) => [...m.a.names, ...m.b.names].includes(name));
    it.check(where(swapped, x) === where(redone, y) && where(swapped, y) === where(redone, x), `${x}と${y}が入れ替わった`);
  }
  await it.shot(page, '入れ替え後');
  it.scope('固定ペア・作り直し・2人の入れ替え・対戦種類スイッチの動きを確認。優先順位の全組み合わせの検証は既存の単体・統合試験の範囲（本書の手順どおり、設定条件の反映が従来と同じ振る舞いかを画面で確認）');
});

await rec.item('TP-007', '各試合の「vs」の左右にドラムロールが表示され、初期値は0', async (it) => {
  const { page } = await preparedTeam('p007');
  it.watch(page);
  await startRound(page, 2);
  for (const court of [1, 2]) {
    const card = matchCard(page, 1, court);
    it.check((await card.locator('.practice-vs').innerText()).trim() === 'vs', `コート${court}に「vs」がある`);
    it.check((await card.locator('.drum-roll').count()) === 2, `コート${court}にドラムロールが左右1つずつある`);
    const order = await card.evaluate((el) => {
      const left = el.querySelector('.practice-side[data-side="A"] .drum-roll');
      const vs = el.querySelector('.practice-vs');
      const right = el.querySelector('.practice-side[data-side="B"] .drum-roll');
      const before = (x, y) => (x.compareDocumentPosition(y) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
      return before(left, vs) && before(vs, right);
    });
    it.check(order, `コート${court}は 左ドラムロール → vs → 右ドラムロール の並び`);
    for (const side of ['A', 'B']) {
      const roll = drum(page, 1, court, side);
      it.check((await drumValue(page, 1, court, side)) === 0, `コート${court}の${side === 'A' ? '左' : '右'}は「0」`);
      it.check(await selectedIsCentered(roll), `コート${court}の${side === 'A' ? '左' : '右'}は「0」が真ん中の位置に表示されている`);
    }
  }
  await it.shot(page, 'ラウンド1（スマホ幅）');
  it.scope('スマホ幅（390x844・タッチ）のブラウザ上で実施。実機スマホは未実施（実機が必要）');
});

await rec.item('TP-008', '上下スワイプ（ドラッグ）で回り、止まった真ん中の数字が選択値になる', async (it) => {
  const { team, context, page } = await preparedTeam('p008');
  it.watch(page);
  await startRound(page, 1);
  const cdp = await context.newCDPSession(page);
  const drags = await dragDrum(page, drum(page, 1, 1, 'A'), 11, 'touch', cdp);
  it.observe(`左を11個ぶん上へ動かすのに行った指のドラッグ: ${drags}回（1回で最大3個。11個なら最小4回）`);
  it.check((await drumValue(page, 1, 1, 'A')) === 11, '左を指で上にスワイプして「11」で止めると、止まった数字は11');
  await waitSaved(page);
  await dragDrum(page, drum(page, 1, 1, 'B'), 9, 'touch', cdp);
  await waitSaved(page);
  await dragDrum(page, drum(page, 1, 1, 'B'), -2, 'touch', cdp);
  await waitSaved(page);
  await sleep(2500);
  it.check((await drumValue(page, 1, 1, 'B')) === 7, '右を上に9、下に2スワイプして「7」で止まる');
  it.check((await drumValue(page, 1, 1, 'A')) === 11 && (await drumValue(page, 1, 1, 'B')) === 7, '指を離して数秒後も左11・右7のまま表示され続ける');
  const snap = await roundSnapshot(page, 1);
  it.check(snap.matches[0].status === '結果あり', '試合が「結果あり」として扱われる');
  const rows = await dbMatches(team.teamId);
  it.observe(`補助確認（DB）: 保存された点数 ${rows[0]?.score1}対${rows[0]?.score2}`);
  it.check(rows.length === 1 && rows[0].score1 === 11 && rows[0].score2 === 7, '保存された結果は 11対7');
  await it.shot(page, '11対7');
  it.scope('スマホ幅（タッチ入力をブラウザの CDP で再現）で実施。実機スマホの指の操作は未実施（実機が必要）');
});

await rec.item('TP-009', 'PCではマウスのホイールとドラッグで回せる', async (it) => {
  const { page } = await preparedTeam('p009', { kind: 'pc' });
  it.watch(page);
  await startRound(page, 1);
  await wheelDrum(page, drum(page, 1, 1, 'A'), 5, 1);
  it.check((await drumValue(page, 1, 1, 'A')) === 5, 'ホイールを5回まわして左が「5」になる');
  await waitSaved(page);
  await dragDrum(page, drum(page, 1, 1, 'B'), 9, 'mouse');
  it.check((await drumValue(page, 1, 1, 'B')) === 9, 'マウスのドラッグで右が「9」になる');
  await waitSaved(page);
  it.check((await selectedIsCentered(drum(page, 1, 1, 'A'))) && (await selectedIsCentered(drum(page, 1, 1, 'B'))), '止まった数字（左5・右9）が真ん中に表示される');
  await it.shot(page, '左5・右9');
});

await rec.item('TP-010', '数字の範囲は0〜30で、範囲外は選べない', async (it) => {
  const { page } = await preparedTeam('p010', { kind: 'pc' });
  it.watch(page);
  await startRound(page, 1);
  for (const side of ['A', 'B']) {
    const values = await drum(page, 1, 1, side).locator('.drum-roll__item').allInnerTexts();
    it.check(values.length === 31 && values.every((v, i) => Number(v) === i), `${side === 'A' ? '左' : '右'}の数字は0〜30の31個だけ（31以上・マイナスは無い）`);
  }
  const left = drum(page, 1, 1, 'A');
  await wheelDrum(page, left, 5, -1);
  it.check((await drumValue(page, 1, 1, 'A')) === 0, '左を0から下方向（減る方向）へ回しても0で止まる');
  await wheelDrum(page, drum(page, 1, 1, 'A'), 35, 1);
  it.check((await drumValue(page, 1, 1, 'A')) === 30, '左を上方向へ回し続けると30で止まる');
  await waitSaved(page);
  await wheelDrum(page, drum(page, 1, 1, 'A'), 5, 1);
  it.check((await drumValue(page, 1, 1, 'A')) === 30, '30からさらに回しても30のまま');
  const right = drum(page, 1, 1, 'B');
  await right.focus();
  for (let i = 0; i < 3; i += 1) {
    await page.keyboard.press('ArrowDown');
  }
  it.check((await drumValue(page, 1, 1, 'B')) === 0, '右も0より下には進まない');
  for (let i = 0; i < 7; i += 1) {
    await page.keyboard.press('PageUp');
  }
  for (let i = 0; i < 3; i += 1) {
    await page.keyboard.press('ArrowUp');
  }
  it.check((await drumValue(page, 1, 1, 'B')) === 30, '右も30より上には進まない');
  await sleep(700);
  await it.shot(page, '左右とも30');
});

await rec.item('TP-011', '結果の入力にキーボードを使わない', async (it) => {
  const { page } = await preparedTeam('p011');
  it.watch(page);
  await startRound(page, 1);
  const card = matchCard(page, 1, 1);
  it.check((await card.locator('input, textarea, select, [contenteditable]').count()) === 0, '試合の表示に数字・文字の入力欄が無い');
  const inputs = await page.locator('.practice-play input, .practice-play textarea').evaluateAll((els) => els.map((e) => e.id));
  it.check(inputs.length === 1 && inputs[0] === 'practice-court-count', `試合タブの入力欄はコート数だけ（${inputs.join(',')}）`);
  const roll = drum(page, 1, 1, 'A');
  await roll.focus();
  await page.keyboard.press('5');
  await sleep(700);
  it.check((await drumValue(page, 1, 1, 'A')) === 0, '数字キーを打ってもドラムロールは動かない（直接入力できない）');
  const active = await page.evaluate(() => document.activeElement?.tagName ?? '');
  it.check(active !== 'INPUT' && active !== 'TEXTAREA', `ドラムロールを操作しても入力欄にフォーカスが移らない（${active}）`);
  await setDrumByKeys(page, 1, 1, 'A', 3);
  await it.shot(page, 'ドラムロール操作後');
  it.scope('画面の仕組み（入力欄が無い・数字キーで動かない）を確認。実機スマホでの画面キーボードの非表示は未実施（実機が必要）');
});

await rec.item('TP-012', '片側だけ動かした試合は「結果あり」になり、動かさない側は0', async (it) => {
  const { page } = await preparedTeam('p012');
  it.watch(page);
  await startRound(page, 1);
  await setDrumByKeys(page, 1, 1, 'A', 11);
  const snap = await roundSnapshot(page, 1);
  const m = snap.matches[0];
  it.check(m.status === '結果あり' && m.a.value === 11 && m.b.value === 0, `その試合は 11対0 の結果あり（表示: ${m.status}、${m.a.value}対${m.b.value}）`);
  const rows = await waitAdminStandings(page, (r) => [...m.a.names, ...m.b.names].every((n) => rowOf(r, n) !== undefined), { description: '成績の反映' });
  for (const name of m.a.names) {
    const r = rowOf(rows, name);
    it.check(r.wins === 1 && r.losses === 0 && r.pf === 11 && r.pa === 0 && r.diff === 11, `${name}: 1勝0敗 得点11 失点0 得失点差+11`);
  }
  for (const name of m.b.names) {
    const r = rowOf(rows, name);
    it.check(r.wins === 0 && r.losses === 1 && r.pf === 0 && r.pa === 11 && r.diff === -11, `${name}: 0勝1敗 得点0 失点11 得失点差-11`);
  }
  await it.shot(page, '成績');
});

await rec.item('TP-013', '一度も動かしていない試合は結果なしで成績に数えない', async (it) => {
  const { page } = await preparedTeam('p013');
  it.watch(page);
  await startRound(page, 2);
  await enterScore(page, 1, 1, 11, 5);
  const snap = await roundSnapshot(page, 1);
  const [a, b] = snap.matches;
  it.check(b.status === '結果なし' && b.a.value === 0 && b.b.value === 0, `試合B（コート2）は「結果なし」で 0・0 のまま（${b.status}）`);
  const rows = await waitAdminStandings(page, (r) => [...a.a.names, ...a.b.names].every((n) => rowOf(r, n) !== undefined), { description: '成績の反映' });
  it.check([...b.a.names, ...b.b.names].every((n) => isZeroRow(rowOf(rows, n))), `試合Bの4人（${[...b.a.names, ...b.b.names].join('・')}）は勝・敗・得点・失点・得失点差がすべて0（または成績に出ない）`);
  it.check(a.a.names.every((n) => rowOf(rows, n).wins === 1 && rowOf(rows, n).pf === 11), '試合Aの勝った2人にだけ結果が反映される');
  await it.shot(page, '成績');
});

await rec.item('TP-014', '0対0は動かして0に戻すと結果ありの引き分けになる', async (it) => {
  const { page } = await preparedTeam('p014');
  it.watch(page);
  await startRound(page, 2);
  await setDrumByKeys(page, 1, 1, 'A', 3);
  await setDrumByKeys(page, 1, 1, 'A', 0);
  const snap = await roundSnapshot(page, 1);
  const [m, other] = snap.matches;
  it.check(m.status.startsWith('結果あり') && m.status.includes('引き分け') && m.a.value === 0 && m.b.value === 0, `動かして0に戻した試合は結果あり0対0の引き分け（表示: ${m.status}）`);
  it.check(other.status === '結果なし', `何も触らない試合は「結果なし」（${other.status}）`);
  const rows = await waitAdminStandings(page, (r) => [...m.a.names, ...m.b.names].every((n) => rowOf(r, n) !== undefined), { description: '成績の反映' });
  for (const name of [...m.a.names, ...m.b.names]) {
    const r = rowOf(rows, name);
    it.check(r.wins === 0 && r.losses === 0 && r.draws === 1 && r.pf === 0 && r.pa === 0, `${name}: 引き分け1（勝敗は増えず、得点0・失点0）`);
  }
  it.check([...other.a.names, ...other.b.names].every((n) => isZeroRow(rowOf(rows, n))), '何も触らない試合の4人は引き分けにも数えられない');
  await it.shot(page, '成績');
});

await rec.item('TP-015', '同点は引き分けで、勝敗に数えず得点・失点には含める', async (it) => {
  const { page } = await preparedTeam('p015');
  it.watch(page);
  await startRound(page, 1);
  await enterScore(page, 1, 1, 8, 8);
  const m = (await roundSnapshot(page, 1)).matches[0];
  it.check(m.a.value === 8 && m.b.value === 8 && m.status.includes('引き分け'), `8対8の引き分け表示（${m.status}）`);
  const rows = await waitAdminStandings(page, (r) => [...m.a.names, ...m.b.names].every((n) => rowOf(r, n) !== undefined), { description: '成績の反映' });
  for (const name of [...m.a.names, ...m.b.names]) {
    const r = rowOf(rows, name);
    it.check(r.wins === 0 && r.losses === 0 && r.draws === 1 && r.pf === 8 && r.pa === 8 && r.diff === 0, `${name}: 勝敗なし・引き分け1・得点8・失点8・得失点差0`);
  }
  await it.shot(page, '成績');
});

await rec.item('TP-016', '「結果を消す」で結果なしに戻り、成績から取り除かれる', async (it) => {
  const { page } = await preparedTeam('p016');
  it.watch(page);
  await startRound(page, 2);
  await enterScore(page, 1, 1, 11, 5);
  await enterScore(page, 1, 2, 7, 3);
  const before = await roundSnapshot(page, 1);
  const [c1, c2] = before.matches;
  await waitAdminStandings(page, (r) => [...c1.a.names, ...c1.b.names, ...c2.a.names, ...c2.b.names].every((n) => rowOf(r, n) !== undefined), { description: '成績の反映' });
  await goTab(page, 'play');
  await matchCard(page, 1, 1).locator('[data-action="practice-clear-result"]').click();
  await waitSaved(page);
  const after = await roundSnapshot(page, 1);
  const [d1, d2] = after.matches;
  it.check(d1.status === '結果なし' && d1.a.value === 0 && d1.b.value === 0 && !d1.hasClear, 'コート1が結果なしに戻り、ドラムロールは0の表示、「結果を消す」ボタンも消える');
  it.check(d2.status === '結果あり' && d2.a.value === 7 && d2.b.value === 3, 'コート2の結果（7対3）は変わらない');
  const rows = await waitAdminStandings(page, (r) => [...c1.a.names, ...c1.b.names].every((n) => isZeroRow(rowOf(r, n))), { description: '成績からの取り除き' });
  it.check([...c1.a.names, ...c1.b.names].every((n) => isZeroRow(rowOf(rows, n))), 'コート1の4人の成績から 11対5 の分が取り除かれる');
  it.check(c2.a.names.every((n) => rowOf(rows, n).wins === 1 && rowOf(rows, n).pf === 7) && c2.b.names.every((n) => rowOf(rows, n).losses === 1 && rowOf(rows, n).pf === 3), 'コート2の成績は変わらない');
  await it.shot(page, '結果を消した後の成績');
  it.scope('スマホ幅（390x844）のブラウザ上で実施。実機スマホは未実施（実機が必要）');
});

await rec.item('TP-017', '名簿・トグル・対戦設定・ラウンド・結果の変更が追加操作なしで保存される', async (it) => {
  const a = await preparedTeam('p017', { kind: 'pc' });
  it.watch(a.page);
  const statuses = [];
  const step = async (label) => {
    await waitSaved(a.page);
    statuses.push(`${label}: ${await statusText(a.page)}`);
  };
  await addMembers(a.page, ['追加九']);
  await step('名簿に1人追加');
  await setParticipation(a.page, MEMBER_NAMES[0], false);
  await step('参加トグルを切り替え');
  await goTab(a.page, 'settings');
  const initial = await a.page.locator('#practice-switch-MM_MM').getAttribute('aria-pressed');
  await a.page.click('#practice-switch-MM_MM');
  await step('対戦設定を変更');
  await startRound(a.page, 1);
  await step('ラウンドを作成');
  await enterScore(a.page, 1, 1, 11, 5);
  statuses.forEach((s) => it.observe(s));
  it.check(statuses.every((s) => s.includes(SAVED_TEXT)), '各操作のあと、保存ボタンを押さずに保存状態が「保存しました」になる');
  const snapA = await roundSnapshot(a.page, 1);
  const b = await openDevice({ kind: 'pc' });
  it.watch(b.page);
  await openPracticeAdmin(b.page, a.team);
  const roster = await readRoster(b.page);
  it.check(roster.some((r) => r.name === '追加九'), '端末Bの名簿に追加した人が表示される');
  it.check(roster.find((r) => r.name === MEMBER_NAMES[0])?.on === false, `端末Bで${MEMBER_NAMES[0]}の参加トグルがOFF`);
  await goTab(b.page, 'settings');
  it.check((await b.page.locator('#practice-switch-MM_MM').getAttribute('aria-pressed')) !== initial, '端末Bに対戦設定の変更が反映される');
  await goTab(b.page, 'play');
  const snapB = await roundSnapshot(b.page, 1);
  it.check(snapB !== null && sameJson(snapA, snapB), '端末Bにラウンド1の組み合わせと結果（11対5）が同じ内容で表示される');
  await it.shot(b.page, '端末Bの試合タブ');
});

await rec.item('TP-018', '結果の入力が自動保存され、公開ページの成績に反映される', async (it) => {
  const admin = await preparedTeam('p018');
  it.watch(admin.page);
  await startRound(admin.page, 1);
  const viewer = await openViewer(admin.team);
  it.watch(viewer.page);
  await enterScore(admin.page, 1, 1, 11, 5);
  it.check((await statusText(admin.page)).includes(SAVED_TEXT), '運営端末の保存状態が「保存しました」');
  const m = (await roundSnapshot(admin.page, 1)).matches[0];
  const today = await waitViewer(viewer.page, readViewerToday, (v) => v.rows.some((r) => r.score === '11 − 5'), { description: '公開ページの今日の試合の反映' });
  it.check(today.rows[0].score === '11 − 5', `公開ページの今日の試合に結果「${today.rows[0].score}」が出る`);
  const total = await readViewerTotal(viewer.page);
  it.check(m.a.names.every((n) => rowOf(total, n)?.wins === 1 && rowOf(total, n)?.pf === 11 && rowOf(total, n)?.pa === 5), '公開ページの通算成績で勝ったペアの2人が 1勝・得点11・失点5');
  it.check(m.b.names.every((n) => rowOf(total, n)?.losses === 1 && rowOf(total, n)?.pf === 5 && rowOf(total, n)?.pa === 11), '負けたペアの2人が 1敗・得点5・失点11');
  await it.shot(viewer.page, '公開ページの通算成績');
});

await rec.item('TP-019', '保存した練習の内容が公開ページに30秒以内に反映される', async (it) => {
  const admin = await preparedTeam('p019');
  it.watch(admin.page);
  const viewer = await openViewer(admin.team);
  it.watch(viewer.page);
  it.check((await readViewerToday(viewer.page)).title === null, '公開ページはラウンド作成前（再読み込みしない）');
  const t0 = Date.now();
  await startRound(admin.page, 1);
  await waitViewer(viewer.page, readViewerToday, (v) => v.title === 'ラウンド 1', { timeout: 30000, description: '公開ページにラウンドが出ること' });
  const roundMs = Date.now() - t0;
  it.observe(`ラウンド追加から公開ページ反映まで: ${roundMs}ms`);
  it.check(roundMs <= 30000, 'ラウンドの追加が操作から30秒以内に公開ページへ反映される');
  const t1 = Date.now();
  await enterScore(admin.page, 1, 1, 11, 5);
  await waitViewer(viewer.page, readViewerToday, (v) => v.rows.some((r) => r.score === '11 − 5'), { timeout: 30000, description: '公開ページに結果が出ること' });
  const scoreMs = Date.now() - t1;
  it.observe(`結果入力（ドラムロール操作を含む）から公開ページ反映まで: ${scoreMs}ms`);
  it.check(scoreMs <= 30000, '結果の入力が操作から30秒以内に公開ページへ反映される');
  await it.shot(viewer.page, '公開ページ');
  it.scope('ローカル Supabase＋vite preview で計測（公開ページの自動更新は15秒間隔）。本番 GitHub Pages とスマホ実機での計測は未実施（本番環境が必要）');
});

/** TP-020 と TP-021 は続きの試験（同じチーム・同じ端末を引き継ぐ）。 */
const offline = {};

await rec.item('TP-020', '通信できないときは端末に一時保存され「未送信 N 件（通信できていません）」が表示される', async (it) => {
  const admin = await preparedTeam('p020');
  it.watch(admin.page);
  offline.admin = admin;
  await startRound(admin.page, 1);
  offline.viewer = await openViewer(admin.team);
  it.check((await statusText(admin.page)).includes(SAVED_TEXT), '開始時の保存状態は「保存しました」');
  await admin.context.setOffline(true);
  await setDrumByKeys(admin.page, 1, 1, 'A', 11, { save: false });
  const count = await waitPending(admin.page);
  it.check(count >= 1, `保存状態に「未送信 ${count} 件（通信できていません）」が出る`);
  it.check((await admin.page.locator('#practice-sync-retry').count()) === 1, '「再送する」ボタンが出る');
  it.check((await drumValue(admin.page, 1, 1, 'A')) === 11, '入れた結果（11）は画面にそのまま残る');
  await setParticipation(admin.page, MEMBER_NAMES[0], false);
  const after = PENDING_PATTERN.exec(await statusText(admin.page));
  it.check(after !== null && Number(after[1]) >= count, `参加トグルを切り替えても操作を続けられ、未送信は ${after?.[1]} 件に増える`);
  const rows = await dbMatches(admin.team.teamId);
  it.check(rows.length === 1 && rows[0].score1 === null, 'サーバー側にはまだ結果が届いていない（補助確認）');
  await it.shot(admin.page, '機内モード相当で結果を入力した後');
  it.scope('ブラウザの通信切断（setOffline）で再現。スマホ実機の機内モードは未実施（実機が必要）');
});

await rec.item('TP-021', '通信が回復すると自動で送信され「未送信 N 件」の表示が消える', async (it) => {
  const { admin, viewer } = offline;
  if (admin === undefined || viewer === undefined) {
    throw new Error('TP-020 の続きの状態がありません（TP-020 が途中で失敗しました）');
  }
  it.watch(admin.page);
  await admin.context.setOffline(false);
  await waitUntil(async () => (await statusText(admin.page)).includes(SAVED_TEXT), { timeout: 90000, interval: 500, description: '操作なしで自動送信され「保存しました」になること' });
  it.check(PENDING_PATTERN.exec(await statusText(admin.page)) === null, '「未送信 N 件」の表示が消える');
  const rows = await dbMatches(admin.team.teamId);
  it.check(rows[0].score1 === 11, 'サーバーにオフライン中の結果（11）が届いた（補助確認）');
  const today = await waitViewer(viewer.page, readViewerToday, (v) => v.rows.some((r) => r.score.startsWith('11')), { timeout: 60000, description: '公開ページへの反映' });
  it.check(today.rows[0].score === '11 − 0', `公開ページにもオフライン中の結果「${today.rows[0].score}」が反映される`);
  const roster = await readRoster(admin.page);
  it.check(roster.find((r) => r.name === MEMBER_NAMES[0])?.on === false, 'オフライン中に切り替えた参加トグルも保持される');
  await it.shot(admin.page, '通信回復後');
});

await rec.item('TP-022', '未送信のまま再読み込みしても一時保存が残り、再開後に送られる', async (it) => {
  const admin = await preparedTeam('p022');
  it.watch(admin.page);
  await startRound(admin.page, 1);
  const handler = (route) => route.abort('connectionfailed');
  await admin.context.route(isApiUrl, handler);
  await setDrumByKeys(admin.page, 1, 1, 'A', 11, { save: false });
  const count = await waitPending(admin.page);
  it.check(count >= 1, `通信できない間は「未送信 ${count} 件（通信できていません）」が出る`);
  const queueKey = `pickle.admin.practiceQueue.v1.${admin.team.teamId}`;
  const queueSize = () => admin.page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '[]').length, queueKey);
  await admin.page.reload();
  let shown = true;
  try {
    await admin.page.waitForSelector('#practice-tab-roster', { timeout: 20000 });
  } catch {
    shown = false;
  }
  it.check((await queueSize()) >= 1, `再読み込み後も端末の一時保存が残っている（${await queueSize()}件）`);
  if (shown) {
    await goTab(admin.page, 'play');
    await waitUntil(async () => (await roundCount(admin.page)) > 0, { timeout: 20000, description: '再読み込み後にラウンドが表示されること' });
    it.check((await drumValue(admin.page, 1, 1, 'A')) === 11, '再読み込み後も入れた結果（11）が画面に残る');
    await waitUntil(async () => PENDING_PATTERN.test(await statusText(admin.page)), { timeout: 20000, description: '再読み込み後も未送信の表示が残ること' });
    it.check(true, `再読み込み後の保存状態: ${await statusText(admin.page)}`);
  } else {
    it.observe('通信できない状態で再読み込みすると練習の画面は表示されなかった（画面での結果・未送信表示の確認は通信回復後に行う）');
  }
  await it.shot(admin.page, '再読み込み後（通信できない状態）');
  await admin.context.unroute(isApiUrl, handler);
  if (!shown) {
    await reloadPractice(admin.page);
  }
  await waitUntil(async () => (await statusText(admin.page)).includes(SAVED_TEXT), { timeout: 90000, interval: 500, description: '通信回復後に自動送信されること' });
  const rows = await dbMatches(admin.team.teamId);
  it.check(rows.length === 1 && rows[0].score1 === 11, '通信回復後に自動送信され、サーバーに結果（11）が届いた');
  it.scope('サーバー（Supabase API）への通信だけを遮断して再現（画面の読み込みはできる状態で再読み込み）。スマホ実機は未実施（実機が必要）');
});

await rec.item('TP-023', '未送信のままブラウザを閉じて開き直しても一時保存が残る', async (it) => {
  const admin = await preparedTeam('p023');
  it.watch(admin.page);
  await startRound(admin.page, 1);
  await admin.context.setOffline(true);
  await setDrumByKeys(admin.page, 1, 1, 'A', 11, { save: false });
  const count = await waitPending(admin.page);
  it.check(count >= 1, `閉じる前に「未送信 ${count} 件（通信できていません）」が出ている`);
  const saved = await admin.context.storageState();
  await admin.context.close();
  const reopened = await openDevice({ kind: 'phone', storageState: saved });
  it.watch(reopened.page);
  await openAdmin(reopened.page);
  it.check(!(await isLoginScreen(reopened.page)), 'PIN入力なしで運営ページが開く');
  await enterPractice(reopened.page);
  await goTab(reopened.page, 'play');
  await waitUntil(async () => (await roundCount(reopened.page)) > 0, { timeout: 20000, description: 'ラウンドの表示' });
  it.check((await drumValue(reopened.page, 1, 1, 'A')) === 11, '開き直しても結果（11）が練習画面に残る');
  await waitUntil(async () => (await statusText(reopened.page)).includes(SAVED_TEXT), { timeout: 90000, interval: 500, description: '開き直し後に自動送信され「保存しました」になること' });
  const rows = await dbMatches(admin.team.teamId);
  it.check(rows[0].score1 === 11, 'サーバーに結果（11）が届いた（補助確認）');
  const viewer = await openViewer(admin.team);
  const today = await readViewerToday(viewer.page);
  it.check(today.rows[0]?.score === '11 − 0', `公開ページにも反映される（${today.rows[0]?.score}）`);
  await it.shot(reopened.page, '開き直し後');
  it.scope('ブラウザ文脈を閉じて保存領域だけ引き継いで開き直す方法で実施。スマホアプリの終了・再起動は未実施（実機が必要）');
});

await rec.item('TP-024', 'サーバーが保存を拒否したとき「保存できなかった」と表示され、一時保存は消えない', async (it) => {
  const admin = await preparedTeam('p024');
  it.watch(admin.page);
  await startRound(admin.page, 1);
  const newPin = randomPin();
  await resetOperatorPin({ devPin: seed.devPin, teamId: admin.team.teamId, newPin });
  await setDrumByKeys(admin.page, 1, 1, 'A', 11, { save: false });
  let outcome = '';
  await waitUntil(
    async () => {
      if (await isLoginScreen(admin.page)) {
        outcome = 'login';
        return true;
      }
      if (REJECTED_PATTERN.test(await statusText(admin.page))) {
        outcome = 'rejected';
        return true;
      }
      return false;
    },
    { timeout: 40000, interval: 500, description: '保存の拒否の表示' },
  );
  await it.shot(admin.page, '拒否後の画面');
  const rows = await dbMatches(admin.team.teamId);
  it.check(rows.length === 1 && rows[0].score1 === null, 'サーバー側の練習データは変更されていない');
  const queueKey = `pickle.admin.practiceQueue.v1.${admin.team.teamId}`;
  const queued = await admin.page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '[]').length, queueKey);
  it.check(queued >= 1, `端末の一時保存が消えていない（${queued}件）`);
  if (outcome === 'login') {
    const message = (await admin.page.locator('#login-message').textContent())?.trim();
    it.check(message === TOKEN_REJECTED_MESSAGE, `ログイン無効の表示「${message}」`);
    const relogin = await login(admin.page, admin.team.teamId, newPin);
    it.check(relogin.ok, '新しい運営PINで再ログインできる');
    await enterPractice(admin.page);
    await goTab(admin.page, 'play');
    await waitUntil(async () => (await roundCount(admin.page)) > 0, { timeout: 20000, description: 'ラウンドの表示' });
    it.check((await drumValue(admin.page, 1, 1, 'A')) === 11, '再ログイン後も入れた結果（11）が失われていない');
  } else {
    const text = await statusText(admin.page);
    it.check(/内容が受け付けられませんでした|別の端末の変更と合いませんでした|想定外のエラーでした/.test(text), `拒否の理由が表示される（${text}）`);
    it.check((await admin.page.locator('#practice-discard-rejected').count()) === 1 && (await admin.page.locator('#practice-reload').count()) === 1, '「破棄」と「サーバーの状態を読み込み直す」ボタンが並ぶ');
    it.check((await drumValue(admin.page, 1, 1, 'A')) === 11, '入れた結果は画面から消えない');
  }
  it.observe(`拒否の表示は ${outcome === 'login' ? '(b) ログイン無効（ログイン画面へ戻る）' : '(a) 保存状態バーの拒否表示'}`);
  it.scope('運営PINの再設定でログインを無効にする方法（(b)）を実施。サーバーが内容を拒否する (a) の表示は、この方法では再現できないため未確認（ログイン無効の場合に限る）');
});

await rec.item('TP-025', '別の運営端末で開くと同じ練習の続きを操作できる', async (it) => {
  const a = await preparedTeam('p025', { kind: 'pc' });
  it.watch(a.page);
  await startRound(a.page, 2);
  await enterScore(a.page, 1, 1, 11, 5);
  const snapA = await roundSnapshot(a.page, 1);
  const rosterA = await readRoster(a.page);
  const b = await openDevice({ kind: 'pc' });
  it.watch(b.page);
  await openPracticeAdmin(b.page, a.team);
  it.check(sameJson(rosterA, await readRoster(b.page)), '端末Bに端末Aと同じ名簿・参加トグルが表示される');
  await goTab(b.page, 'play');
  const snapB = await roundSnapshot(b.page, 1);
  it.check(snapB !== null && sameJson(snapA, snapB), '端末Bにラウンド1と結果（11対5）が同じ内容で表示される');
  const round = await startRound(b.page, 2);
  await waitSaved(b.page);
  it.check(round === 2, '端末Bで「次の試合を組む」を押してラウンド2を作れる');
  const snapB2 = await roundSnapshot(b.page, 2);
  await reloadPractice(a.page);
  await goTab(a.page, 'play');
  const snapA2 = await roundSnapshot(a.page, 2);
  it.check(snapA2 !== null && sameJson(snapA2, snapB2), '端末Aの再読み込み後に、端末Bで作ったラウンド2が表示される');
  await it.shot(a.page, '端末A: 再読み込み後');
});

await rec.item('TP-026', '複数端末で同じ試合を操作すると、後から保存した内容が残る', async (it) => {
  const a = await preparedTeam('p026', { kind: 'pc' });
  it.watch(a.page);
  await startRound(a.page, 2);
  const b = await openDevice({ kind: 'pc' });
  it.watch(b.page);
  await openPracticeAdmin(b.page, a.team);
  await goTab(b.page, 'play');
  it.check((await roundSnapshot(b.page, 1)) !== null, '端末A・Bの両方でラウンド1を表示している');
  await enterScore(a.page, 1, 1, 11, 5);
  await enterScore(b.page, 1, 1, 11, 9);
  await enterScore(a.page, 1, 2, 7, 3);
  await reloadPractice(a.page);
  await reloadPractice(b.page);
  for (const [label, dev] of [['端末A', a], ['端末B', b]]) {
    await goTab(dev.page, 'play');
    const snap = await roundSnapshot(dev.page, 1);
    it.check(snap.matches[0].a.value === 11 && snap.matches[0].b.value === 9, `${label}: 試合1は後から保存した 11対9（${snap.matches[0].a.value}対${snap.matches[0].b.value}）`);
    it.check(snap.matches[1].a.value === 7 && snap.matches[1].b.value === 3, `${label}: 端末Aだけが入力した試合2の 7対3 が残る（${snap.matches[1].a.value}対${snap.matches[1].b.value}）`);
  }
  await it.shot(b.page, '端末B: 再読み込み後');
});

await rec.item('TP-027', '「アップロード」「練習会の読み込み」「練習会の削除」の操作が存在しない', async (it) => {
  const { page } = await preparedTeam('p027');
  it.watch(page);
  await startRound(page, 1);
  const forbidden = ['アップロード', '練習会の読み込み', '練習会の削除'];
  for (const [view, label] of [['roster', '名簿'], ['play', '試合'], ['settings', '対戦設定'], ['standings', '成績']]) {
    await goTab(page, view);
    await sleep(500);
    const text = await page.locator('body').innerText();
    const labels = await page.locator('button, a').allInnerTexts();
    it.check(forbidden.every((word) => !text.includes(word)) && forbidden.every((word) => labels.every((l) => !l.includes(word))), `${label}の画面に「アップロード」「練習会の読み込み」「練習会の削除」の表示・ボタン・リンクが無い`);
    await it.shot(page, label);
  }
  it.scope('スマホ幅（390x844）のブラウザ上で実施。実機スマホは未実施（実機が必要）');
});

await rec.item('TP-028', '「練習会」のタブ・名前入力・一覧・「新しい練習会を始める」が存在しない', async (it) => {
  const { page } = await preparedTeam('p028');
  it.watch(page);
  const tabs = await page.locator('[role=tablist][aria-label="練習の画面"] [role=tab]').allInnerTexts();
  it.check(sameJson(tabs.map((t) => t.trim()), ['名簿', '試合', '対戦設定', '成績']), `タブは ${tabs.join('・')} の4つだけ（「練習会」のタブは無い）`);
  for (const [view, label] of [['roster', '名簿'], ['play', '試合'], ['settings', '対戦設定'], ['standings', '成績']]) {
    await goTab(page, view);
    await sleep(500);
    const text = await page.locator('body').innerText();
    it.check(!text.includes('練習会') && !text.includes('新しい練習会を始める'), `${label}の画面に「練習会」の名前入力・一覧・「新しい練習会を始める」が無い`);
  }
  const ids = await page.locator('input').evaluateAll((els) => els.map((e) => e.id));
  it.observe(`画面内の入力欄: ${ids.join(', ')}`);
  await it.shot(page, '成績タブ');
  it.scope('スマホ幅（390x844）のブラウザ上で実施。実機スマホは未実施（実機が必要）');
});

/**
 * TP-029〜032 は、1つのチームの複数日の記録を共有する。
 * 1日目: 実時刻で3ラウンドを作り、その記録を DB 上で前日（日本時間）の日付へ移す。
 * 2日目: 時計を固定しない日本時間の通常の端末で1ラウンドを作る（サーバーの今日と端末の今日が一致する実運用と同じ条件）。
 */
const multi = {};

function dayOne() {
  multi.one ??= (async () => {
    const prep = await preparedTeam('md', { kind: 'pc' });
    const { page } = prep;
    await goTab(page, 'settings');
    await page.click('#practice-switch-MM_FF');
    await waitSaved(page);
    const switchPressed = await page.locator('#practice-switch-MM_FF').getAttribute('aria-pressed');
    await startRound(page, 2);
    await enterScore(page, 1, 1, 11, 5);
    await enterScore(page, 1, 2, 7, 3);
    const round1 = await roundSnapshot(page, 1);
    await startRound(page, 2);
    await startRound(page, 2);
    await waitSaved(page);
    const shifted = await dbShiftPlayDatesBack(prep.team.teamId, 1);
    return { ...prep, switchPressed, scored: scoredOf(round1), shifted };
  })();
  return multi.one;
}

function dayTwo() {
  multi.two ??= (async () => {
    const one = await dayOne();
    const dev = await openDevice({ kind: 'pc' });
    await openPracticeAdmin(dev.page, one.team);
    const pre = {};
    pre.roster = await readRoster(dev.page);
    await goTab(dev.page, 'settings');
    pre.switchPressed = await dev.page.locator('#practice-switch-MM_FF').getAttribute('aria-pressed');
    const expected = expectedStandings(one.scored);
    try {
      pre.standings = await waitAdminStandings(dev.page, (rows) => standingsMatch(rows, expected), { description: '前日の結果が成績に含まれること' });
    } catch {
      pre.standings = await readAdminStandings(dev.page);
    }
    await goTab(dev.page, 'play');
    pre.rounds = await roundCount(dev.page);
    const round = await startRound(dev.page, 2);
    await enterScore(dev.page, round, 1, 3, 11);
    await enterScore(dev.page, round, 2, 9, 9);
    const snap = await roundSnapshot(dev.page, round);
    return { ...dev, pre, round, scored: scoredOf(snap), snap };
  })();
  return multi.two;
}

await rec.item('TP-029', '練習の記録は練習会に分かれない1つの連続した記録で、公開ページにも一覧が無い', async (it) => {
  const one = await dayOne();
  const two = await dayTwo();
  const viewer = await openViewer(one.team);
  it.watch(viewer.page);
  const toggles = await viewer.page.locator('nav.practice-toggles a').allInnerTexts();
  it.check(sameJson(toggles.map((t) => t.trim()), ['今日の試合', '通算成績']), `公開ページの切り替えは ${toggles.join('・')} の2つだけ`);
  const extra = await viewer.page.locator('select, [role=tab], [role=listbox]').count();
  const text = await viewer.page.locator('main.practice-main').innerText();
  it.check(extra === 0 && !text.includes('練習日') && !text.includes('練習会'), '練習日・練習会を選ぶ一覧・切り替えが無い');
  const expected = expectedStandings([...one.scored, ...two.scored]);
  const total = await waitViewer(viewer.page, readViewerTotal, (rows) => standingsMatch(rows, expected), { description: '公開ページの通算成績' });
  it.check(standingsMatch(total, expected), '公開ページの通算成績は日をまたいだ記録（2日分）を合算した1つの表');
  const rows = await waitAdminStandings(two.page, (r) => standingsMatch(r, expected), { description: '運営の通算成績' });
  it.check(standingsMatch(rows, expected), '運営の成績画面も2日分をまとめた1つの通算成績');
  await it.shot(viewer.page, '公開ページの通算成績');
});

await rec.item('TP-030', '練習の試合の記録に日付が保存される', async (it) => {
  const one = await dayOne();
  const two = await dayTwo();
  const rows = await dbMatches(one.team.teamId);
  const dates = [...new Set(rows.map((r) => r.play_date))];
  it.observe(`補助確認（DB）: 試合の日付 ${dates.join(' / ')}（${rows.length}試合）`);
  it.check(one.shifted.rounds === 3 && one.shifted.matches === 6, '準備: 1日目の記録（3ラウンド・6試合）を DB 上で前日（日本時間）の日付へ移した');
  it.check(dates.length === 2 && rows.filter((r) => r.play_date === dates[0]).length === 6 && rows.filter((r) => r.play_date === dates[1]).length === 2, '試合ごとに日付が保存され、前日分6試合・今日分2試合に分かれる');
  const prevDate = new Date(`${jstToday()}T00:00:00Z`).getTime() - DAY_MS;
  it.check(dates[1] === jstToday() && new Date(`${dates[0]}T00:00:00Z`).getTime() === prevDate, '時計を固定しない2日目の端末が作った試合の日付は日本時間の今日で、移した前日の記録は前日の日付のまま');
  await goTab(two.page, 'play'); // TP-029 が成績タブで終わっているため、試合タブへ戻してから数える
  await waitUntil(async () => (await roundCount(two.page)) === 1, { timeout: 15000, description: '2日目の端末の「今日の試合」のラウンド表示' }).catch(() => undefined);
  it.check((await roundCount(two.page)) === 1 && two.snap.matches[0].a.value === 3 && two.snap.matches[1].a.value === 9, '今日の運営画面の「今日の試合」は今日のラウンドだけ（前日のラウンドは出ない）');
  await reloadPractice(one.page);
  await goTab(one.page, 'play');
  // 再読み込み直後は端末の写しを先に出し、サーバーの最新（日付を前日へ移した後）へ入れ替わるのを待つ。
  await waitUntil(async () => (await roundCount(one.page)) === 1, { timeout: 20000, description: '1日目の端末の「今日の試合」が今日のラウンドだけになる' }).catch(() => undefined);
  it.check((await roundCount(one.page)) === 1, '1日目に使った端末も、再読み込み後の「今日の試合」は今日のラウンド1件だけ（前日の3ラウンドは出ない）');
  const viewer = await openViewer(one.team);
  const today = await readViewerToday(viewer.page);
  it.check(today.title === 'ラウンド 1' && today.rows.length > 0 && today.rows.every((r) => !['11 − 5', '7 − 3'].includes(r.score)), `公開ページの「今日の試合」は今日分のみ（${today.title}、結果 ${today.rows.map((r) => r.score).join(' / ')}。前日の 11−5・7−3 は出ない）`);
  await it.shot(viewer.page, '公開ページの今日の試合');
  it.scope('1日目の記録の日付を DB 上で前日へ移して再現（端末の時計は動かさない）。実環境で日を改めて実施する確認は未実施');
});

await rec.item('TP-031', '日を改めても名簿・対戦設定・過去の記録が保持される', async (it) => {
  const one = await dayOne();
  const two = await dayTwo();
  const { pre } = two;
  it.check(sameJson(pre.roster.map((r) => r.name), MEMBER_NAMES) && pre.roster.every((r) => r.on), '翌日の名簿・参加トグル（全員ON）が前日のまま表示される');
  it.check(pre.switchPressed === one.switchPressed, `対戦設定（男子ペアと女子ペアのスイッチ）が前日のまま（aria-pressed=${pre.switchPressed}）`);
  it.check(standingsMatch(pre.standings, expectedStandings(one.scored)), '通算成績に前日の結果（11対5・7対3）が含まれる');
  it.check(pre.rounds === 0, '翌日の「今日の試合」には前日のラウンドが出ず、0件から始まる');
  it.check(two.round === 1, '新しいラウンドも問題なく作れる');
  await it.shot(two.page, '翌日の試合タブ');
  it.scope('1日目の記録の日付を DB 上で前日へ移して再現（端末の時計は動かさない）。実環境で日を改めて実施する確認は未実施');
});

await rec.item('TP-032', 'ラウンド番号は日本時間の日付ごとに1から数える', async (it) => {
  const one = await dayOne();
  const two = await dayTwo();
  it.check(two.round === 1, '新しい日の最初のラウンドは「ラウンド 1」');
  const today = jstToday();
  const prev = new Date(new Date(`${today}T00:00:00Z`).getTime() - DAY_MS).toISOString().slice(0, 10);
  const byDate = {};
  for (const r of await dbMatches(one.team.teamId)) {
    (byDate[r.play_date] ??= new Set()).add(r.round_no);
  }
  it.check(sameJson([...(byDate[prev] ?? [])], [1, 2, 3]), `前日（${prev}）の記録はラウンド1〜3（DB: ${[...(byDate[prev] ?? [])].join(',')}）`);
  it.check(sameJson([...(byDate[today] ?? [])], [1]), `今日（${today}）の記録は、前日のラウンド数にかかわらずラウンド1から数え直している（DB: ${[...(byDate[today] ?? [])].join(',')}）`);
  await reloadPractice(one.page);
  await goTab(one.page, 'play');
  const numbers = await one.page.locator('[data-round-number]').evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-round-number'))).sort());
  it.check(sameJson(numbers, [1]), `画面の「今日の試合」のラウンド番号は1だけ（${numbers.join(',')}）`);
  const expected = expectedStandings([...one.scored, ...two.scored]);
  const rows = await waitAdminStandings(one.page, (r) => standingsMatch(r, expected), { description: '通算成績' });
  it.check(standingsMatch(rows, expected), '前日のラウンド1の結果と新しい日の結果が通算成績に含まれる');
  await it.shot(two.page, '新しい日のラウンド1');
  it.scope('1日目の記録の日付を DB 上で前日へ移して再現（端末の時計は動かさない）。日付をまたぐ実環境での確認は未実施');
});

const BULK_NAMES = ['甲野', '乙川', '丙田', '丁山', '戊原', '己島', '庚村', '辛森'];

await rec.item('TP-033', '1チームにつき1万試合まで保存できる', async (it) => {
  const { team, page } = await preparedTeam('p033', { kind: 'pc', names: BULK_NAMES });
  it.watch(page);
  await seedBulkMatches(team.teamId, 9999);
  it.check((await dbMatchCount(team.teamId)) === 9999, '準備: 9,999試合を登録済み（メモ 4.1 の SQL）');
  await reloadPractice(page);
  await startRound(page, 1);
  await waitSaved(page, 120000);
  const text = await statusText(page);
  it.check(text.includes(SAVED_TEXT) && !text.includes('保存できなかった'), `1万試合目の保存後も保存状態は「保存しました」（${text}）`);
  it.check((await page.locator('[role=alert]').count()) === 0, '保存失敗・エラーの表示が出ない');
  it.check((await dbMatchCount(team.teamId)) === 10000, '補助確認（DB）: 試合数が10,000件');
  await it.shot(page, '1万試合目の保存後');
  it.scope('メモ 4.1 の SQL で 9,999 試合を準備（試験専用の新規チーム。チームIDは pm-bulk-a の代わりに専用チーム）');
});

await rec.item('TP-034', '1万試合に達した状態で新しい試合を組むと最古の試合から自動で消える', async (it) => {
  const other = await createFreshTeam(seed.devPin, 'p034b');
  await seedSmallTeam(other.teamId);
  const { team, page } = await preparedTeam('p034', { kind: 'pc', names: BULK_NAMES });
  it.watch(page);
  await seedBulkMatches(team.teamId, 10000);
  it.check((await dbMatchCount(team.teamId)) === 10000 && (await dbMatchCount(other.teamId)) === 3, '準備: 対象チームに10,000試合、別チームに3試合（メモ 4.2・4.3 の SQL）');
  await reloadPractice(page);
  const before = await waitAdminStandings(page, (rows) => rowOf(rows, '最古A') !== undefined, { timeout: 90000, description: '最古Aの成績の表示' });
  const a = rowOf(before, '最古A');
  const c = rowOf(before, '最古C');
  it.check(a.wins === 1 && a.pf === 21 && a.pa === 15 && c.losses === 1 && c.pf === 15 && c.pa === 21, '押す前: 最古A は 1勝0敗 得点21 失点15、最古C は 0勝1敗 得点15 失点21');
  const otherBefore = await dbMatches(other.teamId);
  await startRound(page, 1);
  await waitSaved(page, 120000);
  it.check((await statusText(page)).includes(SAVED_TEXT), '保存は拒否されず「保存しました」になる');
  const rows = await dbMatches(team.teamId);
  it.check(rows.length === 10000 && rows.every((r) => r.p1a !== '最古A'), '補助確認（DB）: 試合数は10,000のままで、最古の試合（最古A〜D）が消えている');
  const old = ['最古A', '最古B', '最古C', '最古D'];
  const after = await waitAdminStandings(page, (r) => old.every((n) => isZeroRow(rowOf(r, n))), { timeout: 90000, description: '最古の試合の成績が取り除かれること' });
  it.check(old.every((n) => isZeroRow(rowOf(after, n))), '最古A〜D の成績が通算成績から消える');
  it.check(sameJson(otherBefore, await dbMatches(other.teamId)), '別チームの記録（3試合）は変わらない（補助確認）');
  const otherDev = await openDevice({ kind: 'pc' });
  it.watch(otherDev.page);
  await openAdmin(otherDev.page);
  const logged = await login(otherDev.page, other.teamId, other.operatorPin);
  it.check(logged.ok, '別チームで運営ログインできる');
  await writeOp(otherDev.page, 'practice');
  await enterPractice(otherDev.page);
  const otherRows = await waitAdminStandings(otherDev.page, (r) => r.length >= 12, { description: '別チームの成績' });
  it.check(otherRows.length === 12 && otherRows.every((r) => r.wins + r.losses === 1), '別チームの成績画面は3試合ぶん（12人）がそのまま表示される');
  await it.shot(page, '対象チームの成績');
  it.scope('メモ 4.2・4.3 の SQL で準備（試験専用の新規チーム2つ）');
});

await rec.item('TP-035', '「練習の記録をすべて消す」は確認後にそのチームの試合記録をすべて消す', async (it) => {
  const a = await preparedTeam('p035a', { kind: 'pc' });
  it.watch(a.page);
  await startRound(a.page, 2);
  await enterScore(a.page, 1, 1, 11, 5);
  await enterScore(a.page, 1, 2, 7, 3);
  const b = await createFreshTeam(seed.devPin, 'p035b');
  await seedSmallTeam(b.teamId);
  const viewer = await openViewer(a.team);
  const before = await waitAdminStandings(a.page, (rows) => rows.length === 8, { description: '消す前の成績' });
  it.check(before.length === 8, '消す前: 成績に8人が出ている');
  it.check((await a.page.locator('#practice-clear-open').innerText()).includes('練習の記録をすべて消す'), '「練習の記録をすべて消す」ボタンがある');
  await a.page.click('#practice-clear-open');
  await a.page.waitForSelector('#practice-clear-dialog', { timeout: 10000 });
  it.check(await a.page.locator('#practice-clear-dialog').evaluate((d) => d.open), '確認ダイアログが表示される');
  const dialogText = await a.page.locator('#practice-clear-dialog').innerText();
  it.check(dialogText.includes('練習の記録をすべて消します') && dialogText.includes('元に戻せません'), '確認の文言（元に戻せません・名簿と対戦設定は消えません）');
  await it.shot(a.page, '確認ダイアログ');
  await a.page.click('#practice-clear-confirm');
  await waitUntil(async () => !(await a.page.locator('#practice-clear-dialog').evaluate((d) => d.open).catch(() => false)), { timeout: 30000, description: '確認ダイアログが閉じること' });
  const rows = await waitAdminStandings(a.page, (r) => r.length === 0, { description: '消した後の成績' });
  it.check(rows.length === 0 && (await a.page.locator('.practice-empty').innerText()).includes('まだ結果が入っていません'), '消した後、成績は0件（「まだ結果が入っていません」）');
  await goTab(a.page, 'play');
  it.check((await roundCount(a.page)) === 0, '試合タブにラウンドが無い（記録0件）');
  it.check((await readRoster(a.page)).length === 8, '名簿（8人）は残る');
  it.check((await dbMatchCount(a.team.teamId)) === 0 && (await dbMatchCount(b.teamId)) === 3, '補助確認（DB）: チームAの試合は0件、チームBは3件のまま');
  await openViewerPractice(viewer.page, viewerUrl(a.team.teamId));
  const total = await readViewerTotal(viewer.page);
  it.check(total.length === 0 && (await viewer.page.locator('.practice-total .practice-empty').innerText()).includes('まだ点数が入っていません'), '公開ページのチームAの成績も空になる');
  const other = await openDevice({ kind: 'pc' });
  it.watch(other.page);
  await openAdmin(other.page);
  it.check((await login(other.page, b.teamId, b.operatorPin)).ok, 'チームBで運営ログインできる');
  await writeOp(other.page, 'practice');
  await enterPractice(other.page);
  const otherRows = await waitAdminStandings(other.page, (r) => r.length >= 12, { description: 'チームBの成績' });
  it.check(otherRows.length === 12, 'チームBの記録（3試合・12人）は変わらない');
  await it.shot(a.page, '全消去後');
});

await rec.item('TP-036', '全消去の確認でキャンセルすると何も消えない', async (it) => {
  const { team, page } = await preparedTeam('p036', { kind: 'pc' });
  it.watch(page);
  await startRound(page, 2);
  await enterScore(page, 1, 1, 11, 5);
  const before = await waitAdminStandings(page, (rows) => rows.length === 4, { description: '押す前の成績' });
  await page.click('#practice-clear-open');
  await page.waitForSelector('#practice-clear-dialog', { timeout: 10000 });
  await page.click('#practice-clear-cancel');
  await waitUntil(async () => !(await page.locator('#practice-clear-dialog').evaluate((d) => d.open).catch(() => false)), { timeout: 10000, description: 'ダイアログが閉じること' });
  it.check(true, 'キャンセルでダイアログが閉じる');
  const after = await waitAdminStandings(page, (rows) => rows.length > 0, { description: '成績の表示' });
  it.check(sameJson(before, after), 'キャンセル後も通算成績は押す前のまま');
  await goTab(page, 'play');
  const snap = await roundSnapshot(page, 1);
  it.check((await roundCount(page)) === 1 && snap.matches[0].a.value === 11 && snap.matches[0].b.value === 5, 'ラウンドと結果（11対5）が残る');
  it.check((await dbMatchCount(team.teamId)) === 2, '補助確認（DB）: 試合数は2件のまま');
  await it.shot(page, 'キャンセル後');
});

await rec.item('TP-037', '前の版の端末内の練習データは読み込まれず削除され、サーバーのデータだけが表示される', async (it) => {
  const server = ['現在花子', '現在太郎', '現在次郎', '現在三郎'];
  const prep = await preparedTeam('p037', { names: server, genders: ['FEMALE', 'MALE', 'MALE', 'MALE'] });
  await startRound(prep.page, 1);
  await waitSaved(prep.page);
  const { page } = await openDevice({ kind: 'phone' });
  it.watch(page);
  const seedUrl = `${new URL(adminUrl()).origin}/pickle_league_manager/legacy-seed.html`;
  await page.route(seedUrl, (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>legacy seed</title>' }));
  await page.goto(seedUrl);
  await page.evaluate(() => {
    localStorage.setItem('pickle.practice.session.v1', JSON.stringify({ roster: [{ name: '旧データ花子' }, { name: '旧データ太郎' }], rounds: [{ number: 1, matches: [{ a: ['旧データ花子', '旧データ太郎'], b: ['旧乙', '旧丙'], score: [11, 3] }] }] }));
    localStorage.setItem('pickle.practice.settings.v1', JSON.stringify({ note: '旧データ花子の設定' }));
  });
  const legacyKeys = () => page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('pickle.practice.')));
  it.check((await legacyKeys()).length === 2, '準備: 前の版の保存キー（pickle.practice.*）が端末に2つ残っている');
  await openAdmin(page);
  it.check((await legacyKeys()).length === 0, '新版の運営ページを開くと、旧キーは削除される');
  const login1 = await login(page, prep.team.teamId, prep.team.operatorPin);
  it.check(login1.ok, 'ログインできる');
  await enterPractice(page);
  const scan = async (label) => {
    for (const view of ['roster', 'play', 'settings', 'standings']) {
      await goTab(page, view);
      await sleep(300);
      const text = await page.locator('body').innerText();
      it.check(!text.includes('旧データ') && !text.includes('旧乙'), `${label}: ${view}の画面に旧データ（旧名簿・旧ラウンド）が出ない`);
    }
  };
  await scan('ログイン後');
  const roster = await readRoster(page);
  it.check(sameJson(roster.map((r) => r.name), server), `サーバーの名簿（${server.join('・')}）だけが表示される`);
  await goTab(page, 'play');
  it.check((await roundSnapshot(page, 1)) !== null, 'サーバーのラウンド1が表示される');
  await reloadPractice(page);
  it.check((await legacyKeys()).length === 0, '再読み込み後も旧キーは復活しない');
  await scan('再読み込み後');
  await it.shot(page, '再読み込み後');
  it.scope('前の版で作った旧データの代わりに、旧版の保存キー（pickle.practice.session.v1・settings.v1）へ値を直接投入して再現。旧版アプリの実使用・実機スマホは未実施');
});

for (const context of contexts) {
  await context.close().catch(() => null);
}
await browser.close();
rec.items.sort((x, y) => x.id.localeCompare(y.id));
const body = rec.finish();
const ng = body.items.filter((item) => item.result === 'NG').length;
console.log(`${PLAN_ID}: ${body.items.length}項目（NG ${ng}、未実施 ${body.items.filter((item) => item.result === '未実施').length}）`);
