// 試験書 test-practice-court-default-test-plan.md の CRT-01〜03 を Playwright で自動化する（練習のコート数の初期値）。
// 前提: run-all.mjs から実行（EV_DEV_PIN / EV_FIXTURE_PIN / EV_FIXTURES を環境変数で受ける）。新版は BASE_URL、旧版（027a438）は OLD_BASE_URL。
// 各項目は途中で例外が出ても続行し、NG として記録する。PIN は書かない・出さない。
import { launchBrowser, newDevice, oldAdminUrl, oldViewerUrl, record, registerSecret, saveShot, sleep, viewerUrl } from './lib/harness.mjs';
import { addMember, isParticipating, latestRoundSnapshot, loginLegacy, loginWithSelect, logout, openAdmin, openBottom, openViewer, reloadAdmin, settle, startRound, toggleOf, waitSaved } from './lib/admin-ui.mjs';
import { adminCourts, describeSnapshot, viewerCourts, viewerPractice, viewerRestNames, waitViewerPractice } from './lib/play-ui.mjs';
import { setMode } from './lib/db.mjs';
import { addPracticeRoster, createTeam, randomTeamId, readFixturesFromEnv } from './lib/seed.mjs';

const fixtures = readFixturesFromEnv();
const PIN = fixtures.pin;
const DEV_PIN = process.env.EV_DEV_PIN ?? '';
registerSecret(DEV_PIN);
registerSecret(PIN);

/** 旧版・新版で同じ乱数列にするための固定列（mulberry32。種は固定）。ページを読み込むたびに先頭から始まる。 */
const SEEDED_RANDOM = `(() => { let s = 123456789 >>> 0; Math.random = function () { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; })();`;

/* ---------- 結果の集計（1項目の中の複数の確認を1つの記録にまとめる） ---------- */
function collector() {
  const obs = [];
  const shots = [];
  const fails = [];
  return {
    ok(cond, text) {
      (cond ? obs : fails).push(`${cond ? '確認' : '不一致'}: ${text}`);
    },
    note(text) {
      obs.push(text);
    },
    async step(label, fn) {
      try {
        await fn();
      } catch (error) {
        fails.push(`例外(${label}): ${String(error?.message ?? error).split('\n')[0]}`);
      }
    },
    async shot(page, name) {
      try {
        shots.push(await saveShot(page, name));
      } catch {
        // 撮れなくても続行
      }
    },
    finish(id) {
      return record(id, fails.length > 0 ? 'NG' : 'OK', [...fails, ...obs], shots);
    },
  };
}

/* ---------- 準備・操作の部品 ---------- */
const memberNames = (n) => Array.from({ length: n }, (_, i) => `選手${String(i + 1).padStart(2, '0')}`);

/** 試験専用チーム（名簿 n 人・全員参加・練習モード）を作る。運営PINは fixtures と同じ乱数値。 */
async function mkTeam(label, n) {
  const teamId = randomTeamId(label);
  await createTeam({ devPin: DEV_PIN, teamId, displayName: `練習${label}`.slice(0, 20), operatorPin: PIN });
  if (n > 0) {
    await addPracticeRoster(teamId, n);
  }
  await setMode(teamId, 'practice');
  return teamId;
}

/** 新版で開く: ログイン→「試合」タブ。 */
async function openNew(browser, teamId, { seeded = false, kind = 'pc' } = {}) {
  const ctx = await newDevice(browser, kind);
  if (seeded) {
    await ctx.addInitScript({ content: SEEDED_RANDOM });
  }
  const page = await ctx.newPage();
  await openAdmin(page);
  const outcome = await loginWithSelect(page, { teamId, pin: PIN });
  if (!outcome.ok) {
    throw new Error(`新版でログインできませんでした（${outcome.message ?? '不明'}）`);
  }
  await settle(page);
  await openBottom(page, '試合');
  return { ctx, page };
}

