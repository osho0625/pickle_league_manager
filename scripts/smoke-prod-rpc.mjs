/**
 * 本番の動作確認スクリプト（チーム化後の新スキーマ専用。実行は、本番へマイグレーション `20261210100000_team_mode` を適用した直後に開発者が1回だけ行う）。
 * 設計: changes/202612071524-team-mode-redesign/delta-design-release.md 3章・6章（手順6-1）。
 *
 * 目的: team_login でトークンを取り、試験用の新しいイベントだけを使って admin_* の主要 RPC と get_snapshot(p_team_id, p_event_id) が
 *       本番で動くことを1回ずつ確かめる。続けて team_logout・旧トークンの拒否（TOKEN_INVALID）・移行前後の一致（AC-007）を確かめる。
 *       実際のイベント・現在のイベントには触れない（現在イベントを切り替える RPC は呼ばない）。開発者用 RPC（dev_*）は呼ばない。
 * 入力（環境変数。値をファイル・出力・ログに出さない）: SUPABASE_URL・SUPABASE_PUBLISHABLE_KEY・ADMIN_PIN_VALUE（運営 PIN）・TEAM_ID（例 kpc-yokohama）。
 *       任意: SNAPSHOT_BEFORE_PATH（snapshot-prod-before.mjs の出力。既定は一時フォルダの snapshot-prod-before.json）。
 *       足りないときは、足りない変数名だけを示して終了する。秘密キー（sb_secret_・service_role）は使わず終了する。
 *       開発者 PIN（DEV_PIN_VALUE）は受け取らない。
 * 失敗した時点で止め、以降の手順は実行しない。トークンはログアウトして終える。終了コード: すべて成功なら 0、1つでも失敗なら 1。
 * 限界: 1回ずつの実行のため、原子性・同時実行・権限の拒否系（誤 PIN・ロック）は確かめられない（db-test の pgTAP で確認する）。
 * 後片付け: admin_* にイベントの削除 RPC は無い。終了時に表示する削除 SQL を、SQL Editor で手動実行する（末尾の表示を参照）。
 */
import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { compareSummaries, isSummary, summarizeSnapshot } from './lib/prod-snapshot.mjs';

const REQUIRED_VARIABLES = ['SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY', 'ADMIN_PIN_VALUE', 'TEAM_ID'];
/** チーム ID の形式（マイグレーションの team_login と同じ。表示する SQL に入れるため、形式を確かめてから使う）。 */
const TEAM_ID_PATTERN = /^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/;
const DEFAULT_BEFORE_FILE = 'snapshot-prod-before.json';
const SECRET_PREFIX = 'sb_secret_';
const SERVICE_ROLE = 'service_role';
const JWT_PART_COUNT = 3;
const REQUEST_TIMEOUT_MS = 15_000;
const EVENT_NAME = '【試験・削除可】名簿とOPEN伝播の動作確認';
const ROUND_COUNT_FOR_LIMIT = 13;
const LIMIT_PLAYER_COUNT = 101;
const PLAYERS_PER_MATCH = 4;
const PLAYERS_PER_ROUND = PLAYERS_PER_MATCH * 2;

/** 確認の失敗。メッセージには手順名と結果コードだけを入れ、PIN・キー・名簿の名前を入れない。 */
class SmokeError extends Error {}

// ---------------------------------------------------------------------
// D-058-1: 環境変数の検証とクライアント生成（値を出力しない）
// ---------------------------------------------------------------------

/** JWT 形式のキーの role を読む。読めなければ null。 */
function readJwtRole(key) {
  const parts = key.split('.');
  if (parts.length !== JWT_PART_COUNT) {
    return null;
  }
  try {
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    return typeof payload?.role === 'string' ? payload.role : null;
  } catch {
    return null;
  }
}

/**
 * 環境変数を読んで検証する。足りない・不正なときは、変数名だけを示して SmokeError にする。
 * @param {Record<string, string | undefined>} env
 */
