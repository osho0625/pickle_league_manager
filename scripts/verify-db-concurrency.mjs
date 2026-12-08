/**
 * 運営PINの検証（private.check_team_pin）の同時実行を、実DBで確かめるスクリプト（`npm run verify:db-concurrency`）。
 *
 * 確かめること: 2つの接続が同時に同じチームのPINを検証したとき、後から来た側が team_pin 行のロックで待たされ、
 * 先の処理が確定した後に失敗回数を数える（並列リクエストで総当たり対策を回避されない）。
 * さらに、同じ OPEN 枠へ2人が同時に割り当てても片方だけが成功すること（イベント行の直列化）を確かめる。
 * pgTAP は1接続で動くため、これらの確認は2接続を使うこのスクリプトで行う。
 *
 * 試験用DBの状態を残さない:
 * - 実行のたびに、乱数のID・乱数のPINの仮のチームを作り、最後にチームごと削除する
 *   （イベント・現在状態・PIN・トークンは teams の削除で連鎖して消える）。既存のチームは一切変更しない。
 * 接続文字列は環境変数 SUPABASE_TEST_DB_URL から受け取る（このファイルに秘密を持たない）。
 */
import { randomBytes } from 'node:crypto';
import pg from 'pg';
import { redactConnection } from './lib/redact-connection.mjs';
import { tlsOption } from './lib/tls-option.mjs';

// 仮のチームID・PINは実行のたびに乱数で作る（値をリポジトリに含めない。試験用DBに一時的に登録して最後に消す）。
const TEMPORARY_TEAM_ID = `cc-verify-${randomBytes(4).toString('hex')}`;
const TEMPORARY_PIN = randomBytes(18).toString('hex');
const WRONG_PIN = `${randomBytes(9).toString('hex')}-wrong`;
const WAIT_MILLISECONDS = 1500;
const RACE_EVENT_ID = '00000000-0000-4000-8000-00000000c0c0';
const RACE_TRIALS = 8;
const EXIT_OK = 0;
const EXIT_FAILED = 1;
const EXIT_NOT_CONFIGURED = 2;

/**
 * 指定ミリ秒だけ待つ。
 * @param {number} milliseconds 待つ時間
 * @returns {Promise<void>}
 */
