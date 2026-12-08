import type { IntegrationEnvironment } from './integration-environment';

/** `vitest.config.ts` の integration-browser プロジェクトが `import.meta.env` に渡す、試験用 Supabase の変数。 */
interface BrowserTestEnv {
  readonly SUPABASE_TEST_URL?: string;
  readonly SUPABASE_TEST_PUBLISHABLE_KEY?: string;
  readonly SUPABASE_TEST_ADMIN_PIN?: string;
  readonly SUPABASE_TEST_DEV_PIN?: string;
}

/**
 * 実ブラウザの統合試験用に、試験用 Supabase の接続情報を読む（`.env.test.local` の値を設定ファイルが渡す）。
 * 未設定なら、変数名だけを示して失敗させる（値は出さない。統合試験を黙って飛ばさないため）。
 */
export function readBrowserIntegrationEnvironment(): IntegrationEnvironment {
  const env = import.meta.env as unknown as BrowserTestEnv;
  const url = (env.SUPABASE_TEST_URL ?? '').trim();
  const publishableKey = (env.SUPABASE_TEST_PUBLISHABLE_KEY ?? '').trim();
  const adminPin = (env.SUPABASE_TEST_ADMIN_PIN ?? '').trim();
  const missing = [
    url === '' ? 'SUPABASE_TEST_URL' : null,
    publishableKey === '' ? 'SUPABASE_TEST_PUBLISHABLE_KEY' : null,
    adminPin === '' ? 'SUPABASE_TEST_ADMIN_PIN' : null,
  ].filter((name) => name !== null);
  if (missing.length > 0) {
    throw new Error(`統合試験に必要な設定が不足しています（.env.test.local）: ${missing.join(', ')}`);
  }
  const devPin = (env.SUPABASE_TEST_DEV_PIN ?? '').trim();
  return { url, publishableKey, adminPin, devPin: devPin === '' ? null : devPin };
}
