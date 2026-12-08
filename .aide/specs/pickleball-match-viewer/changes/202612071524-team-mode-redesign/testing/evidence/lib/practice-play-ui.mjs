// 練習画面（運営）・練習の閲覧ページを画面操作する補助部品（practice-play.mjs 専用）。
// セレクタ・文言は src/presentation/admin/render-practice*.ts・drum-roll.ts・render-save-status.ts と
// src/presentation/viewer/render-practice*.ts の実装に合わせてある。PIN は扱わない。
import { sleep, waitUntil } from './harness.mjs';
import { login, openAdmin, writeOp } from './admin-ui.mjs';
import { connect } from './seed.mjs';

export const SAVED_TEXT = '保存しました';
export const PENDING_PATTERN = /未送信 (\d+) 件（通信できていません）/;
export const REJECTED_PATTERN = /保存できなかった変更が (\d+) 件あります: (.+)/;
export const SHORT_MESSAGE = '参加者が4人未満のため、ラウンドを作れません';
export const ITEM_HEIGHT = 48;
export const MEMBER_NAMES = ['山田', '鈴木', '田中', '佐藤', '高橋', '伊藤', '渡辺', '中村'];
export const MEMBER_GENDERS = ['MALE', 'MALE', 'MALE', 'MALE', 'FEMALE', 'FEMALE', 'FEMALE', 'FEMALE'];

/** 日本時間の端末（任意で時計を固定）を作る。kind は 'phone'（390x844・タッチ）か 'pc'（1280x800）。 */
export async function newPracticeDevice(browser, { kind = 'phone', storageState, fixedTime } = {}) {
  const view =
    kind === 'phone'
      ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
      : { viewport: { width: 1280, height: 800 } };
  const context = await browser.newContext({
    locale: 'ja-JP',
    timezoneId: 'Asia/Tokyo',
    ...view,
    ...(storageState === undefined ? {} : { storageState }),
  });
  if (fixedTime !== undefined) {
    await context.clock.setFixedTime(fixedTime);
  }
  return context;
}

/** Supabase の API への通信かどうか（アプリの画面部品は対象外）。 */
export const isApiUrl = (url) => /\/(rest|auth|functions)\/v1\//.test(url.pathname);

/** 再描画で要素が差し替わっても、取り直して画面内へスクロールする（保存の度に練習の画面全体が描き直されるため）。 */
export async function scrollStable(loc, attempts = 8) {
  for (let i = 1; ; i += 1) {
    try {
      await loc.scrollIntoViewIfNeeded({ timeout: 5000 });
      return;
    } catch (error) {
      if (i >= attempts || !/not attached|detached|Timeout/i.test(String(error?.message ?? error))) {
        throw error;
      }
      await sleep(250);
    }
  }
}

/** 練習の画面（タブと本文）が出るまで待つ。ログイン直後にモード選択が先に出る場合は「練習」を選ぶ。 */
export async function enterPractice(page) {
  try {
    await waitUntil(async () => (await page.locator('#practice-tab-roster').count()) > 0, { timeout: 6000, description: '練習の画面' });
  } catch {
    await writeOp(page, 'practice');
  }
  await page.waitForSelector('#practice-tab-roster', { timeout: 20000 });
  await page.waitForSelector('#practice-panel', { timeout: 30000 });
}

/** 運営ページを開いてログインし、練習の画面を出す。 */
export async function openPracticeAdmin(page, team) {
  await openAdmin(page);
  const result = await login(page, team.teamId, team.operatorPin);
  if (!result.ok) {
    throw new Error(`ログインできませんでした（${result.message}）`);
  }
  await enterPractice(page);
}

/** タブ（名簿・試合・対戦設定・成績）を開く。view は roster / play / settings / standings。 */
export async function goTab(page, view) {
  await page.click(`#practice-tab-${view}`);
  await page.waitForSelector(`#practice-tab-${view}[aria-selected=true]`, { timeout: 10000 });
}

