// 動作確認試験 VW-01〜VW-07（変更WF 202612171444-viewer-my-match-and-draw）。
// 閲覧ページの「自分の試合」「ドロー表」の2画面・自分の試合の1枚カード縦3行・選択名ボタンの文言を、実画面（Playwright）で確かめる。
// run-all.mjs から実行する（環境変数で試験用チームの情報を受け取る）。1項目の失敗で全体を止めず、結果は results/<ID>.json に書く。
import { contrastRatio, hasHorizontalScroll, openViewer, viewerState, waitViewer } from './lib/admin-ui.mjs';
import { setMode } from './lib/db.mjs';
import { launchBrowser, newDevice, record, saveShot, sleep, viewerUrl, waitUntil } from './lib/harness.mjs';
import { connect, createFreshTeam, readSeedFromEnv } from './lib/seed.mjs';

const seed = readSeedFromEnv();

/* ================= 試験データ ================= */

const LONG_NAME = '一二三四五六七八九十一二三四五六七八九十';
const NAMES = ['山田', '佐藤', '田中', '伊藤', '鈴木', '高橋', '渡辺', LONG_NAME, '小林', '加藤'];
const BENCH = '控え選手';
/** 各ラウンドの休憩者（NAMES の添え字）。渡辺（6）は 3 ラウンド目以降が欠席。 */
const REST_BY_ROUND = { 1: [8, 9], 2: [0, 1], 3: [6, 2], 4: [6, 4] };
const ROUND_COUNT = 4;
const START_TIMES = { 1: '19:25', 2: '19:33', 3: '19:41', 4: '19:49' };
const COURTS = ['A', 'B'];
const FORBIDDEN_TEXTS = ['今の試合', '今は休憩', '今は欠席', '次の試合', 'ラウンドの予定', '現在ラウンド', '現在ラウンドを見る', '名前を変更'];

/** 試合表（ラウンド・コート・4人）を作る。 */
function buildMatches() {
  const rows = [];
  for (let round = 1; round <= ROUND_COUNT; round += 1) {
    const rest = REST_BY_ROUND[round];
    const playing = NAMES.filter((_, index) => !rest.includes(index));
    const shift = round % playing.length;
    const order = [...playing.slice(shift), ...playing.slice(0, shift)];
    COURTS.forEach((court, index) => rows.push({ round, court, names: order.slice(index * 4, index * 4 + 4) }));
  }
  return rows;
}
const MATCHES = buildMatches();

/** 名前の、そのラウンドでの期待の3行（出場していなければ null）。 */
function expectedLines(round, name) {
  const match = MATCHES.find((m) => m.round === round && m.names.includes(name));
  if (match === undefined) {
    return null;
  }
  const index = match.names.indexOf(name);
  const mine = index < 2;
  const partner = match.names[mine ? 1 - index : 5 - index];
  const opponents = mine ? [match.names[2], match.names[3]] : [match.names[0], match.names[1]];
  return [`${match.court}コート`, `ペア：${partner}`, `相手：${opponents.join('・')}`];
}

/** 交流戦のイベント（4ラウンド×2コート、10名＋名簿だけの1名、渡辺は3ラウンド目から欠席）を作り、現在イベントにする。 */
async function seedDrawEvent(teamId) {
  const client = await connect();
  try {
    const created = await client.query(
      `insert into public.events (name, team1_name, team2_name, court_count, round_count, current_round, team_id)
       values ('証跡ドロー表', 'チームA', 'チームB', 2, $1, 1, $2) returning id`,
      [ROUND_COUNT, teamId],
    );
    const eventId = created.rows[0].id;
    const members = [...NAMES.map((name, index) => ({ name, team: index < 5 ? 1 : 2, position: index % 5 })), { name: BENCH, team: 2, position: 5 }];
    for (const member of members) {
      await client.query('insert into public.roster_members (event_id, team, position, name, absent_from_round) values ($1, $2, $3, $4, $5)', [
        eventId, member.team, member.position, member.name, member.name === NAMES[6] ? 3 : null,
      ]);
    }
    for (const row of MATCHES) {
      await client.query('insert into public.matches (event_id, round, court, slot_p1a, slot_p1b, slot_p2a, slot_p2b) values ($1, $2, $3, $4, $5, $6, $7)', [eventId, row.round, row.court, ...row.names]);
    }
    await client.query("update public.app_state set current_event_id = $1, mode = 'match', revision = revision + 1, updated_at = now() where team_id = $2", [eventId, teamId]);
    return eventId;
  } finally {
    await client.end();
  }
}

/** 現在ラウンドを書き換える（運営の「次へ」「戻る」と同じ結果。0 は未開始）。 */
async function setCurrentRound(eventId, round) {
  const client = await connect();
  try {
    await client.query('update public.events set current_round = $1, revision = revision + 1 where id = $2', [round, eventId]);
    // 公開ページは app_state の版数の変化で再取得するため、運営の操作と同じく版数も進める
    await client.query('update public.app_state set revision = revision + 1, updated_at = now() where current_event_id = $1', [eventId]);
  } finally {
    await client.end();
  }
}

const PRACTICE_PLAYERS = ['練習一', '練習二', '練習三', '練習四', '練習五', '練習六', '練習七', '練習八'];
const PRACTICE_REST = '休み太郎';
const PRACTICE_UNASSIGNED = '未割当';
const PRACTICE_ABSENT = '不参加者';

