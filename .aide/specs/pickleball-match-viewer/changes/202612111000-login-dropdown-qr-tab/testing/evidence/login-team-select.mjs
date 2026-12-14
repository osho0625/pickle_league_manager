// 試験書 test-login-team-select-test-plan.md（LTS-01〜LTS-10）の自動実行。
// 実行: run-all.mjs から（環境変数 EV_* を子プロセスへ渡す）。結果は results/LTS-xx.json、スクリーンショットは shots/LTS-xx-*.png。
// PIN は記録しない（harness の伏せ字）。1項目で例外が出ても次の項目へ進む。
import {
  adminUrl, launchBrowser, newDevice, oldAdminUrl, record, redact, saveShot, sleep, waitUntil,
} from './lib/harness.mjs';
import {
  contrastRatio, hasHorizontalScroll, isAdminScreen, isLoginScreen, loginLegacy, loginMessage, loginWithSelect, logout,
  openBottom, openAdmin, reloadAdmin, rosterNames, selectedMode, settle, switchMode, addMember, mainText, matchStepNext, openViewer, viewerState,
} from './lib/admin-ui.mjs';
import {
  addPracticeRoster, connect, countAdminTokens, countPracticeMembers, createFreshTeam, createTeam, randomPin, randomTeamId,
  readFixturesFromEnv, readSeedFromEnv, teamLoginCode,
} from './lib/seed.mjs';
import { seedMatchEvent, setMode } from './lib/db.mjs';

const seed = readSeedFromEnv();
const fx = readFixturesFromEnv();
const { devPin } = seed;
const FX = fx.teams;
const PIN = fx.pin;
const LIST_RPC = '**/rest/v1/rpc/list_team_choices*';
const PLACEHOLDER = 'チームを選んでください';
const MSG_LOADING = 'チームの一覧を読み込んでいます…';
const MSG_FAILED = 'チームの一覧を読み込めませんでした';
const MSG_EMPTY = '選べるチームがありません';
const MSG_REJECTED = 'チームIDまたはPINが正しくありません';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };

class Untested extends Error {}

/* ---------------- 項目の実行枠 ---------------- */
async function run(id, browser, fn) {
  const obs = [];
  const files = [];
  const pages = [];
  const contexts = [];
  let failed = false;
  const it = {
    note: (t) => obs.push(String(t)),
    check(cond, text) {
      obs.push(`${cond ? '確認' : '不一致'}: ${text}`);
      if (!cond) failed = true;
    },
    untested(reason) {
      throw new Untested(reason);
    },
    async shot(page, label) {
      try {
        files.push(await saveShot(page, `${id}-${label}`));
      } catch (e) {
        obs.push(`スクリーンショット失敗(${label}): ${String(e.message).split('\n')[0]}`);
      }
    },
    async page(kind = 'pc') {
      const ctx = await newDevice(browser, kind);
      contexts.push(ctx);
      const page = await ctx.newPage();
      page.setDefaultTimeout(20000);
      pages.push(page);
      return page;
    },
  };
  try {
    await fn(it);
    record(id, failed ? 'NG' : 'OK', obs, files);
  } catch (e) {
    if (e instanceof Untested) {
      record(id, 'UNTESTED', [e.message, ...obs], files);
    } else {
      for (const [i, p] of pages.entries()) {
        await it.shot(p, `error-${i + 1}`);
      }
      record(id, 'NG', [`例外: ${String(e?.message ?? e).split('\n')[0]}`, ...obs], files);
    }
  } finally {
    for (const c of contexts) await c.close().catch(() => {});
  }
}

/* ---------------- 共通の補助 ---------------- */
const select = (page) => page.locator('#team-select');
async function openLogin(page) {
  await page.goto(adminUrl());
  await page.waitForSelector('#login-submit', { timeout: 20000 });
}
async function waitLoaded(page) {
  await waitUntil(async () => (await select(page).isEnabled()) && (await select(page).locator('option').count()) > 1, {
    timeout: 20000, description: 'チーム一覧の読み込み完了',
  });
}
const readOptions = (page) => select(page).locator('option').evaluateAll((os) => os.map((o) => ({ value: o.value, text: o.textContent ?? '' })));
/** QRタブの URL 欄(#public-url)を読み、?team= の値を返す（qr-tab.mjs と同じ読み方）。 */
async function qrTeam(page) {
  await page.waitForSelector('#public-url', { timeout: 15000 });
  const url = await page.locator('#public-url').inputValue();
  return new URL(url).searchParams.get('team');
}
const submitEnabled = (page) => page.locator('#login-submit').isEnabled();

