/**
 * 移行リハーサル（CI の db-test の最後に実行する。`node scripts/rehearse-migration.mjs`）。
 *
 * 旧マイグレーション10本（〜20261205200000）まで適用した DB に、本番相当のシード
 * （supabase/tests/rehearsal/prod-like-seed.sql）を流し、新マイグレーション（20261210100000_team_mode.sql）を
 * `supabase migration up`（本番の `supabase db push` と同じ経路）で適用して、前後を比べる。
 * 設計: delta-design-tests.md 6.2。AC-006〜010・M-3（bcrypt と crypt の互換）・C-2（失敗の原子性）。
 *
 * - 安全装置: SUPABASE_TEST_DB_URL のホストが 127.0.0.1／localhost でなければ、何もせず即終了する（本番に向けて実行できない）。
 * - このスクリプトは DB を作り直す（`supabase db reset`）ため、pgTAP・統合試験の後に実行する。
 * - 出力は項目ごとの OK／NG だけ。PIN・ハッシュ・接続文字列の値は出さない。NG があれば終了コード1。
 * - 試験用 PIN は実行のたびに乱数で作る（固定値を置かない）。
 */
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { hashPin } from './lib/hash-pin.mjs';
import { redactConnection } from './lib/redact-connection.mjs';

const OLD_VERSION = '20261205200000';
const SEED_PATH = fileURLToPath(new URL('../supabase/tests/rehearsal/prod-like-seed.sql', import.meta.url));
const EVENT_ID = '00000000-0000-4000-8000-00000000ee01';
const TEAM_ID = 'kpc-yokohama';
const EXIT_OK = 0;
const EXIT_FAILED = 1;
const SUPABASE_BIN = process.env.SUPABASE_BIN ?? 'supabase';

const connectionString = process.env.SUPABASE_TEST_DB_URL ?? '';
let failures = 0;

/** 1項目の結果を表示する（値は出さない）。 */
function report(name, ok) {
  console.log(`${ok ? 'OK' : 'NG'} ${name}`);
  if (!ok) failures += 1;
}

/** 試験用 PIN（8〜64文字・制御文字なし）。実行のたびに乱数で作る。 */
function randomPin(prefix) {
  return `${prefix}-${randomBytes(12).toString('hex')}`;
}

/** supabase CLI を実行する。失敗したら例外（メッセージは伏字にする）。 */
function supabase(args) {
  try {
    execFileSync(SUPABASE_BIN, args, { stdio: 'pipe', shell: process.platform === 'win32' });
  } catch (error) {
    const stderr = error?.stderr ? String(error.stderr) : '';
    const wrapped = new Error(redactConnection(`supabase ${args.join(' ')} が失敗しました: ${stderr.split('\n').slice(-6).join(' ')}`, connectionString));
    wrapped.cause = undefined;
    throw wrapped;
  }
}

/** 接続して処理を実行し、必ず切断する。 */
async function withClient(work) {
  const client = new pg.Client({ connectionString });
  await client.connect();
  try {
    return await work(client);
  } finally {
    await client.end().catch(() => undefined);
  }
}

/** 旧マイグレーション10本までの状態に戻す。 */
function resetToOld() {
  supabase(['db', 'reset', '--version', OLD_VERSION]);
}

/** 旧スキーマにシードと旧運営 PIN を入れる。 */
async function seedOld(client, oldPin) {
  await client.query(await readFile(SEED_PATH, 'utf8'));
  await client.query('select private.set_admin_pin($1)', [oldPin]);
}

/** 移行前の記録（件数・スナップショット・全試合の4名前・PIN ハッシュ）。 */
async function recordBefore(client) {
  const count = async (table) => Number((await client.query(`select count(*) as n from public.${table}`)).rows[0].n);
  const snapshot = (await client.query('select public.get_snapshot($1::uuid) as s', [null])).rows[0].s;
  const slots = (await client.query(
    'select round, court, slot_p1a, slot_p1b, slot_p2a, slot_p2b from public.matches order by event_id, round, court')).rows;
  const hash = (await client.query('select pin_hash from private.admin_pin')).rows[0]?.pin_hash ?? null;
  return {
    events: await count('events'), roster: await count('roster_members'), matches: await count('matches'),
    snapshot, slots, hash,
  };
}