/** 練習のチーム（今日の1ラウンド・2コート。休み・未割当・不参加の人つき）を作る。 */
async function seedPracticeTeam(teamId) {
  const client = await connect();
  try {
    const members = [...PRACTICE_PLAYERS, PRACTICE_REST, PRACTICE_UNASSIGNED, PRACTICE_ABSENT];
    for (const [index, name] of members.entries()) {
      await client.query(
        'insert into public.practice_members (team_id, id, name, gender, participating, position) values ($1, gen_random_uuid(), $2, $3, $4, $5)',
        [teamId, name, index % 2 === 0 ? 'M' : 'F', name !== PRACTICE_ABSENT, index],
      );
    }
    const today = (await client.query("select to_char((now() at time zone 'Asia/Tokyo')::date, 'YYYY-MM-DD') as d")).rows[0].d;
    await client.query('insert into public.practice_rounds (team_id, play_date, round_no, court_count, rest_names) values ($1, $2, 1, 2, $3)', [teamId, today, [PRACTICE_REST]]);
    for (const court of [1, 2]) {
      const four = PRACTICE_PLAYERS.slice((court - 1) * 4, court * 4);
      await client.query(
        'insert into public.practice_matches (team_id, id, play_date, round_no, court_no, p1a, p1b, p2a, p2b) values ($1, gen_random_uuid(), $2, 1, $3, $4, $5, $6, $7)',
        [teamId, today, court, ...four],
      );
    }
  } finally {
    await client.end();
  }
  await setMode(teamId, 'practice');
}

/* ================= 画面操作・観察の部品 ================= */

const hashOf = (page) => page.evaluate(() => location.hash);
const tabsOf = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('nav.view-switch .view-switch-item')].map((el) => {
      const r = el.getBoundingClientRect();
      return { text: el.textContent.trim(), current: el.getAttribute('aria-current'), tag: el.tagName.toLowerCase(), left: r.left, right: r.right, top: r.top, bottom: r.bottom, height: r.height, width: r.width };
    }),
  );
const mainText = (page) => page.evaluate(() => (document.querySelector('#viewer-main') ?? document.body).innerText.replace(/\s+/g, ' ').trim());
const pickerButton = (page) =>
  page.evaluate(() => {
    const el = document.querySelector('#open-picker');
    if (el === null) {
      return null;
    }
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    const lineHeight = parseFloat(s.lineHeight) || parseFloat(s.fontSize) * 1.5;
    return {
      text: el.textContent,
      className: el.className,
      count: document.querySelectorAll('#open-picker').length,
      height: r.height,
      width: r.width,
      lines: Math.round((r.height - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom)) / lineHeight),
      clipped: el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1,
    };
  });
/** 自分の試合のカード（`.round-card`）の観察。 */
const roundCardOf = (page) =>
  page.evaluate(() => {
    const cards = [...document.querySelectorAll('.round-card')];
    const card = cards[0] ?? null;
    return {
      count: cards.length,
      head: card?.querySelector('.match-time')?.textContent.trim() ?? null,
      lines:
        card === null
          ? []
          : [...card.querySelectorAll('.match-line')].map((el) => {
              const r = el.getBoundingClientRect();
              const s = getComputedStyle(el);
              return { text: el.textContent.trim(), top: r.top, left: r.left, fontSize: parseFloat(s.fontSize), display: s.display, clipped: el.scrollWidth > el.clientWidth + 1 };
            }),
      badges: card === null ? [] : [...card.querySelectorAll('.badge')].map((el) => el.textContent.trim()),
      roundNav: document.querySelectorAll('.round-nav, #round-nav-prev, #round-nav-next, #round-nav-back').length,
      upcoming: [...document.querySelectorAll('ul.upcoming li')].map((el) => el.textContent.replace(/\s+/g, ' ').trim()),
      notices: [...document.querySelectorAll('#viewer-main p.card, #viewer-main p.warn')].map((el) => el.textContent.trim()),
    };
  });
/** ドロー表（`.round-view`）の観察。 */
const drawOf = (page) =>
  page.evaluate(() => {
    const view = document.querySelector('.round-view');
    if (view === null) {
      return null;
    }
    const style = (el) => {
      const s = getComputedStyle(el);
      return { background: s.backgroundColor, weight: s.fontWeight, decoration: s.textDecorationLine };
    };
    const me = [...view.querySelectorAll('.me')];
    const button = (id) => {
      const el = document.getElementById(id);
      return el === null ? null : { disabled: el.getAttribute('aria-disabled'), text: el.textContent.trim(), height: el.getBoundingClientRect().height };
    };
    return {
      heading: view.querySelector('.round-heading')?.textContent.replace(/\s+/g, ' ').trim() ?? '',
      round: view.dataset.round,
      isCurrent: view.dataset.current,
      position: view.querySelector('.round-nav-position')?.textContent.replace(/\s+/g, ' ').trim() ?? '',
      prev: button('round-nav-prev'),
      next: button('round-nav-next'),
      back: button('round-nav-back'),
      courtRows: view.querySelectorAll('tr.round-court').length,
      tableMe: view.querySelectorAll('.round-table .me').length,
      restMe: view.querySelectorAll('.round-rest .me').length,
      restText: view.querySelector('.round-rest')?.textContent.replace(/\s+/g, ' ').trim() ?? '',
      meStyle: me.length === 0 ? null : style(me[0]),
      activeId: document.activeElement?.id ?? '',
      text: view.innerText.replace(/\s+/g, ' ').trim(),
    };
  });