async function sql(text, params = []) {
  const c = await connect();
  try {
    return (await c.query(text, params)).rows;
  } finally {
    await c.end();
  }
}
async function devList() {
  const r = (await sql('select public.dev_list_teams($1) as r', [devPin]))[0].r;
  if (r?.ok !== true) throw new Error('dev_list_teams が失敗しました');
  return r.teams;
}
async function devRpc(name, args) {
  const marks = args.map((_, i) => `$${i + 1}`).join(', ');
  const r = (await sql(`select public.${name}(${marks}) as r`, args))[0].r;
  if (r?.ok !== true) throw new Error(`${name} が失敗しました(code=${r?.code ?? 'unknown'})`);
}

/** 一覧状態の案内と読み上げの関連づけを調べる。 */
async function a11y(page) {
  const st = page.locator('#team-choice-status');
  const out = { exists: (await st.count()) > 0 };
  if (out.exists) {
    out.role = await st.getAttribute('role');
    out.text = ((await st.textContent()) ?? '').trim();
    out.snap = await st.ariaSnapshot().catch((e) => `ariaSnapshot不可: ${String(e.message).split('\n')[0]}`);
    out.byRole = out.role ? await page.getByRole(out.role).filter({ hasText: out.text }).count() : 0;
  }
  out.describedby = await select(page).getAttribute('aria-describedby');
  out.describedText = out.describedby ? (((await page.locator(`#${out.describedby}`).textContent().catch(() => null)) ?? '').trim()) : null;
  out.disabled = await select(page).isDisabled();
  out.submit = await submitEnabled(page);
  return out;
}
function expectState(it, label, a, { role, text }) {
  it.check(a.exists && a.text === text, `${label}: 案内の文言が「${text}」（実際: ${a.text ?? '案内なし'}）`);
  it.check(a.role === role, `${label}: 案内が role=${role}（実際: ${a.role}）`);
  it.check(a.byRole >= 1, `${label}: getByRole('${role}') で案内が見つかる（${a.byRole}件）`);
  it.check(a.describedby === 'team-choice-status', `${label}: #team-select の aria-describedby=team-choice-status（実際: ${a.describedby}）`);
  it.check(a.describedText === text, `${label}: aria-describedby の指す要素の文言が案内と同じ`);
  it.check(a.disabled, `${label}: 選択欄が選べない(disabled)`);
  it.check(!a.submit, `${label}: ログインボタンが押せない`);
  it.note(`${label}: ariaSnapshot = ${String(a.snap).replace(/\s+/g, ' ')}`);
}
const fulfillJson = (body, status = 200) => (route) =>
  route.fulfill({ status, contentType: 'application/json', headers: CORS, body: typeof body === 'string' ? body : JSON.stringify(body) });

/** 色・サイズの計測（要素の実効の背景色は祖先をたどって求める）。 */
function measure(page, sel) {
  return page.locator(sel).first().evaluate((el) => {
    const eff = (node) => {
      for (let n = node; n; n = n.parentElement) {
        const c = getComputedStyle(n).backgroundColor;
        const m = c.match(/[\d.]+/g);
        if (m && (m.length < 4 || Number(m[3]) > 0)) return c;
      }
      return 'rgb(255, 255, 255)';
    };
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return {
      h: r.height, left: r.left, right: r.right, vw: document.documentElement.clientWidth, color: cs.color, bg: eff(el),
      parentBg: eff(el.parentElement ?? el), border: cs.borderTopColor, borderW: parseFloat(cs.borderTopWidth),
    };
  });
}

