// 試験書 test-regression-test-plan.md（REG-01〜04）の自動化。yml の REG ステップ（npm run の実行）の「後」に実行する。
// REG のコマンドは自分では実行しない。results/reg-<名前>.log と results/reg-exit-codes.txt を読んで判定する。
// 画面操作が要る部分（REG-01 手順1・2、REG-02）は、DB が空になる前に regression-ui.mjs が実行し results/regression-ui.part に残す。ここでその結果を読み取りまとめる。
// PIN は環境変数（run-all.mjs が GITHUB_ENV 経由で渡す）から読み、ヒット件数の検索にだけ使う。値は記録しない。
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { RESULTS_DIR, SHOTS_DIR, createRecorder, registerSecret } from './lib/harness.mjs';
import { repoRoot } from './lib/db.mjs';

const root = repoRoot();
const rec = createRecorder('regression');
mkdirSync(RESULTS_DIR, { recursive: true });

const readText = (path) => (existsSync(path) ? readFileSync(path, 'utf8') : null);
const logOf = (name) => readText(join(RESULTS_DIR, `reg-${name.replaceAll(':', '-')}.log`));
const tailLines = (text, n = 4) => text.split(/\r?\n/).map((l) => l.trim()).filter((l) => l !== '').slice(-n).join(' | ');

/** reg-exit-codes.txt を { コマンド名: 終了コード } にする。 */
function exitCodes() {
  const text = readText(join(RESULTS_DIR, 'reg-exit-codes.txt')) ?? '';
  const codes = {};
  for (const line of text.split(/\r?\n/)) {
    const m = /^(\S+) exit=(\d+)$/.exec(line.trim());
    if (m !== null) {
      codes[m[1]] = Number(m[2]);
    }
  }
  return codes;
}
const codes = exitCodes();

/** regression-ui.mjs の結果（.part）。なければ null。 */
function uiPart() {
  const text = readText(join(RESULTS_DIR, 'regression-ui.part'));
  return text === null ? null : JSON.parse(text);
}
const ui = uiPart();
const uiItem = (id) => ui?.items.find((item) => item.id === id) ?? null;
/** 画面試験の項目1件を、確認内容に写して判定する（NG は例外、未実施・欠落は false を返す）。 */
function mirrorUi(it, id) {
  const item = uiItem(id);
  if (item === null) {
    it.observe(`${id}: regression-ui.mjs の結果がありません（実行されなかった、または途中で異常終了）`);
    return false;
  }
  it.observe(`${id}: ${item.result}${item.error ? `（${item.error}）` : ''}${item.reason ? `（${item.reason}）` : ''}${item.scope ? `［範囲: ${item.scope}］` : ''}`);
  for (const line of item.observed.slice(0, 40)) {
    it.observe(`  ${line}`);
  }
  if (item.result === 'NG') {
    throw new Error(`${id} が NG: ${item.error ?? ''}`);
  }
  return item.result === 'OK';
}
/** 記録済みの項目を「未実施（理由）」に直す（OK 扱いにしない）。 */
function markUntested(id, reason) {
  const item = rec.items.find((x) => x.id === id);
  if (item !== undefined && item.result === 'OK') {
    item.result = '未実施';
    item.reason = reason;
  }
}

/* ---- dist（公開ページのファイル群）の検索 ---- */
function bundleFiles(manifest, entryKey) {
  const seen = new Set();
  const files = new Set();
  const visit = (key) => {
    const entry = manifest[key];
    if (entry === undefined || seen.has(key)) {
      return;
    }
    seen.add(key);
    files.add(entry.file);
    (entry.imports ?? []).forEach(visit);
    (entry.dynamicImports ?? []).forEach(visit);
  };
  visit(entryKey);
  return [...files];
}
function countIn(distDir, files, needle) {
  let hits = 0;
  for (const file of files) {
    const text = readText(join(distDir, file)) ?? '';
    hits += text.split(needle).length - 1;
  }
  return hits;
}

