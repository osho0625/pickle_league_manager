// 動作確認試験 NV-01〜NV-07（変更WF 202612181031-viewer-my-match-nav）。
// 閲覧ページの「自分の試合」に戻した「← 前／次 →」と、「この後の予定」から基準ラウンドを除く変更を、実画面（Playwright）で確かめる。
// run-all.mjs から実行する（環境変数で試験用チームの情報を受け取る）。1項目の失敗で全体を止めず、結果は results/<ID>.json に書く。
import { contrastRatio, hasHorizontalScroll, openViewer, viewerState, waitViewer } from './lib/admin-ui.mjs';
import { setMode } from './lib/db.mjs';
import { launchBrowser, newDevice, record, saveShot, sleep, waitUntil } from './lib/harness.mjs';
import { connect, createFreshTeam, readSeedFromEnv } from './lib/seed.mjs';

const seed = readSeedFromEnv();

/* ================= 試験データ ================= */

const LONG_NAME = '一二三四五六七八九十一二三四五六七八九十';
const NAMES = ['山田', '佐藤', '田中', '伊藤', '鈴木', '高橋', '渡辺', LONG_NAME, '小林', '加藤'];
const BENCH = '控え選手';
/** 各ラウンドの休憩者（NAMES の添え字）。渡辺（6）は 3 ラウンド目以降が欠席。 */
const REST_BY_ROUND = { 1: [8, 9], 2: [0, 1], 3: [6, 2], 4: [6, 4], 5: [6, 3], 6: [6, 5] };
const ROUND_COUNT = 6;
const START_TIMES = { 1: '19:25', 2: '19:33', 3: '19:41', 4: '19:49', 5: '19:57', 6: '20:05' };
const COURTS = ['A', 'B'];
const YAMADA = NAMES[0];
const WATANABE = NAMES[6];
const KOBAYASHI = NAMES[8];
const FOLLOW_TIMEOUT = 90000;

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