/** 保存状態バーの文字（無ければ空）。 */
export async function statusText(page) {
  try {
    return ((await page.locator('#practice-save-status').first().innerText({ timeout: 1500 })) ?? '').replace(/\s+/g, ' ').trim();
  } catch {
    return '';
  }
}

/** 保存状態が「保存しました」になるまで待つ（操作直後の古い表示を拾わないよう先に少し待つ）。 */
export async function waitSaved(page, timeout = 30000) {
  await sleep(400);
  await waitUntil(async () => (await statusText(page)).includes(SAVED_TEXT), { timeout, description: '保存状態が「保存しました」になること' });
}

/** 保存状態が「未送信 N 件（通信できていません）」になるまで待ち、N を返す。 */
export async function waitPending(page, timeout = 30000) {
  let count = 0;
  await waitUntil(
    async () => {
      const match = PENDING_PATTERN.exec(await statusText(page));
      count = match === null ? 0 : Number(match[1]);
      return match !== null;
    },
    { timeout, description: '「未送信 N 件（通信できていません）」の表示' },
  );
  return count;
}

/** 名簿に人を追加する（性別は MALE / FEMALE / UNSET。不参加で入る）。 */
export async function addMembers(page, names, genders = []) {
  await goTab(page, 'roster');
  for (const [index, name] of names.entries()) {
    const gender = genders[index];
    if (gender !== undefined) {
      await page.click(`[data-gender-field="add"] [data-gender="${gender}"]`);
    }
    await page.fill('#practice-member-name', name);
    await page.click('#practice-member-add');
    await page.waitForSelector(`.practice-member-list .practice-name:text-is("${name}")`, { timeout: 10000 });
  }
}

/** 名簿の「全員を参加」を押す。 */
export async function allParticipate(page) {
  await goTab(page, 'roster');
  await page.click('#practice-participation-all');
  await waitUntil(
    async () => (await page.locator('button[role=switch][aria-checked=false]').count()) === 0,
    { timeout: 10000, description: '全員が参加になること' },
  );
}

/** 1人の参加トグルを望みの状態にする。 */
export async function setParticipation(page, name, on) {
  await goTab(page, 'roster');
  const toggle = page.locator(`button[role=switch][aria-label="${name}の参加"]`);
  if (((await toggle.getAttribute('aria-checked')) === 'true') !== on) {
    await toggle.click();
  }
  await waitUntil(async () => ((await toggle.getAttribute('aria-checked')) === 'true') === on, { timeout: 10000, description: `${name}の参加が${on ? 'ON' : 'OFF'}になること` });
}

/** 名簿の参加状態（名前→参加か）。 */
export async function readRoster(page) {
  await goTab(page, 'roster');
  return page.evaluate(() =>
    [...document.querySelectorAll('.practice-member-list .practice-member')].map((row) => ({
      name: row.querySelector('.practice-name')?.textContent?.trim() ?? '',
      on: row.querySelector('button[role=switch]')?.getAttribute('aria-checked') === 'true',
    })),
  );
}

/** コート数を入れる（試合タブ）。 */
export async function setCourts(page, count) {
  await goTab(page, 'play');
  await page.fill('#practice-court-count', String(count));
}

/** ラウンドの枚数（試合タブに出ているもの）。 */
export const roundCount = (page) => page.locator('[data-round-number]').count();

/** 「次の試合を組む」を押し、増えたラウンドの番号を返す（コート数 courts を入れてから）。 */
export async function startRound(page, courts) {
  await goTab(page, 'play');
  if (courts !== undefined) {
    await page.fill('#practice-court-count', String(courts));
  }
  const before = await roundCount(page);
  await page.click('#practice-round-start');
  await waitUntil(async () => (await roundCount(page)) === before + 1, { timeout: 15000, description: 'ラウンドが1つ増えること' });
  // 作成直後は保存状態の更新で画面が何度か描き直される。落ち着くまで待ってから次の操作へ進む（通信できない間は待たない）。
  await waitSaved(page, 8000).catch(() => null);
  return Number(await page.locator('section.practice-round.latest').getAttribute('data-round-number'));
}