async function main() {
  const browser = await launchBrowser();

  /* ===== LTS-01 ===== */
  await run('LTS-01', browser, async (it) => {
    const page = await it.page('pc');
    await openLogin(page);
    await waitLoaded(page);
    const n = await page.getByLabel('チーム', { exact: true }).count();
    it.check(n === 1, `getByLabel('チーム') の選択欄が1つ（${n}個）`);
    const combo = await page.getByRole('combobox', { name: 'チーム' }).count();
    it.check(combo === 1, `getByRole('combobox', {name:'チーム'}) が1つ（${combo}個）`);
    const textInputs = await page.locator('input[type=text], input:not([type]), #team-id-input').count();
    it.check(textInputs === 0, `チームIDを打つテキスト入力欄がない（${textInputs}個。PIN欄は password）`);
    const opts = await readOptions(page);
    it.check(opts[0]?.text === PLACEHOLDER && opts[0].value === '', `先頭が案内行「${PLACEHOLDER}」`);
    const rest = opts.slice(1);
    it.check(rest.every((o) => !/^[a-z0-9-]+$/.test(o.text.trim())), '選択肢の文字に英小文字・数字・ハイフンだけのチームIDが出ない');
    for (const k of ['dupA', 'dupB', 'long20', 'sameTime1', 'sameTime2', 'noEvent']) {
      it.check(rest.some((o) => o.value === FX[k].teamId && o.text.trim() === FX[k].displayName), `${k} の表示名「${FX[k].displayName}」が選択肢にある`);
    }
    const dev = await devList();
    const devIds = dev.map((t) => t.id);
    it.check(JSON.stringify(rest.map((o) => o.value)) === JSON.stringify(devIds), `並びが開発者ページの一覧（dev_list_teams。作成の古い順）と同じ（${rest.length}件）`);
    it.note('開発者ページの一覧は画面ではなく、同ページが使う RPC dev_list_teams の結果で比較した');
    const idx = (id) => rest.findIndex((o) => o.value === id);
    const [a, b] = [FX.sameTime1.teamId, FX.sameTime2.teamId];
    const asc = a < b ? [a, b] : [b, a];
    it.check(idx(asc[0]) < idx(asc[1]), `作成日時が同じ2チームがチームIDの昇順（${asc[0]} → ${asc[1]}）で並ぶ`);
    await it.shot(page, 'login');
  });

  /* ===== LTS-02 ===== */
  await run('LTS-02', browser, async (it) => {
    const page = await it.page('pc');
    const calls = [];
    page.on('request', (r) => {
      if (r.url().includes('/rpc/team_login')) calls.push(r.url());
    });
    await openLogin(page);
    await waitLoaded(page);
    await page.fill('#pin-input', PIN);
    it.check(!(await submitEnabled(page)), '案内行のまま8文字以上のPIN: ボタンが押せない');
    await select(page).selectOption(FX.dupA.teamId);
    it.check(await submitEnabled(page), 'チームを選ぶと押せる');
    await page.fill('#pin-input', PIN.slice(0, 7));
    it.check(!(await submitEnabled(page)), 'PIN 7文字: 押せない');
    await page.fill('#pin-input', PIN.slice(0, 8));
    it.check(await submitEnabled(page), 'PIN 8文字: 押せる');
    await it.shot(page, 'enabled');
    await select(page).selectOption('');
    await page.fill('#pin-input', PIN);
    await page.press('#pin-input', 'Enter');
    await sleep(1500);
    it.check(calls.length === 0, `案内行で Enter: ログインの通信が出ない（${calls.length}件）`);
    it.check((await isLoginScreen(page)) && !(await isAdminScreen(page)), 'ログイン画面のまま');
    await it.shot(page, 'enter-blocked');
  });

  /* ===== LTS-03 ===== */
  await run('LTS-03', browser, async (it) => {
    const page = await it.page('pc');
    await openLogin(page);
    await waitLoaded(page);
    const opts = (await readOptions(page)).slice(1);
    const dupIdx = opts.map((o, i) => (o.text.trim() === FX.dupA.displayName ? i : -1)).filter((i) => i >= 0);
    it.check(dupIdx.length >= 2, `同じ表示名の行が2つ以上ある（${dupIdx.length}件）`);
    const [aId, bId] = [FX.dupA.teamId, FX.dupB.teamId];
    const tokensA0 = await countAdminTokens(aId);
    const tokensB0 = await countAdminTokens(bId);
    // 2行目（B）
    const rowB = opts.filter((o) => o.text.trim() === FX.dupA.displayName).find((o) => o.value === bId);
    it.check(rowB !== undefined, '2行目に相当する B が同名の行に含まれる');
    const res = await loginWithSelect(page, { teamId: bId, pin: PIN });
    it.check(res.ok, 'B を選んでログインできる');
    await settle(page);
    const tokensB1 = await countAdminTokens(bId);
    const tokensA1 = await countAdminTokens(aId);
    it.check(tokensB1 > tokensB0 && tokensA1 === tokensA0, `ログイントークンが B にだけ増える（B ${tokensB0}→${tokensB1} / A ${tokensA0}→${tokensA1}）`);
    it.note(`ヘッダーのチーム名: ${(await page.locator('header.admin-header .team-name').textContent().catch(() => '(なし)'))?.trim()}`);
    try {
      await openBottom(page, 'QR');
      const got = await qrTeam(page);
      it.check(got === bId, `QRタブのURLの team の値が B のID（実際: ${got ?? '見つからない'}）`);
    } catch (e) {
      it.note(`QRタブの確認は DB のトークン増加で代替（${String(e.message).split('\n')[0]}）`);
    }
    await it.shot(page, 'login-b');
    await logout(page);
    // 1行目（A）
    const resA = await loginWithSelect(page, { teamId: aId, pin: PIN });
    it.check(resA.ok, 'A を選んでログインできる');
    await settle(page);
    const tokensA2 = await countAdminTokens(aId);
    it.check(tokensA2 > tokensA1, `A のトークンが増える（${tokensA1}→${tokensA2}）`);
    try {
      await openBottom(page, 'QR');
      const got = await qrTeam(page);
      it.check(got === aId, `QRタブのURLの team の値が A のID（実際: ${got ?? '見つからない'}）`);
    } catch (e) {
      it.note(`QRタブの確認は DB のトークン増加で代替（${String(e.message).split('\n')[0]}）`);
    }
    await it.shot(page, 'login-a');
    // モードの再読み込み
    await switchMode(page, 'match');
    await reloadAdmin(page);
    await settle(page);
    it.check((await selectedMode(page)) === 'match', '交流戦にして再読み込み → 交流戦のまま');
    await it.shot(page, 'reload-match');
    await switchMode(page, 'practice');
    await reloadAdmin(page);
    await settle(page);
    it.check((await selectedMode(page)) === 'practice', '練習にして再読み込み → 練習のまま');
    await it.shot(page, 'reload-practice');
  });

  /* ===== LTS-04 ===== */
  await run('LTS-04', browser, async (it) => {
    const x = await createFreshTeam(devPin, 'l4x');
    const y = await createFreshTeam(devPin, 'l4y');
    const wrong = randomPin();
    const page = await it.page('pc');
    await openLogin(page);
    await waitLoaded(page);
    const first = await loginWithSelect(page, { teamId: x.teamId, pin: wrong });
    it.check(!first.ok && first.message === MSG_REJECTED, `1回目の誤PIN: 「${MSG_REJECTED}」（実際: ${first.message}）`);
    await it.shot(page, 'wrong-1');
    for (let i = 2; i <= 5; i += 1) {
      await loginWithSelect(page, { teamId: x.teamId, pin: wrong });
    }
    let lockMsg = await loginMessage(page);
    if (!/再試行/.test(lockMsg ?? '') && (await submitEnabled(page))) {
      it.note('5回目の直後にはロックの案内が出なかったため、もう1回誤りを試す');
      await loginWithSelect(page, { teamId: x.teamId, pin: wrong });
      lockMsg = await loginMessage(page);
    }
    const sec = Number(/(\d+)秒後に再試行/.exec(lockMsg ?? '')?.[1] ?? NaN);
    it.check(Number.isFinite(sec) && sec >= 55 && sec <= 60, `連続の誤りでロックされ、60秒前後の案内が出る（実際: ${lockMsg}）`);
    it.check(!(await submitEnabled(page)), 'ロック中はログインボタンが押せない');
    await it.shot(page, 'locked');
    const code = await teamLoginCode(x.teamId, x.operatorPin);
    it.check(code !== 'OK', `ロック中のチームは正しいPINでも入れない（team_login の code=${code}）`);
    const pageY = await it.page('pc');
    await openLogin(pageY);
    await waitLoaded(pageY);
    const resY = await loginWithSelect(pageY, { teamId: y.teamId, pin: y.operatorPin });
    it.check(resY.ok, '別チーム(Y)は正しいPINでログインできる（ロックはチームごと）');
    await it.shot(pageY, 'other-team-ok');
  });

  /* ===== LTS-05 ===== */
  await run('LTS-05', browser, async (it) => {
    const t = await createFreshTeam(devPin, 'l5');
    const page = await it.page('pc');
    await openLogin(page);
    await waitLoaded(page);
    const res = await loginWithSelect(page, { teamId: t.teamId, pin: t.operatorPin });
    it.check(res.ok, '試験用チームBでログインできる');
    await settle(page);
    await logout(page);
    await page.reload();
    await page.waitForSelector('#login-submit');
    await waitLoaded(page);
    const v = await select(page).inputValue();
    it.check(v === t.teamId, `再読み込み後、B が選ばれている（${v === t.teamId ? '一致' : `実際: ${v}`}）`);
    it.note(`選択中の表示: ${(await select(page).locator('option:checked').textContent())?.trim()}`);
    await it.shot(page, 'remembered');
    await devRpc('dev_delete_team', [devPin, t.teamId, t.teamId]);
    await page.reload();
    await page.waitForSelector('#login-submit');
    await waitLoaded(page);
    const v2 = await select(page).inputValue();
    const label = (await select(page).locator('option:checked').textContent())?.trim();
    it.check(v2 === '' && label === PLACEHOLDER, `B を削除後は案内行が選ばれる（実際: ${label}）`);
    await page.fill('#pin-input', PIN);
    it.check(!(await submitEnabled(page)), '削除後はログインボタンが押せない');
    await it.shot(page, 'after-delete');
  });

  /* ===== LTS-06 ===== */
  await run('LTS-06', browser, async (it) => {
    // 1 読み込み中
    let page = await it.page('pc');
    await page.route(LIST_RPC, async (route) => {
      await sleep(4000);
      await route.continue();
    });
    await page.goto(adminUrl());
    await page.waitForSelector('#login-submit');
    await sleep(700);
    let a = await a11y(page);
    expectState(it, '読み込み中', a, { role: 'status', text: MSG_LOADING });
    it.check((await select(page).getAttribute('aria-busy')) === 'true', '読み込み中: aria-busy=true');
    await it.shot(page, 'loading');
    await waitLoaded(page);
    it.check(true, '遅延後に選択肢が並ぶ');

    // 2 失敗A 接続不能
    const failCases = [];
    page = await it.page('pc');
    await page.route(LIST_RPC, (r) => r.abort('failed'));
    await openLogin(page);
    await waitUntil(async () => (await page.locator('#team-choice-status').textContent().catch(() => '')) === MSG_FAILED, { timeout: 15000, description: '失敗Aの案内' });
    a = await a11y(page);
    expectState(it, '失敗A(接続不能)', a, { role: 'alert', text: MSG_FAILED });
    it.check((await page.locator('#team-choices-reload').count()) === 1, '失敗A: 再読み込みの操作がある');
    await it.shot(page, 'failA');
    failCases.push(['A', page]);

    // 3 失敗B 時間切れ
    page = await it.page('pc');
    await page.route(LIST_RPC, async () => {
      /* 応答を返さず保留 */
    });
    await openLogin(page);
    const t0 = Date.now();
    await sleep(Math.max(0, 5000 - (Date.now() - t0)));
    a = await a11y(page);
    it.check(a.role === 'status' && a.text === MSG_LOADING, `失敗B: 約5秒の時点はまだ読み込み中（${a.text}）`);
    await it.shot(page, 'failB-5s');
    await sleep(Math.max(0, 11000 - (Date.now() - t0)));
    a = await a11y(page);
    expectState(it, '失敗B(11秒後)', a, { role: 'alert', text: MSG_FAILED });
    it.check((await page.locator('#team-choices-reload').count()) === 1, '失敗B: 再読み込みの操作がある');
    await it.shot(page, 'failB-11s');
    failCases.push(['B', page]);

    // 4 失敗C 不正な形式
    const bodies = [
      ['非配列', '{"ok":true,"teams":"x"}'],
      ['配列でない本文(オブジェクト)', '{"ok":true,"teams":{}}'],
      ['display_name 欠落', '{"ok":true,"teams":[{"id":"ev-abc-123456"}]}'],
      ['id 欠落', '{"ok":true,"teams":[{"display_name":"名前だけ"}]}'],
    ];
    for (const [label, body] of bodies) {
      page = await it.page('pc');
      await page.route(LIST_RPC, fulfillJson(body));
      await openLogin(page);
      await waitUntil(async () => (await page.locator('#team-choice-status').textContent().catch(() => '')) === MSG_FAILED, { timeout: 15000, description: `失敗C(${label})の案内` });
      a = await a11y(page);
      expectState(it, `失敗C(${label})`, a, { role: 'alert', text: MSG_FAILED });
      it.check((await page.locator('#team-choices-reload').count()) === 1, `失敗C(${label}): 再読み込みの操作がある`);
      await it.shot(page, `failC-${bodies.findIndex((b) => b[0] === label) + 1}`);
      failCases.push([`C-${label}`, page]);
    }

    // 5 通信の制御を外して再読み込み
    for (const [label, p] of failCases) {
      await p.unroute(LIST_RPC);
      await p.click('#team-choices-reload');
      try {
        await waitLoaded(p);
        it.check(true, `失敗${label}: 制御を外して再読み込みを押すと選択肢が並び選べる`);
      } catch {
        it.check(false, `失敗${label}: 再読み込み後に選択肢が並ばない`);
      }
    }
    await it.shot(failCases[0][1], 'after-reload');

    // 6 0件（登録チームのある環境のため、一覧取得の応答を0件に差し替えて再現）
    page = await it.page('pc');
    await page.route(LIST_RPC, fulfillJson({ ok: true, teams: [] }));
    await openLogin(page);
    await waitUntil(async () => (await page.locator('#team-choice-status').textContent().catch(() => '')) === MSG_EMPTY, { timeout: 15000, description: '0件の案内' });
    a = await a11y(page);
    expectState(it, '0件', a, { role: 'status', text: MSG_EMPTY });
    it.note('0件は、一覧取得の応答を {"ok":true,"teams":[]} に差し替えて再現した（DB を空にしていない）');
    await it.shot(page, 'empty');
  });

  /* ===== LTS-07 ===== */
  await run('LTS-07', browser, async (it) => {
    const keep = await createFreshTeam(devPin, 'l7k');
    const gone = await createFreshTeam(devPin, 'l7g');
    const page = await it.page('pc');
    await openLogin(page);
    await waitLoaded(page);
    let opts = await readOptions(page);
    it.check(opts.some((o) => o.value === keep.teamId) && opts.some((o) => o.value === gone.teamId), '操作前: 試験用の2チームが選択肢にある');
    const created = { teamId: randomTeamId('l7n'), displayName: '証跡 追加チーム', operatorPin: randomPin() };
    await createTeam({ devPin, ...created });
    await devRpc('dev_rename_team', [devPin, keep.teamId, '証跡 改名後']);
    await devRpc('dev_delete_team', [devPin, gone.teamId, gone.teamId]);
    await sleep(1500);
    opts = await readOptions(page);
    it.note(`開いたままの画面（自動では変わらなくてよい）: 追加が出ている=${opts.some((o) => o.value === created.teamId)}`);
    await it.shot(page, 'before-reload');
    await page.reload();
    await page.waitForSelector('#login-submit');
    await waitLoaded(page);
    opts = await readOptions(page);
    it.check(opts.some((o) => o.value === created.teamId && o.text.trim() === created.displayName), '再読み込み後: 追加したチームが現れる');
    it.check(opts.some((o) => o.value === keep.teamId && o.text.trim() === '証跡 改名後'), '再読み込み後: 新しい表示名になっている');
    it.check(!opts.some((o) => o.value === gone.teamId), '再読み込み後: 削除したチームが消えている');
    await it.shot(page, 'after-reload');
  });

  /* ===== LTS-08 ===== */
  await run('LTS-08', browser, async (it) => {
    const widths = [1024, 360, 320];
    for (const state of ['normal', 'failed']) {
      for (const w of widths) {
        const page = await it.page('pc');
        await page.setViewportSize({ width: w, height: 800 });
        if (state === 'failed') await page.route(LIST_RPC, (r) => r.abort('failed'));
        await openLogin(page);
        if (state === 'failed') {
          await waitUntil(async () => (await page.locator('#team-choice-status').textContent().catch(() => '')) === MSG_FAILED, { timeout: 15000, description: '失敗の案内' });
        } else {
          await waitLoaded(page);
        }
        const tag = `${state}-${w}`;
        const overflow = await hasHorizontalScroll(page);
        it.check(!overflow, `${tag}: 横スクロールがない`);
        const targets = state === 'normal' ? [['選択欄', '#team-select']] : [['選択欄(無効)', '#team-select'], ['再読み込みの操作', '#team-choices-reload']];
        for (const [label, sel] of targets) {
          const m = await measure(page, sel);
          const text = contrastRatio(m.color, m.bg);
          const border = contrastRatio(m.border, m.parentBg);
          it.check(m.h >= 48, `${tag} ${label}: 高さ ${m.h.toFixed(1)}px (>=48)`);
          it.check(text >= 4.5, `${tag} ${label}: 文字のコントラスト比 ${text.toFixed(2)} (>=4.5) [${m.color} / ${m.bg}]`);
          it.check(m.borderW > 0 && border >= 3, `${tag} ${label}: 境界のコントラスト比 ${border.toFixed(2)} (>=3、枠 ${m.borderW}px) [${m.border} / ${m.parentBg}]`);
          it.check(m.left >= -0.5 && m.right <= m.vw + 0.5, `${tag} ${label}: 画面内に収まる（${m.left.toFixed(0)}〜${m.right.toFixed(0)} / 幅${m.vw}）`);
        }
        if (state === 'failed') {
          const m = await measure(page, '#team-choice-status');
          const text = contrastRatio(m.color, m.bg);
          it.check(text >= 4.5, `${tag} 案内の文字: コントラスト比 ${text.toFixed(2)} (>=4.5)`);
          it.check(m.left >= -0.5 && m.right <= m.vw + 0.5, `${tag} 案内: 画面内に収まる`);
        }
        if (state === 'normal') {
          // 20文字の名前を選び、全文が出る。キーボードで選べる
          await select(page).selectOption(FX.long20.teamId);
          const sel = ((await page.locator('#team-selected').textContent()) ?? '').trim();
          it.check(sel === `選択中: ${FX.long20.displayName}`, `${tag}: 「選択中」に20文字の全文が出る（${sel}）`);
          it.check(!(await hasHorizontalScroll(page)), `${tag}: 選択後も横スクロールがない`);
          if (w === 1024) {
            await select(page).selectOption('');
            await page.locator('#pin-input').focus();
            await page.keyboard.press('Shift+Tab');
            let focused = false;
            for (let i = 0; i < 6 && !focused; i += 1) {
              focused = (await page.evaluate(() => document.activeElement?.id)) === 'team-select';
              if (!focused) await page.keyboard.press('Shift+Tab');
            }
            it.check(focused, 'Tab 操作で選択欄にフォーカスが移る');
            let reached = false;
            for (let i = 0; i < 60 && !reached; i += 1) {
              await page.keyboard.press('ArrowDown');
              reached = (await select(page).inputValue()) === FX.long20.teamId;
            }
            await page.keyboard.press('Enter');
            it.check(reached, 'キーボード(矢印キー＋Enter)だけで20文字のチームを選べる');
            it.check(((await page.locator('#team-selected').textContent()) ?? '').includes(FX.long20.displayName), 'キーボードで選んだ後の「選択中」に全文が出る');
          }
        }
        await it.shot(page, tag);
      }
    }
  });

  /* ===== LTS-09 ===== */
  await run('LTS-09', browser, async (it) => {
    const page = await it.page('pc');
    const seen = [];
    page.on('response', (res) => {
      if (res.url().includes('/rpc/list_team_choices')) seen.push(res);
    });
    await openLogin(page);
    await waitLoaded(page);
    const opts = (await readOptions(page)).slice(1);
    it.check(opts.every((o) => o.text.trim() !== o.value && !/^[a-z0-9-]+$/.test(o.text.trim())), `選択肢の文字は表示名だけでチームIDが出ない（${opts.length}件）`);
    await it.shot(page, 'login');
    it.check(seen.length >= 1, `一覧取得の応答を観測した（${seen.length}件）`);
    const res = seen[0];
    const body = await res.json();
    const keys = (o) => Object.keys(o).sort();
    it.note(`応答の status=${res.status()} / 最上位の項目=${JSON.stringify(keys(body))}`);
    const teams = body.teams ?? [];
    it.check(Array.isArray(teams) && teams.length > 0, `応答の teams が配列で ${teams.length} 件`);
    it.check(teams.every((t) => JSON.stringify(keys(t)) === JSON.stringify(['display_name', 'id'])), '各要素の項目が id と display_name の2つだけ');
    const allKeys = new Set([...keys(body), ...teams.flatMap(keys)]);
    const bad = [...allKeys].filter((k) => /pin|hash|token|secret|key|fail|lock|attempt|event|practice|round|mode|member|score/i.test(k));
    it.check(bad.length === 0, `PIN・ハッシュ・鍵・失敗回数・練習/交流戦データにあたる項目がない（見つかった不審な項目: ${bad.join(',') || 'なし'}）`);
    // 表の直接読み出し（公開キーの資格。キー値は記録しない）
    const headers = await res.request().allHeaders();
    const origin = new URL(res.url()).origin;
    const h = {};
    if (headers.apikey) h.apikey = headers.apikey;
    if (headers.authorization) h.authorization = headers.authorization;
    const direct = await page.request.get(`${origin}/rest/v1/teams?select=*`, { headers: h, failOnStatusCode: false });
    const status = direct.status();
    const text = await direct.text();
    let parsed = null;
    try {
      parsed = JSON.parse(text);
    } catch {
      /* 本文が JSON でない */
    }
    const empty = Array.isArray(parsed) && parsed.length === 0;
    it.note(`teams 表の直接読み出し: status=${status} / 本文の長さ=${text.length}文字 / 空配列=${empty}`);
    it.check([401, 403].includes(status) || (status === 200 && empty), '直接読み出しは 401/403 で拒否、または 200+空配列（内容が返らない）');
    it.check(!text.includes('display_name') || empty, '直接読み出しの本文にチームの内容が含まれない');
  });

  /* ===== LTS-10 ===== */
  await run('LTS-10', browser, async (it) => {
    const t = await createFreshTeam(devPin, 'l10');
    await addPracticeRoster(t.teamId, 5);
    await seedMatchEvent(t.teamId); // mode を match にするため、先に呼ぶ
    await setMode(t.teamId, 'practice');
    const rosterBefore = await countPracticeMembers(t.teamId);
    // (a) 新版で同じチームにログインし、名簿・交流戦の表示を残す
    const page = await it.page('pc');
    await openLogin(page);
    await waitLoaded(page);
    const res = await loginWithSelect(page, { teamId: t.teamId, pin: t.operatorPin });
    it.check(res.ok, '(a) 新版の選択欄でログインできる');
    await settle(page);
    await openBottom(page, '名簿');
    const namesNew = await rosterNames(page);
    it.check(namesNew.length === rosterBefore, `(a) 新版の名簿が DB の人数と同じ表示（${namesNew.length}/${rosterBefore}人）`);
    await it.shot(page, 'new-roster');
    await switchMode(page, 'match').catch((e) => it.note(`交流戦への切替: ${String(e.message).split('\n')[0]}`));
    const matchNew = (await mainText(page)).replace(/\s+/g, ' ').slice(0, 200);
    it.note(`(a) 新版の交流戦画面（冒頭）: ${matchNew}`);
    await it.shot(page, 'new-match');
    it.note('(a) 変更適用「前」のDBは使い捨て環境にないため、適用前後の比較ではなく、適用後DBでの新版・旧版の表示の同一性で代替した');
    // (b) PINなしでは運営画面に入れない
    const anon = await it.page('pc');
    await openAdmin(anon, '#/events');
    it.check((await isLoginScreen(anon)) && !(await isAdminScreen(anon)), '(b) ログアウトで運営画面のアドレスを直接開くとログイン画面');
    await waitLoaded(anon);
    await anon.selectOption('#team-select', t.teamId);
    await anon.fill('#pin-input', randomPin());
    await anon.click('#login-submit');
    await waitUntil(async () => (await loginMessage(anon)) !== null, { timeout: 15000, description: '誤PINの結果' });
    it.check((await loginMessage(anon)) === MSG_REJECTED, `(b) 誤PINは「${MSG_REJECTED}」で拒否（実際: ${await loginMessage(anon)}）`);
    await it.shot(anon, 'anon');
    // (c) 旧版の画面
    const old = await it.page('pc');
    await old.goto(oldAdminUrl());
    await old.waitForSelector('#login-submit', { timeout: 20000 });
    await it.shot(old, 'old-login');
    const legacy = await loginLegacy(old, { teamId: t.teamId, pin: t.operatorPin });
    it.check(legacy.ok, '(c) 旧版の画面でチームIDを手で入力して従来どおりログインできる');
    await settle(old).catch((e) => it.note(`旧版の settle: ${String(e.message).split('\n')[0]}`));
    await it.shot(old, 'old-admin');
    // 旧版の切替（同じ .mode-toggle-option[data-mode]）で練習モードへ。名簿は練習側の下部タブにある
    if ((await selectedMode(old)) !== 'practice') {
      await switchMode(old, 'practice').catch((e) => it.note(`旧版の練習への切替: ${String(e.message).split('\n')[0]}`));
    }
    await openBottom(old, '名簿');
    const namesOld = await rosterNames(old);
    it.check(JSON.stringify(namesOld) === JSON.stringify(namesNew), `(a/c) 旧版と新版の名簿が同じ表示（旧${namesOld.length}人/新${namesNew.length}人）`);
    await addMember(old, '旧版追加');
    await sleep(2500);
    const rosterAfter = await countPracticeMembers(t.teamId);
    it.check(rosterAfter === rosterBefore + 1, `(c) 旧版の画面で名簿に1人追加して保存できる（DB ${rosterBefore}→${rosterAfter}）`);
    await it.shot(old, 'old-added');
    // (c) 手順5: 交流戦の進行（旧版の画面。交流戦に得点入力の画面はないため、進行の「次へ」で現在ラウンドを進める）と、別ブラウザの公開ページでの反映
    await switchMode(old, 'match');
    const viewer = await it.page('phone');
    const viewerBody = async () => ((await viewer.evaluate(() => document.body.innerText)) ?? '').replace(/\s+/g, ' ');
    await openViewer(viewer, t.teamId);
    await waitUntil(async () => (await viewerState(viewer)) === 'match', { timeout: 60000, interval: 1000, description: '公開ページが交流戦の表示' });
    const viewerBefore = await viewerBody();
    await it.shot(viewer, 'viewer-before');
    const step = await matchStepNext(old);
    it.check(step.before !== step.after, `(c) 旧版の画面の進行で現在ラウンドが進む（${step.before} → ${step.after}）`);
    await it.shot(old, 'old-progress');
    let changed = false;
    for (let k = 0; k < 6 && !changed; k += 1) {
      await openViewer(viewer, t.teamId);
      await waitUntil(async () => (await viewerState(viewer)) === 'match', { timeout: 60000, interval: 1000, description: '公開ページが交流戦の表示' });
      changed = (await viewerBody()) !== viewerBefore;
      if (!changed) await sleep(10000);
    }
    it.check(changed, '(c) 別ブラウザの公開ページに、進行の変更が反映される（表示の文字が変わる）');
    await it.shot(viewer, 'viewer-after');
    it.note('(c) 交流戦には得点入力の画面がない（得点は練習側にあるが結果入力は廃止済み）ため、進行の「次へ」を交流戦の代表操作とした');
  });

  await browser.close();
}

main().catch((e) => {
  console.error(redact(String(e?.stack ?? e)));
  process.exitCode = 1;
});
