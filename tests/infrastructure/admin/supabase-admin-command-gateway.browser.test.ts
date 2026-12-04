import { createClient } from '@supabase/supabase-js';
import { afterEach, describe, expect, it } from 'vitest';
import type { AdminCommandGateway, GatewayResult, RestoreRenameRequest } from '@/application/admin/ports/admin-command-gateway';
import { EventName } from '@/domain/names/event-name';
import { PlayerName } from '@/domain/names/player-name';
import { CurrentRound } from '@/domain/schedule/current-round';
import { RoundNumber } from '@/domain/schedule/round-number';
import { AdminRpcPayloadSerializer } from '@/infrastructure/admin/admin-rpc-payload-serializer';
import { AdminRpcResultMapper } from '@/infrastructure/admin/admin-rpc-result-mapper';
import { SupabaseAdminCommandGateway } from '@/infrastructure/admin/supabase-admin-command-gateway';
import { SupabaseErrorTranslator } from '@/infrastructure/supabase/supabase-error-translator';
import { createLogger } from '@/shared/logger';
import { buildEvent, buildMatchTable, buildRoster, EVENT_ID, ref } from '../../support/domain-builders';
import { createUnreachableKit, UNREACHABLE_KEY, UNREACHABLE_TIMEOUT_MS, UNREACHABLE_URL, type UnreachableKit } from '../../support/admin-unreachable';
import { RecordingSink } from '../../support/recording-sink';

/**
 * 運営ゲートウェイの「通信失敗」と、RPCへ送る引数の形を、実ブラウザ・実の通信失敗（接続を受け付けないホスト）で確かめる。
 * Supabase には接続しない。RPCの成功・拒否は supabase-admin-command-gateway.integration.test.ts（試験用Supabase）で確かめる。
 */
const PIN = 'unreachable-secret-pin-9876';
const kits: UnreachableKit[] = [];

/** 名前変更の取り消しの依頼（すべてのラウンドで山田→小林。山田は名簿の3番目から外れ、R2 から欠席だった）。 */
const RESTORE_REQUEST: RestoreRenameRequest = {
  oldName: PlayerName.of('山田'),
  newName: PlayerName.of('小林'),
  slots: [ref(1, 'A', 0), ref(2, 'A', 0)],
  scope: 'ALL',
  previousAbsentFromRound: RoundNumber.of(2),
  rosterAdded: false,
  rosterRemovedIndex: 2,
};

function newKit(): UnreachableKit {
  const kit = createUnreachableKit('test/supabase-admin-command-gateway');
  kits.push(kit);
  return kit;
}

afterEach(async () => {
  await Promise.all(kits.splice(0).map((kit) => kit.client.removeAllChannels()));
});

/** 12メソッドを同じ引数で呼ぶ一覧（メソッド名・呼び出し）。 */
function allCalls(gateway: AdminCommandGateway): readonly (readonly [string, () => Promise<GatewayResult<unknown>>])[] {
  const table = buildMatchTable();
  return [
    ['verifyPin', () => gateway.verifyPin(PIN)],
    ['createEvent', () => gateway.createEvent(PIN, EVENT_ID, EventName.of('交流戦'))],
    ['setCurrentEvent', () => gateway.setCurrentEvent(PIN, EVENT_ID)],
    ['updateEventSettings', () => gateway.updateEventSettings(PIN, buildEvent())],
    ['setCurrentRound', () => gateway.setCurrentRound(PIN, EVENT_ID, CurrentRound.of(1, 3))],
    ['importMatchTable', () => gateway.importMatchTable(PIN, EVENT_ID, table, null)],
    ['renameSlot', () => gateway.renameSlot(PIN, EVENT_ID, ref(1, 'A', 0), PlayerName.of('山田'))],
    ['openSlotFromRound', () => gateway.openSlotFromRound(PIN, EVENT_ID, ref(1, 'A', 0))],
    ['restoreOpenSlots', () => gateway.restoreOpenSlots(PIN, EVENT_ID, PlayerName.of('山田'), [ref(2, 'A', 0), ref(3, 'A', 0)], RoundNumber.of(2))],
    ['assignRestPlayer', () => gateway.assignRestPlayer(PIN, EVENT_ID, ref(2, 'B', 3), PlayerName.of('小林'))],
    ['renameMember', () => gateway.renameMember(PIN, EVENT_ID, ref(2, 'A', 0), PlayerName.of('小林'), 'FROM_ROUND')],
    ['restoreRenameMember', () => gateway.restoreRenameMember(PIN, EVENT_ID, RESTORE_REQUEST)],
  ];
}