/** 過去ラウンド（閉じた details）を開く。 */
export async function openRound(page, round) {
  const target = page.locator(`details[data-round-number="${round}"]`);
  if ((await target.count()) > 0 && (await target.getAttribute('open')) === null) {
    await target.locator('summary').click();
  }
}

/** ラウンドの内容（名前・ドラムロールの値・結果表示・休み）。 */
export function roundSnapshot(page, round) {
  return page.evaluate((n) => {
    const root = document.querySelector(`[data-round-number="${n}"]`);
    if (root === null) {
      return null;
    }
    const matches = [...root.querySelectorAll('[data-match-court]')].map((card) => {
      const sides = ['A', 'B'].map((side) => {
        const el = card.querySelector(`.practice-side[data-side="${side}"]`);
        const roll = el?.querySelector('.drum-roll');
        return {
          names: [...(el?.querySelectorAll('.practice-name, .name-button') ?? [])].map((e) => e.textContent.trim()),
          value: roll === null || roll === undefined ? null : Number(roll.getAttribute('aria-valuenow')),
        };
      });
      return {
        court: Number(card.getAttribute('data-match-court')),
        a: sides[0],
        b: sides[1],
        status: card.querySelector('.practice-match-head .badge')?.textContent?.trim() ?? '',
        hasClear: card.querySelector('[data-action="practice-clear-result"]') !== null,
        hasVs: card.querySelector('.practice-vs')?.textContent?.trim() ?? '',
      };
    });
    const rest = [...root.querySelectorAll('.practice-resting .practice-name, .practice-resting .name-button')].map((e) => e.textContent.trim());
    return { matches, rest };
  }, round);
}

/** ドラムロールの位置指定。 */
export const matchCard = (page, round, court) => page.locator(`[data-round-number="${round}"] [data-match-court="${court}"]`);
export const drum = (page, round, court, side) => matchCard(page, round, court).locator(`.drum-roll[data-side="${side}"]`);
export async function drumValue(page, round, court, side) {
  return Number(await drum(page, round, court, side).getAttribute('aria-valuenow'));
}

/** キー操作（↑で+1、↓で-1、PageUp/PageDownで±5）でドラムロールを target にし、確定（400ms後）と保存を待つ。 */
export async function setDrumByKeys(page, round, court, side, target, { save = true } = {}) {
  const roll = drum(page, round, court, side);
  await scrollStable(roll);
  await roll.focus();
  let current = Number(await roll.getAttribute('aria-valuenow'));
  while (current !== target) {
    const diff = target - current;
    const key = Math.abs(diff) >= 5 ? (diff > 0 ? 'PageUp' : 'PageDown') : diff > 0 ? 'ArrowUp' : 'ArrowDown';
    await roll.press(key);
    current = Number(await roll.getAttribute('aria-valuenow'));
  }
  await sleep(700);
  if (save) {
    await waitSaved(page);
  }
}

/** 試合の結果（A側・B側）をキー操作で入れる。値が0のままの側は触らない。 */
export async function enterScore(page, round, court, a, b, options) {
  if (a !== 0) {
    await setDrumByKeys(page, round, court, 'A', a, options);
  }
  if (b !== 0) {
    await setDrumByKeys(page, round, court, 'B', b, options);
  }
}

/** ホイールで動かす（deltaY>0 で +1、<0 で -1。1回の回転で1つ動く）。 */
export async function wheelDrum(page, loc, ticks, direction = 1) {
  await scrollStable(loc);
  const box = await loc.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  for (let i = 0; i < ticks; i += 1) {
    await page.mouse.wheel(0, direction * 100);
  }
  await sleep(700);
}

/**
 * 指（kind='touch'・CDP のタッチ入力）またはマウス（kind='mouse'）のドラッグで、ドラムロールを items 個ぶん動かす。
 * items>0 は上へ（数字が増える）、<0 は下へ（数字が減る）。1回のドラッグは最大3個ぶん。最後に速度を0にして慣性で行き過ぎないようにする。
 * 画面が描き直されてドラッグが途中で切れることがあるため、1回ごとに現在の数字を読み、目標との差を取り直して続ける（最大 |items|+6 回）。
 * @returns 実際に行ったドラッグの回数（目標だけ動かすのに必要な最小回数との差は、呼び出し側の記録に使える）
 */
