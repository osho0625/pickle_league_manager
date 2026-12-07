import { loadEnv } from 'vite';

/** 統合試験が使う、試験用 Supabase の接続情報。 */
export interface IntegrationEnvironment {
  readonly url: string;
  readonly publishableKey: string;
  readonly adminPin: string;
  /** 開発者PIN（任意。設定されたときだけ、開発者RPCを使う統合試験が動く）。 */
  readonly devPin: string | null;
}

const REQUIRED_VARIABLES = ['SUPABASE_TEST_URL', 'SUPABASE_TEST_PUBLISHABLE_KEY', 'SUPABASE_TEST_ADMIN_PIN'] as const;

/**
 * 試験用 Supabase の接続情報を `.env.test.local`（または環境変数）から読む。
 * 未設定なら、変数名だけを示して失敗させる（値は出さない。統合試験を黙って飛ばさないため）。
 */
export function readIntegrationEnvironment(): IntegrationEnvironment {
  const fileValues = loadEnv('test', process.cwd(), 'SUPABASE_TEST_');
  const read = (name: (typeof REQUIRED_VARIABLES)[number]): string => (process.env[name] ?? fileValues[name] ?? '').trim();
  const missing = REQUIRED_VARIABLES.filter((name) => read(name) === '');
  if (missing.length > 0) {
    throw new Error(`統合試験に必要な設定が不足しています（.env.test.local）: ${missing.join(', ')}`);
  }
  return {
    url: read('SUPABASE_TEST_URL'),
    publishableKey: read('SUPABASE_TEST_PUBLISHABLE_KEY'),
    adminPin: read('SUPABASE_TEST_ADMIN_PIN'),
    devPin: (process.env['SUPABASE_TEST_DEV_PIN'] ?? fileValues['SUPABASE_TEST_DEV_PIN'] ?? '').trim() || null,
  };
}
