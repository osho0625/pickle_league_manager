import { afterEach, describe, expect, it } from 'vitest';
import type { AdminCommandGateway, GatewayResult } from '@/application/admin/ports/admin-command-gateway';
import { EventName } from '@/domain/names/event-name';
import { PlayerName } from '@/domain/names/player-name';
import { CurrentRound } from '@/domain/schedule/current-round';
import { buildEvent, buildMatchTable, EVENT_ID, ref, sampleRoster } from '../../support/domain-builders';
import { createUnreachableKit, type UnreachableKit } from '../../support/admin-unreachable';

/**
 * 運営ゲートウェイの「通信失敗」を、実ブラウザ・実の通信失敗（接続を受け付けないホスト）で確かめる。
 * Supabase には接続しない。RPCの成功・拒否は supabase-admin-command-gateway.integration.test.ts（試験用Supabase）で確かめる。
 */
const PIN = 'unreachable-secret-pin-9876';
const kits: UnreachableKit[] = [];

function newKit(): UnreachableKit {
  const kit = createUnreachableKit('test/supabase-admin-command-gateway');
  kits.push(kit);
  return kit;
}

afterEach(async () => {
  await Promise.all(kits.splice(0).map((kit) => kit.client.removeAllChannels()));
});

/** 10メソッドを同じ引数で呼ぶ一覧（メソッド名・呼び出し）。 */
function allCalls(gateway: AdminCommandGateway): readonly (readonly [string, () => Promise<GatewayResult<unknown>>])[] {
  const table = buildMatchTable();
  return [
    ['verifyPin', () => gateway.verifyPin(PIN)],
    ['createEvent', () => gateway.createEvent(PIN, EVENT_ID, EventName.of('交流戦'))],
    ['setCurrentEvent', () => gateway.setCurrentEvent(PIN, EVENT_ID)],
    ['updateEventSettings', () => gateway.updateEventSettings(PIN, buildEvent())],
    ['replaceRoster', () => gateway.replaceRoster(PIN, EVENT_ID, sampleRoster())],
    ['setCurrentRound', () => gateway.setCurrentRound(PIN, EVENT_ID, CurrentRound.of(1, 3))],
    ['replaceMatchTable', () => gateway.replaceMatchTable(PIN, EVENT_ID, table)],
    ['renameSlot', () => gateway.renameSlot(PIN, EVENT_ID, ref(1, 'A', 0), PlayerName.of('山田'))],
    ['openSlot', () => gateway.openSlot(PIN, EVENT_ID, ref(1, 'A', 0))],
    ['assignRestPlayer', () => gateway.assignRestPlayer(PIN, EVENT_ID, ref(2, 'B', 3), PlayerName.of('小林'))],
  ];
}

describe('SupabaseAdminCommandGateway（接続できないとき）', () => {
  it.each(['verifyPin', 'createEvent', 'setCurrentEvent', 'updateEventSettings', 'replaceRoster', 'setCurrentRound', 'replaceMatchTable', 'renameSlot', 'openSlot', 'assignRestPlayer'])(
    '%s_whenHostUnreachable_returnsCommunicationFailureWithoutThrowing',
    async (method) => {
      const kit = newKit();
      const call = allCalls(kit.gateway).find(([name]) => name === method);
      expect(call).toBeDefined();
      const result = await call![1]();
      expect(result).toEqual({ ok: false, code: 'COMMUNICATION' });
    },
  );

  it('allMethods_whenHostUnreachable_neverLeakPinIntoLogsOrResults', async () => {
    const kit = newKit();
    const results = await Promise.all(allCalls(kit.gateway).map(([, call]) => call()));
    expect(JSON.stringify(results)).not.toContain(PIN);
    expect(kit.sink.lines.length).toBeGreaterThan(0);
    expect(kit.sink.lines.join('\n')).not.toContain(PIN);
  });

  it('verifyPin_whenHostUnreachable_logsDebugLineWithRpcNameAndKindOnly', async () => {
    const kit = newKit();
    await kit.gateway.verifyPin(PIN);
    expect(kit.sink.lines.some((line) => line.includes('[DEBUG]') && line.includes('admin_verify_pin') && line.includes('Communication'))).toBe(true);
    expect(kit.sink.includes('[WARNING]') || kit.sink.includes('[ERROR]')).toBe(false);
  });

  it('verifyPin_calledTwice_makesIndependentCallsWithoutRetry', async () => {
    const kit = newKit();
    await kit.gateway.verifyPin(PIN);
    await kit.gateway.verifyPin(PIN);
    const lines = kit.sink.lines.filter((line) => line.includes('[DEBUG]') && line.includes('admin_verify_pin'));
    expect(lines).toHaveLength(2);
  });
});
