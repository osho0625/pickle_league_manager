import { afterAll, describe, expect, it } from 'vitest';
import { createIntegrationContext } from '../support/integration-fixture';
import { callRpc } from '../support/integration-rpc';
import { createContext, INTEGRATION_DEDICATED_TEAMS } from '../support/integration-seed';
import { readIntegrationEnvironment } from '../support/integration-environment';
/**
 * モード切替の公開反映（AC-021・123）を、ローカルの使い捨て Supabase の実 RPC で確かめる（CI の db-test で実行）。
 * 運営がモードを切り替えると、公開の get_team の mode と revision に反映され、他チームには影響しない。
 */
/** 版数（revision）の増え方を数えるため、他の統合試験（並列）と共有しない専用の2チームを使う。 */
const TEST_TEAM_ID = INTEGRATION_DEDICATED_TEAMS.modeA;
const TEST_TEAM_B_ID = INTEGRATION_DEDICATED_TEAMS.modeB;
const contextA = createIntegrationContext(TEST_TEAM_ID);
const contextB = createContext(readIntegrationEnvironment(), TEST_TEAM_B_ID);

interface PublicTeam {
  readonly mode: string;
  readonly revision: number;
}

async function publicTeam(teamId: string): Promise<PublicTeam> {
  const result = await callRpc(contextA.client, 'get_team', { p_team_id: teamId });
  return result['team'] as PublicTeam;
}

afterAll(async () => {
  await contextA.seeder.setMode('match');
  await contextB.seeder.setMode('match');
});

describe('モード切替の公開反映', () => {
  it('setMode_toPracticeAndBack_isReflectedInPublicTeamWithRevisionBump', async () => {
    await contextA.seeder.setMode('match');
    const before = await publicTeam(TEST_TEAM_ID);
    expect(before.mode).toBe('match');
    await contextA.seeder.setMode('practice');
    const practice = await publicTeam(TEST_TEAM_ID);
    expect(practice.mode).toBe('practice');
    expect(practice.revision).toBe(before.revision + 1);
    await contextA.seeder.setMode('match');
    const back = await publicTeam(TEST_TEAM_ID);
    expect(back.mode).toBe('match');
    expect(back.revision).toBe(practice.revision + 1);
  });

  it('setMode_sameModeTwice_doesNotBumpRevision', async () => {
    await contextA.seeder.setMode('practice');
    const first = await publicTeam(TEST_TEAM_ID);
    await contextA.seeder.setMode('practice');
    expect((await publicTeam(TEST_TEAM_ID)).revision).toBe(first.revision);
  });

  it('setMode_forTeamA_doesNotChangeTeamB', async () => {
    await contextB.seeder.setMode('match');
    const before = await publicTeam(TEST_TEAM_B_ID);
    await contextA.seeder.setMode('practice');
    expect(await publicTeam(TEST_TEAM_B_ID)).toEqual(before);
  });

  it('setMode_withInvalidMode_isRejectedAsValidation', async () => {
    const token = await contextA.seeder.currentToken();
    expect(await callRpc(contextA.client, 'admin_set_mode', { p_token: token, p_mode: 'unselected' })).toMatchObject({ ok: false, code: 'VALIDATION' });
  });
});