/** 旧版（ポート4174）で開く: チームID入力でログイン→「試合」タブ。 */
async function openOld(browser, teamId, { seeded = false } = {}) {
  const ctx = await newDevice(browser, 'pc');
  if (seeded) {
    await ctx.addInitScript({ content: SEEDED_RANDOM });
  }
  const page = await ctx.newPage();
  await page.goto(oldAdminUrl());
  await page.waitForSelector('#login-submit, header.admin-header', { timeout: 20000 });
  const outcome = await loginLegacy(page, { teamId, pin: PIN });
  if (!outcome.ok) {
    throw new Error(`旧版でログインできませんでした（${outcome.message ?? '不明'}）`);
  }
  await settle(page);
  await openBottom(page, '試合');
  return { ctx, page };
}

/** コート数の入力欄に入れて確定させる（入力→フォーカスを外す）。 */
async function setCourts(page, text) {
  await page.fill('#practice-court-count', text);
  await page.locator('#practice-court-count').blur();
  await sleep(300);
}

/** 「試合」でコート数を入れて「次の試合を組む」を1回押す。保存まで待つ。 */
async function makeRound(page, courts) {
  await openBottom(page, '試合');
  await setCourts(page, courts);
  await startRound(page);
  await waitSaved(page);
}

/** 名簿の参加を、onSet に含まれる名前だけ参加に揃える。 */
async function setParticipants(page, onSet, all) {
  await openBottom(page, '名簿');
  for (const name of all) {
    if ((await isParticipating(page, name)) !== onSet.has(name)) {
      await toggleOf(page, name).click();
      await sleep(120);
    }
  }
  await waitSaved(page);
}

/** 画面にある全ラウンド（閉じた過去ラウンドも含む）をラウンド番号順に読む。 */
async function readAllRounds(page) {
  const rounds = await page.evaluate(() =>
    [...document.querySelectorAll('.practice-round')].map((el) => {
      const names = (card, side) => [...card.querySelectorAll(`.practice-side[data-side=${side}] .practice-pair > *`)].map((n) => n.textContent.trim());
      return {
        n: Number(el.dataset.roundNumber),
        courts: [...el.querySelectorAll('.court-card')].map((card) => ({ c: Number(card.dataset.matchCourt), left: names(card, 'A'), right: names(card, 'B') })),
        rest: [...el.querySelectorAll('.practice-resting .name-button, .practice-resting .practice-name')].map((n) => n.textContent.trim()),
      };
    }),
  );
  return rounds.sort((a, b) => a.n - b.n);
}
const roundText = (r) => `R${r.n}: ${r.courts.map((c) => `コート${c.c}[${c.left.join('・')} vs ${c.right.join('・')}]`).join(' ')} 休み[${r.rest.join('、')}]`;
const allText = (rounds) => rounds.map(roundText).join('\n');
/** 各参加者の試合数（画面にあるラウンドの出場回数を数える）。 */
function gameCounts(rounds) {
  const map = new Map();
  for (const r of rounds) {
    for (const c of r.courts) {
      for (const name of [...c.left, ...c.right]) {
        map.set(name, (map.get(name) ?? 0) + 1);
      }
    }
  }
  return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0], 'ja')).map(([n, v]) => `${n}:${v}`).join(' ');
}

/** 公開ページ（新版）の練習の表が、運営の最新ラウンドと同じコート数・組み合わせ・休みか。 */
async function viewerMatches(browser, teamId, snapshot, col, label) {
  const ctx = await newDevice(browser, 'phone');
  try {
    const page = await ctx.newPage();
    await openViewer(page, teamId);
    await waitViewerPractice(page, (v) => v.rows.length === snapshot.courts.length, { timeout: 45000, description: `公開ページのコート数 ${snapshot.courts.length}` });
    const view = await viewerPractice(page);
    const same = JSON.stringify(viewerCourts(view)) === JSON.stringify(adminCourts(snapshot));
    col.ok(same, `${label}: 公開ページの表（${view.rows.length}コート）が運営の最新ラウンドと同じ組み合わせ`);
    const restSame = [...viewerRestNames(view)].sort().join(',') === [...snapshot.resting].sort().join(',');
    col.ok(restSame, `${label}: 公開ページの休みが運営と同じ（${viewerRestNames(view).length}人）`);
    await col.shot(page, `CRT-02-${label}-viewer`);
  } finally {
    await ctx.close();
  }
}

