import { fileURLToPath, URL } from 'node:url';
import { playwright } from '@vitest/browser-playwright';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

const alias = {
  '@vendor': fileURLToPath(new URL('./vendor', import.meta.url)),
  '@': fileURLToPath(new URL('./src', import.meta.url)),
};

/**
 * 実ブラウザ試験の Chrome 設定。
 * 時刻表示の期待値は日本時間で書いているため、実行環境（GitHub Actions は UTC）に依らず
 * ブラウザのタイムゾーンを Asia/Tokyo に固定する。
 */
const chromeProvider = () =>
  playwright({ launchOptions: { channel: 'chrome' }, contextOptions: { timezoneId: 'Asia/Tokyo' } });

/**
 * Vitest の設定。種類ごとに4つのプロジェクトに分ける。
 * unit: Node で実行する単体テスト。integration: 試験用 Supabase を呼ぶ（手元のみ）。
 * browser: ローカルの Google Chrome を使った実ブラウザ試験。
 * integration-browser: 実ブラウザで試験用 Supabase を呼ぶ統合試験（手元のみ）。
 */
export default defineConfig({
  test: {
    passWithNoTests: true,
    projects: [
      {
        resolve: { alias },
        test: {
          name: 'unit',
          environment: 'node',
          include: ['tests/**/*.test.ts'],
          exclude: ['tests/**/*.integration.test.ts', 'tests/**/*.browser.test.ts'],
        },
      },
      {
        resolve: { alias },
        test: {
          name: 'integration',
          environment: 'node',
          globalSetup: ['tests/support/integration-global-setup.mjs'],
          include: ['tests/**/*.integration.test.ts'],
          // 実サービスの応答待ちを含むため、単体より長くする。
          testTimeout: 60_000,
          hookTimeout: 60_000,
        },
      },
      {
        resolve: { alias },
        test: {
          name: 'browser',
          include: ['tests/**/*.browser.test.ts'],
          exclude: ['tests/**/*.integration.browser.test.ts'],
          browser: {
            enabled: true,
            headless: true,
            provider: chromeProvider(),
            instances: [{ browser: 'chromium' }],
          },
        },
      },
      {
        resolve: { alias },
        test: {
          // 試験用 Supabase を呼ぶ、実ブラウザの統合試験（ブラウザ専用の実装を使うクラスの試験。手元のみ）。
          name: 'integration-browser',
          globalSetup: ['tests/support/integration-global-setup.mjs'],
          include: ['tests/**/*.integration.browser.test.ts'],
          env: loadEnv('test', process.cwd(), 'SUPABASE_TEST_'),
          testTimeout: 60_000,
          hookTimeout: 60_000,
          fileParallelism: false,
          browser: {
            enabled: true,
            headless: true,
            provider: chromeProvider(),
            instances: [{ browser: 'chromium' }],
          },
        },
      },
    ],
  },
});