/** 要素の文字色と、実際の背景色（背景が透明なら親をたどる）。 */
const colorsOf = (page, selector) =>
  page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (el === null) {
      return null;
    }
    let bg = 'rgb(255, 255, 255)';
    for (let node = el; node !== null; node = node.parentElement) {
      const value = getComputedStyle(node).backgroundColor;
      const m = /^rgba?\(([^)]*)\)$/.exec(value);
      const alpha = m === null ? 1 : (m[1].split(/[,/ ]+/).filter(Boolean)[3] ?? '1');
      if (m !== null && Number(String(alpha).replace('%', '')) >= 0.99) {
        bg = value;
        break;
      }
    }
    return { color: getComputedStyle(el).color, background: bg };
  }, selector);

async function pickName(page, name) {
  await page.click('#open-picker');
  await page.waitForSelector('dialog#picker[open]', { timeout: 15000 });
  await page.locator(`dialog#picker button[data-action="pick-name"][data-name="${name}"]`).click();
  await waitUntil(async () => (await page.locator('dialog[open]').count()) === 0, { timeout: 10000, description: '名前選択シートが閉じる' });
  await waitUntil(async () => ((await pickerButton(page))?.text ?? '').startsWith(name), { timeout: 10000, description: `選択名ボタンが ${name} になる` });
}
async function openMatchViewer(env, teamId, { width = 390 } = {}) {
  const ctx = await newDevice(env.browser, 'phone');
  env.contexts.push(ctx);
  const page = await ctx.newPage();
  if (width !== 390) {
    await page.setViewportSize({ width, height: 800 });
  }
  await openViewer(page, teamId);
  await waitViewer(page, 'match');
  await waitUntil(async () => (await page.locator('nav.view-switch').count()) > 0, { timeout: 20000, description: '2画面の切替が出る' });
  return page;
}
async function reloadMatch(page) {
  await page.reload();
  await waitViewer(page, 'match');
  await waitUntil(async () => (await page.locator('nav.view-switch').count()) > 0, { timeout: 20000, description: '2画面の切替が出る' });
  await sleep(300);
}
const clickTab = async (page, label) => {
  await page.locator('nav.view-switch .view-switch-item', { hasText: label }).click();
  await sleep(500);
};

/** 試験項目1件を実行する。1件の失敗（不一致・例外）で全体を止めない。 */
async function item(env, id, fn) {
  const obs = [];
  const files = [];
  const fails = [];
  const watched = [];
  let counter = 0;
  const t = {
    obs: (text) => obs.push(text),
    expect(condition, text) {
      if (condition) {
        obs.push(`確認: ${text}`);
      } else {
        fails.push(text);
        obs.push(`不一致: ${text}`);
      }
    },
    watch: (page) => watched.push(page),
    async shot(page, label) {
      counter += 1;
      const name = `${id}-${counter}`;
      files.push(await saveShot(page, name));
      obs.push(`画面(${name}): ${label}`);
    },
  };
  try {
    await fn(t, env);
  } catch (error) {
    fails.push(`例外: ${String(error?.message ?? error).split('\n')[0]}`);
    for (const page of watched) {
      try {
        counter += 1;
        files.push(await saveShot(page, `${id}-${counter}`));
      } catch {
        // 画面が閉じているなど。撮れなくても結果は残す
      }
    }
  }
  record(id, fails.length === 0 ? 'OK' : 'NG', fails.length === 0 ? obs : [...fails.map((f) => `NG: ${f}`), ...obs], files);
}

/** 自分の試合の画面に、廃止した文言・部品が出ていないこと。 */
async function expectNoLegacy(t, page, label) {
  const text = await mainText(page);
  const found = FORBIDDEN_TEXTS.filter((word) => text.includes(word));
  t.expect(found.length === 0, `${label}: 廃止した文言（題・バッジ・戻る・名前を変更）が出ない（${found.join('、') || '該当なし'}）AC-017/AC-006/AC-040`);
  const nav = await page.locator('.round-nav, #round-nav-prev, #round-nav-next, #round-nav-back').count();
  t.expect(nav === 0, `${label}: ← 前・次 →・位置表示・戻るの部品が無い（round-nav ${nav} 個）AC-018`);
  t.expect(!text.includes('← 前') && !text.includes('次 →'), `${label}: 「← 前」「次 →」の文字が無い AC-018`);
}

/** 自分の試合のカードが期待どおりか（出場）を確かめる。 */
async function expectPlayCard(t, page, round, name, label) {
  const card = await roundCardOf(page);
  const expected = expectedLines(round, name);
  t.expect(card.count === 1, `${label}: ラウンドのカードが1枚だけ（${card.count} 枚）AC-017`);
  t.expect(card.head === `R${round}　${START_TIMES[round]}`, `${label}: カード上部が「R${round}　${START_TIMES[round]}」（実際 ${card.head}）AC-031`);
  t.expect(JSON.stringify(card.lines.map((l) => l.text)) === JSON.stringify(expected), `${label}: 縦3行が ${JSON.stringify(expected)}（実際 ${JSON.stringify(card.lines.map((l) => l.text))}）AC-030/AC-012`);
  const tops = card.lines.map((l) => l.top);
  t.expect(tops.length === 3 && tops[0] < tops[1] && tops[1] < tops[2] && card.lines.every((l) => l.display === 'block'), `${label}: 3行が別のブロックで縦に並ぶ（top ${tops.map((v) => Math.round(v)).join('/')}）AC-030`);
  t.expect(card.lines.every((l) => l.fontSize >= 16), `${label}: 各行の文字が16px以上（${card.lines.map((l) => l.fontSize).join('/')}）AC-034`);
  t.expect(card.lines.every((l) => !l.clipped), `${label}: 各行が省略・はみ出しなく読める AC-034`);
  return card;
}

