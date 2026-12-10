// 練習の「試合」画面・公開ページ・回帰確認で使う追加の部品（admin-ui.mjs の関数は変えず、ここに足す）。
// 名前2回タップの入れ替え・ラウンドの記録の DB 補助確認・公開ページの練習の表・色の測定・CLI 結果の使い回しを持つ。PIN は扱わない。
import { runCli } from './db.mjs';
import { newDevice, sleep, waitUntil } from './harness.mjs';
import { connect, createFreshTeam } from './seed.mjs';
import { loginAndSettle, openAdmin, openBottom, seedRoster, selectedMode, startRound, switchMode, waitSaved } from './admin-ui.mjs';

/** 試験書の名簿（10人）。 */
export const TEN = ['山口', '田中', '佐藤', '鈴木', '高橋', '伊藤', '渡辺', '中村', '小林', '加藤'];
/** 10人全員が参加。性別は交互（男・女）。 */
export const TEN_MEMBERS = TEN.map((name, index) => [name, index % 2 === 0 ? '男' : '女', true]);

/* ================= 運営ページの準備 ================= */

/**
 * 専用チームを作り、新しい端末でログインして「練習」の指定の画面を開く。members を渡すと名簿に入れて参加を揃える。
 * @param env `{ seed, browser, contexts }`
 */
export async function openPractice(env, label, { kind = 'phone', members = TEN_MEMBERS, screen = '試合' } = {}) {
  const team = await createFreshTeam(env.seed.devPin, label);
  const ctx = await newDevice(env.browser, kind);
  env.contexts.push(ctx);
  const page = await ctx.newPage();
  await openAdmin(page);
  await loginAndSettle(page, team.teamId, team.operatorPin);
  if ((await selectedMode(page)) !== 'practice') {
    await switchMode(page, 'practice');
  }
  if (members.length > 0) {
    await seedRoster(page, members);
    await waitSaved(page);
  }
  await openBottom(page, screen);
  return { team, ctx, page };
}
/** 「試合」を開いて、「次の試合を組む」を count 回押す（コート数は既定のまま）。保存の完了まで待つ。 */
export async function makeRounds(page, count) {
  await openBottom(page, '試合');
  for (let i = 0; i < count; i += 1) {
    await startRound(page);
  }
  await waitSaved(page);
}
/** コート数の入力欄に文字を入れる。 */
export async function setCourtCount(page, text) {
  await page.fill('#practice-court-count', text);
}
/** 「次の試合を組む」の失敗の理由（なければ null）。 */
export async function roundErrorText(page) {
  const loc = page.locator('#practice-round-error');
  return (await loc.count()) === 0 ? null : ((await loc.textContent())?.trim() ?? null);
}

/* ================= 練習の「試合」画面の観察 ================= */

/**
 * 最新ラウンドの名前ボタンすべて（上から）。mark は選択中に付く「✓」（::before の content）。lines は文字が折り返した行数、clipped は枠からはみ出しているか。
 */