/* ---------- CRT-01 ---------- */
async function crt01(browser) {
  const col = collector();
  for (const [role, n] of [['r5', 5], ['r8', 8], ['r16', 16]]) {
    await col.step(`CRT-01 ${n}人`, async () => {
      const team = fixtures.teams[role];
      if (team === undefined) {
        throw new Error(`試験用チーム ${role} がありません`);
      }
      await setMode(team.teamId, 'practice');
      const { ctx, page } = await openNew(browser, team.teamId);
      try {
        const first = await page.inputValue('#practice-court-count');
        col.ok(first === '3', `${n}人: 「試合」を開いた直後のコート数の入力欄 = ${first}（期待 3）`);
        await col.shot(page, `CRT-01-${n}people-1-open`);
        await reloadAdmin(page);
        await settle(page);
        await openBottom(page, '試合');
        const second = await page.inputValue('#practice-court-count');
        col.ok(second === '3', `${n}人: 再読み込み後 = ${second}（期待 3）`);
        await logout(page);
        const again = await loginWithSelect(page, { teamId: team.teamId, pin: PIN });
        if (!again.ok) {
          throw new Error(`再ログインできませんでした（${again.message ?? '不明'}）`);
        }
        await settle(page);
        await openBottom(page, '試合');
        const third = await page.inputValue('#practice-court-count');
        col.ok(third === '3', `${n}人: ログアウト→再ログイン後 = ${third}（期待 3）`);
        await col.shot(page, `CRT-01-${n}people-2-relogin`);
      } finally {
        await ctx.close();
      }
    });
  }
  col.note('手段: 名簿 5/8/16 人の試験用チーム（r5・r8・r16）で、入力欄 #practice-court-count の値を読んだ');
  col.finish('CRT-01');
}

/* ---------- CRT-02 ---------- */
/** 新版の1人数ぶん: 入力欄を触らず（初期値3のまま）「次の試合を組む」を押し、コート数・休みを数える。 */
async function formCase(browser, col, n, expectCourts, expectRest) {
  await col.step(`CRT-02 ${n}人`, async () => {
    const teamId = await mkTeam(`c${n}`, n);
    const { ctx, page } = await openNew(browser, teamId);
    try {
      const initial = await page.inputValue('#practice-court-count');
      col.ok(initial === '3', `${n}人: 入力欄の初期値 = ${initial}（期待 3）`);
      if (expectCourts === 0) {
        await page.click('#practice-round-start');
        await sleep(800);
        const error = await page.locator('#practice-round-error').textContent().catch(() => null);
        const rounds = await page.locator('.practice-round').count();
        col.ok(error !== null && error.includes('4人未満'), `${n}人: 組まれず人数不足を知らせる（表示: ${error ?? 'なし'}）`);
        col.ok(rounds === 0, `${n}人: ラウンドが作られない（${rounds}件）`);
        await col.shot(page, `CRT-02-${n}people`);
        return;
      }
      await startRound(page);
      await waitSaved(page);
      const snapshot = await latestRoundSnapshot(page);
      col.ok(snapshot.courts.length === expectCourts, `${n}人: ${snapshot.courts.length}コート（期待 ${expectCourts}）`);
      col.ok(snapshot.resting.length === expectRest, `${n}人: 休み ${snapshot.resting.length}人（期待 ${expectRest}）`);
      col.note(`${n}人の結果: ${describeSnapshot(snapshot)}`);
      await col.shot(page, `CRT-02-${n}people`);
      await viewerMatches(browser, teamId, snapshot, col, `${n}people`);
    } finally {
      await ctx.close();
    }
  });
}