function readEnvironment(env) {
  const missing = REQUIRED_VARIABLES.filter((name) => (env[name] ?? '') === '');
  if (missing.length > 0) {
    throw new SmokeError(`環境変数が足りません: ${missing.join('、')}`);
  }
  const url = env.SUPABASE_URL;
  const key = env.SUPABASE_PUBLISHABLE_KEY;
  if (!url.startsWith('https://')) {
    throw new SmokeError('SUPABASE_URL は https:// で始まる値にしてください');
  }
  if (key.startsWith(SECRET_PREFIX) || readJwtRole(key) === SERVICE_ROLE) {
    throw new SmokeError('SUPABASE_PUBLISHABLE_KEY に秘密キーが設定されています。公開キーを使ってください（実行を中止しました）');
  }
  const teamId = env.TEAM_ID;
  if (!TEAM_ID_PATTERN.test(teamId)) {
    throw new SmokeError('TEAM_ID の形式が正しくありません（小文字英数字とハイフン、3〜30文字）');
  }
  const beforePath = (env.SNAPSHOT_BEFORE_PATH ?? '') === '' ? join(tmpdir(), DEFAULT_BEFORE_FILE) : env.SNAPSHOT_BEFORE_PATH;
  return { url, key, pin: env.ADMIN_PIN_VALUE, teamId, beforePath };
}

/** 保存・自動更新をしないクライアントを作る。 */
function createSmokeClient(config) {
  return createClient(config.url, config.key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
}

/** RPC を1回呼ぶ。通信・権限のエラーは、コードだけを示す SmokeError にする（エラーの本文は出さない）。 */
async function callRpc(client, name, args) {
  let response;
  try {
    response = await client.rpc(name, args).abortSignal(AbortSignal.timeout(REQUEST_TIMEOUT_MS));
  } catch (cause) {
    throw new SmokeError(`${name}: 通信に失敗しました`, { cause });
  }
  if (response.error !== null) {
    throw new SmokeError(`${name}: エラー応答（code=${response.error.code ?? '不明'}）`);
  }
  return response.data;
}

/** 成功の戻り（ok: true）を取り出す。失敗なら code だけを示して SmokeError にする。 */
function expectOk(name, data) {
  if (data?.ok !== true) {
    throw new SmokeError(`${name}: 失敗が返りました（code=${data?.code ?? '不明'}）`);
  }
  return data;
}

/** 失敗の戻りが指定の code であることを確かめる。 */
function expectFailure(name, data, code) {
  if (data?.ok !== false || data.code !== code) {
    throw new SmokeError(`${name}: ${code} の失敗を期待しましたが、ok=${String(data?.ok)}・code=${data?.code ?? 'なし'} でした`);
  }
  return data;
}

/** 想定外の例外は握りつぶさず、種類（例外名）だけを添えて表示する（メッセージには PIN・キーが入りうるため本文は出さない）。 */
function unexpectedMessage(summary, error) {
  return `${summary}（${error instanceof Error ? error.name : typeof error}）`;
}

/** 条件を確かめる。成り立たなければ、値を含まない説明で SmokeError にする。 */
function check(condition, description) {
  if (!condition) {
    throw new SmokeError(description);
  }
}

/** オブジェクトのキーを並べ替えた形にする（jsonb は同じ内容でもキーの並びが異なるため）。 */
function canonical(value) {
  if (Array.isArray(value)) {
    return value.map(canonical);
  }
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value).sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0));
    return Object.fromEntries(entries.map(([key, item]) => [key, canonical(item)]));
  }
  return value;
}

/** 値の等しさを、キーの並びを無視した JSON 表現で比べる（失敗の説明には値を入れない）。 */
function sameJson(left, right) {
  return JSON.stringify(canonical(left)) === JSON.stringify(canonical(right));
}

// ---------------------------------------------------------------------
// 試験データ（3ラウンド×2コート。10人。名前は試験用の記号で、実在の名簿とは関係しない）
//   X（欠席者になる人）: ラウンド1・2・3 に登場。Y（休憩者）: ラウンド1・2 は休憩、ラウンド3 に登場（名簿に入る）。
//   ラウンド1・2 の休憩者は Y と 試験10、ラウンド3 の休憩者は 試験07・試験08。
// ---------------------------------------------------------------------
const PLAYERS = Array.from({ length: 10 }, (_, index) => `試験${String(index + 1).padStart(2, '0')}`);
const ABSENT_PLAYER = PLAYERS[0];
const REST_PLAYER = PLAYERS[8];
const EXTRA_MEMBER = '試験11';

/** 1試合（slots は [ペア1の1人目, ペア1の2人目, ペア2の1人目, ペア2の2人目]）。 */
function match(round, court, indexes, names = PLAYERS) {
  return { round, court, slots: indexes.map((index) => names[index]) };
}