/** JSON から team_id の項目を（入れ子も含めて）取り除く。移行前後の比較で、新しい項目だけを無視するため。 */
function stripTeamId(value) {
  if (Array.isArray(value)) return value.map(stripTeamId);
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).filter(([key]) => key !== 'team_id').map(([key, v]) => [key, stripTeamId(v)]));
  }
  return value;
}

/** 例外にならずに、SQL の例外コード（SQLSTATE）を返す。成功なら null。 */
async function sqlState(client, sql) {
  await client.query('begin');
  try {
    await client.query(sql);
    return null;
  } catch (error) {
    return error?.code ?? 'UNKNOWN';
  } finally {
    await client.query('rollback').catch(() => undefined);
  }
}

/** 手順1〜4: 本番相当のデータへの移行と、その結果の検証。 */
async function rehearseNormalMigration() {
  const oldPin = randomPin('rh-op');
  const devPin = randomPin('rh-dev');
  resetToOld();
  const before = await withClient(async (client) => {
    await seedOld(client, oldPin);
    return recordBefore(client);
  });
  supabase(['migration', 'up']);
  await withClient(async (client) => {
    const n = async (sql, params = []) => Number((await client.query(sql, params)).rows[0].n);
    // ① 件数が移行前と一致し、全 events が kpc-yokohama
    report('件数: events が移行前と一致', (await n('select count(*) as n from public.events')) === before.events);
    report('件数: roster_members が移行前と一致', (await n('select count(*) as n from public.roster_members')) === before.roster);
    report('件数: matches が移行前と一致', (await n('select count(*) as n from public.matches')) === before.matches);
    report('events の全行が kpc-yokohama に属する',
      (await n('select count(*) as n from public.events where team_id is distinct from $1', [TEAM_ID])) === 0);
    const slotsAfter = (await client.query(
      'select round, court, slot_p1a, slot_p1b, slot_p2a, slot_p2b from public.matches order by event_id, round, court')).rows;
    report('全試合の4名前が移行前と一致', JSON.stringify(slotsAfter) === JSON.stringify(before.slots));
    // ② ハッシュ移送: 同じ PIN が通り、誤 PIN は PIN_INVALID
    report('team_pin へのハッシュ移送（pin_hash が移行前と同一）',
      (await n('select count(*) as n from private.team_pin where team_id = $1 and pin_hash = $2', [TEAM_ID, before.hash])) === 1);
    const login = (await client.query('select public.team_login($1, $2) as r', [TEAM_ID, oldPin])).rows[0].r;
    report('team_login: 移行前の PIN で成功（AC-008）', login?.ok === true && typeof login.token === 'string');
    const wrong = (await client.query('select public.team_login($1, $2) as r', [TEAM_ID, randomPin('rh-wrong')])).rows[0].r;
    report('team_login: 誤 PIN は PIN_INVALID', wrong?.code === 'PIN_INVALID');
    // ③ スナップショットが移行前と（team_id を除き）一致。書き込みの前に比べる
    const snapshot = (await client.query('select public.get_snapshot($1) as s', [TEAM_ID])).rows[0].s;
    report('get_snapshot: 移行前の JSON と（team_id を除き）一致',
      JSON.stringify(stripTeamId(snapshot)) === JSON.stringify(stripTeamId(before.snapshot)));
    // ③ トークンで主要 RPC が成功する（ラウンドを変えて戻す）
    const token = login?.token ?? '';
    const forward = (await client.query('select public.admin_set_current_round($1, $2::uuid, 3) as r', [token, EVENT_ID])).rows[0].r;
    const back = (await client.query('select public.admin_set_current_round($1, $2::uuid, 2) as r', [token, EVENT_ID])).rows[0].r;
    report('admin_set_current_round: トークンで成功', forward?.ok === true && back?.ok === true);
    // ④ get_team の mode
    const team = (await client.query('select public.get_team($1) as r', [TEAM_ID])).rows[0].r;
    report('get_team: mode は match', team?.team?.mode === 'match');
    // ⑤ 旧 RPC がない
    report('旧 admin_verify_pin がない', (await client.query("select to_regprocedure('public.admin_verify_pin(text)') as f")).rows[0].f === null);
    report('p_pin 署名の admin_* がない',
      (await n("select count(*) as n from pg_proc where pronamespace = 'public'::regnamespace and proname like 'admin\\_%' and proargnames[1] = 'p_pin'")) === 0);
    // ⑥ 開発者 PIN: scripts/lib/hash-pin.mjs のハッシュを投入 → dev_login が成功し、別の PIN は DEV_PIN_INVALID（M-3）
    await client.query('select private.set_dev_pin_hash($1)', [hashPin(devPin)]);
    const devOk = (await client.query('select public.dev_login($1) as r', [devPin])).rows[0].r;
    const devNg = (await client.query('select public.dev_login($1) as r', [randomPin('rh-wrong')])).rows[0].r;
    report('dev_login: hash-pin のハッシュで成功（bcrypt と crypt の互換）', devOk?.ok === true);
    report('dev_login: 別の PIN は DEV_PIN_INVALID', devNg?.code === 'DEV_PIN_INVALID');
    // ⑦ anon が teams・private に到達できない
    report('anon は teams を直接読めない（42501）', (await sqlState(client, 'set local role anon; select * from public.teams')) === '42501');
    report('anon は private.team_pin を読めない', (await sqlState(client, 'set local role anon; select * from private.team_pin')) !== null);
  });
}