/** 場面ごとの履歴の作り方（旧版の画面で組む。コート数は明示）。 */
const SCENES = {
  A: {
    title: '場面A（標準: 12人・履歴3ラウンド）',
    roster: 12,
    async history(page) {
      for (let i = 0; i < 3; i += 1) {
        await makeRound(page, '3');
      }
    },
  },
  B: {
    title: '場面B（途中参加: 2ラウンド後に2人加わり14人）',
    roster: 12,
    async history(page) {
      await makeRound(page, '3');
      await makeRound(page, '3');
      await openBottom(page, '名簿');
      for (const [name, gender] of [['途中参加甲', '男'], ['途中参加乙', '女']]) {
        await addMember(page, name, gender);
        await toggleOf(page, name).click();
        await sleep(200);
      }
      await waitSaved(page);
      await makeRound(page, '3');
    },
  },
  C: {
    title: '場面C（試合数に偏り: 10人。選手01・02が他より2試合多く、選手09・10が0試合）',
    roster: 10,
    async history(page) {
      const all = memberNames(10);
      for (const group of [[1, 2, 3, 4], [1, 2, 5, 6], [1, 2, 7, 8]]) {
        await setParticipants(page, new Set(group.map((i) => all[i - 1])), all);
        await makeRound(page, '1');
      }
      await setParticipants(page, new Set(all), all);
    },
  },
};

/** 旧版で履歴を作り、全ラウンドの表示を返す。 */
async function buildHistory(browser, teamId, scene, col, label) {
  const { ctx, page } = await openOld(browser, teamId, { seeded: true });
  try {
    await scene.history(page);
    await openBottom(page, '試合');
    const rounds = await readAllRounds(page);
    await col.shot(page, `CRT-02-${label}-history-old`);
    return rounds;
  } finally {
    await ctx.close();
  }
}

/** 場面（A・B・C）: 同じ履歴を2チームに作り、旧版・新版で次の1ラウンドを同じ乱数列で組んで比べる。 */
async function compareScene(browser, col, key) {
  const scene = SCENES[key];
  const label = `scene${key}`;
  await col.step(scene.title, async () => {
    const teamO = await mkTeam(`s${key.toLowerCase()}o`, scene.roster);
    const teamN = await mkTeam(`s${key.toLowerCase()}n`, scene.roster);
    const histO = await buildHistory(browser, teamO, scene, col, `${label}-O`);
    const histN = await buildHistory(browser, teamN, scene, col, `${label}-N`);
    col.ok(allText(histO) === allText(histN), `${scene.title}: 旧版用・新版用の2チームの履歴が同じ（前提）`);
    col.note(`${scene.title} の履歴（${histO.length}ラウンド）:\n${allText(histO)}`);

    // 旧版: 履歴の続きで組む（再読み込みで乱数列を先頭に戻す）
    const oldSide = await openOld(browser, teamO, { seeded: true });
    let finalO;
    let allO;
    try {
      await oldSide.page.reload();
      await oldSide.page.waitForSelector('header.admin-header', { timeout: 20000 });
      await settle(oldSide.page);
      await makeRound(oldSide.page, '3');
      allO = await readAllRounds(oldSide.page);
      finalO = allO[allO.length - 1];
      await col.shot(oldSide.page, `CRT-02-${label}-old-final`);
    } finally {
      await oldSide.ctx.close();
    }

    // 新版: 同じ履歴のチームを新版で開き、既存ラウンドが変わらないことを見てから組む
    const newSide = await openNew(browser, teamN, { seeded: true });
    let finalN;
    let allN;
    try {
      if (key === 'A') {
        const existing = await readAllRounds(newSide.page);
        col.ok(allText(existing) === allText(histN), '場面A: 新版で開いた既存ラウンドのコート数・組み合わせ・休みが、旧版で組んだ直後と同じ（AC-017 運営）');
        col.ok(existing.length === histN.length && existing.every((r) => r.courts.length === histN.find((h) => h.n === r.n)?.courts.length), `場面A: 既存ラウンドのコート数が変わらない（各ラウンド ${existing.map((r) => r.courts.length).join('/')}コート。入力欄は初期値3）`);
        await col.shot(newSide.page, 'CRT-02-AC017-new-existing');
        await viewerSame(browser, teamN, col);
      }
      await newSide.page.reload();
      await newSide.page.waitForSelector('header.admin-header', { timeout: 20000 });
      await settle(newSide.page);
      await makeRound(newSide.page, '3');
      allN = await readAllRounds(newSide.page);
      finalN = allN[allN.length - 1];
      await col.shot(newSide.page, `CRT-02-${label}-new-final`);
    } finally {
      await newSide.ctx.close();
    }

    col.note(`${scene.title} 旧版の組み: ${roundText(finalO)}`);
    col.note(`${scene.title} 新版の組み: ${roundText(finalN)}`);
    const pairs = (r) => r.courts.map((c) => `${[...c.left].sort().join('・')}|${[...c.right].sort().join('・')}`).join(' / ');
    col.ok(roundText(finalO) === roundText(finalN), `${scene.title}: 同じ入力・同じ乱数列で、コートごとのペア・休みが旧版と新版で一致`);
    col.ok(pairs(finalO) === pairs(finalN), `${scene.title}: ペアの組み合わせ（並び順を無視）が一致`);
    col.ok(finalO.rest.join(',') === finalN.rest.join(','), `${scene.title}: 休みの人が一致（旧 ${finalO.rest.join('、') || 'なし'} / 新 ${finalN.rest.join('、') || 'なし'}）`);
    col.ok(gameCounts(allO) === gameCounts(allN), `${scene.title}: 各参加者の試合数（画面のラウンドから数えた出場回数）が一致`);
    col.note(`${scene.title} 試合数: ${gameCounts(allN)}`);
  });
}