export async function dragDrum(page, loc, items, kind, cdp) {
  await scrollStable(loc);
  const target = Math.min(30, Math.max(0, Number(await loc.getAttribute('aria-valuenow')) + items));
  let drags = 0;
  for (let guard = 0; guard < Math.abs(items) + 6; guard += 1) {
    const diff = target - Number(await loc.getAttribute('aria-valuenow'));
    if (diff === 0) {
      break;
    }
    const up = diff > 0;
    const step = Math.min(Math.abs(diff), 3);
    await scrollStable(loc);
    const box = await loc.boundingBox();
    const x = box.x + box.width / 2;
    const y0 = box.y + box.height / 2 + (up ? 50 : -50);
    const y1 = y0 + (up ? -1 : 1) * step * ITEM_HEIGHT;
    const path = [];
    for (let i = 1; i <= 6; i += 1) {
      path.push(y0 + ((y1 - y0) * i) / 6 - (i === 6 ? (up ? -1 : 1) : 0));
    }
    if (kind === 'touch') {
      const send = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
      await send('touchStart', y0);
      for (const y of path) {
        await send('touchMove', y);
        await sleep(15);
      }
      await sleep(120);
      await send('touchMove', y1);
      await sleep(30);
      await send('touchEnd', y1);
    } else {
      await page.mouse.move(x, y0);
      await page.mouse.down();
      for (const y of path) {
        await page.mouse.move(x, y);
        await sleep(15);
      }
      await sleep(120);
      await page.mouse.move(x, y1);
      await sleep(30);
      await page.mouse.up();
    }
    drags += 1;
    await sleep(150);
  }
  await sleep(700);
  return drags;
}
/** 数字（ドラムロールの選択位置）が窓の真ん中の帯に重なっているか。 */
export async function selectedIsCentered(loc) {
  return loc.evaluate((root) => {
    const selected = root.querySelector('.drum-roll__item.selected');
    const marker = root.querySelector('.drum-roll__marker');
    if (selected === null || marker === null) {
      return false;
    }
    const s = selected.getBoundingClientRect();
    const m = marker.getBoundingClientRect();
    return Math.abs(s.top + s.height / 2 - (m.top + m.height / 2)) <= 3;
  });
}

const parseDiff = (text) => Number(text.replace('−', '-').replace('+', ''));

/** 成績の表（運営・閲覧共通の列）を読む。表が無ければ空配列。 */
export function readStandingsTable(page) {
  return page.evaluate(() =>
    [...document.querySelectorAll('table.practice-standings tbody tr')].map((tr) => {
      const cells = [...tr.children].map((c) => c.textContent.trim());
      return { name: cells[1], wins: Number(cells[2]), losses: Number(cells[3]), draws: Number(cells[4]), pf: Number(cells[5]), pa: Number(cells[6]), diffText: cells[7] };
    }),
  ).then((rows) => rows.map((row) => ({ ...row, diff: parseDiff(row.diffText) })));
}

/** 運営の成績タブを開き直して（サーバー集計を取り直し）成績の表を読む。 */
export async function readAdminStandings(page) {
  await goTab(page, 'standings');
  await sleep(1200);
  return readStandingsTable(page);
}

/** 運営の成績が条件を満たすまで待ち、満たした表を返す（30秒ごとの自動更新に合わせ、開き直しながら待つ）。 */
export async function waitAdminStandings(page, predicate, { timeout = 45000, description = '成績の反映' } = {}) {
  let rows = [];
  await waitUntil(
    async () => {
      await page.click('#practice-tab-standings');
      await sleep(1200);
      rows = await readStandingsTable(page);
      return predicate(rows);
    },
    { timeout, interval: 800, description },
  );
  return rows;
}