/** 送信するリクエストの本文を控えてから、実の `fetch` で送るゲートウェイ（送信先は接続できないホスト）。 */
function newRecordingGateway(): { gateway: SupabaseAdminCommandGateway; bodies: Record<string, unknown>[]; close: () => Promise<unknown> } {
  const bodies: Record<string, unknown>[] = [];
  const client = createClient(UNREACHABLE_URL, UNREACHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      fetch: (input, init) => {
        bodies.push(JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>);
        return fetch(input, init);
      },
    },
  });
  const gateway = new SupabaseAdminCommandGateway(
    client,
    new AdminRpcPayloadSerializer(),
    new AdminRpcResultMapper(),
    new SupabaseErrorTranslator(),
    createLogger('test/recording-gateway', { level: 'DEBUG', sink: new RecordingSink() }),
    { requestTimeoutMs: UNREACHABLE_TIMEOUT_MS },
  );
  return { gateway, bodies, close: () => client.removeAllChannels() };
}

describe('SupabaseAdminCommandGateway（接続できないとき）', () => {
  it.each([
    'verifyPin',
    'createEvent',
    'setCurrentEvent',
    'updateEventSettings',
    'setCurrentRound',
    'importMatchTable',
    'renameSlot',
    'openSlotFromRound',
    'restoreOpenSlots',
    'assignRestPlayer',
    'renameMember',
    'restoreRenameMember',
  ])('%s_whenHostUnreachable_returnsCommunicationFailureWithoutThrowing', async (method) => {
    const kit = newKit();
    const call = allCalls(kit.gateway).find(([name]) => name === method);
    expect(call).toBeDefined();
    const result = await call![1]();
    expect(result).toEqual({ ok: false, code: 'COMMUNICATION' });
  });

  it('importMatchTable_withRosterAndWhenHostUnreachable_returnsCommunicationFailure', async () => {
    const kit = newKit();
    const roster = buildRoster(['山田', '佐藤'], [['佐藤', 2]]);
    expect(await kit.gateway.importMatchTable(PIN, EVENT_ID, buildMatchTable(), roster)).toEqual({ ok: false, code: 'COMMUNICATION' });
  });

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

describe('SupabaseAdminCommandGateway（送信する引数の形）', () => {
  it('importMatchTable_withNullRoster_omitsRosterKeyInsteadOfSendingJsonNull', async () => {
    const recording = newRecordingGateway();
    await recording.gateway.importMatchTable(PIN, EVENT_ID, buildMatchTable(), null);
    await recording.close();
    expect(recording.bodies).toHaveLength(1);
    const body = recording.bodies[0]!;
    expect(Object.keys(body).sort()).toEqual(['p_event_id', 'p_matches', 'p_pin']);
    expect(Object.hasOwn(body, 'p_roster')).toBe(false);
    expect(body['p_event_id']).toBe(EVENT_ID.value);
    expect((body['p_matches'] as unknown[]).length).toBe(6);
  });

  it('importMatchTable_withRoster_sendsMembersAndAbsentInStoredOrder', async () => {
    const recording = newRecordingGateway();
    await recording.gateway.importMatchTable(PIN, EVENT_ID, buildMatchTable(), buildRoster(['山田', '佐藤', '田中'], [['佐藤', 2]]));
    await recording.close();
    expect(recording.bodies[0]!['p_roster']).toEqual({ members: ['山田', '佐藤', '田中'], absent: [{ name: '佐藤', from_round: 2 }] });
  });

  it('openSlotFromRound_sendsEventAndSlotArguments', async () => {
    const recording = newRecordingGateway();
    await recording.gateway.openSlotFromRound(PIN, EVENT_ID, ref(2, 'B', 3));
    await recording.close();
    expect(recording.bodies[0]).toEqual({ p_pin: PIN, p_event_id: EVENT_ID.value, p_round: 2, p_court: 'B', p_position: 3 });
  });

  it.each([
    ['previous absent round 2', 2, 2],
    ['no previous absent round', null, null],
  ])('restoreOpenSlots_%s_sendsNameSlotsAndPreviousAbsentRound', async (_label, input, expected) => {
    const recording = newRecordingGateway();
    await recording.gateway.restoreOpenSlots(PIN, EVENT_ID, PlayerName.of('山田'), [ref(2, 'A', 0), ref(3, 'A', 0)], input === null ? null : RoundNumber.of(input));
    await recording.close();
    expect(recording.bodies[0]).toEqual({
      p_pin: PIN,
      p_event_id: EVENT_ID.value,
      p_name: '山田',
      p_slots: [
        { round: 2, court: 'A', position: 0 },
        { round: 3, court: 'A', position: 0 },
      ],
      p_previous_absent_from_round: expected,
    });
  });

  it('restoreOpenSlots_withNoSlots_sendsEmptyArray', async () => {
    const recording = newRecordingGateway();
    await recording.gateway.restoreOpenSlots(PIN, EVENT_ID, PlayerName.of('山田'), [], null);
    await recording.close();
    expect(recording.bodies[0]!['p_slots']).toEqual([]);
  });

  it.each([['SLOT'], ['FROM_ROUND'], ['ALL']] as const)('renameMember_scope%s_sendsSlotNameAndScopeArguments', async (scope) => {
    const recording = newRecordingGateway();
    await recording.gateway.renameMember(PIN, EVENT_ID, ref(2, 'A', 0), PlayerName.of('小林'), scope);
    await recording.close();
    expect(recording.bodies[0]).toEqual({
      p_pin: PIN,
      p_event_id: EVENT_ID.value,
      p_round: 2,
      p_court: 'A',
      p_position: 0,
      p_name: '小林',
      p_scope: scope,
    });
  });

  it('restoreRenameMember_sendsAllRequestFieldsWithSnakeCaseNames', async () => {
    const recording = newRecordingGateway();
    await recording.gateway.restoreRenameMember(PIN, EVENT_ID, RESTORE_REQUEST);
    await recording.close();
    expect(recording.bodies[0]).toEqual({
      p_pin: PIN,
      p_event_id: EVENT_ID.value,
      p_old_name: '山田',
      p_new_name: '小林',
      p_slots: [
        { round: 1, court: 'A', position: 0 },
        { round: 2, court: 'A', position: 0 },
      ],
      p_scope: 'ALL',
      p_previous_absent_from_round: 2,
      p_roster_added: false,
      p_roster_removed_index: 2,
    });
  });

  it('restoreRenameMember_withoutPreviousAbsenceAndRemovedIndex_sendsNulls', async () => {
    const recording = newRecordingGateway();
    const request: RestoreRenameRequest = { ...RESTORE_REQUEST, scope: 'SLOT', previousAbsentFromRound: null, rosterAdded: true, rosterRemovedIndex: null };
    await recording.gateway.restoreRenameMember(PIN, EVENT_ID, request);
    await recording.close();
    expect(recording.bodies[0]).toMatchObject({ p_scope: 'SLOT', p_previous_absent_from_round: null, p_roster_added: true, p_roster_removed_index: null });
  });
});
