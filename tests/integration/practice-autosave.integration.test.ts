import { describe, expect, it } from 'vitest';
import { createIntegrationContext } from '../support/integration-fixture';
import { callRpc } from '../support/integration-rpc';
import { INTEGRATION_DEDICATED_TEAMS } from '../support/integration-seed';
/**
 * 練習の自動保存・再送・公開反映（AC-036〜042）を、ローカルの使い捨て Supabase の実 RPC で確かめる（CI の db-test で実行）。
 * 保存は行単位の後勝ちで、同じ操作を再送しても結果が変わらない（冪等）。保存した内容は公開の get_practice_view に反映される。
 */
/** 練習の全消去・参加者を変えるため、他の統合試験（並列）と共有しない専用チームを使う。 */
const TEST_TEAM_ID = INTEGRATION_DEDICATED_TEAMS.practice;
const context = createIntegrationContext(TEST_TEAM_ID);

interface PracticeView {
  readonly members: readonly { name: string; participating: boolean }[];
  readonly practice_revision?: number;
}

async function view(): Promise<PracticeView> {
  return (await callRpc(context.client, 'get_practice_view', { p_team_id: TEST_TEAM_ID })) as unknown as PracticeView;
}

async function member(name: string): Promise<string> {
  const id = crypto.randomUUID();
  const token = await context.seeder.currentToken();
  const result = await callRpc(context.client, 'practice_upsert_member', { p_token: token, p_member: { id, name, gender: 'M', position: 0 } });
  expect(result.ok).toBe(true);
  return id;
}

describe('練習の自動保存・再送・公開反映', () => {
  it('clearAll_thenUpsertAndParticipation_isReflectedInPublicView', async () => {
    const token = await context.seeder.currentToken();
    expect((await callRpc(context.client, 'practice_clear_all', { p_token: token })).ok).toBe(true);
    const id = await member('練習一郎');
    expect((await callRpc(context.client, 'practice_set_participation', { p_token: token, p_member_id: id, p_participating: true })).ok).toBe(true);
    const published = (await view()).members.find((m) => m.name === '練習一郎');
    expect(published).toEqual(expect.objectContaining({ participating: true }));
  });

  it('resendSameUpsert_isIdempotentAndKeepsOneMember', async () => {
    const token = await context.seeder.currentToken();
    const id = crypto.randomUUID();
    const args = { p_token: token, p_member: { id, name: '再送太郎', gender: 'F', position: 1 } };
    expect((await callRpc(context.client, 'practice_upsert_member', args)).ok).toBe(true);
    expect((await callRpc(context.client, 'practice_upsert_member', args)).ok).toBe(true);
    expect((await view()).members.filter((m) => m.name === '再送太郎')).toHaveLength(1);
  });

  it('resendParticipationForDeletedMember_isAppliedFalseWithoutError', async () => {
    const token = await context.seeder.currentToken();
    const id = await member('削除済み花子');
    expect((await callRpc(context.client, 'practice_delete_member', { p_token: token, p_member_id: id })).ok).toBe(true);
    expect(await callRpc(context.client, 'practice_set_participation', { p_token: token, p_member_id: id, p_participating: true })).toMatchObject({
      ok: true,
      applied: false,
    });
  });

  it('operationWithInvalidToken_isRejectedAndKeptForResend', async () => {
    const result = await callRpc(context.client, 'practice_set_all_participation', { p_token: 'not-a-real-token', p_participating: true });
    expect(result).toMatchObject({ ok: false, code: 'TOKEN_INVALID' });
    const fresh = await context.seeder.currentToken();
    expect((await callRpc(context.client, 'practice_set_all_participation', { p_token: fresh, p_participating: true })).ok).toBe(true);
  });

  it('duplicateName_isRejectedAsDuplicate', async () => {
    const token = await context.seeder.currentToken();
    await member('重複次郎');
    expect(await callRpc(context.client, 'practice_upsert_member', { p_token: token, p_member: { id: crypto.randomUUID(), name: '重複次郎', gender: 'M', position: 2 } })).toMatchObject({
      ok: false,
      code: 'DUPLICATE',
    });
  });
});
