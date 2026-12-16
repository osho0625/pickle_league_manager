// ローカル Supabase（CI の supabase start）へ試験用チームを作る。接続先がローカルでなければ何もしない。
// 開発者PIN・運営PINは実行時に crypto で作り、環境変数（子プロセスへ渡す）とメモリだけで扱う。ファイル・ログには出さない。
import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import pg from 'pg';
import { registerSecret } from './harness.mjs';

const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost']);
const DEFAULT_DB_URL = 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';

/** 乱数の PIN（16進32文字。8〜64文字の形式を満たす）。 */
export function randomPin() {
  const pin = randomBytes(16).toString('hex');
  registerSecret(pin);
  return pin;
}

/** 乱数の添え字つきチームID（形式 ^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$、予約語に当たらない）。 */
export function randomTeamId(label) {
  return `ev-${label}-${randomBytes(3).toString('hex')}`.slice(0, 30);
}

/** DB へ接続する。SUPABASE_TEST_DB_URL（未設定なら既定）がローカルでなければ例外。 */
export async function connect() {
  const url = process.env.SUPABASE_TEST_DB_URL ?? DEFAULT_DB_URL;
  if (!LOCAL_HOSTS.has(new URL(url).hostname)) {
    throw new Error('接続先がローカルではないため、試験用データを作りません');
  }
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  return client;
}

async function withClient(fn) {
  const client = await connect();
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
}

/** 開発者PINのハッシュ（bcrypt cost 10。DB の set_dev_pin_hash が受ける $2a$ にそろえる）。 */
function devPinHash(pin) {
  return bcrypt.hashSync(pin, 10).replace(/^\$2b\$/, '$2a$');
}

/** 開発者PINを設定する（db-test と同じ接続で private.set_dev_pin_hash を呼ぶ）。 */
export async function setDevPin(devPin) {
  await withClient((client) => client.query('select private.set_dev_pin_hash($1)', [devPinHash(devPin)]));
}

function requireOk(result, what) {
  if (result?.ok !== true) {
    throw new Error(`${what}に失敗しました（code=${result?.code ?? 'unknown'}）`);
  }
}

/** 実際の dev RPC（dev_create_team）でチームを作る。運営PINは operatorPin。 */
export async function createTeam({ devPin, teamId, displayName, operatorPin }) {
  const result = await withClient((client) =>
    client.query('select public.dev_create_team($1, $2, $3, $4) as r', [devPin, teamId, displayName, operatorPin]),
  );
  requireOk(result.rows[0].r, `チーム ${teamId} の作成`);
  return { teamId, displayName, operatorPin };
}

/** 実際の dev RPC（dev_reset_operator_pin）で運営PINを再設定する（そのチームの保存済みトークンも失効する）。 */
export async function resetOperatorPin({ devPin, teamId, newPin }) {
  const result = await withClient((client) =>
    client.query('select public.dev_reset_operator_pin($1, $2, $3) as r', [devPin, teamId, newPin]),
  );
  requireOk(result.rows[0].r, `チーム ${teamId} の運営PIN再設定`);
}

/** 試験専用に、乱数の運営PINのチームを1つ作る（試験ごとに独立させるため）。 */
export async function createFreshTeam(devPin, label) {
  const operatorPin = randomPin();
  return createTeam({ devPin, teamId: randomTeamId(label), displayName: `証跡 ${label}`, operatorPin });
}

/** team_login RPC を直接呼び、結果の code だけを返す（トークンは返さない）。成功は 'OK'。 */
export async function teamLoginCode(teamId, pin) {
  const result = await withClient((client) => client.query('select public.team_login($1, $2) as r', [teamId, pin]));
  const r = result.rows[0].r;
  return r?.ok === true ? 'OK' : String(r?.code ?? 'unknown');
}

/** チームの表示モード（unselected / practice / match）。 */
export async function getMode(teamId) {
  return withClient(async (client) => {
    const result = await client.query('select mode from public.app_state where team_id = $1', [teamId]);
    return result.rows[0]?.mode ?? null;
  });
}

/** チームの練習名簿の人数。 */
export async function countPracticeMembers(teamId) {
  return withClient(async (client) => {
    const result = await client.query('select count(*)::int as n from public.practice_members where team_id = $1', [teamId]);
    return result.rows[0].n;
  });
}

/** チームに保存されている（失効していない）ログイントークンの数。 */
export async function countAdminTokens(teamId) {
  return withClient(async (client) => {
    const result = await client.query('select count(*)::int as n from private.admin_token where team_id = $1', [teamId]);
    return result.rows[0].n;
  });
}

/**
 * 全試験の共通の準備。開発者PINを設定し、チームA・Bを作る（運営PINは乱数。チームA・Bで別の値）。
 * 返す値のPINは環境変数で各試験スクリプトへ渡す（ファイル・ログには出さない）。
 */
export async function seedBase() {
  const devPin = randomPin();
  await setDevPin(devPin);
  const teamA = await createFreshTeam(devPin, 'a');
  const teamB = await createFreshTeam(devPin, 'b');
  return { devPin, teamA, teamB };
}