export const rowOf = (rows, name) => rows.find((row) => row.name === name);
export const isZeroRow = (row) => row === undefined || (row.wins === 0 && row.losses === 0 && row.draws === 0 && row.pf === 0 && row.pa === 0);

/** 結果入りの試合の一覧（{a:[名前2人], b:[...], sa, sb}）から、人ごとの期待成績を計算する。 */
export function expectedStandings(matches) {
  const table = new Map();
  const touch = (name) => {
    if (!table.has(name)) {
      table.set(name, { wins: 0, losses: 0, draws: 0, pf: 0, pa: 0 });
    }
    return table.get(name);
  };
  for (const match of matches) {
    const sides = [
      { names: match.a, own: match.sa, other: match.sb },
      { names: match.b, own: match.sb, other: match.sa },
    ];
    for (const side of sides) {
      for (const name of side.names) {
        const row = touch(name);
        row.pf += side.own;
        row.pa += side.other;
        if (side.own === side.other) {
          row.draws += 1;
        } else if (side.own > side.other) {
          row.wins += 1;
        } else {
          row.losses += 1;
        }
      }
    }
  }
  return table;
}

/** 表の行が期待成績と一致するか。 */
export function sameStanding(row, expected) {
  return (
    row !== undefined &&
    row.wins === expected.wins &&
    row.losses === expected.losses &&
    row.draws === expected.draws &&
    row.pf === expected.pf &&
    row.pa === expected.pa &&
    row.diff === expected.pf - expected.pa
  );
}

/** 閲覧ページ（練習）を開く。 */
export async function openViewerPractice(page, url) {
  await page.goto(url);
  await page.waitForSelector('main.practice-main', { timeout: 30000 });
}

/** 閲覧ページの「今日の試合」（ラウンド見出し・コートごとの結果・休み）。 */
export function readViewerToday(page) {
  return page.evaluate(() => ({
    title: document.querySelector('.practice-round-title')?.textContent?.trim() ?? null,
    empty: document.querySelector('.practice-empty')?.textContent?.trim() ?? null,
    rows: [...document.querySelectorAll('table.practice-round-table tbody tr')].map((tr) => ({
      court: Number(tr.getAttribute('data-court')),
      score: tr.querySelector('.practice-score')?.textContent?.trim() ?? '',
      names: [...tr.querySelectorAll('.practice-names span')].map((e) => e.textContent.trim()),
    })),
    text: document.querySelector('main.practice-main')?.innerText ?? '',
  }));
}

/** 閲覧ページを「通算成績」に切り替えて表を読む。 */
export async function readViewerTotal(page) {
  await page.click('#practice-show-total');
  await page.waitForSelector('.practice-total', { timeout: 10000 });
  await sleep(500);
  return readStandingsTable(page);
}

/** 閲覧ページの内容が条件を満たすまで、15秒ごとの自動更新に合わせて待つ（読み込み直しはしない）。 */
export async function waitViewer(page, read, predicate, { timeout = 45000, description = '閲覧ページの反映' } = {}) {
  let value;
  await waitUntil(
    async () => {
      value = await read(page);
      return predicate(value);
    },
    { timeout, interval: 1000, description },
  );
  return value;
}

/** DB へ1回問い合わせる（準備と補助確認のみ。判定の主は画面表示）。 */
export async function dbQuery(sql, params = []) {
  const client = await connect();
  try {
    return (await client.query(sql, params)).rows;
  } finally {
    await client.end();
  }
}

export async function dbMatchCount(teamId) {
  const rows = await dbQuery('select count(*)::int as n from public.practice_matches where team_id = $1', [teamId]);
  return rows[0].n;
}

export async function dbMatches(teamId) {
  return dbQuery(
    'select play_date::text as play_date, round_no, court_no, p1a, p1b, p2a, p2b, score1, score2 from public.practice_matches where team_id = $1 order by play_date, round_no, court_no',
    [teamId],
  );
}