const MATCHES = [
  match(1, 'A', [0, 1, 2, 3]),
  match(1, 'B', [4, 5, 6, 7]),
  match(2, 'A', [0, 2, 4, 6]),
  match(2, 'B', [1, 3, 5, 7]),
  match(3, 'A', [0, 8, 1, 9]),
  match(3, 'B', [2, 4, 3, 5]),
];

/** 試験データの試合表を、指定した枠だけ書き換えた形にする。changes: `{ 'ラウンド|コート|位置': 名前 or null }`。 */
function expectedMatches(changes = {}) {
  return MATCHES.map((entry) => ({
    ...entry,
    slots: entry.slots.map((slot, position) => {
      const key = `${entry.round}|${entry.court}|${position}`;
      return Object.hasOwn(changes, key) ? changes[key] : slot;
    }),
  }));
}

/** 名簿の上限（100名）を超える101名の試合表（13ラウンド×2コート。最終ラウンドの空きは先頭の名前を使う）。 */
function buildLimitMatches() {
  const names = Array.from({ length: LIMIT_PLAYER_COUNT }, (_, index) => `選手${String(index + 1).padStart(3, '0')}`);
  const matches = [];
  for (let round = 1; round <= ROUND_COUNT_FOR_LIMIT; round += 1) {
    for (const [courtIndex, court] of ['A', 'B'].entries()) {
      const start = (round - 1) * PLAYERS_PER_ROUND + courtIndex * PLAYERS_PER_MATCH;
      matches.push({ round, court, slots: Array.from({ length: PLAYERS_PER_MATCH }, (_, offset) => names[(start + offset) % LIMIT_PLAYER_COUNT]) });
    }
  }
  return matches;
}

// ---------------------------------------------------------------------
// 手順の共通部品
// ---------------------------------------------------------------------

/** get_snapshot で試験用イベントの現在の状態を読む。 */
async function fetchSnapshot(ctx) {
  const snapshot = await callRpc(ctx.client, 'get_snapshot', { p_team_id: ctx.teamId, p_event_id: ctx.eventId });
  check(snapshot?.event?.id === ctx.eventId, 'get_snapshot: 試験用イベントを読めませんでした');
  return snapshot;
}

/** スナップショットの試合表を、試験データと同じ形（ラウンド・コート順）にする。 */
function matchesOf(snapshot) {
  const list = Array.isArray(snapshot.matches) ? snapshot.matches : [];
  return list.map(({ round, court, slots }) => ({ round, court, slots }));
}

/** 試合表・名簿・欠席者がすべて期待どおりかを確かめる。 */
function checkSnapshot(snapshot, expected) {
  check(sameJson(matchesOf(snapshot), expected.matches), 'get_snapshot: 試合表（matches）が期待と異なります');
  check(sameJson(snapshot.roster?.members, expected.members), 'get_snapshot: 名簿（roster.members）が期待と異なります');
  check(sameJson(snapshot.roster?.absent, expected.absent), 'get_snapshot: 欠席者（roster.absent）が期待と異なります');
}

/** 取込 RPC を呼ぶ。roster が undefined ならキーを省略し、それ以外（null を含む）は p_roster として送る。 */
function importMatchTable(ctx, matches, roster) {
  const args = { p_token: ctx.token, p_event_id: ctx.eventId, p_matches: matches };
  if (roster !== undefined) {
    args.p_roster = roster;
  }
  return callRpc(ctx.client, 'admin_import_match_table', args);
}

/** 枠を指す引数。 */
function slotArgs(ctx, round, court, position) {
  return { p_token: ctx.token, p_event_id: ctx.eventId, p_round: round, p_court: court, p_position: position };
}

// ---------------------------------------------------------------------
// 手順0 ログイン（team_login。トークンは出力しない）
// ---------------------------------------------------------------------
async function login(ctx) {
  const data = await callRpc(ctx.client, 'team_login', { p_team_id: ctx.teamId, p_pin: ctx.pin });
  expectOk('team_login', data);
  check(typeof data.token === 'string' && data.token !== '', 'team_login: トークンが返りませんでした');
  ctx.token = data.token;
  return 'ログインしてトークンを取得しました（値は表示しません）';
}
// ---------------------------------------------------------------------
// D-058-2: 手順1 試験用イベントの作成（admin_set_current_event は呼ばない）
// ---------------------------------------------------------------------
async function createTestEvent(ctx) {
  expectOk('admin_create_event', await callRpc(ctx.client, 'admin_create_event', { p_token: ctx.token, p_event_id: ctx.eventId, p_name: EVENT_NAME }));
  await fetchSnapshot(ctx);
  return '試験用イベントを作成しました';
}