/** 交流戦のイベント（6ラウンド×2コート、10名＋名簿だけの1名、渡辺は3ラウンド目から欠席）を作り、現在イベントにする。 */
async function seedEvent(teamId) {
  const client = await connect();
  try {
    const created = await client.query(
      `insert into public.events (name, team1_name, team2_name, court_count, round_count, current_round, team_id)
       values ('証跡 前後切替', 'チームA', 'チームB', 2, $1, 1, $2) returning id`,
      [ROUND_COUNT, teamId],
    );
    const eventId = created.rows[0].id;
    const members = [...NAMES.map((name, index) => ({ name, team: index < 5 ? 1 : 2, position: index % 5 })), { name: BENCH, team: 2, position: 5 }];
    for (const member of members) {
      await client.query('insert into public.roster_members (event_id, team, position, name, absent_from_round) values ($1, $2, $3, $4, $5)', [
        eventId, member.team, member.position, member.name, member.name === WATANABE ? 3 : null,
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

/** 練習のチーム（今日の1ラウンド・2コート）を作る。 */
async function seedPracticeTeam(teamId) {
  const client = await connect();
  try {
    for (const [index, name] of PRACTICE_PLAYERS.entries()) {
      await client.query(
        'insert into public.practice_members (team_id, id, name, gender, participating, position) values ($1, gen_random_uuid(), $2, $3, $4, $5)',
        [teamId, name, index % 2 === 0 ? 'M' : 'F', true, index],
      );
    }
    const today = (await client.query("select to_char((now() at time zone 'Asia/Tokyo')::date, 'YYYY-MM-DD') as d")).rows[0].d;
    await client.query('insert into public.practice_rounds (team_id, play_date, round_no, court_count, rest_names) values ($1, $2, 1, 2, $3)', [teamId, today, []]);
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
const mainText = (page) => page.evaluate(() => (document.querySelector('#viewer-main') ?? document.body).innerText.replace(/\s+/g, ' ').trim());
const pickerText = (page) => page.evaluate(() => document.querySelector('#open-picker')?.textContent ?? null);

/** 自分の試合の画面の観察（カード・切替部品・予定）。 */
const homeOf = (page) =>
  page.evaluate(() => {
    const rect = (el) => {
      if (el === null) {
        return null;
      }
      const r = el.getBoundingClientRect();
      return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, height: r.height, width: r.width };
    };
    const button = (id) => {
      const el = document.getElementById(id);
      return el === null ? null : { disabled: el.getAttribute('aria-disabled'), hasDisabledAttr: el.hasAttribute('disabled'), text: el.textContent.trim(), label: el.getAttribute('aria-label'), round: el.dataset.round ?? null, rect: rect(el) };
    };
    const cards = [...document.querySelectorAll('.round-card')];
    const card = cards[0] ?? null;
    const positionEl = card?.querySelector('.round-nav-position') ?? null;
    const positionMatch = positionEl === null ? null : /(\d+)\s*\/\s*(\d+)/.exec(positionEl.textContent);
    const lines = card === null ? [] : [...card.querySelectorAll('.match-line')];
    const lastLine = lines.length === 0 ? null : lines[lines.length - 1];
    const upcomingCard = document.querySelector('ul.upcoming')?.closest('section') ?? null;
    const pickerEl = document.querySelector('#open-picker');
    return {
      cardCount: cards.length,
      cardTitle: card?.querySelector('.card-title') !== null && card !== null,
      head: card?.querySelector('.match-time')?.textContent.trim() ?? null,
      dataRound: card?.dataset.round ?? null,
      lines: lines.map((el) => el.textContent.trim()),
      lineBlocks: lines.map((el) => getComputedStyle(el).display),
      badges: card === null ? [] : [...card.querySelectorAll('.badge')].map((el) => el.textContent.trim()),
      navInCard: card === null ? 0 : card.querySelectorAll('.round-nav').length,
      navTotal: document.querySelectorAll('.round-nav, #round-nav-prev, #round-nav-next, #round-nav-back').length,
      position: positionMatch === null ? null : { n: Number(positionMatch[1]), total: Number(positionMatch[2]), text: positionEl.textContent.replace(/\s+/g, ' ').trim(), hidden: positionEl.querySelector('.visually-hidden')?.textContent ?? '' },
      prev: button('round-nav-prev'),
      next: button('round-nav-next'),
      back: button('round-nav-back'),
      positionRect: rect(positionEl),
      groupRect: rect(card?.querySelector('.round-nav') ?? null),
      cardRect: rect(card),
      lastLineRect: rect(lastLine),
      pickerRect: rect(pickerEl),
      upcomingRect: rect(upcomingCard),
      upcoming: [...document.querySelectorAll('ul.upcoming li')].map((el) => ({ text: el.textContent.replace(/\s+/g, ' ').trim(), badges: [...el.querySelectorAll('.badge')].map((b) => b.textContent.trim()) })),
      activeId: document.activeElement?.id ?? '',
    };
  });
const upcomingRounds = (home) => home.upcoming.map((row) => Number(/^R(\d+)/.exec(row.text)?.[1] ?? 0));

/** ドロー表（`.round-view`）の観察。 */
const drawOf = (page) =>
  page.evaluate(() => {
    const view = document.querySelector('.round-view');
    if (view === null) {
      return null;
    }
    const me = [...view.querySelectorAll('.me')];
    const s = me.length === 0 ? null : getComputedStyle(me[0]);
    const button = (id) => {
      const el = document.getElementById(id);
      return el === null ? null : { disabled: el.getAttribute('aria-disabled'), text: el.textContent.trim() };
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
      meStyle: s === null ? null : { background: s.backgroundColor, weight: s.fontWeight, decoration: s.textDecorationLine },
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
  await waitUntil(async () => ((await pickerText(page)) ?? '').startsWith(name), { timeout: 10000, description: `選択名ボタンが ${name} になる` });
  await sleep(300);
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
const press = async (page, id, times = 1) => {
  for (let i = 0; i < times; i += 1) {
    await page.click(`#${id}`);
    await sleep(350);
  }
};
/** 無効（aria-disabled）のボタンは通常のクリックが「操作可能になるまで待つ」ため、focus してから force で押す。 */
const pressDisabled = async (page, id) => {
  await page.focus(`#${id}`);
  await page.click(`#${id}`, { force: true });
  await sleep(400);
};
const headOf = (round) => `R${round}　${START_TIMES[round]}`;
const lineText = (home) => JSON.stringify(home.lines);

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

/** 出場ラウンドのカード（縦3行）が期待どおりか。 */
function expectPlay(t, home, round, name, label, ac = 'AC-003') {
  t.expect(home.cardCount === 1 && !home.cardTitle, `${label}: ラウンドのカードが1枚だけで題が無い（${home.cardCount} 枚）AC-001`);
  t.expect(home.head === headOf(round), `${label}: カード上部が「${headOf(round)}」（実際 ${home.head}）${ac}`);
  t.expect(lineText(home) === JSON.stringify(expectedLines(round, name)), `${label}: 縦3行が ${JSON.stringify(expectedLines(round, name))}（実際 ${lineText(home)}）${ac}`);
  t.expect(home.lineBlocks.length === 3 && home.lineBlocks.every((d) => d === 'block'), `${label}: 3行が別のブロックで縦に並ぶ ${ac}`);
}
/** 休憩・欠席のカードが期待どおりか。 */
function expectRest(t, home, round, badge, label, ac = 'AC-003') {
  t.expect(home.cardCount === 1, `${label}: ラウンドのカードが1枚だけ`);
  t.expect(home.head === headOf(round), `${label}: カード上部が「${headOf(round)}」（実際 ${home.head}）${ac}`);
  t.expect(home.badges.includes(badge), `${label}: 「${badge}」バッジが出る（${JSON.stringify(home.badges)}）${ac}`);
  t.expect(home.lines.length === 1 && !home.lines.some((l) => /コート|ペア：|相手：/.test(l)), `${label}: コート・ペア・相手の行が無い（${lineText(home)}）${ac}`);
}
const positionOk = (home, n, total = ROUND_COUNT) => home.position !== null && home.position.n === n && home.position.total === total;

const midY = (r) => r.top + r.height / 2;

/* ================= 試験項目 ================= */

async function runAll(env) {
  const team = await createFreshTeam(seed.devPin, 'nv');
  const teamId = team.teamId;
  const eventId = await seedEvent(teamId);
  console.log(`試験用の交流戦を作りました（チーム ${teamId}）`);

  await item(env, 'NV-01', async (t) => {
    await setCurrentRound(eventId, 1);
    const page = await openMatchViewer(env, teamId);
    t.watch(page);
    t.expect((await viewerState(page)) === 'match', '交流戦の公開ページが表示される');
    await pickName(page, YAMADA);
    const home = await homeOf(page);
    expectPlay(t, home, 1, YAMADA, '現在 R1');
    t.expect(home.navInCard === 1 && home.navTotal === 3, `カードの内側に切替部品が1つ（カード内 ${home.navInCard}、画面全体 ${home.navTotal}）AC-001`);
    t.expect(home.prev?.text === '← 前' && home.next?.text === '次 →', `「← 前」「次 →」の文言（${home.prev?.text} / ${home.next?.text}）AC-001`);
    t.expect(positionOk(home, 1), `位置表示が「1 / ${ROUND_COUNT}」（${home.position?.text}）。N は自分の全ラウンド数（出場・休憩・欠席を含む）AC-001/AC-002`);
    t.expect(home.position?.hidden.trim() === 'ラウンド', `位置の前置き「ラウンド」が視覚的に隠した文字で入っている（${JSON.stringify(home.position?.hidden)}）AC-005`);
    t.expect(home.prev?.label === '前のラウンド' && home.next?.label === '次のラウンド', `読み上げ名（${home.prev?.label} / ${home.next?.label}）AC-013`);
    t.expect(home.back === null, '現在ラウンドが基準のとき戻るボタンが無い AC-006');
    const sameRow = Math.abs(home.prev.rect.top - home.next.rect.top) < 1 && Math.abs(midY(home.prev.rect) - midY(home.positionRect)) < 6;
    t.expect(sameRow, `「← 前」「n / N」「次 →」が1行に並ぶ（縦の中心 ${Math.round(midY(home.prev.rect))}/${Math.round(midY(home.positionRect))}/${Math.round(midY(home.next.rect))}）AC-001`);
    t.expect(home.groupRect.top >= home.lastLineRect.bottom, `切替部品がカードの末尾（縦3行の下）にある（部品 top ${Math.round(home.groupRect.top)} ≥ 最終行 bottom ${Math.round(home.lastLineRect.bottom)}）AC-001`);
    t.expect(home.upcomingRect !== null && home.upcomingRect.top >= home.cardRect.bottom && home.cardRect.top >= home.pickerRect.bottom, '上から 選択名ボタン → ラウンドのカード → この後の予定 の順 AC-001');
    t.expect(home.prev.disabled === 'true' && home.next.disabled === null && !home.prev.hasDisabledAttr, `R1 では「← 前」だけ aria-disabled=true で disabled 属性なし（${home.prev.disabled}/${home.next.disabled}）AC-004`);
    await t.shot(page, `現在 R1・${YAMADA}: カード末尾に ← 前 / 1 / ${ROUND_COUNT} / 次 →（戻るボタン無し）`);
  });

  await item(env, 'NV-02', async (t) => {
    await setCurrentRound(eventId, 1);
    const page = await openMatchViewer(env, teamId);
    t.watch(page);
    await pickName(page, YAMADA);
    const hash0 = await hashOf(page);

    await press(page, 'round-nav-next');
    let home = await homeOf(page);
    expectRest(t, home, 2, '休憩', '次 → で R2（休憩）', 'AC-003');
    t.expect(positionOk(home, 2), `位置表示が「2 / ${ROUND_COUNT}」（${home.position?.text}）AC-003`);
    t.expect(home.back?.text === '現在のラウンドに戻る', `戻るボタン「現在のラウンドに戻る」が出る（${home.back?.text}）AC-006`);
    t.expect((await hashOf(page)) === hash0, `押しても location.hash は変わらない（${hash0} → ${await hashOf(page)}）AC-003`);
    await t.shot(page, '次 → で R2（山田は休憩）: 「休憩」バッジ・2 / 6・現在のラウンドに戻る');

    await press(page, 'round-nav-next');
    home = await homeOf(page);
    expectPlay(t, home, 3, YAMADA, '次 → で R3（出場）');
    t.expect(positionOk(home, 3), `位置表示が「3 / ${ROUND_COUNT}」（${home.position?.text}）AC-003`);
    await t.shot(page, '次 → で R3（出場・縦3行）');

    await press(page, 'round-nav-prev');
    home = await homeOf(page);
    t.expect(home.head === headOf(2) && positionOk(home, 2), `「← 前」で R2 へ戻れる（${home.head}、${home.position?.text}）AC-003`);

    await press(page, 'round-nav-back');
    home = await homeOf(page);
    expectPlay(t, home, 1, YAMADA, '戻るボタンで基準 R1');
    t.expect(positionOk(home, 1) && home.back === null, `基準へ戻ると位置表示が「1 / ${ROUND_COUNT}」になり戻るボタンが消える（back ${home.back?.text ?? '無し'}）AC-006`);

    // 端（1）
    await pressDisabled(page, 'round-nav-prev');
    home = await homeOf(page);
    t.expect(home.head === headOf(1) && home.activeId === 'round-nav-prev' && home.prev.disabled === 'true', `R1 で無効の「← 前」を押しても何も起きず、フォーカスが外れない（${home.head}、focus ${home.activeId}）AC-004`);

    // 端（最終）
    await press(page, 'round-nav-next', ROUND_COUNT - 1);
    home = await homeOf(page);
    t.expect(home.head === headOf(ROUND_COUNT) && positionOk(home, ROUND_COUNT), `次 → を ${ROUND_COUNT - 1} 回で最終 R${ROUND_COUNT}（${home.head}、${home.position?.text}）AC-002`);
    t.expect(home.next.disabled === 'true' && home.prev.disabled === null && !home.next.hasDisabledAttr, `最終ラウンドでは「次 →」だけ aria-disabled=true（${home.next.disabled}）AC-004`);
    await pressDisabled(page, 'round-nav-next');
    home = await homeOf(page);
    t.expect(home.head === headOf(ROUND_COUNT) && home.activeId === 'round-nav-next', `最終で無効の「次 →」を押しても何も起きず、フォーカスが外れない（${home.head}、focus ${home.activeId}）AC-004`);
    await t.shot(page, `最終 R${ROUND_COUNT}（次 → が無効、戻るボタンあり）`);
    await press(page, 'round-nav-back');

    // 欠席のラウンド
    await pickName(page, WATANABE);
    await press(page, 'round-nav-next', 2);
    home = await homeOf(page);
    expectRest(t, home, 3, '欠席', `${WATANABE} の R3（欠席）`, 'AC-003');
    t.expect(positionOk(home, 3), `欠席のラウンドでも位置表示が「3 / ${ROUND_COUNT}」（${home.position?.text}）AC-002`);
    await t.shot(page, `${WATANABE}: 次 → を2回で R3（「欠席」バッジ）`);
  });

  await item(env, 'NV-03', async (t) => {
    await setCurrentRound(eventId, 1);
    const page = await openMatchViewer(env, teamId);
    t.watch(page);
    await pickName(page, YAMADA);
    let home = await homeOf(page);
    t.expect(JSON.stringify(upcomingRounds(home)) === JSON.stringify([2, 3, 4, 5, 6]), `現在 R1 の「この後の予定」は R2〜R6 の5行で R1 を含まない（${JSON.stringify(upcomingRounds(home))}）AC-020`);
    t.expect(!home.upcoming.some((row) => row.text.startsWith('R1')), '予定に R1（19:25）の行が無い AC-020');
    t.expect(home.upcoming[0].badges.includes('休憩') && home.upcoming[0].text.startsWith('R2'), `休憩の行（R2）に「休憩」バッジ（${JSON.stringify(home.upcoming[0])}）AC-023`);
    t.expect(/^R3 19:41 コート[AB]/.test(home.upcoming[1].text), `出場の行の形式「R{n} {時刻} コート{記号}」（${home.upcoming[1].text}）AC-023`);
    await t.shot(page, '現在 R1: この後の予定は R2〜R6（R1 の行なし。R2 は休憩バッジ）');
    const before = JSON.stringify(home.upcoming);

    await press(page, 'round-nav-next', 2);
    home = await homeOf(page);
    t.expect(home.head === headOf(3) && JSON.stringify(home.upcoming) === before, `固定表示で R3 を見ても予定の一覧は不変（${JSON.stringify(upcomingRounds(home))}）AC-025`);
    await press(page, 'round-nav-next', 3);
    home = await homeOf(page);
    t.expect(home.head === headOf(6) && JSON.stringify(home.upcoming) === before, `固定表示で R6 を見ても予定の一覧は不変 AC-025`);
    await t.shot(page, '固定表示で R6 を見ても予定の一覧は R2〜R6 のまま');

    // 現在ラウンドを最終に進める → 予定カードが出ない（固定表示は R6 のまま。基準と一致すれば解除）
    await press(page, 'round-nav-back');
    await press(page, 'round-nav-next', 2);
    await setCurrentRound(eventId, ROUND_COUNT);
    await waitUntil(async () => (await homeOf(page)).back?.round === String(ROUND_COUNT), { timeout: FOLLOW_TIMEOUT, interval: 1000, description: '現在ラウンド変更への追従（戻るボタンの移動先）' });
    home = await homeOf(page);
    t.expect(home.upcoming.length === 0 && home.upcomingRect === null, `現在ラウンドが最終 R${ROUND_COUNT} になると「この後の予定」のカードが出ない（${home.upcoming.length} 行）AC-024`);
    t.expect(home.head === headOf(3), `見ている R3 は変わらない（${home.head}）AC-008`);
    await t.shot(page, `現在ラウンドを最終 R${ROUND_COUNT} に進めた: 予定カードが出ない（固定表示 R3）`);

    // 渡辺（R3 以降が欠席）: 現在 R2 → 予定は欠席の行だけ（基準 R2 は含まない）
    await setCurrentRound(eventId, 2);
    await reloadMatch(page);
    await pickName(page, WATANABE);
    home = await homeOf(page);
    t.expect(JSON.stringify(upcomingRounds(home)) === JSON.stringify([3, 4, 5, 6]) && home.upcoming.every((row) => row.badges.includes('欠席')), `${WATANABE} は現在 R2: 予定が R3〜R6 の「欠席」行（${JSON.stringify(home.upcoming)}）AC-021/AC-023`);
  });

  await item(env, 'NV-04', async (t) => {
    await setCurrentRound(eventId, 1);
    const page = await openMatchViewer(env, teamId);
    t.watch(page);
    await pickName(page, YAMADA);

    // (a) 固定表示の保持: R5 を見ている間に運営が現在ラウンドを 1→2 に進める
    await press(page, 'round-nav-next', 4);
    let home = await homeOf(page);
    t.expect(home.head === headOf(5) && home.back?.round === '1', `R5 を固定表示（${home.head}、戻る先 R${home.back?.round}）`);
    await setCurrentRound(eventId, 2);
    const started = Date.now();
    await waitUntil(async () => (await homeOf(page)).back?.round === '2', { timeout: FOLLOW_TIMEOUT, interval: 1000, description: '戻るボタンの移動先が新しい基準 R2 になる' });
    t.obs(`運営が現在ラウンドを 1→2 にしてから画面が更新されるまで ${Math.round((Date.now() - started) / 1000)} 秒（再読み込みなし）`);
    home = await homeOf(page);
    t.expect(home.head === headOf(5) && positionOk(home, 5), `別ラウンドを見ている間に現在ラウンドが進んでも、見ているラウンドは R5 のまま（${home.head}、${home.position?.text}）AC-008`);
    t.expect(home.back?.text === '現在のラウンドに戻る' && home.back.round === '2', `戻るボタンの移動先だけ新しい基準 R2 になる（${home.back?.text}、R${home.back?.round}）AC-008`);
    t.expect(JSON.stringify(upcomingRounds(home)) === JSON.stringify([3, 4, 5, 6]), `予定は新しい基準 R2 より後（${JSON.stringify(upcomingRounds(home))}）AC-026`);
    await t.shot(page, '固定表示 R5 のまま、現在ラウンドが R2 に進んだ（戻る先 R2、予定は R3 以降）');

    // (b) 追従: 基準を見ている間は現在ラウンドの進行に追従する
    await press(page, 'round-nav-back');
    home = await homeOf(page);
    t.expect(home.head === headOf(2) && home.back === null, `戻るで基準 R2（${home.head}）AC-006`);
    await setCurrentRound(eventId, 3);
    await waitUntil(async () => (await homeOf(page)).head === headOf(3), { timeout: FOLLOW_TIMEOUT, interval: 1000, description: '基準を見ているときの追従' });
    home = await homeOf(page);
    expectPlay(t, home, 3, YAMADA, '基準を見ている間に現在ラウンドが R3 へ', 'AC-009');
    t.expect(positionOk(home, 3) && home.back === null, `位置表示も追従（${home.position?.text}）し戻るボタンは無い AC-009`);
    await setCurrentRound(eventId, 2);
    await waitUntil(async () => (await homeOf(page)).head === headOf(2), { timeout: FOLLOW_TIMEOUT, interval: 1000, description: '現在ラウンドを戻したときの追従' });
    t.obs('運営が現在ラウンドを 3→2 に戻しても、基準を見ている画面が R2 に追従した AC-009');
    await setCurrentRound(eventId, 3);
    await waitUntil(async () => (await homeOf(page)).head === headOf(3), { timeout: FOLLOW_TIMEOUT, interval: 1000, description: '再び R3 へ' });

    // (c) 解除: 名前の変更
    await press(page, 'round-nav-next', 2);
    home = await homeOf(page);
    t.expect(home.head === headOf(5) && home.back !== null, `R5 を固定表示（${home.head}）`);
    await pickName(page, NAMES[1]);
    home = await homeOf(page);
    t.expect(home.head === headOf(3) && home.back === null && positionOk(home, 3), `名前を変える（${NAMES[1]}）と固定表示が解除され基準 R3（${home.head}、back ${home.back?.text ?? '無し'}）AC-010(a)`);

    // 解除: ドロー表へ切替 → 戻る
    await press(page, 'round-nav-next', 2);
    t.expect((await homeOf(page)).head === headOf(5), 'R5 を固定表示');
    await clickTab(page, 'ドロー表');
    let draw = await drawOf(page);
    t.expect(draw !== null && draw.round === '3' && draw.isCurrent === 'true', `ドロー表は固定表示の影響を受けず現在ラウンド R3（round ${draw?.round}）AC-011`);
    await press(page, 'round-nav-prev');
    draw = await drawOf(page);
    t.expect(draw.round === '2' && draw.back !== null, `ドロー表で「← 前」を押すと R2 を見る（${draw.round}）`);
    await clickTab(page, '自分の試合');
    home = await homeOf(page);
    t.expect(home.head === headOf(3) && home.back === null, `ドロー表へ切り替えて戻ると自分の試合は基準 R3（${home.head}、back ${home.back?.text ?? '無し'}）。ドロー表側の固定（R2）は影響しない AC-010(b)/AC-011`);
    await clickTab(page, 'ドロー表');
    draw = await drawOf(page);
    t.expect(draw.round === '3' && draw.isCurrent === 'true', `ドロー表も戻ると基準 R3（${draw.round}）AC-011`);
    await clickTab(page, '自分の試合');

    // 解除: 再読み込み
    await press(page, 'round-nav-next', 2);
    t.expect((await homeOf(page)).head === headOf(5), 'R5 を固定表示');
    await reloadMatch(page);
    home = await homeOf(page);
    t.expect(home.head === headOf(3) && home.back === null, `再読み込みで固定表示が解除され基準 R3（${home.head}）AC-010(c)`);

    // 解除: 運営の操作で基準が見ているラウンドと同じになる
    await press(page, 'round-nav-next', 2);
    t.expect((await homeOf(page)).head === headOf(5), 'R5 を固定表示');
    await setCurrentRound(eventId, 5);
    await waitUntil(async () => (await homeOf(page)).back === null, { timeout: FOLLOW_TIMEOUT, interval: 1000, description: '基準と一致して戻るボタンが消える' });
    home = await homeOf(page);
    t.expect(home.head === headOf(5) && positionOk(home, 5) && home.back === null, `現在ラウンドが見ている R5 になると固定が解除され戻るボタンが消える（${home.head}）AC-010(d)`);
    await t.shot(page, '運営の操作で現在ラウンドが見ているラウンド（R5）と同じになり、戻るボタンが消えた');
  });

  await item(env, 'NV-05', async (t) => {
    // 未開始
    await setCurrentRound(eventId, 0);
    const page = await openMatchViewer(env, teamId);
    t.watch(page);
    await pickName(page, KOBAYASHI);
    let home = await homeOf(page);
    expectPlay(t, home, 2, KOBAYASHI, '未開始（小林: R1 休憩・R2 から出場）', 'AC-007/AC-012');
    t.expect(positionOk(home, 2) && home.back === null, `最初の出場 R2 が基準で位置表示「2 / ${ROUND_COUNT}」、戻るボタン無し（${home.position?.text}）AC-007`);
    t.expect(JSON.stringify(upcomingRounds(home)) === JSON.stringify([3, 4, 5, 6]), `予定は最初の出場 R2 より後の R3〜R6（休憩の R1 は出ない）（${JSON.stringify(upcomingRounds(home))}）AC-022`);
    await t.shot(page, '未開始: 最初の出場 R2 が基準（予定は R3 以降）');
    await press(page, 'round-nav-next');
    home = await homeOf(page);
    t.expect(home.head === headOf(3) && home.back?.text === '最初の試合に戻る', `別ラウンドを見ると「最初の試合に戻る」（${home.back?.text}）AC-006`);
    await press(page, 'round-nav-prev', 2);
    home = await homeOf(page);
    expectRest(t, home, 1, '休憩', '未開始で ← 前 を2回: R1（休憩）', 'AC-002');
    t.expect(home.prev.disabled === 'true' && home.back?.text === '最初の試合に戻る', `R1 で「← 前」無効・戻るボタン「最初の試合に戻る」（${home.back?.text}）AC-004/AC-006`);
    await t.shot(page, '未開始で R1（休憩）を見ている: 「最初の試合に戻る」');
    await press(page, 'round-nav-back');
    home = await homeOf(page);
    t.expect(home.head === headOf(2) && home.back === null, `戻るで最初の出場 R2（${home.head}）AC-006`);

    // 終了（渡辺は R3 以降が欠席。現在 R3 は現在ラウンド以降に出場なし）
    await setCurrentRound(eventId, 3);
    await reloadMatch(page);
    await pickName(page, WATANABE);
    home = await homeOf(page);
    t.expect((await mainText(page)).includes('今日の試合は終了しました'), '終了: 「今日の試合は終了しました」が出る AC-007');
    expectRest(t, home, 3, '欠席', '終了（現在 R3・欠席）', 'AC-007');
    t.expect(home.navInCard === 1 && positionOk(home, 3), `終了でも切替部品が出る（${home.position?.text}）AC-012`);
    t.expect(JSON.stringify(upcomingRounds(home)) === JSON.stringify([4, 5, 6]) && home.upcoming.every((row) => row.badges.includes('欠席')), `終了: 予定は現在ラウンドより後の欠席の行だけ（${JSON.stringify(upcomingRounds(home))}）AC-027`);
    await t.shot(page, '終了（渡辺・現在 R3）: 今日の試合は終了しました・欠席のカード・切替部品');

    // 名前が試合表に無い
    await pickName(page, BENCH);
    home = await homeOf(page);
    const benchText = await mainText(page);
    t.expect(benchText.includes('このイベントの試合表に名前がありません（欠席または未登録）'), `試合表に無い名前: 警告だけ出る AC-012`);
    t.expect(home.cardCount === 0 && home.navTotal === 0 && home.prev === null && home.next === null, `試合表に無い名前: カード・切替部品が出ない（カード ${home.cardCount}、部品 ${home.navTotal}）AC-012`);
    await t.shot(page, '名前が試合表に無い: 警告だけ');

    // 名前未選択
    const ctx = await newDevice(env.browser, 'phone');
    env.contexts.push(ctx);
    const fresh = await ctx.newPage();
    t.watch(fresh);
    await openViewer(fresh, teamId);
    await waitViewer(fresh, 'match');
    await waitUntil(async () => (await fresh.locator('nav.view-switch').count()) > 0, { timeout: 20000, description: '2画面の切替が出る' });
    home = await homeOf(fresh);
    t.expect((await mainText(fresh)).includes('自分の名前を選んでください') && (await pickerText(fresh)) === '名前を選ぶ', '名前未選択: 「自分の名前を選んでください」「名前を選ぶ」だけ AC-012');
    t.expect(home.cardCount === 0 && home.navTotal === 0, `名前未選択: カード・切替部品が出ない（カード ${home.cardCount}、部品 ${home.navTotal}）AC-012`);
    await t.shot(fresh, '名前未選択');
  });

  await item(env, 'NV-06', async (t) => {
    await setCurrentRound(eventId, 1);
    for (const width of [360, 320]) {
      const page = await openMatchViewer(env, teamId, { width });
      t.watch(page);
      await pickName(page, LONG_NAME);
      let home = await homeOf(page);
      t.expect(home.cardCount === 1 && home.navInCard === 1, `幅${width}: カードと切替部品が出る（${home.head}）`);
      const row = [midY(home.prev.rect), midY(home.positionRect), midY(home.next.rect)];
      t.expect(Math.abs(row[0] - row[2]) < 1 && Math.abs(row[0] - row[1]) < 6 && home.groupRect.height < 70, `幅${width}: 切替部品が1行（縦の中心 ${row.map((v) => Math.round(v))}、高さ ${Math.round(home.groupRect.height)}px）AC-015`);
      t.expect(home.prev.rect.height >= 48 && home.next.rect.height >= 48, `幅${width}: ボタン高さ 前 ${Math.round(home.prev.rect.height)}px・次 ${Math.round(home.next.rect.height)}px が 48px 以上 AC-015`);
      const gap1 = home.positionRect.left - home.prev.rect.right;
      const gap2 = home.next.rect.left - home.positionRect.right;
      t.expect(gap1 >= 8 && gap2 >= 8, `幅${width}: ボタンと位置表示の間隔 ${Math.round(gap1)}px / ${Math.round(gap2)}px が 8px 以上 AC-015`);
      t.expect(home.next.rect.right <= width && home.prev.rect.left >= 0, `幅${width}: 切替部品が画面内に収まる（${Math.round(home.prev.rect.left)}〜${Math.round(home.next.rect.right)}）AC-015`);
      t.expect(!(await hasHorizontalScroll(page)), `幅${width}: 横スクロールが無い（戻るボタン無し）AC-033`);
      const disabledColors = await colorsOf(page, '#round-nav-prev');
      t.obs(`幅${width}: 無効の「← 前」（R1）のコントラスト比 ${contrastRatio(disabledColors.color, disabledColors.background).toFixed(2)}（参考。無効表示は WCAG の対象外）`);
      await t.shot(page, `幅${width}: 切替部品（長い名前・現在 R1）`);

      await press(page, 'round-nav-next');
      home = await homeOf(page);
      t.expect(home.back !== null && home.back.rect.height >= 48, `幅${width}: 戻るボタン高さ ${Math.round(home.back?.rect.height ?? 0)}px が 48px 以上 AC-015`);
      t.expect(home.back.rect.top - home.groupRect.bottom >= 8, `幅${width}: 切替部品と戻るボタンの間隔 ${Math.round(home.back.rect.top - home.groupRect.bottom)}px が 8px 以上 AC-015`);
      t.expect(!(await hasHorizontalScroll(page)), `幅${width}: 横スクロールが無い（戻るボタンあり）AC-033`);
      const lineClip = await page.evaluate(() => [...document.querySelectorAll('.round-card .match-line')].some((el) => el.scrollWidth > el.clientWidth + 1));
      t.expect(!lineClip, `幅${width}: 長い名前の行が省略・はみ出しなく読める`);
      for (const [label, selector] of [
        ['「次 →」ボタン', '#round-nav-next'],
        ['「← 前」ボタン（有効）', '#round-nav-prev'],
        ['戻るボタン', '#round-nav-back'],
        ['位置表示', '.round-card .round-nav-position'],
        ['カードのラウンド・時刻', '.round-card .match-time'],
      ]) {
        const colors = await colorsOf(page, selector);
        const ratio = contrastRatio(colors.color, colors.background);
        t.expect(ratio >= 4.5, `幅${width}: ${label}のコントラスト比 ${ratio.toFixed(2)}（${colors.color} / ${colors.background}）AC-032`);
      }
      await t.shot(page, `幅${width}: R2 を見ている（戻るボタンあり・長い名前）`);
    }
  });

  await item(env, 'NV-07', async (t) => {
    // ドロー表（#/round）
    await setCurrentRound(eventId, 2);
    const page = await openMatchViewer(env, teamId);
    t.watch(page);
    await pickName(page, YAMADA);
    await clickTab(page, 'ドロー表');
    let draw = await drawOf(page);
    t.expect((await hashOf(page)) === '#/round', `ドロー表のハッシュ #/round（${await hashOf(page)}）AC-030`);
    t.expect(draw !== null && draw.heading.startsWith('▶') && draw.heading.includes('R2') && draw.heading.includes(START_TIMES[2]), `見出しが「▶ R2 ${START_TIMES[2]}」（${draw?.heading}）AC-030`);
    t.expect(draw.position.includes(`2 / ${ROUND_COUNT}`) && draw.prev?.text === '← 前' && draw.next?.text === '次 →' && draw.courtRows === 2, `位置「2 / ${ROUND_COUNT}」・「← 前」「次 →」・2コート分の表（${draw.position}）AC-030`);
    t.expect(draw.restMe === 1 && draw.meStyle !== null && draw.meStyle.background !== 'rgba(0, 0, 0, 0)' && Number(draw.meStyle.weight) >= 600 && draw.meStyle.decoration.includes('underline'), `休憩者行の自分の名前が黄色強調（背景 ${draw.meStyle?.background}、太字 ${draw.meStyle?.weight}、${draw.meStyle?.decoration}）AC-030`);
    await t.shot(page, 'ドロー表（現在 R2。休憩者行の自分の名前が黄色強調）');
    await press(page, 'round-nav-prev');
    draw = await drawOf(page);
    t.expect(draw.round === '1' && draw.tableMe === 1 && draw.back?.text === '現在ラウンドに戻る' && draw.prev.disabled === 'true', `← 前で R1・表内の強調・「現在ラウンドに戻る」・「← 前」無効（${draw.round}、${draw.back?.text}）AC-030`);
    await press(page, 'round-nav-back');
    await press(page, 'round-nav-next');
    draw = await drawOf(page);
    t.expect(draw.round === '3' && draw.position.includes(`3 / ${ROUND_COUNT}`), `次 → で R3（${draw.position}）AC-030`);
    await t.shot(page, 'ドロー表 R3（従来どおりの ← 前 / 次 →・戻るボタン）');

    // 練習モード
    const practice = await createFreshTeam(seed.devPin, 'nvp');
    await seedPracticeTeam(practice.teamId);
    const pctx = await newDevice(env.browser, 'phone');
    env.contexts.push(pctx);
    const ppage = await pctx.newPage();
    t.watch(ppage);
    await openViewer(ppage, practice.teamId);
    await waitViewer(ppage, 'practice');
    await pickName(ppage, PRACTICE_PLAYERS[0]);
    const selfLines = await ppage.evaluate(() => [...document.querySelectorAll('.practice-self p')].map((el) => el.textContent.trim()));
    const pnav = await ppage.evaluate(() => ({ nav: document.querySelectorAll('.round-nav, #round-nav-prev, #round-nav-next, #round-nav-back').length, tabs: document.querySelectorAll('nav.view-switch').length, table: document.querySelectorAll('table.practice-round-table').length }));
    t.expect(JSON.stringify(selfLines) === JSON.stringify(['1コート', 'ペア：練習二', '相手：練習三・練習四']), `練習: 自分のカードが従来どおり縦3行（${JSON.stringify(selfLines)}）AC-030`);
    t.expect(pnav.nav === 0 && pnav.tabs === 0 && pnav.table === 1, `練習: 切替部品・2画面の切替が無く、コート一覧の表は従来どおり（部品 ${pnav.nav}、切替 ${pnav.tabs}、表 ${pnav.table}）AC-030`);
    await t.shot(ppage, '練習モードの公開ページ（切替部品なし）');

    // イベント無しのチーム
    const noEvent = await createFreshTeam(seed.devPin, 'nvn');
    await setMode(noEvent.teamId, 'match');
    const nctx = await newDevice(env.browser, 'phone');
    env.contexts.push(nctx);
    const npage = await nctx.newPage();
    t.watch(npage);
    await openViewer(npage, noEvent.teamId);
    await waitViewer(npage, 'noevent');
    const nbody = await npage.evaluate(() => ({ text: document.body.innerText, nav: document.querySelectorAll('.round-nav, nav.view-switch').length }));
    t.expect(nbody.text.includes('現在表示できる交流戦がありません') && nbody.nav === 0, `イベント無しのチーム: 「現在表示できる交流戦がありません」が従来どおり、切替部品なし（${nbody.nav}）AC-030`);
    await t.shot(npage, 'イベント無しのチーム');
  });
}

const browser = await launchBrowser();
const env = { browser, contexts: [] };
try {
  await runAll(env);
} catch (error) {
  record('NV-00', 'NG', [`試験の準備で例外: ${String(error?.message ?? error).split('\n')[0]}`]);
  process.exitCode = 1;
} finally {
  await Promise.all(env.contexts.map((ctx) => ctx.close().catch(() => undefined)));
  await browser.close();
}