function sleep(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

/**
 * 条件を満たさなければ例外を投げる。
 * @param {boolean} condition 満たすべき条件
 * @param {string} message 満たさないときの説明
 */
function assert(condition, message) {
  if (!condition) throw new Error(`確認に失敗: ${message}`);
}

/**
 * 仮のチーム（teams・app_state・運営PIN）を作る。
 * @param {pg.Client} client 接続済みのクライアント
 * @returns {Promise<void>}
 */
async function createTemporaryTeam(client) {
  await client.query('insert into public.teams (id, display_name) values ($1, $2)', [TEMPORARY_TEAM_ID, '競合試験']);
  await client.query('insert into public.app_state (team_id) values ($1)', [TEMPORARY_TEAM_ID]);
  await client.query('select private.set_team_pin($1, $2)', [TEMPORARY_TEAM_ID, TEMPORARY_PIN]);
}

/**
 * PIN 検証の同時実行の確認を行う。
 * @param {pg.Client} first 先に PIN を検証する接続
 * @param {pg.Client} second 後から PIN を検証する接続
 * @returns {Promise<string[]>} 確認できた内容
 */
async function verifyPinConcurrency(first, second) {
  const confirmed = [];
  const sql = 'select private.check_team_pin($1, $2) as r';
  await first.query('begin');
  const firstResult = await first.query(sql, [TEMPORARY_TEAM_ID, WRONG_PIN]);
  assert(firstResult.rows[0].r.code === 'PIN_INVALID', '先の接続が PIN_INVALID を返す');
  await second.query('begin');
  const secondPid = (await second.query('select pg_backend_pid() as pid')).rows[0].pid;
  let secondDone = false;
  const secondPromise = second.query(sql, [TEMPORARY_TEAM_ID, WRONG_PIN]).finally(() => {
    secondDone = true;
  });
  await sleep(WAIT_MILLISECONDS);
  assert(!secondDone, '後の接続は、先の処理が終わるまで待たされる');
  const waiting = await first.query('select wait_event_type as type from pg_stat_activity where pid = $1', [secondPid]);
  assert(waiting.rows[0]?.type === 'Lock', '後の接続の待ち種別が Lock（PIN行のロック待ち）');
  confirmed.push('後の接続は PIN 行のロックで待たされる');
  await first.query('commit');
  const secondResult = await secondPromise;
  assert(secondResult.rows[0].r.code === 'PIN_INVALID', '後の接続は先の処理の後に PIN_INVALID を返す');
  await second.query('commit');
  const failed = await first.query('select failed_count as n from private.team_pin where team_id = $1', [TEMPORARY_TEAM_ID]);
  assert(failed.rows[0]?.n === 2, '失敗回数が2回分、取りこぼしなく加算される（2回）');
  confirmed.push('2回の同時失敗が取りこぼしなく数えられる（失敗回数 2）');
  return confirmed;
}

/**
 * 同じ OPEN 枠へ2人が同時に割り当てを試みても、片方だけが成功することを確かめる。
 * 試験用のイベントは仮のチームの下に自分で作り、仮のチームの削除で消える。
 * @param {pg.Client} first 1つ目の接続
 * @param {pg.Client} second 2つ目の接続
 * @returns {Promise<string>} 確認できた内容
 */
async function verifyAssignRace(first, second) {
  const call = (client, sql, params) => client.query(sql, params).then((result) => result.rows[0].r);
  const login = await call(first, 'select public.team_login($1, $2) as r', [TEMPORARY_TEAM_ID, TEMPORARY_PIN]);
  assert(login.ok === true && typeof login.token === 'string', '仮のチームでログインしてトークンを得られる');
  const token = login.token;
  const matches = [];
  for (let round = 1; round <= RACE_TRIALS; round += 1) {
    matches.push({ round, court: 'A', slots: ['山田', '田中', null, '鈴木'] });
  }
  const created = await call(first, 'select public.admin_create_event($1, $2, $3) as r', [token, RACE_EVENT_ID, '競合試験']);
  assert(created.ok === true, '試験用イベントを作成できる');
  const imported = await call(first, 'select public.admin_import_match_table($1, $2, $3::jsonb, $4::jsonb) as r', [
    token,
    RACE_EVENT_ID,
    JSON.stringify(matches),
    JSON.stringify({ members: ['山田', '田中', '小林', '鈴木', '渡辺'], absent: [] }),
  ]);
  assert(imported.ok === true, '試験用の試合表と名簿を登録できる');
  for (let round = 1; round <= RACE_TRIALS; round += 1) {
    const sql = 'select public.admin_assign_rest_player($1, $2, $3, $4, $5, $6) as r';
    const [a, b] = await Promise.all([
      call(first, sql, [token, RACE_EVENT_ID, round, 'A', 2, '小林']),
      call(second, sql, [token, RACE_EVENT_ID, round, 'A', 2, '渡辺']),
    ]);
    const outcomes = [a, b].map((r) => (r.ok ? 'ok' : r.code)).sort();
    assert(outcomes.join(',') === 'SLOT_NOT_OPEN,ok', `ラウンド${round}: 同時の割当は片方だけ成功する（結果: ${outcomes.join(',')}）`);
  }
  return `同じ枠への同時の割当は${RACE_TRIALS}回とも片方だけ成功し、もう片方は SLOT_NOT_OPEN になる`;
}

/**
 * スクリプト本体。
 * @returns {Promise<number>} 終了コード
 */
async function main() {
  const connectionString = process.env.SUPABASE_TEST_DB_URL;
  if (!connectionString) {
    console.error('環境変数 SUPABASE_TEST_DB_URL（試験用DBの接続文字列）が未設定です。');
    return EXIT_NOT_CONFIGURED;
  }
  const options = { connectionString, ssl: tlsOption(connectionString, process.env) };
  const first = new pg.Client(options);
  const second = new pg.Client(options);
  let teamCreated = false;
  try {
    await Promise.all([first.connect(), second.connect()]);
    await createTemporaryTeam(first);
    teamCreated = true;
    const confirmed = await verifyPinConcurrency(first, second);
    confirmed.push(await verifyAssignRace(first, second));
    for (const line of confirmed) console.log(`OK ${line}`);
    console.log('（仮のチームを作成して確認し、削除しました）');
    return EXIT_OK;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`同時実行の確認に失敗しました: ${redactConnection(message, connectionString)}`);
    return EXIT_FAILED;
  } finally {
    await first.query('rollback').catch(() => undefined);
    await second.query('rollback').catch(() => undefined);
    if (teamCreated) {
      // 仮のチームだけを消す（イベント・現在状態・PIN・トークンは外部キーの連鎖で消える）。既存のチームには触れない。
      await first.query('delete from public.teams where id = $1', [TEMPORARY_TEAM_ID]).catch((error) => {
        console.error(`仮のチームの削除に失敗しました。手動で public.teams（${TEMPORARY_TEAM_ID}）を確認してください: ${String(error)}`);
        process.exitCode = EXIT_FAILED;
      });
    }
    await Promise.all([first.end().catch(() => undefined), second.end().catch(() => undefined)]);
  }
}

const exitCode = await main();
process.exitCode = process.exitCode || exitCode;