// ---------------------------------------------------------------------
// D-058-3: 手順2 取込と名簿（p_roster の省略と JSON null の両方）
// ---------------------------------------------------------------------
async function importAndCheckRoster(ctx) {
  const expected = { matches: expectedMatches(), members: PLAYERS, absent: [] };
  const omitted = expectOk('admin_import_match_table（p_roster 省略）', await importMatchTable(ctx, MATCHES));
  check(omitted.round_count === 3 && omitted.roster_count === PLAYERS.length, 'admin_import_match_table: ラウンド数・出場者数が期待と異なります');
  const snapshot = await fetchSnapshot(ctx);
  checkSnapshot(snapshot, expected);
  check(sameJson(snapshot.roster.team1, PLAYERS) && sameJson(snapshot.roster.team2, []), 'get_snapshot: roster.team1・team2 が従来の形ではありません');
  expectOk('admin_import_match_table（p_roster: null）', await importMatchTable(ctx, MATCHES, null));
  checkSnapshot(await fetchSnapshot(ctx), expected);
  return '名簿を試合表から作成（省略・null の両方で同じ結果）';
}

// ---------------------------------------------------------------------
// D-058-4: 手順3 OPEN 伝播（admin_open_slot_from_round）
// ---------------------------------------------------------------------
async function openFromRound(ctx) {
  const outcome = expectOk('admin_open_slot_from_round', await callRpc(ctx.client, 'admin_open_slot_from_round', slotArgs(ctx, 2, 'A', 0)));
  const slots = [
    { round: 2, court: 'A', position: 0 },
    { round: 3, court: 'A', position: 0 },
  ];
  check(outcome.name === ABSENT_PLAYER && sameJson(outcome.slots, slots) && outcome.previous_absent_from_round === null, 'admin_open_slot_from_round: 戻りが期待と異なります');
  ctx.opened = outcome;
  const changes = { '2|A|0': null, '3|A|0': null };
  checkSnapshot(await fetchSnapshot(ctx), {
    matches: expectedMatches(changes),
    members: PLAYERS,
    absent: [{ name: ABSENT_PLAYER, from_round: 2 }],
  });
  return 'ラウンド2・3 の同名の枠だけが OPEN になり、欠席の記録が入りました（ラウンド1は変わらず）';
}

// ---------------------------------------------------------------------
// D-058-5: 手順4 欠席者の拒否と休憩者の割当（admin_assign_rest_player）
// ---------------------------------------------------------------------
async function assignRestPlayers(ctx) {
  const assign = (name) => callRpc(ctx.client, 'admin_assign_rest_player', { ...slotArgs(ctx, 2, 'A', 0), p_name: name });
  expectFailure('admin_assign_rest_player（欠席者）', await assign(ABSENT_PLAYER), 'NOT_REST_PLAYER');
  expectOk('admin_assign_rest_player（休憩者）', await assign(REST_PLAYER));
  checkSnapshot(await fetchSnapshot(ctx), {
    matches: expectedMatches({ '2|A|0': REST_PLAYER, '3|A|0': null }),
    members: PLAYERS,
    absent: [{ name: ABSENT_PLAYER, from_round: 2 }],
  });
  return '欠席者は NOT_REST_PLAYER で拒否され、休憩者の割当は成功しました';
}

// ---------------------------------------------------------------------
// D-058-6: 手順5 復元（admin_restore_open_slots）
// ---------------------------------------------------------------------
async function restoreOpenSlots(ctx) {
  const { opened } = ctx;
  const args = {
    p_token: ctx.token,
    p_event_id: ctx.eventId,
    p_name: opened.name,
    p_slots: opened.slots,
    p_previous_absent_from_round: opened.previous_absent_from_round,
  };
  const outcome = expectOk('admin_restore_open_slots', await callRpc(ctx.client, 'admin_restore_open_slots', args));
  check(outcome.restored_count === opened.slots.length - 1 && outcome.skipped_count === 1, 'admin_restore_open_slots: restored_count・skipped_count が期待と異なります');
  checkSnapshot(await fetchSnapshot(ctx), { matches: expectedMatches({ '2|A|0': REST_PLAYER }), members: PLAYERS, absent: [] });
  return '他の操作で埋まった枠を除いて元に戻り、欠席の記録も戻りました';
}

