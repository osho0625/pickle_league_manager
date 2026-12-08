// 練習モードの運営ページ・公開ページを画面操作する共通部品（practice-roster / practice-setup / practice-viewer の3本が使う）。
// セレクタ・文言は src/presentation/admin/ と src/presentation/viewer/ の実装に合わせてある。
// DB を直接読み書きするのは「準備」（名簿・過去日の記録の投入）と補助確認だけ。判定の主は画面の表示で行う。
import { sleep, viewerUrl, waitUntil } from './harness.mjs';
import { login, openAdmin, writeOp } from './admin-ui.mjs';
import { connect } from './seed.mjs';

export const SAVED_TEXT = '保存しました';
const DRUM_COMMIT_WAIT_MS = 700;
const MINUS = '\u2212';

/** SQL を1本実行して行を返す（接続は毎回開閉する）。 */
export async function db(sql, params = []) {
  const client = await connect();
  try {
    return (await client.query(sql, params)).rows;
  } finally {
    await client.end();
  }
}

/** 日本時間の日付（YYYY-MM-DD）。offsetDays は -1 で前日。 */
export async function jstDate(offsetDays = 0) {
  const rows = await db(`select to_char((now() at time zone 'Asia/Tokyo')::date + $1::int, 'YYYY-MM-DD') as d`, [offsetDays]);
  return rows[0].d;
}

const GENDER_CODE = { 男: 'M', 女: 'F', 未設定: 'U', M: 'M', F: 'F', U: 'U' };

/**
 * 名簿を DB へ直接投入する（準備）。管理画面を開く前に呼ぶこと。
 * @param list [{ name, gender: '男'|'女'|'未設定', participating: boolean }]
 * @returns 名前 → 人のID（uuid）
 */
export async function seedMembers(teamId, list) {
  const ids = {};
  for (const [index, member] of list.entries()) {
    const rows = await db(
      `insert into public.practice_members (team_id, id, name, gender, participating, position)
       values ($1, gen_random_uuid(), $2, $3, $4, $5) returning id`,
      [teamId, member.name, GENDER_CODE[member.gender ?? '未設定'], member.participating === true, index],
    );
    ids[member.name] = rows[0].id;
  }
  return ids;
}

/**
 * 過去（または今日）の日のラウンドと試合を DB へ直接投入する（準備）。管理画面を開く前に呼ぶこと。
 * @param daysAgo 何日前か（1 で前日）
 * @param rounds [{ no, rest: [名前], matches: [{ court, names: [a1,a2,b1,b2], s1, s2 }] }]（s1・s2 が null なら結果なし）
 */