/** 手順5・6: 失敗の原子性（部分適用がない）。 */
async function rehearseAtomicity(label, prepare) {
  const oldPin = randomPin('rh-op');
  resetToOld();
  const before = await withClient(async (client) => {
    await seedOld(client, oldPin);
    await prepare(client);
    return recordBefore(client).catch(() => null);
  });
  let failed = false;
  try {
    supabase(['migration', 'up']);
  } catch {
    failed = true;
  }
  report(`${label}: migration up が失敗する`, failed);
  await withClient(async (client) => {
    const exists = async (name) => (await client.query('select to_regclass($1) as r', [name])).rows[0].r !== null;
    const count = async (table) => Number((await client.query(`select count(*) as n from public.${table}`)).rows[0].n);
    report(`${label}: teams が作られていない（部分適用なし）`, !(await exists('public.teams')));
    report(`${label}: 件数が変わらない`,
      before !== null && (await count('events')) === before.events && (await count('roster_members')) === before.roster
      && (await count('matches')) === before.matches);
  });
  return before;
}

/** 手順7: 空の DB（events が0行・admin_pin も0行）へは成功する（CI の db reset と同じ条件）。 */
async function rehearseEmptyDatabase() {
  resetToOld();
  supabase(['migration', 'up']);
  await withClient(async (client) => {
    const n = async (sql) => Number((await client.query(sql)).rows[0].n);
    report('空の DB: migration up が成功し kpc-yokohama がある', (await n("select count(*) as n from public.teams where id = 'kpc-yokohama'")) === 1);
    report('空の DB: app_state が作られている', (await n("select count(*) as n from public.app_state where team_id = 'kpc-yokohama'")) === 1);
    report('空の DB: team_pin は0行', (await n('select count(*) as n from private.team_pin')) === 0);
  });
}

async function main() {
  if (!connectionString) {
    console.error('環境変数 SUPABASE_TEST_DB_URL が未設定です。');
    return EXIT_FAILED;
  }
  let host = '';
  try {
    host = new URL(connectionString).hostname;
  } catch {
    console.error('SUPABASE_TEST_DB_URL を解釈できません。');
    return EXIT_FAILED;
  }
  if (host !== '127.0.0.1' && host !== 'localhost') {
    console.error('SUPABASE_TEST_DB_URL のホストがローカルではないため、移行リハーサルを実行しません（本番に向けて実行できません）。');
    return EXIT_FAILED;
  }
  try {
    await rehearseNormalMigration();
    // (5) practice_sessions に1行ある → 失敗
    await rehearseAtomicity('practice_sessions に行がある', async (client) => {
      await client.query(
        "insert into public.practice_sessions (id, name, session_date, payload, member_count, round_count) values ($1, 'x', '2026-12-01', '{}'::jsonb, 0, 0)",
        ['00000000-0000-4000-8000-00000000ee99']);
    });
    // (6) events に行があり admin_pin が0行 → 失敗
    await rehearseAtomicity('events に行があり運営PINが0行', async (client) => {
      await client.query('delete from private.admin_pin');
    });
    await rehearseEmptyDatabase();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`移行リハーサルが異常終了しました: ${redactConnection(message, connectionString)}`);
    return EXIT_FAILED;
  }
  console.log(failures === 0 ? '\n移行リハーサル: すべて OK' : `\n移行リハーサル: ${failures} 件 NG`);
  return failures === 0 ? EXIT_OK : EXIT_FAILED;
}

process.exitCode = await main();
