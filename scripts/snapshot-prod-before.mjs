/**
 * 切替前の記録（旧スキーマ専用。切替の前にだけ使う。読み取りのみ）。
 * 設計: changes/202612071524-team-mode-redesign/delta-design-release.md 3章・手順1（AC-007 の比較元）。
 *
 * 目的: 旧スキーマの get_snapshot(p_event_id) と REST の SELECT だけを使い、大会「テスト」の移行前の値
 *       （ラウンド数・コート数・名簿の人数・現在ラウンド・全試合の4名前）を一時フォルダの JSON に保存する。
 *       切替後の scripts/smoke-prod-rpc.mjs が、この JSON と移行後の値を比べる。新スキーマには使えない。
 * 入力（環境変数。値は出力しない）: SUPABASE_URL・SUPABASE_PUBLISHABLE_KEY。任意: EVENT_NAME（既定「テスト」）・SNAPSHOT_OUT（保存先）。
 * 出力: 保存先のパスと件数だけ（試合表の名前は表示しない）。保存先の既定は一時フォルダの snapshot-prod-before.json。
 * 終了コード: 成功 0、失敗 1。書き込み系の RPC・INSERT・UPDATE・DELETE は一切呼ばない。
 */
import { chmodSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { summarizeSnapshot } from './lib/prod-snapshot.mjs';
const REQUIRED_VARIABLES = ['SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY'];
const DEFAULT_EVENT_NAME = 'テスト';
const DEFAULT_OUT_NAME = 'snapshot-prod-before.json';
const SECRET_PREFIX = 'sb_secret_';
const SERVICE_ROLE = 'service_role';
const JWT_PART_COUNT = 3;
const REQUEST_TIMEOUT_MS = 15_000;
/** 失敗。メッセージには手順名と結果コードだけを入れる。 */
class SnapshotError extends Error {}
/** JWT 形式のキーの role を読む。読めなければ null。 */
function readJwtRole(key) {
  const parts = key.split('.');
  if (parts.length !== JWT_PART_COUNT) return null;
  try {
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    return typeof payload?.role === 'string' ? payload.role : null;
  } catch {
    return null;
  }
}
/** @param {Record<string, string | undefined>} env */
function readEnvironment(env) {
  const missing = REQUIRED_VARIABLES.filter((name) => (env[name] ?? '') === '');
  if (missing.length > 0) throw new SnapshotError(`環境変数が足りません: ${missing.join('、')}`);
  if (!env.SUPABASE_URL.startsWith('https://')) throw new SnapshotError('SUPABASE_URL は https:// で始まる値にしてください');
  const key = env.SUPABASE_PUBLISHABLE_KEY;
  if (key.startsWith(SECRET_PREFIX) || readJwtRole(key) === SERVICE_ROLE) {
    throw new SnapshotError('SUPABASE_PUBLISHABLE_KEY に秘密キーが設定されています。公開キーを使ってください（実行を中止しました）');
  }
  return {
    url: env.SUPABASE_URL,
    key,
    eventName: (env.EVENT_NAME ?? '') === '' ? DEFAULT_EVENT_NAME : env.EVENT_NAME,
    out: (env.SNAPSHOT_OUT ?? '') === '' ? join(tmpdir(), DEFAULT_OUT_NAME) : env.SNAPSHOT_OUT,
  };
}
/**
 * 大会を1件に特定して、旧スキーマの get_snapshot の要約を作る。
 * @param {Record<string, string | undefined>} env
 */
async function takeSnapshot(env) {
  const config = readEnvironment(env);
  const client = createClient(config.url, config.key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  const listed = await client.from('events').select('id,name').eq('name', config.eventName).abortSignal(AbortSignal.timeout(REQUEST_TIMEOUT_MS));
  if (listed.error !== null) throw new SnapshotError(`events の取得に失敗しました（code=${listed.error.code ?? '不明'}）`);
  if (listed.data.length !== 1) {
    throw new SnapshotError(`大会「${config.eventName}」が ${listed.data.length} 件あります。1件だけのときに実行できます（EVENT_NAME で指定してください）`);
  }
  const eventId = listed.data[0].id;
  const response = await client.rpc('get_snapshot', { p_event_id: eventId }).abortSignal(AbortSignal.timeout(REQUEST_TIMEOUT_MS));
  if (response.error !== null) throw new SnapshotError(`get_snapshot: エラー応答（code=${response.error.code ?? '不明'}）`);
  let summary;
  try {
    summary = summarizeSnapshot(response.data);
  } catch (error) {
    throw new SnapshotError(`get_snapshot の戻りの形式が正しくありません（${error instanceof Error ? error.name : '不明'}）`);
  }
  return { config, summary };
}
/** @param {Record<string, string | undefined>} env */
async function main(env) {
  try {
    const { config, summary } = await takeSnapshot(env);
    writeFileSync(config.out, `${JSON.stringify({ takenAt: new Date().toISOString(), summary }, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 });
    try {
      chmodSync(config.out, 0o600);
    } catch {
      // Windows など権限を変えられない環境では何もしない
    }
    console.log(`保存しました: ${config.out}`);
    console.log(`ラウンド数 ${summary.roundCount}・コート数 ${summary.courtCount}・名簿 ${summary.rosterCount}人・現在ラウンド ${summary.currentRound}・試合 ${summary.matches.length}件`);
    return 0;
  } catch (error) {
    console.error(error instanceof SnapshotError ? error.message : `想定外のエラーが発生しました（${error instanceof Error ? error.name : typeof error}）`);
    return 1;
  }
}
process.exitCode = await main(process.env);