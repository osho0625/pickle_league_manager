import { describe, expect, it } from 'vitest';
import { createIntegrationContext } from '../support/integration-fixture';
import { callRpc } from '../support/integration-rpc';
import { createContext, INTEGRATION_DEDICATED_TEAMS } from '../support/integration-seed';
import { readIntegrationEnvironment } from '../support/integration-environment';
/**
 * トークンの失効（AC-029・100）を、ローカルの使い捨て Supabase の実 RPC で確かめる（CI の db-test で実行）。
 * ログアウトは自分のトークンだけを失効させる。開発者による運営PINの再設定は、そのチームの全トークンを失効させる（他チームは無傷）。
 */
const environment = readIntegrationEnvironment();
/** チームBの運営PINを一時的に再設定するため、他の統合試験（並列）と共有しない専用の2チームを使う。 */
const TEST_TEAM_B_ID = INTEGRATION_DEDICATED_TEAMS.tokenB;
const contextA = createIntegrationContext(INTEGRATION_DEDICATED_TEAMS.tokenA);
const contextB = createContext(environment, TEST_TEAM_B_ID);

async function loginToken(context: typeof contextA, pin: string): Promise<string> {
  const result = await callRpc(context.client, 'team_login', { p_team_id: context.teamId, p_pin: pin });
  expect(result.ok).toBe(true);
  return String(result['token']);
}

async function touch(context: typeof contextA, token: string): Promise<string | undefined> {
  const result = await callRpc(context.client, 'admin_set_mode', { p_token: token, p_mode: 'match' });
  return result.ok ? 'OK' : result.code;
}

describe('トークンの失効', () => {
  it('teamLogout_revokesOnlyThatToken_andIsIdempotent', async () => {
    const first = await loginToken(contextA, environment.adminPin);
    const second = await loginToken(contextA, environment.adminPin);
    expect(await touch(contextA, first)).toBe('OK');
    expect(await callRpc(contextA.client, 'team_logout', { p_token: first })).toMatchObject({ ok: true });
    expect(await touch(contextA, first)).toBe('TOKEN_INVALID');
    expect(await touch(contextA, second)).toBe('OK');
    expect(await callRpc(contextA.client, 'team_logout', { p_token: first })).toMatchObject({ ok: true });
  });

  it('unknownToken_isRejected', async () => {
    expect(await touch(contextA, 'not-a-real-token')).toBe('TOKEN_INVALID');
  });

  it('wrongPin_isRejectedWithoutToken', async () => {
    const result = await callRpc(contextA.client, 'team_login', { p_team_id: contextA.teamId, p_pin: 'wrong-pin-for-integration' });
    expect(result).toMatchObject({ ok: false, code: 'PIN_INVALID' });
    expect(result['token']).toBeUndefined();
  });

  it.skipIf(environment.devPin === null)('devResetOperatorPin_revokesAllTokensOfThatTeamOnly', async () => {
    const devPin = environment.devPin ?? '';
    const tokenA = await loginToken(contextA, environment.adminPin);
    const tokenB = await loginToken(contextB, environment.adminPin);
    const temporaryPin = `${environment.adminPin}x`;
    try {
      expect(await callRpc(contextA.client, 'dev_reset_operator_pin', { p_pin: devPin, p_team_id: TEST_TEAM_B_ID, p_new_pin: temporaryPin })).toMatchObject({
        ok: true,
      });
      expect(await touch(contextB, tokenB)).toBe('TOKEN_INVALID');
      expect(await touch(contextA, tokenA)).toBe('OK');
      expect((await callRpc(contextB.client, 'team_login', { p_team_id: TEST_TEAM_B_ID, p_pin: environment.adminPin })).code).toBe('PIN_INVALID');
    } finally {
      await callRpc(contextA.client, 'dev_reset_operator_pin', { p_pin: devPin, p_team_id: TEST_TEAM_B_ID, p_new_pin: environment.adminPin });
    }
    expect((await callRpc(contextB.client, 'team_login', { p_team_id: TEST_TEAM_B_ID, p_pin: environment.adminPin })).ok).toBe(true);
  });
});