export async function latestNameButtons(page) {
  return page.evaluate(() =>
    [...document.querySelectorAll('.practice-round.latest button[data-action=practice-swap-pick]')].map((el) => {
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      const before = getComputedStyle(el, '::before').content;
      const range = document.createRange();
      range.selectNodeContents(el);
      const tops = new Set([...range.getClientRects()].map((x) => Math.round(x.top)));
      return {
        name: el.textContent.trim(),
        pressed: el.getAttribute('aria-pressed') === 'true',
        mark: before === 'none' || before === 'normal' ? '' : before.replace(/^["']|["']$/g, ''),
        borderWidth: parseFloat(s.borderTopWidth),
        borderColor: s.borderTopColor,
        background: s.backgroundColor,
        color: s.color,
        width: r.width,
        height: r.height,
        left: r.left,
        right: r.right,
        top: r.top,
        lines: tops.size,
        clipped: el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1,
      };
    }),
  );
}
/** 過去のラウンド（details.practice-round.past）の状態: 番号・開いているか・名前の文字・名前ボタンの数。 */
export async function pastRounds(page) {
  return page.evaluate(() =>
    [...document.querySelectorAll('details.practice-round.past')].map((el) => ({
      round: Number(el.dataset.roundNumber),
      open: el.open,
      names: [...el.querySelectorAll('.practice-name')].map((n) => n.textContent.trim()),
      buttons: el.querySelectorAll('button').length,
      text: el.innerText.replace(/\s+/g, ' '),
    })),
  );
}
/** 過去のラウンドの見出し（summary）を押して開く。 */
export async function openPastRound(page, round) {
  await page.locator(`details.practice-round.past[data-round-number="${round}"] > summary`).click();
  await sleep(300);
}
/** 「試合」の画面（#practice-panel）の中のボタンの文字（名前ボタン以外）。 */
export async function playButtonTexts(page) {
  return page.evaluate(() =>
    [...document.querySelectorAll('#practice-panel button')]
      .filter((el) => el.getAttribute('data-action') !== 'practice-swap-pick')
      .map((el) => el.textContent.trim()),
  );
}
/** 画面（本文）にある、結果を入れる部品・結果の文字。court-count 以外の数値入力、ドラムロール、結果を表す文字を数える。 */
export async function resultUiScan(page) {
  return page.evaluate(() => {
    const panel = document.querySelector('#practice-panel') ?? document.body;
    const modal = document.querySelector('#practice-modal[open]');
    const scopes = modal === null ? [panel] : [panel, modal];
    const words = ['結果あり', '結果なし', '勝敗', '点数', '得点', '失点'];
    const text = scopes.map((s) => s.innerText).join('\n');
    return {
      drums: scopes.reduce((n, s) => n + s.querySelectorAll('.drum-roll, [role=spinbutton], [role=slider]').length, 0),
      numberInputs: scopes.reduce((n, s) => n + [...s.querySelectorAll('input[type=number]')].filter((i) => i.id !== 'practice-court-count').length, 0),
      words: words.filter((w) => text.includes(w)),
    };
  });
}
/** 下部タブバーの詳細（位置・各項目の矩形・省略・色・当たり判定）。なければ null。 */
export async function tabbarMetrics(page) {
  return page.evaluate(() => {
    const bar = document.querySelector('nav.tabbar');
    if (bar === null) {
      return null;
    }
    const rect = (el) => {
      const r = el.getBoundingClientRect();
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height };
    };
    const cs = getComputedStyle(bar);
    const tabs = [...bar.querySelectorAll('[role=tab]')].map((el) => {
      const s = getComputedStyle(el);
      const icon = el.querySelector('b');
      const r = el.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return {
        text: el.lastChild?.textContent ?? '',
        icon: icon?.textContent ?? '',
        selected: el.getAttribute('aria-selected') === 'true',
        ...rect(el),
        scrollWidth: el.scrollWidth,
        clientWidth: el.clientWidth,
        textOverflow: s.textOverflow,
        background: s.backgroundColor,
        color: s.color,
        fontWeight: s.fontWeight,
        display: s.display,
        flexDirection: s.flexDirection,
        iconDisplay: icon === null ? null : getComputedStyle(icon).display,
        centerHitsSelf: hit?.closest('[role=tab]') === el,
      };
    });
    return { position: cs.position, role: bar.getAttribute('role'), label: bar.getAttribute('aria-label'), vw: window.innerWidth, vh: window.innerHeight, ...rect(bar), tabs };
  });
}
/** セレクタの最初の要素の矩形（なければ null）。 */
export async function rectOfSelector(page, selector) {
  return page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (el === null) {
      return null;
    }
    const r = el.getBoundingClientRect();
    return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height, text: el.textContent.trim().slice(0, 40) };
  }, selector);
}
/** セレクタに一致する最後の要素の矩形（なければ null）。 */
export async function rectOfLast(page, selector) {
  return page.evaluate((sel) => {
    const list = [...document.querySelectorAll(sel)];
    const el = list[list.length - 1];
    if (el === undefined) {
      return null;
    }
    const r = el.getBoundingClientRect();
    return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height, text: el.textContent.trim().slice(0, 40) };
  }, selector);
}
/** 色覚の表示の切り替え（白黒表示。achromatopsia）。on が偽なら元に戻す。 */
export async function setGrayscale(page, on) {
  const client = await page.context().newCDPSession(page);
  await client.send('Emulation.setEmulatedVisionDeficiency', { type: on ? 'achromatopsia' : 'none' });
}
/** 名前の並びの比較用の文字（最新ラウンドの組み合わせの要約）。 */
export function describeSnapshot(snapshot) {
  const courts = snapshot.courts.map((c) => `コート${c.court}[${c.left.join('・')} vs ${c.right.join('・')}]`).join(' ');
  return `${courts} 休み[${snapshot.resting.join('、')}]`;
}

/* ================= DB の補助確認（練習の記録） ================= */