export async function seedPastRounds(teamId, daysAgo, rounds) {
  const date = await jstDate(-daysAgo);
  for (const round of rounds) {
    await db(
      `insert into public.practice_rounds (team_id, play_date, round_no, court_count, rest_names)
       values ($1, $2::date, $3, $4, $5::text[])`,
      [teamId, date, round.no, Math.max(1, round.matches.length), round.rest ?? []],
    );
    for (const match of round.matches) {
      const [a1, a2, b1, b2] = match.names;
      await db(
        `insert into public.practice_matches (team_id, id, play_date, round_no, court_no, p1a, p1b, p2a, p2b, score1, score2)
         values ($1, gen_random_uuid(), $2::date, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [teamId, date, round.no, match.court, a1, a2, b1, b2, match.s1 ?? null, match.s2 ?? null],
      );
    }
  }
  return date;
}

/** 名簿の人の現在の状態（DB。補助確認用）。 */
export async function dbMember(teamId, name) {
  const rows = await db('select id, name, gender, participating, settings from public.practice_members where team_id = $1 and name = $2', [teamId, name]);
  return rows[0] ?? null;
}

/** 練習の記録の要約（DB。「公開ページから変更されていない」ことの補助確認用）。 */
export async function dbPracticeDigest(teamId) {
  const members = await db('select name, gender, participating, settings from public.practice_members where team_id = $1 order by name', [teamId]);
  const matches = await db(
    'select play_date::text as d, round_no, court_no, p1a, p1b, p2a, p2b, score1, score2 from public.practice_matches where team_id = $1 order by play_date, round_no, court_no',
    [teamId],
  );
  const settings = await db('select matchups from public.practice_settings where team_id = $1', [teamId]);
  return JSON.stringify({ members, matches, settings });
}

/** 条件が成り立つまで DB を見続ける。 */
export async function waitDb(check, description, timeout = 15000) {
  await waitUntil(async () => check(), { timeout, description });
}

/** ログインして「練習」を選び、練習の画面（タブ列）が出るまで進む。 */
export async function enterPractice(page, team) {
  await openAdmin(page);
  const result = await login(page, team.teamId, team.operatorPin);
  if (!result.ok) {
    throw new Error('運営ページへのログインに失敗しました');
  }
  const written = await writeOp(page, 'practice');
  if (written !== 'accepted') {
    throw new Error(`「練習」を選べませんでした（${written}）`);
  }
  await page.waitForSelector('#practice-tab-roster', { timeout: 20000 });
}

/** 練習の画面の切り替え（roster / play / settings / standings）。 */
export async function gotoTab(page, view) {
  const tab = page.locator(`#practice-tab-${view}`);
  if ((await tab.getAttribute('aria-selected')) !== 'true') {
    await tab.click();
  }
  await waitUntil(async () => (await page.locator(`#practice-tab-${view}`).getAttribute('aria-selected')) === 'true', { timeout: 10000, description: `${view} タブの表示` });
}

/** 保存状態バーが「保存しました」になるまで待つ（直前に「送信しています…」へ変わる時間を見込んで少し待ってから確認する）。 */
export async function waitSaved(page) {
  const isSaved = async () => {
    try {
      return ((await page.locator('#practice-save-status').textContent({ timeout: 2000 })) ?? '').trim().startsWith(SAVED_TEXT);
    } catch {
      return false;
    }
  };
  await sleep(500);
  await waitUntil(isSaved, { timeout: 20000, description: '保存状態が「保存しました」になる' });
  await sleep(300);
  await waitUntil(isSaved, { timeout: 20000, description: '保存状態が「保存しました」で落ち着く' });
}

/** 保存状態バーの文言。 */
export async function saveStatusText(page) {
  return ((await page.locator('#practice-save-status').textContent()) ?? '').trim();
}

/** 名簿画面の各行（修正中の行は除く）。 */
export async function rosterRows(page) {
  await gotoTab(page, 'roster');
  return page.evaluate(() =>
    [...document.querySelectorAll('ul.practice-member-list > li.practice-member:not(.editing)')].map((li) => {
      const toggles = li.querySelectorAll('button[role=switch]');
      const toggle = li.querySelector('button[role=switch]');
      return {
        name: li.querySelector('.practice-name')?.textContent ?? '',
        gender: li.querySelector('.badge')?.textContent ?? '',
        id: (toggle?.id ?? '').replace('practice-participation-', ''),
        on: toggle?.getAttribute('aria-checked') === 'true',
        toggleText: toggle?.textContent ?? '',
        toggleCount: toggles.length,
      };
    }),
  );
}

/** 名簿の1人の行（なければ null）。 */
export async function rosterRow(page, name) {
  return (await rosterRows(page)).find((row) => row.name === name) ?? null;
}

/** 名簿画面でトグルを1回押す。 */
export async function clickToggle(page, memberId) {
  await gotoTab(page, 'roster');
  await page.click(`#practice-participation-${memberId}`);
}

/** トグルが期待の状態になるまで待つ。 */
export async function waitToggle(page, memberId, on) {
  await waitUntil(async () => (await page.locator(`#practice-participation-${memberId}`).getAttribute('aria-checked')) === String(on), {
    timeout: 10000,
    description: `トグルが${on ? '参加' : '不参加'}になる`,
  });
}

/** 名簿の追加フォームから1人追加する（gender を渡すとその性別ボタンを押す）。追加された行の表示（または失敗の表示）まで待つ。 */
export async function addMemberUi(page, name, gender = null) {
  await gotoTab(page, 'roster');
  await page.fill('#practice-member-name', name);
  if (gender !== null) {
    await page.click(`.gender-buttons[data-gender-field=add] button[data-gender="${gender}"]`);
  }
  await page.click('#practice-member-add');
  await waitUntil(async () => (await rosterRows(page)).some((row) => row.name === name) || (await page.locator('#practice-member-error').count()) > 0, {
    timeout: 10000,
    description: '名簿に追加した人の表示',
  });
}

/** 最新のラウンド（なければ null）。matches[].a / b は名前2つ、status は「結果なし」「結果あり」など。 */
export async function readLatestRound(page) {
  return page.evaluate(() => {
    const section = document.querySelector('section.practice-round.latest');
    if (section === null) {
      return null;
    }
    const names = (card, side) => [...card.querySelectorAll(`.practice-side[data-side="${side}"] .practice-pair .practice-name`)].map((n) => n.textContent ?? '');
    return {
      number: Number(section.getAttribute('data-round-number')),
      matches: [...section.querySelectorAll('.practice-match')].map((card) => ({
        court: Number(card.getAttribute('data-match-court')),
        a: names(card, 'A'),
        b: names(card, 'B'),
        status: card.querySelector('.practice-match-head .badge')?.textContent ?? '',
        hasClearButton: card.querySelector('button[data-action=practice-clear-result]') !== null,
      })),
      resting: [...section.querySelectorAll('.practice-resting .practice-name')].map((n) => n.textContent ?? ''),
    };
  });
}

/** 試合の画面で「次の試合を組む」を押す。成功なら { ok: true, round }、理由が出たら { ok: false, error }。 */
export async function startRound(page) {
  await gotoTab(page, 'play');
  const before = (await readLatestRound(page))?.number ?? 0;
  await page.click('#practice-round-start');
  let round = null;
  let error = null;
  await waitUntil(
    async () => {
      const latest = await readLatestRound(page);
      if (latest !== null && latest.number > before) {
        round = latest;
        return true;
      }
      const message = page.locator('#practice-round-error');
      if ((await message.count()) > 0) {
        error = ((await message.textContent()) ?? '').trim();
        return true;
      }
      return false;
    },
    { timeout: 15000, description: 'ラウンド作成の結果表示' },
  );
  return round === null ? { ok: false, error } : { ok: true, round };
}

/** 最新ラウンドの1コート・1側のドラムロールを、キーボードで目標の点数にして確定させ、保存まで待つ。 */
export async function setScore(page, court, side, target) {
  await gotoTab(page, 'play');
  const roll = page.locator(`[data-match-court="${court}"] .practice-side[data-side="${side}"] .drum-roll`).first();
  const current = Number(await roll.getAttribute('aria-valuenow'));
  if (current === target) {
    return;
  }
  await roll.focus();
  let value = current;
  while (target - value >= 5) {
    await page.keyboard.press('PageUp');
    value += 5;
  }
  while (value - target >= 5) {
    await page.keyboard.press('PageDown');
    value -= 5;
  }
  while (value < target) {
    await page.keyboard.press('ArrowUp');
    value += 1;
  }
  while (value > target) {
    await page.keyboard.press('ArrowDown');
    value -= 1;
  }
  await sleep(DRUM_COMMIT_WAIT_MS);
  await waitSaved(page);
  const shown = Number(await page.locator(`[data-match-court="${court}"] .practice-side[data-side="${side}"] .drum-roll`).first().getAttribute('aria-valuenow'));
  if (shown !== target) {
    throw new Error(`ドラムロールの値が ${target} になりません（${shown}）`);
  }
}

/** 最新ラウンドで、1コートの結果を「a − b」にする（A→B の順に入力）。 */
export async function enterResult(page, court, a, b) {
  await setScore(page, court, 'A', a);
  await setScore(page, court, 'B', b);
}

/** 練習の「成績」タブの表（行 = セルの文字列の配列）。結果がなければ空配列。 */
export async function adminStandings(page) {
  await gotoTab(page, 'standings');
  return tableRows(page, 'table.practice-standings');
}

/** 表の本体の行を、セルの文字列の配列にして返す。 */
export async function tableRows(page, tableSelector) {
  return page.evaluate((selector) => [...document.querySelectorAll(`${selector} tbody tr`)].map((tr) => [...tr.children].map((c) => (c.textContent ?? '').trim())), tableSelector);
}

/** 公開ページ（練習）を開く。 */
export async function openViewer(page, teamId) {
  await page.goto(viewerUrl(teamId));
  await page.waitForSelector('main.practice-main', { timeout: 25000 });
}

/** 公開ページ「今日の試合」の内容。 */
export async function viewerToday(page) {
  return page.evaluate(() => {
    const text = (el) => (el?.textContent ?? '').trim();
    const names = (td) => text(td.querySelector('.practice-names')).split('・').filter((n) => n !== '');
    return {
      title: text(document.querySelector('.practice-round-title')) || null,
      empty: text(document.querySelector('.practice-today .practice-empty')) || null,
      rows: [...document.querySelectorAll('.practice-round-table tbody tr')].map((tr) => ({
        court: text(tr.querySelector('th')),
        a: names(tr.children[1]),
        score: text(tr.children[2]),
        b: names(tr.children[3]),
      })),
      rest: text(document.querySelector('.practice-rest')) || null,
      self: [...document.querySelectorAll('.practice-self p')].map((p) => text(p)),
      headers: [...document.querySelectorAll('.practice-round-table thead th')].map((th) => text(th)),
    };
  });
}

/** 公開ページを「通算成績」にして、表の行を返す。 */
export async function viewerStandings(page) {
  await page.click('#practice-show-total');
  await waitUntil(async () => (await page.locator('#practice-show-total').getAttribute('aria-current')) === 'true', { timeout: 10000, description: '通算成績の表示' });
  return {
    headers: await page.evaluate(() => [...document.querySelectorAll('table.practice-standings thead th')].map((th) => (th.textContent ?? '').trim())),
    rows: await tableRows(page, 'table.practice-standings'),
    empty: (await page.locator('.practice-total .practice-empty').count()) > 0 ? ((await page.locator('.practice-total .practice-empty').textContent()) ?? '').trim() : null,
  };
}

/** 公開ページを「今日の試合」に戻す。 */
export async function viewerShowToday(page) {
  await page.click('#practice-show-today');
  await waitUntil(async () => (await page.locator('#practice-show-today').getAttribute('aria-current')) === 'true', { timeout: 10000, description: '今日の試合の表示' });
}

/** 得失点差の表記（プラスは +n、マイナスは −n、0 は 0）。 */
export function formatDiff(diff) {
  if (diff === 0) {
    return '0';
  }
  return diff > 0 ? `+${diff}` : `${MINUS}${Math.abs(diff)}`;
}

/** 結果の表記（a − b。結果なしは —）。 */
export function formatScoreText(a, b) {
  return a === null || b === null ? '\u2014' : `${a} ${MINUS} ${b}`;
}

/**
 * 試合の一覧から、期待の通算成績の行（順位・名前・勝・敗・分・得点・失点・得失点差。画面と同じ文字列）を作る。
 * 並びは勝の多い順、同じなら得失点差の大きい順、同じなら名前順。結果なし（s1 または s2 が null）の試合は数えない。
 */
export function expectedStandings(matches) {
  const table = new Map();
  const entry = (name) => {
    if (!table.has(name)) {
      table.set(name, { name, wins: 0, losses: 0, draws: 0, pf: 0, pa: 0 });
    }
    return table.get(name);
  };
  for (const match of matches) {
    if (match.s1 === null || match.s1 === undefined || match.s2 === null || match.s2 === undefined) {
      continue;
    }
    const [a1, a2, b1, b2] = match.names;
    for (const [name, own, opp] of [[a1, match.s1, match.s2], [a2, match.s1, match.s2], [b1, match.s2, match.s1], [b2, match.s2, match.s1]]) {
      const row = entry(name);
      row.pf += own;
      row.pa += opp;
      if (own > opp) {
        row.wins += 1;
      } else if (own < opp) {
        row.losses += 1;
      } else {
        row.draws += 1;
      }
    }
  }
  const rows = [...table.values()].sort((x, y) => y.wins - x.wins || y.pf - y.pa - (x.pf - x.pa) || (x.name < y.name ? -1 : x.name > y.name ? 1 : 0));
  return rows.map((row, index) => [String(index + 1), row.name, String(row.wins), String(row.losses), String(row.draws), String(row.pf), String(row.pa), formatDiff(row.pf - row.pa)]);
}

/** 2つの配列（の配列）が同じ内容か。 */
export const sameRows = (x, y) => JSON.stringify(x) === JSON.stringify(y);

/** 人ごとの設定を開く（すでに開いていれば何もしない）。名前の一覧は参加者だけ。 */
export async function openMemberSetting(page, memberId) {
  await gotoTab(page, 'settings');
  const heading = page.locator('.practice-member-setting h3');
  const opened = async () => (await page.locator(`.practice-member-setting button[data-member="${memberId}"]`).count()) > 0;
  if (!(await opened())) {
    await page.click(`button[data-action=practice-settings-open][data-other="${memberId}"]`);
    await waitUntil(opened, { timeout: 10000, description: '人ごとの設定の表示' });
  }
  return heading;
}

/** 人ごとの設定の一覧に出ている名前（参加者）。 */
export async function settingsMemberNames(page) {
  await gotoTab(page, 'settings');
  return page.locator('button[data-action=practice-settings-open]').allTextContents();
}

/** 対戦種類のスイッチの状態（label → 許可か）。 */
export async function matchupStates(page) {
  await gotoTab(page, 'settings');
  return page.evaluate(() =>
    [...document.querySelectorAll('button[data-action=practice-matchup]')].map((b) => ({ text: (b.textContent ?? '').trim(), on: b.getAttribute('aria-pressed') === 'true', kind: b.getAttribute('data-kind') ?? '' })),
  );
}

/** 対戦種類（MM_MM など）のスイッチを1回押す。 */
export async function clickMatchup(page, kind) {
  await gotoTab(page, 'settings');
  await page.click(`button[data-action=practice-matchup][data-kind="${kind}"]`);
}

/** 人ごとの設定の中のボタン（data-action と data-member、必要なら data-other）の aria-pressed。 */
export async function settingPressed(page, action, ownId, otherId = null) {
  const other = otherId === null ? '' : `[data-other="${otherId}"]`;
  return (await page.locator(`button[data-action="${action}"][data-member="${ownId}"]${other}`).first().getAttribute('aria-pressed')) === 'true';
}

/** 人ごとの設定の中のボタンを押す。 */
export async function clickSetting(page, action, ownId, otherId = null) {
  const other = otherId === null ? '' : `[data-other="${otherId}"]`;
  await page.click(`button[data-action="${action}"][data-member="${ownId}"]${other}`);
}
