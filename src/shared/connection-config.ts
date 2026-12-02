/** 接続設定の不備。メッセージには変数名だけを含め、値は含めない。 */
export class ConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigurationError';
  }
}

/** Supabase への接続設定（公開しても差し支えない値だけを持つ）。 */
export interface SupabaseConnectionConfig {
  readonly url: string;
  readonly publishableKey: string;
}

const URL_VARIABLE = 'VITE_SUPABASE_URL';
const PUBLISHABLE_KEY_VARIABLE = 'VITE_SUPABASE_PUBLISHABLE_KEY';

/**
 * ビルド時に埋め込まれた環境変数から接続設定を読み出す。
 *
 * キーの形式検証（sb_publishable_ 等）は SupabaseClientFactory が行う。
 * @param env 環境変数（Vite では import.meta.env を渡す）
 * @returns 前後の空白を除いた接続設定
 * @throws {ConfigurationError} URL または公開キーが未設定・空のとき（メッセージは変数名のみ）
 */
export function readConnectionConfig(env: Readonly<Record<string, string | undefined>>): SupabaseConnectionConfig {
  const url = env[URL_VARIABLE]?.trim() ?? '';
  const publishableKey = env[PUBLISHABLE_KEY_VARIABLE]?.trim() ?? '';
  const missing: string[] = [];
  if (url === '') {
    missing.push(URL_VARIABLE);
  }
  if (publishableKey === '') {
    missing.push(PUBLISHABLE_KEY_VARIABLE);
  }
  if (missing.length > 0) {
    throw new ConfigurationError(`設定が不足しています: ${missing.join(', ')}`);
  }
  return { url, publishableKey };
}