/** AC-017: 旧版の公開ページと新版の公開ページで、同じチームの練習の表示が同じか。 */
async function viewerSame(browser, teamId, col) {
  const readViewer = async (url, label) => {
    const ctx = await newDevice(browser, 'phone');
    try {
      const page = await ctx.newPage();
      await page.goto(url);
      await waitViewerPractice(page, (v) => v.rows.length > 0, { timeout: 45000, description: `${label}の公開ページ` });
      const view = await viewerPractice(page);
      await col.shot(page, `CRT-02-AC017-viewer-${label}`);
      return { rows: view.rows, rest: view.rest, title: view.title };
    } finally {
      await ctx.close();
    }
  };
  const oldView = await readViewer(oldViewerUrl(teamId), 'old');
  const newView = await readViewer(viewerUrl(teamId), 'new');
  col.ok(JSON.stringify(oldView) === JSON.stringify(newView), `場面A: 公開ページ（旧版・新版）の既存ラウンドの表示（${newView.title ?? ''}・${newView.rows.length}コート）が同じ（AC-017 公開）`);
}

async function crt02(browser) {
  const col = collector();
  await formCase(browser, col, 12, 3, 0);
  await formCase(browser, col, 8, 2, 0);
  await formCase(browser, col, 5, 1, 1);
  await formCase(browser, col, 3, 0, 0);
  await formCase(browser, col, 16, 3, 4);
  await formCase(browser, col, 20, 3, 8);
  for (const key of ['A', 'B', 'C']) {
    await compareScene(browser, col, key);
  }
  col.note('手段: 手順1〜3a は新版で入力欄を触らずに実行。手順4〜6 は旧版（OLD_BASE_URL）で同内容の履歴を2チームに作り、両版とも Math.random を同じ固定列（mulberry32）に置換して、コート数3を明示して1ラウンド組み比べた。試合数は画面に専用の表示がないため、画面の全ラウンドの出場回数で代替');
  col.finish('CRT-02');
}