let ui01Complete = false;
await rec.item('REG-01', '公開ページが変わらず、配信物の検査が成功する（チーム一覧の仕組みを含まない）', async (it) => {
  // 手順1・2: 画面操作（regression-ui.mjs）
  let uiError = null;
  try {
    ui01Complete = mirrorUi(it, 'REG-01-ui');
  } catch (error) {
    uiError = error;
  }
  // 手順3: check:dist
  const log = logOf('check:dist');
  it.check(log !== null, 'check:dist の出力ログ（reg-check-dist.log）がある');
  it.observe(`check:dist 終了コード=${codes['check:dist']}。出力末尾: ${tailLines(log ?? '', 2)}`);
  it.check(codes['check:dist'] === 0, 'check:dist の終了コードが 0');
  it.check(/check:dist 成功/.test(log) && /バンドル分離OK/.test(log), '「check:dist 成功: …バンドル分離OK…」の1行が出力されている');
  // 手順4: dist の公開ページのファイル群で list_team_choices を検索（件数のみ）
  const distDir = join(root, 'dist');
  const manifestText = readText(join(distDir, '.vite', 'manifest.json'));
  it.check(manifestText !== null, 'dist/.vite/manifest.json がある（vite.config.ts の build.manifest）');
  const manifest = JSON.parse(manifestText);
  const viewerFiles = ['index.html', ...bundleFiles(manifest, 'index.html')];
  const adminFiles = ['admin/index.html', ...bundleFiles(manifest, 'admin/index.html')];
  const NEEDLE = 'list_team_choices';
  const viewerHits = countIn(distDir, viewerFiles, NEEDLE);
  const adminHits = countIn(distDir, adminFiles, NEEDLE);
  writeFileSync(
    join(RESULTS_DIR, 'reg01-list-team-choices.txt'),
    `list_team_choices の検索（dist/ 配下。件数のみ）\n公開ページのファイル群 ${viewerFiles.length} 個: ${viewerHits} 件\n運営ページのファイル群 ${adminFiles.length} 個: ${adminHits} 件\n検索対象（公開）: ${viewerFiles.join(', ')}\n`,
    'utf8',
  );
  it.observe(`公開ページのファイル群（${viewerFiles.length} 個）で ${NEEDLE} のヒット ${viewerHits} 件。運営ページのファイル群（${adminFiles.length} 個）は ${adminHits} 件（results/reg01-list-team-choices.txt）`);
  it.check(viewerHits === 0, '公開ページのファイル群で list_team_choices のヒットが 0 件');
  it.check(adminHits > 0, `運営ページ側には list_team_choices がある（比較。${adminHits} 件）`);
  if (uiError !== null) {
    throw uiError;
  }
});
if (!ui01Complete) {
  markUntested('REG-01', 'REG-01 の画面操作（手順1・2）の結果が揃わなかったため、コマンド・dist 検索（手順3・4）だけ確認。詳細は確認内容を参照');
}

/* ---------- REG-02: 画面試験の集計 ---------- */
let ui02Complete = false;
await rec.item('REG-02', '運営ページの既存機能が変わらない', async (it) => {
  const ids = ['REG-02-a', 'REG-02-b', 'REG-02-c', 'REG-02-d', 'REG-02-e', 'REG-02-f'];
  const done = [];
  const errors = [];
  for (const id of ids) {
    try {
      done.push(mirrorUi(it, id));
    } catch (error) {
      done.push(false);
      errors.push(String(error.message).split('\n')[0]);
    }
  }
  if (errors.length > 0) {
    throw new Error(errors.join(' / '));
  }
  ui02Complete = done.every(Boolean);
  it.scope('練習の主な機能・切替の追従・未保存の確認・通信断の保存状態は画面操作で確認。交流戦の得点入力・編集・取込・設定変更の操作は未実施（タブが開くことのみ確認）');
});
if (!ui02Complete) {
  markUntested('REG-02', '一部の確認（交流戦の得点入力・編集・取込・設定変更の画面操作など）が未実施、または画面試験の結果が欠けている。実施済みの項目は確認内容を参照');
}

