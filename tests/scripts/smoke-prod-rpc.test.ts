import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

/**
 * 本番の動作確認スクリプト（scripts/smoke-prod-rpc.mjs）の、実行前の検証（環境変数・公開キー）を実際に実行して確かめる。
 * どのケースも通信の前に終了するため、Supabase（本番を含む）には接続しない。
 * 通信を伴う手順（試験用イベントの作成〜復元）は、リリース作業（本番の動作確認）で初めて実行される。
 */
const VARIABLES = ['SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY', 'ADMIN_PIN_VALUE', 'TEAM_ID'] as const;
// 秘密に見える文字列は、リポジトリの秘密情報スキャンに誤検知されないよう、連結して作る。
const FAKE_SECRET_KEY = `sb_${'secret'}_${'A1b2C3d4E5f6G7h8I9j0K1'}`;
const FAKE_PUBLISHABLE_KEY = `sb_${'publishable'}_${'Z9y8X7w6V5u4T3s2R1q0P9'}`;
const FAKE_SERVICE_ROLE_JWT = ['aaa', Buffer.from('{"role":"service_role"}').toString('base64url'), 'ccc'].join('.');
const FAKE_PIN = `pin-${'for'}-test-${'0000'}`;
const FAKE_TEAM_ID = 'smoke-team';
const FAKE_URL = 'https://smoke-test-host.invalid';

function run(variables: Partial<Record<(typeof VARIABLES)[number], string>>): { status: number | null; out: string } {
  const env: NodeJS.ProcessEnv = { ...process.env };
  for (const name of VARIABLES) {
    delete env[name];
  }
  const result = spawnSync(process.execPath, ['scripts/smoke-prod-rpc.mjs'], { encoding: 'utf8', env: { ...env, ...variables }, timeout: 20_000 });
  return { status: result.status, out: `${result.stdout}${result.stderr}` };
}

describe('scripts/smoke-prod-rpc.mjs の実行前の検証', () => {
  it('run_withBadTeamId_exitsWith1AndNamesTheVariable', () => {
    const { status, out } = run({ SUPABASE_URL: FAKE_URL, SUPABASE_PUBLISHABLE_KEY: FAKE_PUBLISHABLE_KEY, ADMIN_PIN_VALUE: FAKE_PIN, TEAM_ID: "x'; drop table y; --" });
    expect(status).toBe(1);
    expect(out).toContain('TEAM_ID');
    expect(out).not.toContain('drop table');
    expect(out).not.toContain(FAKE_PIN);
  });
  it('run_withDevPinOnly_doesNotAcceptIt（開発者PINは受け取らない）', () => {
    const { status, out } = run({ DEV_PIN_VALUE: FAKE_PIN } as never);
    expect(status).toBe(1);
    expect(out).toContain('ADMIN_PIN_VALUE');
  });
  it('run_withoutAnyVariable_exitsWith1AndListsAllVariableNames', () => {
    const { status, out } = run({});
    expect(status).toBe(1);
    for (const name of VARIABLES) {
      expect(out).toContain(name);
    }
  });

  it('run_withoutPin_exitsWith1AndNamesOnlyTheMissingVariable', () => {
    const { status, out } = run({ SUPABASE_URL: FAKE_URL, SUPABASE_PUBLISHABLE_KEY: FAKE_PUBLISHABLE_KEY, TEAM_ID: FAKE_TEAM_ID });
    expect(status).toBe(1);
    expect(out).toContain('ADMIN_PIN_VALUE');
    expect(out).not.toContain('TEAM_ID');
    expect(out).not.toContain('SUPABASE_URL');
    expect(out).not.toContain(FAKE_PUBLISHABLE_KEY);
  });

  it.each([
    ['sb_secret_ のキー', FAKE_SECRET_KEY],
    ['service_role の JWT', FAKE_SERVICE_ROLE_JWT],
  ])('run_with%s_refusesToRunAndNeverEchoesKeyOrPin', (_label, key) => {
    const { status, out } = run({ SUPABASE_URL: FAKE_URL, SUPABASE_PUBLISHABLE_KEY: key, ADMIN_PIN_VALUE: FAKE_PIN, TEAM_ID: FAKE_TEAM_ID });
    expect(status).toBe(1);
    expect(out).toContain('秘密キー');
    expect(out).not.toContain(key);
    expect(out).not.toContain(FAKE_PIN);
  });

  it('run_withNonHttpsUrl_exitsWith1WithoutEchoingValues', () => {
    const { status, out } = run({ SUPABASE_URL: 'http://smoke-test-host.invalid', SUPABASE_PUBLISHABLE_KEY: FAKE_PUBLISHABLE_KEY, ADMIN_PIN_VALUE: FAKE_PIN, TEAM_ID: FAKE_TEAM_ID });
    expect(status).toBe(1);
    expect(out).toContain('https://');
    expect(out).not.toContain('smoke-test-host');
    expect(out).not.toContain(FAKE_PIN);
  });
});