/* ---------- CRT-03 ---------- */
async function crt03(browser) {
  const col = collector();
  await col.step('CRT-03', async () => {
    const all = memberNames(20);
    const teamId = await mkTeam('c3', 20);
    const { ctx, page } = await openNew(browser, teamId);
    try {
      const count = () => page.locator('.practice-round').count();
      const only = (n) => new Set(all.slice(0, n));

      // 手順1: 12人・入力 2 → 2コート
      await setParticipants(page, only(12), all);
      await openBottom(page, '試合');
      await setCourts(page, '2');
      await startRound(page);
      await waitSaved(page);
      let snap = await latestRoundSnapshot(page);
      col.ok(snap.courts.length === 2, `手順1: 12人・入力2 → ${snap.courts.length}コート（期待 2）`);
      await col.shot(page, 'CRT-03-1-two-courts');

      // 手順2: 20人・入力 5 → 5コート・休み0
      await setParticipants(page, only(20), all);
      await openBottom(page, '試合');
      await setCourts(page, '5');
      await startRound(page);
      await waitSaved(page);
      snap = await latestRoundSnapshot(page);
      col.ok(snap.courts.length === 5, `手順2: 20人・入力5 → ${snap.courts.length}コート（期待 5）`);
      col.ok(snap.resting.length === 0, `手順2: 休み ${snap.resting.length}人（期待 0）`);
      await col.shot(page, 'CRT-03-2-five-courts');

      // 手順2a: 8人・入力 5 → 2コート
      await setParticipants(page, only(8), all);
      await openBottom(page, '試合');
      await setCourts(page, '5');
      await startRound(page);
      await waitSaved(page);
      snap = await latestRoundSnapshot(page);
      col.ok(snap.courts.length === 2, `手順2a: 8人・入力5 → ${snap.courts.length}コート（期待 2）`);
      await col.shot(page, 'CRT-03-2a-eight-people');

      // 手順3: 12人に戻して 0・26・2.5 → 理由が出て組まれない
      await setParticipants(page, only(12), all);
      await openBottom(page, '試合');
      for (const [value, tag] of [['0', 'zero'], ['26', '26'], ['2.5', 'decimal']]) {
        const before = await count();
        await setCourts(page, value);
        await page.click('#practice-round-start');
        await sleep(800);
        const error = await page.locator('#practice-round-error').textContent().catch(() => null);
        const after = await count();
        col.ok(error !== null && error.trim() !== '', `手順3: 入力 ${value} → 理由が出る（表示: ${error ?? 'なし'}）`);
        col.ok(after === before, `手順3: 入力 ${value} → ラウンドが増えない（${before}→${after}）`);
        await col.shot(page, `CRT-03-3-${tag}`);
      }

      // 手順4: 4 に変え、名簿タブへ移って戻る／参加の切替で描き直し → 4 のまま
      await setCourts(page, '4');
      await openBottom(page, '名簿');
      await openBottom(page, '試合');
      const afterTab = await page.inputValue('#practice-court-count');
      col.ok(afterTab === '4', `手順4: 名簿タブへ移って戻ったあとの入力欄 = ${afterTab}（期待 4）`);
      await openBottom(page, '名簿');
      await toggleOf(page, all[0]).click();
      await waitSaved(page, 2500);
      await toggleOf(page, all[0]).click();
      await waitSaved(page, 2500);
      await openBottom(page, '試合');
      const afterToggle = await page.inputValue('#practice-court-count');
      col.ok(afterToggle === '4', `手順4: 参加の切替で画面が更新されたあとの入力欄 = ${afterToggle}（期待 4）`);
      await col.shot(page, 'CRT-03-4-kept');
    } finally {
      await ctx.close();
    }
  });
  col.note('手段: 20人の試験用チームで参加トグルを操作して 12/20/8/12 人に変え、入力欄に値を入れて「次の試合を組む」を押した（別チームではなく同一チーム）');
  col.finish('CRT-03');
}

/* ---------- 実行 ---------- */
const browser = await launchBrowser();
try {
  for (const [id, fn] of [['CRT-01', crt01], ['CRT-02', crt02], ['CRT-03', crt03]]) {
    try {
      await fn(browser);
    } catch (error) {
      record(id, 'NG', [`例外: ${String(error?.message ?? error).split('\n')[0]}`]);
    }
  }
} finally {
  await browser.close();
}
