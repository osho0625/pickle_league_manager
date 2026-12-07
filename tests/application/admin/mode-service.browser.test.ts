import { afterEach, describe, expect, it } from 'vitest';
import { ModeService } from '@/application/admin/mode-service';
import { createServiceKit, disposeServiceKits, SERVICE_KIT_TOKEN } from '../../support/admin-service-kit';

/**
 * 表示モードの切り替え（ModeService）の、サーバーに届かないとき・未ログインのときの失敗の伝え方と、
 * 現在のモードの保持を、実の `AdminSession`・実の通信失敗（接続を受け付けないホスト）で確かめる。
 * モード切り替えRPCの成功（admin_set_mode）は supabase-admin-command-gateway.integration.test.ts で確かめる。
 */
afterEach(async () => {
  await disposeServiceKits();
});

function newService(loggedIn: boolean): { service: ModeService; kit: ReturnType<typeof createServiceKit> } {
  const kit = createServiceKit('test/mode-service', loggedIn);
  return { service: new ModeService(kit.gateway, kit.executor, kit.logger), kit };
}

describe('ModeService.current / restore', () => {
  it('current_beforeRestore_isUnselected', () => {
    expect(newService(true).service.current()).toBe('unselected');
  });

  it.each(['practice', 'match', 'unselected'] as const)('restore_withServerMode_%s_replacesCurrent', (mode) => {
    const { service } = newService(true);
    service.restore('match');
    service.restore(mode);
    expect(service.current()).toBe(mode);
  });
});

describe('ModeService.select（接続できないとき）', () => {
  it.each(['practice', 'match'] as const)('select_%s_whenServerUnreachable_returnsCommunicationErrorAndKeepsCurrent', async (mode) => {
    const { service, kit } = newService(true);
    service.restore('unselected');
    const outcome = await service.select(mode);
    expect(outcome.ok).toBe(false);
    if (outcome.ok) {
      throw new Error('失敗を期待しました');
    }
    expect(outcome.error.kind).toBe('Communication');
    expect(service.current()).toBe('unselected');
    expect(kit.sink.includes('admin_set_mode')).toBe(true);
  });

  it('select_whenFailing_keepsThePreviousModeAndLogsWarningWithoutToken', async () => {
    const { service, kit } = newService(true);
    service.restore('practice');
    await service.select('match');
    expect(service.current()).toBe('practice');
    expect(kit.sink.includes('[WARNING]')).toBe(true);
    expect(kit.sink.lines.join('\n')).not.toContain(SERVICE_KIT_TOKEN);
  });

  it('select_whenNotLoggedIn_returnsNotLoggedInWithoutCallingServer', async () => {
    const { service, kit } = newService(false);
    const outcome = await service.select('match');
    expect(outcome.ok).toBe(false);
    if (outcome.ok) {
      throw new Error('失敗を期待しました');
    }
    expect(outcome.error.kind).toBe('NotLoggedIn');
    expect(kit.sink.includes('admin_set_mode')).toBe(false);
  });
});