/**
 * チームの練習記録（ラウンド・試合）の play_date を days 日前へずらす（複数日の記録を作る準備。画面・製品の経路は通らない）。
 * ラウンドと試合は外部キーで結ばれているため、両方の UPDATE を1文（CTE）で行い、文の終わりで整合を取る。
 */
export async function dbShiftPlayDatesBack(teamId, days = 1) {
  const rows = await dbQuery(
    `with r as (update public.practice_rounds set play_date = play_date - $2::int where team_id = $1 returning 1),
          m as (update public.practice_matches set play_date = play_date - $2::int where team_id = $1 returning 1)
     select (select count(*)::int from r) as rounds, (select count(*)::int from m) as matches`,
    [teamId, days],
  );
  return rows[0];
}

/** 日本時間の今日（YYYY-MM-DD）。製品がサーバーで「今日」を求める基準と同じ。 */
export function jstToday() {
  return new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/**
 * 試験データ投入メモ（practice-bulk-seed-memo.md 4章）の SQL を、試験専用チーム teamId に対して流す。
 * count は対象チームの試合数（9999 か 10000）。別チームへ3件入れる場合は seedSmallTeam を使う。
 */
export async function seedBulkMatches(teamId, count) {
  if (!/^[a-z0-9-]+$/.test(teamId)) {
    throw new Error('チームIDの形式が不正です');
  }
  const client = await connect();
  try {
    await client.query('begin');
    await client.query(
      `insert into public.practice_rounds (team_id, play_date, round_no, court_count, rest_names)
       select $1::text, date '2026-01-01' + d, r, 10, array[]::text[]
         from generate_series(0, 9) as d, generate_series(1, 100) as r`,
      [teamId],
    );
    await client.query(
      `insert into public.practice_matches (team_id, id, play_date, round_no, court_no, p1a, p1b, p2a, p2b, score1, score2)
       select $1::text, gen_random_uuid(),
              date '2026-01-01' + (n / 1000), ((n % 1000) / 10) + 1, (n % 10) + 1,
              case when n = 0 then '最古A' when n % 2 = 0 then '山田' else '鈴木' end,
              case when n = 0 then '最古B' when n % 2 = 0 then '佐藤' else '高橋' end,
              case when n = 0 then '最古C' when n % 2 = 0 then '田中' else '渡辺' end,
              case when n = 0 then '最古D' when n % 2 = 0 then '伊藤' else '中村' end,
              case when n = 0 then 21 else 11 end,
              case when n = 0 then 15 else 9 end
         from generate_series(0, $2::int - 1) as n`,
      [teamId, count],
    );
    await client.query('update public.app_state set practice_revision = practice_revision + 1, updated_at = now() where team_id = $1', [teamId]);
    await client.query('commit');
  } catch (error) {
    await client.query('rollback').catch(() => null);
    throw error;
  } finally {
    await client.end();
  }
}

/** メモ 4.3 と同じ別チームの3件（2026-01-01 のラウンド1、コート1〜3、11対5）を入れる。 */
export async function seedSmallTeam(teamId) {
  if (!/^[a-z0-9-]+$/.test(teamId)) {
    throw new Error('チームIDの形式が不正です');
  }
  const client = await connect();
  try {
    await client.query('begin');
    await client.query(
      `insert into public.practice_rounds (team_id, play_date, round_no, court_count, rest_names)
       values ($1::text, date '2026-01-01', 1, 3, array[]::text[])`,
      [teamId],
    );
    await client.query(
      `insert into public.practice_matches (team_id, id, play_date, round_no, court_no, p1a, p1b, p2a, p2b, score1, score2)
       select $1::text, gen_random_uuid(), date '2026-01-01', 1, c,
              '別甲' || c, '別乙' || c, '別丙' || c, '別丁' || c, 11, 5
         from generate_series(1, 3) as c`,
      [teamId],
    );
    await client.query('update public.app_state set practice_revision = practice_revision + 1, updated_at = now() where team_id = $1', [teamId]);
    await client.query('commit');
  } catch (error) {
    await client.query('rollback').catch(() => null);
    throw error;
  } finally {
    await client.end();
  }
}