/** チームの練習の試合の記録（ラウンド・コート順）。 */
export async function practiceMatchRows(teamId) {
  const client = await connect();
  try {
    const result = await client.query(
      'select round_no, court_no, p1a, p1b, p2a, p2b, score1, score2 from public.practice_matches where team_id = $1 order by play_date, round_no, court_no',
      [teamId],
    );
    return result.rows;
  } finally {
    await client.end();
  }
}
/** 以前の版で結果を入れた記録を再現する: チームの練習の試合すべてに点数を直接入れる（運営ページからは作れない）。入れた件数を返す。 */
export async function injectPracticeScores(teamId, roundNo = null) {
  const pairs = [[11, 9], [7, 11], [11, 5], [9, 11]];
  const rows = await practiceMatchRows(teamId);
  const client = await connect();
  try {
    let count = 0;
    for (const row of rows.filter((r) => roundNo === null || r.round_no === roundNo)) {
      const [a, b] = pairs[(row.round_no + row.court_no) % pairs.length];
      await client.query('update public.practice_matches set score1 = $1, score2 = $2 where team_id = $3 and round_no = $4 and court_no = $5', [a, b, teamId, row.round_no, row.court_no]);
      count += 1;
    }
    return count;
  } finally {
    await client.end();
  }
}
/** DB の試合の4人（名前）を並べた文字。 */
export const rowPlayers = (row) => [row.p1a, row.p1b, row.p2a, row.p2b];

/* ================= 公開ページ（練習）の観察 ================= */

/** 公開ページの練習の本文の観察。練習の本文がなければ null。 */
export async function viewerPractice(page) {
  return page.evaluate(() => {
    const main = document.querySelector('main.practice-main');
    if (main === null) {
      return null;
    }
    const text = (el) => (el === null ? null : el.textContent.trim());
    const table = main.querySelector('table.practice-round-table');
    return {
      title: text(main.querySelector('.practice-round-title')),
      heads: table === null ? [] : [...table.querySelectorAll('thead th')].map((th) => th.textContent.trim()),
      rows: table === null ? [] : [...table.querySelectorAll('tbody tr')].map((tr) => ({
        court: tr.querySelector('th')?.textContent.trim() ?? '',
        cells: [...tr.querySelectorAll('td')].map((td) => td.textContent.trim()),
        mine: [...tr.querySelectorAll('[data-self=true]')].map((e) => e.textContent.trim()),
      })),
      rest: text(main.querySelector('.practice-rest')),
      selfLines: [...main.querySelectorAll('.practice-self p')].map((p) => p.textContent.trim()),
      button: text(main.querySelector('#open-picker')),
      empty: text(main.querySelector('.practice-empty')),
      mainText: main.innerText.replace(/\s+/g, ' '),
      toggles: main.querySelectorAll('.practice-toggles, #practice-show-total, #practice-show-today, [aria-current]').length,
      totals: main.querySelectorAll('.practice-total, .practice-total-note').length,
      tableCount: main.querySelectorAll('table').length,
    };
  });
}
/** 公開ページの表を、コートごとの { court, left, right }（名前は「・」でつないだ文字）にする。 */
export function viewerCourts(view) {
  return view.rows.map((row) => ({ court: Number(/(\d+)/.exec(row.court)?.[1] ?? 0), left: row.cells[0] ?? '', right: row.cells[1] ?? '' }));
}
/** 運営の最新ラウンドの要約（latestRoundSnapshot）を、公開ページと同じ形（名前を「・」でつないだ文字）にする。 */
export function adminCourts(snapshot) {
  return snapshot.courts.map((c) => ({ court: c.court, left: c.left.join('・'), right: c.right.join('・') }));
}
/** 公開ページの休みの人（「休み: a、b」）を名前の配列にする。いなければ []。 */
export function viewerRestNames(view) {
  return view.rest === null ? [] : view.rest.replace(/^休み:\s*/, '').split('、').filter((n) => n !== '');
}
/**
 * 公開ページの練習の本文が条件を満たすまで待つ（1秒ごと）。満たした秒数を返す。時間切れは例外（説明つき）。
 * @param predicate 観察（viewerPractice の値）を受けて真偽を返す
 */
export async function waitViewerPractice(page, predicate, { timeout = 45000, description = '公開ページの表示' } = {}) {
  const started = Date.now();
  await waitUntil(async () => {
    const view = await viewerPractice(page);
    return view !== null && predicate(view);
  }, { timeout, interval: 1000, description });
  return Math.round((Date.now() - started) / 1000);
}

/* ================= 色の測定（ブラウザ内で計算） ================= */

/**
 * 画面の見えている文字と操作部品の色を測る。文字は背景とのコントラスト比（通常 4.5:1、大きい文字 3:1）、
 * 枠のある・塗りのある操作部品は枠か塗りが背景と 3:1 以上かを見る。無効（disabled）の部品と視覚的に隠した文字は除く。
 */