/** 休憩・欠席のカードが期待どおりか。 */
async function expectRestCard(t, page, round, badgeText, label, ac) {
  const card = await roundCardOf(page);
  t.expect(card.count === 1, `${label}: ラウンドのカードが1枚だけ`);
  t.expect(card.head === `R${round}　${START_TIMES[round]}`, `${label}: カード上部が「R${round}　${START_TIMES[round]}」（実際 ${card.head}）`);
  t.expect(card.badges.includes(badgeText), `${label}: 「${badgeText}」が出る（バッジ ${JSON.stringify(card.badges)}）${ac}`);
  t.expect(card.lines.length === 1 && !card.lines.some((l) => /コート|ペア：|相手：/.test(l.text)), `${label}: コート・ペア・相手の行が無い（行 ${JSON.stringify(card.lines.map((l) => l.text))}）${ac}`);
  return card;
}

/* ================= 試験項目 ================= */

async function runAll(env) {
  const team = await createFreshTeam(seed.devPin, 'vw');
  const teamId = team.teamId;
  const eventId = await seedDrawEvent(teamId);
  console.log(`試験用の交流戦を作りました（チーム ${teamId}）`);

  await item(env, 'VW-01', async (t) => {
    await setCurrentRound(eventId, 1);
    const page = await openMatchViewer(env, teamId);
    t.watch(page);
    t.expect((await viewerState(page)) === 'match', '交流戦の公開ページが表示される');
    await pickName(page, NAMES[0]);
    const button = await pickerButton(page);
    t.expect(button.text === `${NAMES[0]} さんの試合を表示中`, `選択名ボタンが「${NAMES[0]} さんの試合を表示中」（実際 ${button.text}）AC-040`);
    t.expect(button.count === 1, `選択名ボタン #open-picker が1つだけ（${button.count} 個）AC-040`);
    const tabs = await tabsOf(page);
    t.expect(JSON.stringify(tabs.map((x) => x.text)) === JSON.stringify(['自分の試合', 'ドロー表']), `上部2タブが「自分の試合」「ドロー表」（実際 ${JSON.stringify(tabs.map((x) => x.text))}）AC-001`);
    t.expect(tabs[0].current === 'page' && tabs[1].current === null, `自分の試合が aria-current=page、ドロー表は付かない（${tabs.map((x) => x.current)}）AC-002`);
    t.expect(tabs[0].top === tabs[1].top && tabs[0].right <= tabs[1].left, '2タブが同じ行に横に並ぶ AC-001');
    t.expect((await hashOf(page)) === '' || (await hashOf(page)) === '#/', `ハッシュが空または #/（実際 ${await hashOf(page)}）AC-002`);
    await t.shot(page, `${NAMES[0]} を選択。上部に「自分の試合」「ドロー表」、最上部に選択名ボタン`);
    await clickTab(page, 'ドロー表');
    const draw = await tabsOf(page);
    t.expect(draw[1].current === 'page' && draw[0].current === null, 'ドロー表を押すと aria-current がドロー表に移る AC-002');
    await t.shot(page, 'ドロー表を選択した状態のタブ');
  });

  await item(env, 'VW-02', async (t) => {
    const page = await openMatchViewer(env, teamId);
    t.watch(page);
    // 名前未選択（AC-010・AC-006）
    await setCurrentRound(eventId, 1);
    await reloadMatch(page);
    const text0 = await mainText(page);
    t.expect(text0.includes('自分の名前を選んでください') && (await pickerButton(page))?.text === '名前を選ぶ', '名前未選択: 「自分の名前を選んでください」と「名前を選ぶ」ボタン AC-010/AC-042');
    t.expect((await roundCardOf(page)).count === 0, '名前未選択: ラウンドのカードが出ない AC-010');
    t.expect(!text0.includes('現在ラウンドを見る'), '名前未選択: 「現在ラウンドを見る →」が無い AC-006');
    await t.shot(page, '名前未選択（入口だけ）');

    // 出場（AC-012・AC-030・AC-031・AC-017・AC-018）
    await pickName(page, NAMES[0]);
    await expectPlayCard(t, page, 1, NAMES[0], '出場(R1)');
    await expectNoLegacy(t, page, '出場(R1)');
    const upcoming = (await roundCardOf(page)).upcoming;
    t.expect(upcoming.length > 0, `この後の予定のリストが出る（${JSON.stringify(upcoming)}）AC-019`);
    t.expect(upcoming.some((line) => line.includes('休憩')), '予定に「休憩」のバッジが出る AC-019');
    await t.shot(page, '自分の試合: 現在ラウンドが出場（1枚カード・縦3行）');

    // 運営が現在ラウンドを進める → 追従（AC-020）。山田は R2 が休憩
    await setCurrentRound(eventId, 2);
    const started = Date.now();
    await waitUntil(async () => (await roundCardOf(page)).head === `R2　${START_TIMES[2]}`, { timeout: 70000, interval: 1000, description: '現在ラウンド変更への追従' });
    t.obs(`運営が現在ラウンドを1→2にしてからカードが追従するまで ${Math.round((Date.now() - started) / 1000)} 秒（再読み込みなし）AC-020`);

    // 休憩（AC-013・AC-032）
    await reloadMatch(page);
    await expectRestCard(t, page, 2, '休憩', '休憩(R2)', 'AC-013/AC-032');
    await expectNoLegacy(t, page, '休憩(R2)');
    await t.shot(page, '自分の試合: 現在ラウンドが休憩（「休憩」バッジ。コート・ペア・相手なし）');

    // 未開始 → 最初の出場ラウンド（AC-011）。小林は R1 が休憩で R2 から出場
    await setCurrentRound(eventId, 0);
    await reloadMatch(page);
    await pickName(page, NAMES[8]);
    await expectPlayCard(t, page, 2, NAMES[8], '未開始(最初の出場ラウンド)');
    await expectNoLegacy(t, page, '未開始');
    await t.shot(page, '自分の試合: 未開始のとき、自分が最初に出場するラウンド（R2）');

    // 終了（AC-015）。鈴木は R4 が休憩でその後が無い
    await setCurrentRound(eventId, 4);
    await reloadMatch(page);
    await pickName(page, NAMES[4]);
    const finishedText = await mainText(page);
    t.expect(finishedText.includes('今日の試合は終了しました'), '終了: 「今日の試合は終了しました」が出る AC-015');
    await expectRestCard(t, page, 4, '休憩', '終了(R4休憩)', 'AC-015');
    await t.shot(page, '自分の試合: 今日の試合は終了（現在ラウンドの休憩を示す）');

    // 欠席（AC-014）。渡辺は R3 以降が欠席
    await setCurrentRound(eventId, 3);
    await reloadMatch(page);
    await pickName(page, NAMES[6]);
    await expectRestCard(t, page, 3, '欠席', '欠席(R3)', 'AC-014/AC-032');
    await expectNoLegacy(t, page, '欠席(R3)');
    await t.shot(page, '自分の試合: 現在ラウンドが欠席（「欠席」バッジ）');

    // 名前が試合表に無い（AC-016）
    await pickName(page, BENCH);
    const benchText = await mainText(page);
    t.expect(benchText.includes('このイベントの試合表に名前がありません（欠席または未登録）'), '試合表に無い名前: 警告「このイベントの試合表に名前がありません（欠席または未登録）」が出る AC-016');
    t.expect((await roundCardOf(page)).count === 0, '試合表に無い名前: ラウンドのカードが出ない AC-016');
    await t.shot(page, '自分の試合: 名前が試合表に無いとき（警告だけ）');
  });

  await item(env, 'VW-03', async (t) => {
    await setCurrentRound(eventId, 2);
    const page = await openMatchViewer(env, teamId);
    t.watch(page);
    await pickName(page, NAMES[0]);
    await clickTab(page, 'ドロー表');
    t.expect((await hashOf(page)) === '#/round', `ドロー表を押すとハッシュが #/round（実際 ${await hashOf(page)}）AC-003`);
    let draw = await drawOf(page);
    t.expect(draw !== null && draw.heading.startsWith('▶') && draw.heading.includes('R2') && draw.heading.includes(START_TIMES[2]), `見出しが「▶ R2 ${START_TIMES[2]}」（実際 ${draw?.heading}）AC-050`);
    t.expect(draw.position.includes('2 / 4'), `位置表示が「2 / 4」（実際 ${draw.position}）AC-050`);
    t.expect(draw.prev?.text === '← 前' && draw.next?.text === '次 →', `「← 前」「次 →」が出る（${draw.prev?.text} / ${draw.next?.text}）AC-050`);
    t.expect(draw.courtRows === 2, `全コートの表が2コート分（${draw.courtRows} 行）AC-050`);
    t.expect(draw.restText.includes(NAMES[0]) && draw.restText.includes(NAMES[1]), `休憩者行に ${NAMES[0]}・${NAMES[1]}（実際 ${draw.restText}）AC-050`);
    t.expect(draw.restMe === 1 && draw.meStyle !== null, `休憩者行で自分の名前が強調される（.me ${draw.restMe} 個）AC-051`);
    t.expect(draw.meStyle.background !== 'rgba(0, 0, 0, 0)', `強調の背景色が付く（${draw.meStyle.background}）AC-051`);
    t.expect(Number(draw.meStyle.weight) >= 600 && draw.meStyle.decoration.includes('underline'), `強調が太字・下線（weight ${draw.meStyle.weight}、${draw.meStyle.decoration}）AC-051`);
    t.expect(draw.back === null, '現在ラウンドを見ている間は「現在ラウンドに戻る」が出ない AC-053');
    await t.shot(page, 'ドロー表（現在ラウンド R2。自分は休憩者行で黄色強調）');

    // ← 前 → R1（山田は R1 に出場。表の中で強調）
    await page.click('#round-nav-prev');
    await sleep(500);
    draw = await drawOf(page);
    t.expect(draw.round === '1' && draw.position.includes('1 / 4'), `← 前でラウンド1（${draw.position}）AC-052`);
    t.expect(draw.tableMe === 1, `表の中で自分の名前が強調される（.me ${draw.tableMe} 個）AC-051`);
    t.expect(draw.back?.text === '現在ラウンドに戻る', `現在ラウンド以外を見ると「現在ラウンドに戻る」が出る（${draw.back?.text}）AC-053`);
    t.expect(draw.prev?.disabled === 'true', 'ラウンド1では「← 前」が aria-disabled=true AC-052');
    t.expect(!draw.heading.startsWith('▶'), `現在ラウンド以外の見出しに ▶ が付かない（${draw.heading}）`);
    // 無効のボタンは Playwright の通常のクリックが「操作可能になるまで待つ」ため、force で押す
    await page.focus('#round-nav-prev');
    await page.click('#round-nav-prev', { force: true });
    await sleep(400);
    draw = await drawOf(page);
    t.expect(draw.round === '1' && draw.activeId === 'round-nav-prev', `無効の「← 前」を押しても何も起きず、フォーカスが外れない（round ${draw.round}、focus ${draw.activeId}）AC-052`);
    t.expect((await hashOf(page)) === '#/round', 'ラウンド移動でハッシュは #/round のまま AC-003');
    await t.shot(page, 'ドロー表 ラウンド1（← 前が無効。自分は表の中で強調。現在ラウンドに戻るが出る）');

    // 現在ラウンドに戻る
    await page.click('#round-nav-back');
    await sleep(400);
    draw = await drawOf(page);
    t.expect(draw.round === '2' && draw.back === null, `「現在ラウンドに戻る」で R2 に戻る（round ${draw.round}）AC-053`);

    // 次 → 端まで
    for (const expected of ['3', '4']) {
      await page.click('#round-nav-next');
      await sleep(400);
      draw = await drawOf(page);
      t.expect(draw.round === expected && draw.position.includes(`${expected} / 4`), `次 →でラウンド ${expected}（${draw.position}）AC-052`);
    }
    t.expect(draw.next?.disabled === 'true', '最後のラウンドでは「次 →」が aria-disabled=true AC-052');
    await page.focus('#round-nav-next');
    await page.click('#round-nav-next', { force: true });
    await sleep(400);
    draw = await drawOf(page);
    t.expect(draw.round === '4' && draw.activeId === 'round-nav-next', `無効の「次 →」を押しても何も起きず、フォーカスが外れない（round ${draw.round}、focus ${draw.activeId}）AC-052`);
    await t.shot(page, 'ドロー表 最終ラウンド R4（次 →が無効）');

    // 画面を切り替えると初期基準に戻る（AC-004）
    await clickTab(page, '自分の試合');
    t.expect((await hashOf(page)) === '#/', `自分の試合を押すとハッシュが #/（実際 ${await hashOf(page)}）AC-003`);
    const home = await roundCardOf(page);
    t.expect(home.head === `R2　${START_TIMES[2]}` && home.badges.includes('休憩'), `自分の試合は現在ラウンド基準（${home.head}、${JSON.stringify(home.badges)}）AC-004/AC-012`);
    await clickTab(page, 'ドロー表');
    draw = await drawOf(page);
    t.expect(draw.round === '2' && draw.isCurrent === 'true', `ドロー表に戻ると、固定表示が解除され現在ラウンド R2（round ${draw.round}）AC-004`);

    // 戻る・進む・再読み込み（AC-003）
    await page.goBack();
    await sleep(600);
    t.expect(((await hashOf(page)) === '#/' || (await hashOf(page)) === '') && (await tabsOf(page))[0].current === 'page' && (await roundCardOf(page)).count === 1, `戻る操作で自分の試合に戻る（hash ${await hashOf(page)}）AC-003`);
    await page.goForward();
    await sleep(600);
    t.expect((await hashOf(page)) === '#/round' && (await drawOf(page)) !== null, `進む操作でドロー表（hash ${await hashOf(page)}）AC-003`);
    await reloadMatch(page);
    t.expect((await hashOf(page)) === '#/round' && (await drawOf(page)) !== null && (await tabsOf(page))[1].current === 'page', '再読み込みで同じ画面（ドロー表）が出る AC-003');
    await page.evaluate(() => {
      location.hash = '#/all';
    });
    await sleep(500);
    t.expect((await tabsOf(page))[1].current === 'page' && (await drawOf(page)) !== null, '旧 #/all でもドロー表が選択される AC-002');
    await page.evaluate(() => {
      location.hash = '#/unknown';
    });
    await sleep(500);
    t.expect((await tabsOf(page))[0].current === 'page', '未知のハッシュは自分の試合が選択される AC-002');
  });

  await item(env, 'VW-04', async (t) => {
    await setCurrentRound(eventId, 1);
    const page = await openMatchViewer(env, teamId);
    t.watch(page);
    t.expect(((await pickerButton(page))?.text ?? '') === '名前を選ぶ', '名前未選択では「名前を選ぶ」のボタン AC-042');
    await clickTab(page, 'ドロー表');
    const draw = await drawOf(page);
    t.expect(draw !== null && draw.courtRows === 2 && draw.heading.includes('R1'), `名前未選択でもドロー表が出る（${draw?.heading}、${draw?.courtRows} コート）AC-050`);
    t.expect(draw.tableMe === 0 && draw.restMe === 0, '名前未選択では強調が無い');
    await t.shot(page, '名前未選択のドロー表');
    await clickTab(page, '自分の試合');
    await pickName(page, NAMES[1]);
    const button = await pickerButton(page);
    t.expect(button.text === `${NAMES[1]} さんの試合を表示中`, `名前選択後のボタン文言（${button.text}）AC-040`);
    t.expect(button.height >= 48, `ボタンの高さ ${button.height}px が48px以上 AC-041/AC-062`);
    await page.click('#open-picker');
    await page.waitForSelector('dialog#picker[open]', { timeout: 10000 });
    const sheet = await page.evaluate(() => ({ title: document.querySelector('#picker-title')?.textContent, names: document.querySelectorAll('dialog#picker button[data-action="pick-name"]').length, pressed: document.querySelector('dialog#picker button[aria-pressed="true"]')?.textContent }));
    t.expect(sheet.title === '自分の名前を選んでください' && sheet.names >= 10, `名前選択シートが開く（見出し ${sheet.title}、名前 ${sheet.names} 個、選択中 ${sheet.pressed}）AC-041`);
    await t.shot(page, '選択名ボタンを押して開いた名前選択シート');
    await page.locator(`dialog#picker button[data-name="${NAMES[2]}"]`).click();
    await waitUntil(async () => (await page.locator('dialog[open]').count()) === 0, { timeout: 10000, description: 'シートが閉じる' });
    const after = await pickerButton(page);
    const focusId = await page.evaluate(() => document.activeElement?.id ?? '');
    t.expect(after.text === `${NAMES[2]} さんの試合を表示中`, `名前を選ぶと選択が変わって閉じる（${after.text}）AC-041`);
    t.expect(focusId === 'open-picker', `シートを閉じたあと、フォーカスが選択名ボタンに戻る（focus ${focusId}）AC-041`);
    const stored = await roundCardOf(page);
    t.expect(stored.lines.map((l) => l.text).join('|') === (expectedLines(1, NAMES[2]) ?? []).join('|'), `選んだ名前の試合に切り替わる（${JSON.stringify(stored.lines.map((l) => l.text))}）AC-041`);
  });

  await item(env, 'VW-05', async (t) => {
    await setCurrentRound(eventId, 1);
    for (const width of [360, 320]) {
      const page = await openMatchViewer(env, teamId, { width });
      t.watch(page);
      await pickName(page, LONG_NAME);
      const tabs = await tabsOf(page);
      t.expect(tabs.length === 2 && Math.abs(tabs[0].top - tabs[1].top) < 1, `幅${width}: 2タブが1行（top ${tabs.map((x) => Math.round(x.top))}）AC-005`);
      t.expect(tabs.every((x) => x.height >= 48), `幅${width}: タブの高さ ${tabs.map((x) => x.height)} が48px以上 AC-005/AC-062`);
      t.expect(tabs.length === 2 && tabs[1].left - tabs[0].right >= 8, `幅${width}: タブの間隔 ${Math.round(tabs[1].left - tabs[0].right)}px が8px以上 AC-005`);
      t.expect(tabs.every((x) => x.right <= width && x.left >= 0), `幅${width}: タブが画面内に収まる AC-005`);
      const button = await pickerButton(page);
      t.expect(button.height >= 48, `幅${width}: 選択名ボタンの高さ ${Math.round(button.height)}px が48px以上 AC-062`);
      t.expect(button.text === `${LONG_NAME} さんの試合を表示中` && !button.clipped, `幅${width}: 20文字の名前が折り返して全文が読める（${button.lines} 行、はみ出し ${button.clipped}）AC-043`);
      t.expect(!(await hasHorizontalScroll(page)), `幅${width}: 自分の試合が横スクロールしない AC-060`);
      const card = await roundCardOf(page);
      t.expect(card.lines.every((l) => !l.clipped), `幅${width}: カードの各行が省略されない AC-034`);
      await t.shot(page, `幅${width} 自分の試合（20文字の名前）`);
      // コントラスト（自分の試合）
      const targets = [
        ['選択中のタブ', 'nav.view-switch .view-switch-item[aria-current="page"]'],
        ['選択していないタブ', 'nav.view-switch .view-switch-item:not([aria-current])'],
        ['選択名ボタン', '#open-picker'],
        ['カードのラウンド・時刻', '.round-card .match-time'],
        ['カードの縦3行', '.round-card .match-line'],
        ['カードのコート記号', '.round-card .match-line .court-badge'],
      ];
      const measure = async (list) => {
        for (const [label, selector] of list) {
          const colors = await colorsOf(page, selector);
          if (colors === null) {
            t.expect(false, `幅${width}: コントラスト対象 ${label}（${selector}）が見つからない`);
            continue;
          }
          const ratio = contrastRatio(colors.color, colors.background);
          t.expect(ratio >= 4.5, `幅${width}: ${label}の文字と背景のコントラスト比 ${ratio.toFixed(2)}（${colors.color} / ${colors.background}）AC-044/AC-061`);
        }
      };
      await measure(targets);
      await clickTab(page, 'ドロー表');
      t.expect(!(await hasHorizontalScroll(page)), `幅${width}: ドロー表が横スクロールしない（長い名前を含む）AC-056/AC-060`);
      const draw = await drawOf(page);
      t.expect(draw !== null && draw.text.includes(LONG_NAME), `幅${width}: ドロー表に長い名前が出る`);
      await measure([
        ['ドロー表の見出し', '.round-view .round-heading'],
        ['ドロー表の強調した名前', '.round-view .me'],
        ['ドロー表の「次 →」ボタン', '#round-nav-next'],
      ]);
      await t.shot(page, `幅${width} ドロー表（長い名前を含む）`);
    }
  });

  await item(env, 'VW-06', async (t) => {
    const practice = await createFreshTeam(seed.devPin, 'vwp');
    await seedPracticeTeam(practice.teamId);
    const ctx = await newDevice(env.browser, 'phone');
    env.contexts.push(ctx);
    const page = await ctx.newPage();
    t.watch(page);
    await openViewer(page, practice.teamId);
    await waitViewer(page, 'practice');
    const tabCount = await page.locator('nav.view-switch').count();
    t.expect(tabCount === 0, `練習モードには「自分の試合」「ドロー表」の切替が出ない（${tabCount} 個）AC-001`);
    t.expect(((await pickerButton(page))?.text ?? '') === '名前を選ぶ', '名前未選択では「名前を選ぶ」ボタン AC-042');
    const selfText = () => page.evaluate(() => [...document.querySelectorAll('.practice-self p')].map((el) => el.textContent.trim()));
    const pick = async (name) => pickName(page, name);

    await pick(PRACTICE_PLAYERS[0]);
    const button = await pickerButton(page);
    t.expect(button.text === `${PRACTICE_PLAYERS[0]} さんの試合を表示中` && button.count === 1, `練習の選択名ボタン（${button.text}）AC-040`);
    t.expect(!(await mainText(page)).includes('名前を変更'), '「名前を変更」が出ない AC-040');
    const lines = await selfText();
    t.expect(JSON.stringify(lines) === JSON.stringify(['1コート', 'ペア：練習二', '相手：練習三・練習四']), `自分のカードが縦3行（${JSON.stringify(lines)}）AC-033`);
    const metrics = await page.evaluate(() => [...document.querySelectorAll('.practice-self .match-line')].map((el) => ({ top: el.getBoundingClientRect().top, size: parseFloat(getComputedStyle(el).fontSize), display: getComputedStyle(el).display })));
    t.expect(metrics.length === 3 && metrics[0].top < metrics[1].top && metrics[1].top < metrics[2].top && metrics.every((m) => m.display === 'block' && m.size >= 16), `3行が縦に並び16px以上（${JSON.stringify(metrics.map((m) => [Math.round(m.top), m.size]))}）AC-033/AC-034`);
    const table = await page.locator('table.practice-round-table').count();
    t.expect(table === 1, `練習のコート一覧の表は従来どおり（${table} 個）AC-033/AC-064`);
    await t.shot(page, '練習: 選択名ボタンと自分のカード（縦3行）');

    await pick(PRACTICE_PLAYERS[6]);
    const lines2 = await selfText();
    t.expect(JSON.stringify(lines2) === JSON.stringify(['2コート', 'ペア：練習八', '相手：練習五・練習六']), `2コートの人の縦3行（${JSON.stringify(lines2)}）AC-033`);
    await pick(PRACTICE_REST);
    t.expect(JSON.stringify(await selfText()) === JSON.stringify(['休み']), `休みの人は「休み」のまま（${JSON.stringify(await selfText())}）AC-033/AC-064`);
    await t.shot(page, '練習: 休みの人');
    await pick(PRACTICE_UNASSIGNED);
    t.expect(JSON.stringify(await selfText()) === JSON.stringify(['このラウンドには出ていません']), `休みでも出場でもない人は従来の文言（${JSON.stringify(await selfText())}）AC-064`);
    await pick(PRACTICE_ABSENT);
    t.expect(JSON.stringify(await selfText()) === JSON.stringify(['今日は不参加です']), `不参加の人は従来の文言（${JSON.stringify(await selfText())}）AC-064`);
    await t.shot(page, '練習: 不参加の人');
  });

  await item(env, 'VW-07', async (t) => {
    const noEvent = await createFreshTeam(seed.devPin, 'vwn');
    await setMode(noEvent.teamId, 'match');
    // 作成直後のチームは表示モードが未選択（mode が null）で、公開ページは「まだ公開されていません」になる
    const unpublished = await createFreshTeam(seed.devPin, 'vwu');
    const cases = [
      ['イベント無しのチーム', noEvent.teamId, '現在表示できる交流戦がありません', 'noevent'],
      ['未公開のチーム', unpublished.teamId, 'まだ公開されていません', 'unpublished'],
    ];
    for (const [label, id, text, state] of cases) {
      const ctx = await newDevice(env.browser, 'phone');
      env.contexts.push(ctx);
      const page = await ctx.newPage();
      t.watch(page);
      await openViewer(page, id);
      await waitViewer(page, state);
      const body = await page.evaluate(() => document.body.innerText);
      t.expect(body.includes(text), `${label}: 「${text}」が従来どおり出る`);
      t.expect((await page.locator('nav.view-switch').count()) === 0, `${label}: 2画面の切替が出ない AC-001`);
      await t.shot(page, label);
    }
    for (const [label, url, text] of [
      ['チーム指定なし', viewerUrl(undefined), 'チームが指定されていません'],
      ['存在しないチーム', viewerUrl('zz-no-such-team'), 'チームが見つかりません'],
    ]) {
      const ctx = await newDevice(env.browser, 'phone');
      env.contexts.push(ctx);
      const page = await ctx.newPage();
      t.watch(page);
      await page.goto(url);
      await waitUntil(async () => (await page.evaluate(() => document.body.innerText)).includes(text), { timeout: 30000, interval: 500, description: `${label}の表示` });
      t.expect((await page.locator('nav.view-switch').count()) === 0, `${label}: 「${text}」が従来どおり出て、2画面の切替は出ない AC-001`);
      await t.shot(page, label);
    }
  });
}

const browser = await launchBrowser();
const env = { browser, contexts: [] };
try {
  await runAll(env);
} catch (error) {
  record('VW-00', 'NG', [`試験の準備で例外: ${String(error?.message ?? error).split('\n')[0]}`]);
  process.exitCode = 1;
} finally {
  await Promise.all(env.contexts.map((ctx) => ctx.close().catch(() => undefined)));
  await browser.close();
}