/* ---------- REG-03: 自動検査の実行結果 ---------- */
await rec.item('REG-03', '自動検査の実行結果が成功で、新しい振る舞いの試験が実行対象に含まれる', async (it) => {
  const commands = ['typecheck', 'lint', 'test', 'test:browser', 'check:dist', 'test:db'];
  const failures = [];
  for (const name of commands) {
    const log = logOf(name);
    const code = codes[name];
    it.observe(`npm run ${name}: 終了コード=${code === undefined ? '不明（記録なし）' : code}。出力末尾: ${log === null ? 'ログなし' : tailLines(log, 3)}`);
    if (log === null || code !== 0) {
      failures.push(`${name}(exit=${code ?? '不明'})`);
    }
    if (log !== null) {
      const failed = /(\d+) failed/.exec(log);
      const skipped = /(\d+) skipped/.exec(log);
      it.observe(`  ${name}: 失敗 ${failed === null ? '0（表示なし）' : failed[1]} 件、スキップ ${skipped === null ? '0（表示なし）' : skipped[1]} 件`);
      if (failed !== null && Number(failed[1]) > 0) {
        failures.push(`${name}(失敗${failed[1]}件)`);
      }
    }
  }
  it.check(failures.length === 0, `全検査コマンドが成功（終了コード0・失敗0件）${failures.length > 0 ? `。失敗: ${failures.join(', ')}` : ''}`);
  // 手順2〜4: 新しい振る舞いの試験ファイルが実行結果の一覧に載っているか
  const expected = [
    ['チーム一覧（pgTAP）', 'supabase/tests/database/14_team_choices.test.sql', 'test:db', '14_team_choices'],
    ['チーム一覧のサービス', 'tests/application/admin/team-choice-service.test.ts', 'test', 'team-choice-service.test.ts'],
    ['チーム一覧の読み出し', 'tests/infrastructure/supabase/supabase-team-choice-reader.test.ts', 'test', 'supabase-team-choice-reader.test.ts'],
    ['ログインの状態', 'tests/presentation/admin/login-state.test.ts', 'test', 'login-state.test.ts'],
    ['ログインの操作（選択欄）', 'tests/presentation/admin/handler-login.browser.test.ts', 'test:browser', 'handler-login.browser.test.ts'],
    ['ログインの描画（選択欄）', 'tests/presentation/admin/render-login.browser.test.ts', 'test:browser', 'render-login.browser.test.ts'],
    ['練習のコート数の既定', 'tests/presentation/admin/court-count-default.browser.test.ts', 'test:browser', 'court-count-default.browser.test.ts'],
    ['QRタブ', 'tests/presentation/admin/render-qr-code.browser.test.ts', 'test:browser', 'render-qr-code.browser.test.ts'],
    ['運営のパドル（描画・操作）', 'tests/presentation/admin/paddle-icon.browser.test.ts', 'test:browser', 'paddle-icon.browser.test.ts'],
    ['運営のパドル（タップ数え）', 'tests/presentation/admin/paddle-tap-counter.test.ts', 'test', 'paddle-tap-counter.test.ts'],
    ['運営と公開のパドルの同一性', 'tests/presentation/admin/paddle-parity.test.ts', 'test', 'paddle-parity.test.ts'],
    ['公開のパドル（描画）', 'tests/presentation/viewer/paddle-icon.browser.test.ts', 'test:browser', 'paddle-icon.browser.test.ts'],
    ['検査コマンドの試験（dist-check）', 'tests/scripts/dist-check.test.ts', 'test', 'dist-check.test.ts'],
  ];
  const unlisted = [];
  const noNames = [];
  for (const [label, path, command, needle] of expected) {
    it.check(existsSync(join(root, path)), `${label}: 試験ファイル ${path} がある`);
    const log = logOf(command);
    const listsNames = log !== null && /\.test\.(ts|sql)/.test(log);
    if (!listsNames) {
      noNames.push(`${label}（${command}）`);
      continue;
    }
    if (log.includes(needle)) {
      it.observe(`${label}: ${command} の実行結果の一覧に ${needle} が載っている`);
    } else {
      unlisted.push(`${label}（${needle}）`);
    }
  }
  if (noNames.length > 0) {
    it.observe(`実行結果のログにファイル名の列挙がないため、一覧への掲載は確認できなかった: ${noNames.join('、')}`);
  }
  it.check(unlisted.length === 0, `新しい振る舞いの試験ファイルが実行結果の一覧に載っている${unlisted.length > 0 ? `。載っていない: ${unlisted.join('、')}` : ''}`);
  const distCheckTest = logOf('test') ?? '';
  it.check(codes.test === 0 && (!/\.test\.ts/.test(distCheckTest) || /dist-check\.test\.ts/.test(distCheckTest)), '単体試験の結果に dist-check.test.ts が含まれ成功している（手順4）');
  if (noNames.length > 0) {
    it.scope('ログにファイル名の列挙がない検査コマンドについては、試験ファイルの存在と終了コード0のみ確認した（一覧への掲載は未確認）');
  }
});