// ---------------------------------------------------------------------
// D-058-7: 手順6 名簿・欠席者を指定した取込（p_roster 指定）
// ---------------------------------------------------------------------
async function importWithRoster(ctx) {
  const roster = { members: [...PLAYERS, EXTRA_MEMBER], absent: [{ name: PLAYERS[1], from_round: 3 }] };
  const outcome = expectOk('admin_import_match_table（p_roster 指定）', await importMatchTable(ctx, MATCHES, roster));
  check(outcome.roster_count === roster.members.length, 'admin_import_match_table: 出場者数が期待と異なります');
  checkSnapshot(await fetchSnapshot(ctx), { matches: expectedMatches(), members: roster.members, absent: roster.absent });
  return '指定した名簿・欠席者で復元されました';
}

// ---------------------------------------------------------------------
// D-058-8: 手順7 名簿101名の拒否（任意の確認。TOO_LONG）
// ---------------------------------------------------------------------
async function rejectOversizedRoster(ctx) {
  const failure = expectFailure('admin_import_match_table（101名）', await importMatchTable(ctx, buildLimitMatches()), 'VALIDATION');
  const tooLong = Array.isArray(failure.issues) && failure.issues.some((issue) => issue?.field === 'roster' && issue?.code === 'TOO_LONG');
  check(tooLong, 'admin_import_match_table: roster の TOO_LONG が返りませんでした');
  checkSnapshot(await fetchSnapshot(ctx), { matches: expectedMatches(), members: [...PLAYERS, EXTRA_MEMBER], absent: [{ name: PLAYERS[1], from_round: 3 }] });
  return '101名の試合表は拒否され、試合表・名簿は変わりませんでした';
}

// ---------------------------------------------------------------------
// 手順8〜10: ログアウト・旧トークンの拒否・移行前後の一致
// ---------------------------------------------------------------------
async function logout(ctx) {
  expectOk('team_logout', await callRpc(ctx.client, 'team_logout', { p_token: ctx.token }));
  ctx.loggedOutToken = ctx.token;
  ctx.token = null;
  return 'ログアウトしました';
}
async function rejectOldToken(ctx) {
  const data = await callRpc(ctx.client, 'admin_create_event', { p_token: ctx.loggedOutToken, p_event_id: randomUUID(), p_name: EVENT_NAME });
  expectFailure('admin_create_event（旧トークン）', data, 'TOKEN_INVALID');
  return 'ログアウト後の旧トークンでの書き込みは TOKEN_INVALID で拒否されました';
}
/** 切替前の記録（snapshot-prod-before.mjs の出力）の要約と、切替後の get_snapshot の要約を比べる。 */
async function compareWithBefore(ctx) {
  check(existsSync(ctx.beforePath), '切替前の記録（snapshot-prod-before の JSON）がありません。SNAPSHOT_BEFORE_PATH を確認してください');
  let before;
  try {
    before = JSON.parse(readFileSync(ctx.beforePath, 'utf8')).summary;
  } catch {
    before = null;
  }
  check(isSummary(before), '切替前の記録（JSON）の形式が正しくありません');
  const snapshot = await callRpc(ctx.client, 'get_snapshot', { p_team_id: ctx.teamId, p_event_id: before.eventId });
  check(snapshot?.event !== null && snapshot?.event !== undefined, 'get_snapshot: 切替前に記録した大会を読めませんでした（チームの移行を確認）');
  const differences = compareSummaries(before, summarizeSnapshot(snapshot));
  check(differences.length === 0, `移行前後の記録が一致しません（異なる項目: ${differences.join('・')}）`);
  return '移行前後で、ラウンド数・コート数・名簿の人数・現在ラウンド・全試合の名前が一致しました';
}
// ---------------------------------------------------------------------
// 手順11 チーム一覧（list_team_choices。公開キーだけで呼ぶ。失敗の説明にチームID・表示名・応答の本文を入れない）
// ---------------------------------------------------------------------
const TEAM_CHOICE_KEYS = ['display_name', 'id'];
async function listTeamChoices(ctx) {
  const data = expectOk('list_team_choices', await callRpc(ctx.client, 'list_team_choices', {}));
  check(Array.isArray(data.teams), 'list_team_choices: teams が配列ではありません');
  const keysOnlyIdAndName = data.teams.every(
    (team) => team !== null && typeof team === 'object' && sameJson(Object.keys(team).sort(), TEAM_CHOICE_KEYS),
  );
  check(keysOnlyIdAndName, 'list_team_choices: 各要素のキーが id と display_name の2つだけではありません');
  check(data.teams.some((team) => team.id === ctx.teamId), 'list_team_choices: TEAM_ID のチームが一覧に含まれていません');
  return '公開キーだけで一覧を取得できました（各要素は id と display_name だけ・TEAM_ID のチームを含む）';
}
// ---------------------------------------------------------------------
// D-058-9: 結果の表示と終了コード
// ---------------------------------------------------------------------
const STEPS = [
  { label: '手順0 ログイン', run: login },
  { label: '手順1 試験用イベントの作成', run: createTestEvent },
  { label: '手順2 取込と名簿の自動作成', run: importAndCheckRoster },
  { label: '手順3 OPEN 伝播', run: openFromRound },
  { label: '手順4 欠席者の拒否と休憩者の割当', run: assignRestPlayers },
  { label: '手順5 OPEN 伝播の復元', run: restoreOpenSlots },
  { label: '手順6 名簿・欠席者を指定した取込', run: importWithRoster },
  { label: '手順7 名簿101名の拒否', run: rejectOversizedRoster },
  { label: '手順8 ログアウト', run: logout },
  { label: '手順9 旧トークンでの書き込みの拒否', run: rejectOldToken },
  { label: '手順10 移行前後の一致', run: compareWithBefore },
  { label: '手順11 チーム一覧（list_team_choices）', run: listTeamChoices },
];

