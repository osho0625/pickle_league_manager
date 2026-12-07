import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { ConfigurationError, type SupabaseConnectionConfig } from '@/shared/connection-config';
import { createLogger } from '@/shared/logger';

const URL_VARIABLE = 'VITE_SUPABASE_URL';
const KEY_VARIABLE = 'VITE_SUPABASE_PUBLISHABLE_KEY';
const HTTPS_PREFIX = 'https://';
const PUBLISHABLE_PREFIX = 'sb_publishable_';
const SECRET_PREFIX = 'sb_secret_';
/** 旧形式の公開キー（anon）。移行期間のみ許可する。 */
const LEGACY_ANON_ROLE = 'anon';
/** 秘密キーに相当する JWT の role。 */
const SERVICE_ROLE = 'service_role';
/** JWT は「ヘッダ.本体.署名」の3区画。 */
const JWT_PART_COUNT = 3;

const logger = createLogger('infrastructure/supabase-client-factory');

/** base64url 文字列を UTF-8 の文字列へ戻す。不正なら null。 */
function decodeBase64Url(text: string): string | null {
  try {
    const base64 = text.replace(/-/g, '+').replace(/_/g, '/');
    const binary = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='));
    return new TextDecoder().decode(Uint8Array.from(binary, (char) => char.charCodeAt(0)));
  } catch {
    return null;
  }
}

/** JWT 形式のキーから role を読む。JWT でない・読めないときは null。 */
function readJwtRole(key: string): string | null {
  const parts = key.split('.');
  if (parts.length !== JWT_PART_COUNT) {
    return null;
  }
  const payloadText = decodeBase64Url(parts[1] ?? '');
  if (payloadText === null) {
    return null;
  }
  try {
    const payload: unknown = JSON.parse(payloadText);
    const role = typeof payload === 'object' && payload !== null ? (payload as Record<string, unknown>)['role'] : undefined;
    return typeof role === 'string' ? role : null;
  } catch {
    return null;
  }
}

/** 公開キーの形式を検証する。値そのものはメッセージに含めない。 */
function assertPublishableKey(key: string): void {
  if (key.startsWith(SECRET_PREFIX)) {
    throw new ConfigurationError(`${KEY_VARIABLE} に秘密キーが設定されています。公開キー（${PUBLISHABLE_PREFIX}...）を設定してください`);
  }
  if (key.startsWith(PUBLISHABLE_PREFIX)) {
    return;
  }
  const role = readJwtRole(key);
  if (role === SERVICE_ROLE) {
    throw new ConfigurationError(`${KEY_VARIABLE} に service_role キーが設定されています。公開キー（${PUBLISHABLE_PREFIX}...）を設定してください`);
  }
  if (role === LEGACY_ANON_ROLE) {
    logger.warning(`${KEY_VARIABLE} が旧形式（anon）です。${PUBLISHABLE_PREFIX} で始まる公開キーへ移行してください`);
    return;
  }
  throw new ConfigurationError(`${KEY_VARIABLE} の形式が正しくありません。${PUBLISHABLE_PREFIX} で始まる公開キーを設定してください`);
}

/** ローカルの使い捨て Supabase（supabase start）だけに許す http:// の接続先ホスト。 */
const LOOPBACK_HTTP_PREFIXES = ['http://127.0.0.1', 'http://localhost'] as const;

/** https:// か、ループバック（127.0.0.1 / localhost）の http:// だけを許可する。他のホストの http:// は拒否する。 */
function isAllowedUrl(url: string): boolean {
  if (url.startsWith(HTTPS_PREFIX)) {
    return true;
  }
  return LOOPBACK_HTTP_PREFIXES.some((prefix) => url === prefix || (url.startsWith(prefix) && /^[:/?#]/.test(url.slice(prefix.length))));
}

/** 公開URL・公開キーだけで supabase-js クライアントを作る入口。 */
export class SupabaseClientFactory {
  /**
   * 接続設定を検証してクライアントを生成する。
   * Auth は使わないため、セッション保存・自動更新・URL からのセッション検出を無効にする。
   * 自動リトライも無効にする（再試行の方針は上位の同期サービスが持つ。infra-interface-design.md 3.3）。
   * @param config 公開URLと公開キー
   * @returns supabase-js のクライアント
   * @throws {ConfigurationError} URL が https:// でない、または公開キーが秘密キー・不正形式のとき（メッセージに値を含めない）
   */
  static create(config: SupabaseConnectionConfig): SupabaseClient {
    if (!isAllowedUrl(config.url)) {
      throw new ConfigurationError(`${URL_VARIABLE} は ${HTTPS_PREFIX} で始まる必要があります`);
    }
    assertPublishableKey(config.publishableKey);
    return createClient(config.url, config.publishableKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      db: { retry: false },
    });
  }
}