/* ---------- REG-04: 手順書の順序・PIN の検索 ---------- */
await rec.item('REG-04', '手順書に順序（DBを先、画面を後）が書かれ、PINの値の検索結果が0件', async (it) => {
  const text = readText(join(root, 'docs', 'operations-checklist.md'));
  it.check(text !== null, 'docs/operations-checklist.md がある');
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex((l) => /^#{2,3} /.test(l) && /DB\s*が先/.test(l) && /画面が後/.test(l));
  it.check(start >= 0, '公開の順序の見出し（「DB が先、画面が後」）がある');
  let end = lines.findIndex((l, i) => i > start && /^#{2,3} /.test(l));
  end = end < 0 ? lines.length : end;
  const section = lines.slice(start, end).join('\n');
  it.observe(`見出し: ${lines[start].trim()}（${start + 1} 行目）`);
  const dbAt = section.search(/本番DB[^\n]*先に適用/);
  const uiAt = section.search(/main[^\n]*マージして画面を公開/);
  it.check(dbAt >= 0 && uiAt >= 0 && dbAt < uiAt, '節の中で「本番DBへ…先に適用」が「マージして画面を公開」より前に書かれている');
  // PIN の値の検索（件数のみ。値は記録しない）
  const names = ['EV_DEV_PIN', 'EV_TEAM_A_PIN', 'EV_TEAM_B_PIN', 'EV_FIXTURE_PIN', 'SUPABASE_TEST_ADMIN_PIN', 'SUPABASE_TEST_DEV_PIN'];
  const secrets = names.map((n) => process.env[n]).filter((v) => typeof v === 'string' && v.length >= 6);
  secrets.forEach(registerSecret);
  const files = [];
  const walk = (dir) => {
    if (!existsSync(dir)) {
      return;
    }
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) {
        walk(path);
      } else {
        files.push(path);
      }
    }
  };
  walk(RESULTS_DIR);
  walk(SHOTS_DIR);
  // この項目の記録自体の書き出しは finish の後のため、ここでは既存ファイルが対象
  let hits = 0;
  for (const file of files) {
    const buffer = readFileSync(file);
    for (const secret of secrets) {
      let from = 0;
      while ((from = buffer.indexOf(secret, from, 'latin1')) >= 0) {
        hits += 1;
        from += secret.length;
      }
    }
  }
  it.observe(`検索対象: results/・shots/ の ${files.length} ファイル、検索に使った PIN ${secrets.length} 種（値は記録しない）。ヒット ${hits} 件`);
  it.check(secrets.length > 0, 'PIN の値を環境変数から取得できた（検索が実行できた）');
  it.check(hits === 0, 'PIN の値のヒットが 0 件');
  it.scope('スクリーンショット（PNG）は画像のためバイト列の検索のみ（画像内の文字は検索できない。PIN 入力欄は password 型で値は画像に出ない前提）。リポジトリ本体は PIN が実行ごとの乱数のため検索対象外');
});

rec.finish();