/** 成功/失敗の一覧と、試験用イベント ID・後片付けの削除 SQL を表示する（PIN・トークン・キー・名簿の名前は出さない）。 */
function report(results, eventId, teamId) {
  for (const result of results) {
    console.log(`[${result.ok ? '成功' : '失敗'}] ${result.label}: ${result.detail}`);
  }
  const notRun = STEPS.slice(results.length).map((step) => step.label);
  if (notRun.length > 0) {
    console.log(`[未実行] ${notRun.join(' / ')}`);
  }
  console.log(`試験用イベント ID: ${eventId}（チーム: ${teamId}）`);
  console.log('後片付け: admin_* にイベントの削除 RPC はありません。SQL Editor で、現在イベントが上の ID でないことを確認してから、次を実行してください。');
  console.log(`  select current_event_id from public.app_state where team_id = '${teamId}';`);
  console.log(`  delete from public.events where id = '${eventId}' and team_id = '${teamId}';`);
}
/** 途中で失敗したときも、取得したトークンを残さないようにログアウトする（失敗しても結果は変えない）。 */
async function logoutQuietly(ctx) {
  if (ctx.token === null) {
    return;
  }
  try {
    await callRpc(ctx.client, 'team_logout', { p_token: ctx.token });
  } catch {
    console.error('トークンのログアウトに失敗しました（トークンが残っている可能性があります。運営 PIN の再設定で全トークンが失効します）');
  }
  ctx.token = null;
}
/**
 * 動作確認を実行して終了コードを返す。
 * @param {Record<string, string | undefined>} env 環境変数
 */
async function main(env) {
  let config;
  try {
    config = readEnvironment(env);
  } catch (error) {
    console.error(error instanceof SmokeError ? error.message : unexpectedMessage('環境変数を検証できませんでした', error));
    return 1;
  }
  const ctx = {
    client: createSmokeClient(config),
    pin: config.pin,
    teamId: config.teamId,
    beforePath: config.beforePath,
    token: null,
    loggedOutToken: null,
    eventId: randomUUID(),
    opened: null,
  };
  const results = [];
  for (const step of STEPS) {
    try {
      results.push({ label: step.label, ok: true, detail: await step.run(ctx) });
    } catch (error) {
      results.push({ label: step.label, ok: false, detail: error instanceof SmokeError ? error.message : unexpectedMessage('想定外のエラーが発生しました', error) });
      break;
    }
  }
  await logoutQuietly(ctx);
  report(results, ctx.eventId, ctx.teamId);
  return results.length === STEPS.length && results.every((result) => result.ok) ? 0 : 1;
}

process.exitCode = await main(process.env);