export async function contrastAudit(page) {
  return page.evaluate(() => {
    const parse = (c) => {
      const m = /rgba?\(([^)]+)\)/.exec(c);
      if (m === null) {
        return [0, 0, 0, 1];
      }
      const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
      return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1];
    };
    const lum = (c) => {
      const f = (v) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
    };
    const ratio = (a, b) => {
      const x = lum(a);
      const y = lum(b);
      return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
    };
    const bgOf = (el) => {
      for (let cur = el; cur !== null; cur = cur.parentElement) {
        const c = parse(getComputedStyle(cur).backgroundColor);
        if (c[3] >= 0.95) {
          return c;
        }
      }
      return [255, 255, 255, 1];
    };
    const visible = (el) => {
      const s = getComputedStyle(el);
      return el.getClientRects().length > 0 && s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0.5;
    };
    const describe = (el) => `${el.tagName.toLowerCase()}${el.id === '' ? '' : `#${el.id}`}${typeof el.className === 'string' && el.className !== '' ? `.${el.className.split(' ').join('.')}` : ''}「${(el.textContent ?? '').trim().slice(0, 14)}」`;
    const textFails = [];
    let textCount = 0;
    let minText = 99;
    for (const el of document.body.querySelectorAll('*')) {
      if (!visible(el) || el.closest('.visually-hidden, :disabled, [aria-disabled=true], script, style, canvas, svg')) {
        continue;
      }
      const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim() !== '');
      if (!hasText) {
        continue;
      }
      const s = getComputedStyle(el);
      const fg = parse(s.color);
      const bg = bgOf(el);
      const size = parseFloat(s.fontSize);
      const large = size >= 24 || (size >= 18.66 && Number(s.fontWeight) >= 700);
      const value = ratio(fg, bg);
      textCount += 1;
      minText = Math.min(minText, value);
      if (value < (large ? 3 : 4.5)) {
        textFails.push(`${describe(el)} ${value.toFixed(2)}`);
      }
    }
    const controlFails = [];
    let controlCount = 0;
    for (const el of document.body.querySelectorAll('button, input:not([type=hidden]), select, textarea, summary')) {
      if (!visible(el) || el.closest('.visually-hidden, :disabled, [aria-disabled=true]')) {
        continue;
      }
      const s = getComputedStyle(el);
      const parentBg = el.parentElement === null ? [255, 255, 255, 1] : bgOf(el.parentElement);
      const border = parse(s.borderTopColor);
      const hasBorder = parseFloat(s.borderTopWidth) > 0 && s.borderTopStyle !== 'none' && border[3] > 0.1;
      const own = parse(s.backgroundColor);
      const hasFill = own[3] >= 0.95 && ratio(own, parentBg) > 1.05;
      if (!hasBorder && !hasFill) {
        continue;
      }
      controlCount += 1;
      const best = Math.max(hasBorder ? ratio(border, parentBg) : 0, hasFill ? ratio(own, parentBg) : 0);
      if (best < 3) {
        controlFails.push(`${describe(el)} ${best.toFixed(2)}`);
      }
    }
    const bodyBg = parse(getComputedStyle(document.body).backgroundColor);
    const htmlBg = parse(getComputedStyle(document.documentElement).backgroundColor);
    return {
      bodyBackground: bodyBg,
      htmlBackground: htmlBg,
      bodyLuminance: lum(bodyBg[3] >= 0.95 ? bodyBg : htmlBg[3] >= 0.95 ? htmlBg : [255, 255, 255]),
      textCount,
      minText,
      textFails: textFails.slice(0, 8),
      controlCount,
      controlFails: controlFails.slice(0, 8),
    };
  });
}

/* ================= CLI の結果の使い回し ================= */

const cliCache = new Map();
/**
 * コマンドを実行して終了コード 0 を合格とする。同じ key の実行結果は使い回す（全体の試験を1本の中で何度も走らせないため）。
 * expectFiles に試験ファイル名を渡すと、出力にその名前が現れたかを確認内容に残す（合否には使わない）。
 */
export async function cachedCliPass(it, key, label, command, args, options = {}, expectFiles = []) {
  let run = cliCache.get(key);
  const reused = run !== undefined;
  if (!reused) {
    run = await runCli(command, args, options);
    cliCache.set(key, run);
  }
  it.observe(`手段: CLI実行。${label}: 終了コード ${run.code}${run.timedOut ? '（時間切れ）' : ''}${reused ? '（同じ実行結果を使用）' : ''}。末尾: ${run.tail.slice(-4).join(' | ')}`);
  if (expectFiles.length > 0) {
    const seen = expectFiles.filter((name) => run.all.includes(name));
    it.observe(`出力に現れた試験ファイル名: ${seen.join(', ') || '（なし）'}（期待: ${expectFiles.join(', ')}）`);
  }
  it.check(run.code === 0, `${label} が成功した`);
  return run;
}
/** git の読み取り専用コマンドを実行する。 */
export const gitRead = (args) => runCli('git', args);
/** 比較元ブランチ（main か origin/main）。取得できなければ null。 */
export async function findBaseRef() {
  for (const ref of ['main', 'origin/main']) {
    const check = await runCli('git', ['rev-parse', '--verify', '--quiet', ref]);
    if (check.code === 0) {
      return ref;
    }
  }
  return null;
}