/** 試験スクリプトへ渡す環境変数（キー名は固定。値は PIN を含むためログに出さない）。 */
export function toEnv({ devPin, teamA, teamB }) {
  return {
    EV_DEV_PIN: devPin,
    EV_TEAM_A_ID: teamA.teamId,
    EV_TEAM_A_PIN: teamA.operatorPin,
    EV_TEAM_B_ID: teamB.teamId,
    EV_TEAM_B_PIN: teamB.operatorPin,
  };
}

/** 環境変数から試験用チームと PIN を読み、PIN を伏せ字の対象に登録する。 */
export function readSeedFromEnv() {
  const need = (name) => {
    const value = process.env[name];
    if (value === undefined || value === '') {
      throw new Error(`環境変数 ${name} がありません（run-all.mjs から実行してください）`);
    }
    return value;
  };
  const seed = {
    devPin: need('EV_DEV_PIN'),
    teamA: { teamId: need('EV_TEAM_A_ID'), operatorPin: need('EV_TEAM_A_PIN') },
    teamB: { teamId: need('EV_TEAM_B_ID'), operatorPin: need('EV_TEAM_B_PIN') },
  };
  [seed.devPin, seed.teamA.operatorPin, seed.teamB.operatorPin].forEach(registerSecret);
  return seed;
}

/* ================= 今回（ログイン選択欄・QRタブ）用の試験用チーム群 ================= */

/** 運営PINを実行時乱数で設定し直す（dev_reset_operator_pin）。新しいPINを返す（登録済みの伏せ字対象）。 */
export async function setRandomOperatorPin(devPin, teamId) {
  const newPin = randomPin();
  await resetOperatorPin({ devPin, teamId, newPin });
  return newPin;
}

/** 練習名簿を n 人入れる（名前は「選手01」…、性別は M/F 交互、参加は全員 true）。 */
export async function addPracticeRoster(teamId, n) {
  await withClient(async (client) => {
    for (let i = 0; i < n; i += 1) {
      await client.query(
        `insert into public.practice_members (team_id, id, name, gender, participating, position)
         values ($1, gen_random_uuid(), $2, $3, true, $4)`,
        [teamId, `選手${String(i + 1).padStart(2, '0')}`, i % 2 === 0 ? 'M' : 'F', i],
      );
    }
  });
}

/** チームの作成日時を指定の時刻にそろえる（選択欄の並び「作成日時の昇順→id の昇順」の試験用）。 */
export async function setCreatedAt(teamIds, isoTime) {
  await withClient((client) => client.query('update public.teams set created_at = $1 where id = any($2)', [isoTime, teamIds]));
}

/**
 * ログイン選択欄・QRタブ・練習のコート数の試験用チーム群を作る。全チームの運営PINは同じ乱数値（pin。ファイル・ログに出さない）。
 * 返す teams は { 役割: { teamId, displayName } }。
 *  dupA/dupB   表示名が同一（「同名クラブ」）の2チーム。選択欄で区別できるか
 *  long20      表示名が20文字ちょうど
 *  sameTime1/2 作成日時を同一にした2チーム（並びは id の昇順）
 *  noEvent     交流戦のイベントが無い（作成直後・モード未選択）
 *  r5 r8 r12 r16 r20  練習名簿が 5/8/12/16/20 人
 */
export async function seedLoginFixtures(devPin) {
  const pin = randomPin();
  const make = async (role, displayName) => {
    const teamId = randomTeamId(role);
    await createTeam({ devPin, teamId, displayName, operatorPin: pin });
    return { teamId, displayName };
  };
  const teams = {};
  teams.dupA = await make('dupa', '同名クラブ');
  teams.dupB = await make('dupb', '同名クラブ');
  teams.long20 = await make('long', '一二三四五六七八九十一二三四五六七八九十');
  teams.sameTime1 = await make('st1', '同時刻チーム甲');
  teams.sameTime2 = await make('st2', '同時刻チーム乙');
  teams.noEvent = await make('noev', 'イベント無しチーム');
  for (const n of [5, 8, 12, 16, 20]) {
    teams[`r${n}`] = await make(`r${n}`, `名簿${n}人`);
    await addPracticeRoster(teams[`r${n}`].teamId, n);
  }
  await setCreatedAt([teams.sameTime1.teamId, teams.sameTime2.teamId], '2026-01-01T00:00:00+00:00');
  return { pin, teams };
}

/** seedLoginFixtures の結果を試験スクリプトへ渡す環境変数（チームID・表示名は JSON、PIN は別の変数）。 */
export function fixturesToEnv({ pin, teams }) {
  return { EV_FIXTURE_PIN: pin, EV_FIXTURES: JSON.stringify(teams) };
}

/** 環境変数から seedLoginFixtures の結果を読む（PIN は伏せ字の対象に登録）。 */
export function readFixturesFromEnv() {
  const pin = process.env.EV_FIXTURE_PIN;
  const raw = process.env.EV_FIXTURES;
  if (!pin || !raw) {
    throw new Error('環境変数 EV_FIXTURE_PIN / EV_FIXTURES がありません（run-all.mjs から実行してください）');
  }
  registerSecret(pin);
  return { pin, teams: JSON.parse(raw) };
}
