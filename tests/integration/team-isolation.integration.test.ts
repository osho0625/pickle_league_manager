import { describe, expect, it } from 'vitest';
import { callRpc } from '../support/integration-rpc';
import { createIntegrationContext } from '../support/integration-fixture';
import { seedEvent, TEST_TEAM_B_ID, TEST_TEAM_ID } from '../support/integration-seed';
import { createContext } from '../support/integration-seed';
import { readIntegrationEnvironment } from '../support/integration-environment';
/**
 * 2チームの分離（AC-004・100）を、ローカルの使い捨て Supabase の実 RPC で確かめる（CI の db-test で実行）。
 * チーム A のイベントを、チーム B のトークンで読み書きできないこと、公開の読み取りもチームごとに分かれていることを見る。
 */
const contextA = createIntegrationContext();
const contextB = createContext(readIntegrationEnvironment(), TEST_TEAM_B_ID);
describe('2チームの分離', () => {
  it('teamBToken_operatingOnTeamAEvent_isRejectedAsNotFoundAndLeavesTeamAUnchanged', async () => {
    const eventA = await seedEvent(contextA, '統合試験 分離A', true);
    const tokenB = await contextB.seeder.currentToken();
    const before = JSON.stringify(await callRpc(contextA.client, 'get_snapshot', { p_team_id: TEST_TEAM_ID, p_event_id: eventA }));
    expect(await callRpc(contextB.client, 'admin_set_current_round', { p_token: tokenB, p_event_id: eventA, p_round: 1 })).toMatchObject({
      ok: false,
      code: 'NOT_FOUND',
    });
    expect(await callRpc(contextB.client, 'admin_set_current_event', { p_token: tokenB, p_event_id: eventA })).toMatchObject({
      ok: false,
      code: 'NOT_FOUND',
    });
    const after = JSON.stringify(await callRpc(contextA.client, 'get_snapshot', { p_team_id: TEST_TEAM_ID, p_event_id: eventA }));
    expect(after).toBe(before);
    expect(after).toContain('統合試験 分離A');
  });

  it('getSnapshot_forTeamBWithTeamAEventId_doesNotReturnTeamAData', async () => {
    const eventA = await seedEvent(contextA, '統合試験 分離読み取り', true);
    const snapshot = JSON.stringify(await callRpc(contextB.client, 'get_snapshot', { p_team_id: TEST_TEAM_B_ID, p_event_id: eventA }));
    expect(snapshot).not.toContain('統合試験 分離読み取り');
    expect(snapshot).not.toContain('山田');
  });

  it('currentEvent_perTeam_isIndependent', async () => {
    const eventA = await seedEvent(contextA, '統合試験 現在A', true);
    const eventB = await seedEvent(contextB, '統合試験 現在B', true);
    await contextA.seeder.setCurrentEvent(eventA);
    await contextB.seeder.setCurrentEvent(eventB);
    const teamA = await callRpc(contextA.client, 'get_team', { p_team_id: TEST_TEAM_ID });
    const teamB = await callRpc(contextA.client, 'get_team', { p_team_id: TEST_TEAM_B_ID });
    expect((teamA['team'] as { current_event_id: string }).current_event_id).toBe(eventA);
    expect((teamB['team'] as { current_event_id: string }).current_event_id).toBe(eventB);
  });
});
