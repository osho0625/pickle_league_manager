import { describe, expect, it } from 'vitest';
import { SupabaseClientFactory } from '@/infrastructure/supabase/supabase-client-factory';
import { readIntegrationEnvironment } from '../../support/integration-environment';
import { TEST_TEAM_ID } from '../../support/integration-seed';

/**
 * 試験用 Supabase の実サービスを呼ぶ統合試験（`npm run test:integration` でのみ実行）。
 * 確認事項: 新方式の公開キー（sb_publishable_）で、生成したクライアントの RPC・テーブル読み取りが動作すること。
 */
describe('SupabaseClientFactory.create（試験用Supabase）', () => {
  const environment = readIntegrationEnvironment();

  it('create_withTestPublishableKey_canCallGetSnapshotRpc', async () => {
    const client = SupabaseClientFactory.create({ url: environment.url, publishableKey: environment.publishableKey });
    const { data, error } = await client.rpc('get_snapshot', { p_team_id: TEST_TEAM_ID, p_event_id: null });
    expect(error).toBeNull();
    expect((data as { api_version: number }).api_version).toBe(1);
  });

  it('create_withTestPublishableKey_canSelectAppState', async () => {
    const client = SupabaseClientFactory.create({ url: environment.url, publishableKey: environment.publishableKey });
    // app_state はチームごとに1行ある。試験用チームの行だけを読む
    const { data, error } = await client.from('app_state').select('team_id, current_event_id').eq('team_id', TEST_TEAM_ID).single();
    expect(error).toBeNull();
    expect(data).not.toBeNull();
    expect(data?.team_id).toBe(TEST_TEAM_ID);
  });

  it('create_withTestPublishableKey_cannotWriteTablesDirectly', async () => {
    const client = SupabaseClientFactory.create({ url: environment.url, publishableKey: environment.publishableKey });
    const { error } = await client.from('events').insert({ name: '直接書き込みの拒否確認' });
    expect(error).not.toBeNull();
  });
});
