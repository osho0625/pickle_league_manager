import { afterEach, describe, expect, it } from 'vitest';
import { AdminOperationError } from '@/application/admin/admin-operation-error';
import { EventAdminService, type SettingsDraft } from '@/application/admin/event-admin-service';
import type { GatewayResult } from '@/application/admin/ports/admin-command-gateway';
import type { AdminToken } from '@/application/admin/ports/admin-login';
import { EventId } from '@/domain/names/event-id';
import { AdminRpcPayloadSerializer } from '@/infrastructure/admin/admin-rpc-payload-serializer';
import { AdminRpcResultMapper } from '@/infrastructure/admin/admin-rpc-result-mapper';
import { SupabaseAdminCommandGateway } from '@/infrastructure/admin/supabase-admin-command-gateway';
import { SupabaseErrorTranslator } from '@/infrastructure/supabase/supabase-error-translator';
import { UNREACHABLE_TIMEOUT_MS } from '../../support/admin-unreachable';
import { createServiceKit, disposeServiceKits, type ServiceKit } from '../../support/admin-service-kit';
import { buildSnapshot } from '../../support/domain-builders';
import { TeamId } from '@/domain/team/team-id';
const TEAM = TeamId.create('integration-test');

/**
 * イベント管理サービスの、サーバーの応答を要しない部分（入力検証・時刻プレビュー・読み取り失敗の変換）を実ブラウザで確かめる。
 * ゲートウェイ・リポジトリは接続できないホストを向き、RPCや読み取りに至る操作は実の通信失敗（Communication）になる。
 * 保存成功・一覧・過去イベント閲覧は *.integration.test.ts（試験用Supabase）で確かめる。
 */
const NEW_EVENT_ID = EventId.of('22222222-2222-4222-8222-222222222222');

const VALID_DRAFT: SettingsDraft = {
  eventName: '秋の交流戦',
  team1Name: 'BAY',
  team2Name: 'KPC',
  startTime: '19:25',
  matchMinutes: '8',
  courtCount: '2',
};

function newService(kit: ServiceKit): EventAdminService {
  return new EventAdminService(kit.repository, kit.gateway, kit.executor, kit.logger);
}

async function errorOf(run: Promise<unknown>): Promise<AdminOperationError> {
  try {
    await run;
  } catch (error) {
    expect(error).toBeInstanceOf(AdminOperationError);
    return error as AdminOperationError;
  }
  throw new Error('例外が送出されませんでした');
}

function fieldsOf(error: AdminOperationError): string[] {
  return (error.issues ?? []).map((issue) => issue.field);
}

afterEach(async () => {
  await disposeServiceKits();
});

describe('EventAdminService.createEvent', () => {
  it.each(['', '   ', 'あ'.repeat(41)])('createEvent_invalidName_%j_throwsValidationWithoutRpc', async (input) => {
    const kit = createServiceKit('test/event-admin');
    const error = await errorOf(newService(kit).createEvent(NEW_EVENT_ID, input));
    expect(error.kind).toBe('Validation');
    expect(fieldsOf(error)).toEqual(['eventName']);
    expect(kit.sink.includes('[ERROR]')).toBe(false);
  });

  it('createEvent_validName_reachesGatewayAndFailsWithCommunication', async () => {
    const kit = createServiceKit('test/event-admin');
    expect((await errorOf(newService(kit).createEvent(NEW_EVENT_ID, '秋の交流戦'))).kind).toBe('Communication');
  }, 30_000);

  it('createEvent_whenLoggedOut_throwsNotLoggedIn', async () => {
    const kit = createServiceKit('test/event-admin', false);
    expect((await errorOf(newService(kit).createEvent(NEW_EVENT_ID, '秋の交流戦'))).kind).toBe('NotLoggedIn');
  });
});

/** `createEvent`・`setCurrentEvent` だけを制御して呼び出しを記録する、本物のゲートウェイ実装（成功系の実RPCは integration 試験で確かめる）。 */
class RecordingGateway extends SupabaseAdminCommandGateway {
  readonly calls: string[] = [];
  createResult: GatewayResult<void> = { ok: true, value: undefined };
  setCurrentResults: GatewayResult<void>[] = [];

  override async createEvent(_token: AdminToken, eventId: EventId): Promise<GatewayResult<void>> {
    this.calls.push(`create:${eventId.value}`);
    return this.createResult;
  }

  override async setCurrentEvent(_token: AdminToken, eventId: EventId): Promise<GatewayResult<void>> {
    this.calls.push(`setCurrent:${eventId.value}`);
    return this.setCurrentResults.shift() ?? { ok: true, value: undefined };
  }
}

function recordingServiceOf(kit: ServiceKit): { readonly service: EventAdminService; readonly gateway: RecordingGateway } {
  const gateway = new RecordingGateway(
    kit.client,
    new AdminRpcPayloadSerializer(),
    new AdminRpcResultMapper(),
    new SupabaseErrorTranslator(),
    kit.logger,
    { requestTimeoutMs: UNREACHABLE_TIMEOUT_MS },
  );
  return { service: new EventAdminService(kit.repository, gateway, kit.executor, kit.logger), gateway };
}

describe('EventAdminService.createAsCurrentEvent', () => {
  it('createAsCurrentEvent_validName_createsThenSetsCurrentInOrderAndReturnsEventId', async () => {
    const { service, gateway } = recordingServiceOf(createServiceKit('test/event-admin'));
    expect((await service.createAsCurrentEvent(NEW_EVENT_ID, '秋の交流戦')).value).toBe(NEW_EVENT_ID.value);
    expect(gateway.calls).toEqual([`create:${NEW_EVENT_ID.value}`, `setCurrent:${NEW_EVENT_ID.value}`]);
  });

  it.each(['', '   ', 'あ'.repeat(41)])('createAsCurrentEvent_invalidName_%j_throwsValidationAndSkipsBothRpcs', async (input) => {
    const { service, gateway } = recordingServiceOf(createServiceKit('test/event-admin'));
    const error = await errorOf(service.createAsCurrentEvent(NEW_EVENT_ID, input));
    expect(error.kind).toBe('Validation');
    expect(gateway.calls).toEqual([]);
  });

  it('createAsCurrentEvent_createFails_throwsAndDoesNotSetCurrent', async () => {
    const { service, gateway } = recordingServiceOf(createServiceKit('test/event-admin'));
    gateway.createResult = { ok: false, code: 'COMMUNICATION' };
    expect((await errorOf(service.createAsCurrentEvent(NEW_EVENT_ID, '秋の交流戦'))).kind).toBe('Communication');
    expect(gateway.calls).toEqual([`create:${NEW_EVENT_ID.value}`]);
  });

  it('createAsCurrentEvent_createFailsAgainstUnreachableHost_throwsCommunication', async () => {
    const kit = createServiceKit('test/event-admin');
    expect((await errorOf(newService(kit).createAsCurrentEvent(NEW_EVENT_ID, '秋の交流戦'))).kind).toBe('Communication');
  }, 30_000);

  it('createAsCurrentEvent_setCurrentFailsThenSameIdRetried_succeedsAndKeepsSameId', async () => {
    const { service, gateway } = recordingServiceOf(createServiceKit('test/event-admin'));
    gateway.setCurrentResults = [{ ok: false, code: 'COMMUNICATION' }];
    expect((await errorOf(service.createAsCurrentEvent(NEW_EVENT_ID, '秋の交流戦'))).kind).toBe('Communication');
    expect((await service.createAsCurrentEvent(NEW_EVENT_ID, '秋の交流戦')).value).toBe(NEW_EVENT_ID.value);
    expect(gateway.calls).toEqual([
      `create:${NEW_EVENT_ID.value}`,
      `setCurrent:${NEW_EVENT_ID.value}`,
      `create:${NEW_EVENT_ID.value}`,
      `setCurrent:${NEW_EVENT_ID.value}`,
    ]);
  });

  it('createEvent_afterChange_stillDoesNotSetCurrent_UC025', async () => {
    const { service, gateway } = recordingServiceOf(createServiceKit('test/event-admin'));
    await service.createEvent(NEW_EVENT_ID, '秋の交流戦');
    expect(gateway.calls).toEqual([`create:${NEW_EVENT_ID.value}`]);
  });
});

describe('EventAdminService.setCurrentEvent', () => {
  it('setCurrentEvent_whenLoggedOut_throwsNotLoggedIn', async () => {
    const kit = createServiceKit('test/event-admin', false);
    expect((await errorOf(newService(kit).setCurrentEvent(NEW_EVENT_ID))).kind).toBe('NotLoggedIn');
  });

  it('setCurrentEvent_whenLoggedIn_reachesGatewayAndFailsWithCommunication', async () => {
    const kit = createServiceKit('test/event-admin');
    expect((await errorOf(newService(kit).setCurrentEvent(NEW_EVENT_ID))).kind).toBe('Communication');
  }, 30_000);
});

describe('EventAdminService.saveSettings', () => {
  it('saveSettings_everyFieldInvalid_returnsAllIssuesAtOnce', async () => {
    const kit = createServiceKit('test/event-admin');
    const draft: SettingsDraft = { eventName: '', team1Name: '', team2Name: 'あ'.repeat(21), startTime: '25:99', matchMinutes: '0', courtCount: '7' };
    const error = await errorOf(newService(kit).saveSettings(buildSnapshot(), draft));
    expect(error.kind).toBe('Validation');
    expect(fieldsOf(error)).toEqual(['eventName', 'team1Name', 'team2Name', 'startTime', 'matchMinutes', 'courtCount']);
    expect(kit.sink.includes('[ERROR]')).toBe(false);
  });

  it.each([
    ['matchMinutes empty', { matchMinutes: '' }, 'matchMinutes'],
    ['matchMinutes decimal', { matchMinutes: '8.5' }, 'matchMinutes'],
    ['courtCount zero', { courtCount: '0' }, 'courtCount'],
    ['startTime without colon', { startTime: '1925' }, 'startTime'],
    ['team1Name empty', { team1Name: ' ' }, 'team1Name'],
  ])('saveSettings_%s_reportsOnlyThatField', async (_label, override, field) => {
    const kit = createServiceKit('test/event-admin');
    const error = await errorOf(newService(kit).saveSettings(buildSnapshot(), { ...VALID_DRAFT, ...override }));
    expect(fieldsOf(error)).toEqual([field]);
  });

  it('saveSettings_courtCountBelowUsedCourt_returnsCourtInUseIssueOnCourtCountField', async () => {
    const kit = createServiceKit('test/event-admin');
    const error = await errorOf(newService(kit).saveSettings(buildSnapshot(), { ...VALID_DRAFT, courtCount: '1' }));
    expect(error).toMatchObject({ kind: 'Validation', code: 'COURT_IN_USE' });
    expect(error.issues).toEqual([{ field: 'courtCount', code: 'OUT_OF_RANGE', params: { min: 2, max: 6 } }]);
  });

  it('saveSettings_courtCountEqualToUsedCourt_reachesGateway', async () => {
    const kit = createServiceKit('test/event-admin');
    expect((await errorOf(newService(kit).saveSettings(buildSnapshot(), VALID_DRAFT))).kind).toBe('Communication');
  }, 30_000);

  it('saveSettings_withoutMatchTable_allowsAnyCourtCountAndReachesGateway', async () => {
    const kit = createServiceKit('test/event-admin');
    const error = await errorOf(newService(kit).saveSettings(buildSnapshot({ specs: null }), { ...VALID_DRAFT, courtCount: '1' }));
    expect(error.kind).toBe('Communication');
  }, 30_000);

  it('saveSettings_fullWidthDigitsAndSpaces_areNormalizedAndAccepted', async () => {
    const kit = createServiceKit('test/event-admin');
    const draft = { ...VALID_DRAFT, matchMinutes: '１０', courtCount: ' ２ ', startTime: '１９：２５' };
    expect((await errorOf(newService(kit).saveSettings(buildSnapshot(), draft))).kind).toBe('Communication');
  }, 30_000);
});

describe('EventAdminService.previewSchedule', () => {
  it('previewSchedule_defaultSettingsAndShortTable_returnsAtLeastThreeRounds', () => {
    const kit = createServiceKit('test/event-admin');
    expect(newService(kit).previewSchedule({ startTime: '19:25', matchMinutes: '8' }, 0)).toEqual({ times: ['19:25', '19:33', '19:41'] });
  });

  it('previewSchedule_longTable_returnsOneTimePerRound', () => {
    const kit = createServiceKit('test/event-admin');
    const preview = newService(kit).previewSchedule({ startTime: '09:00', matchMinutes: '10' }, 5);
    expect(preview).toEqual({ times: ['09:00', '09:10', '09:20', '09:30', '09:40'] });
  });

  it('previewSchedule_roundCountOverThirty_isCappedAtThirty', () => {
    const kit = createServiceKit('test/event-admin');
    const preview = newService(kit).previewSchedule({ startTime: '19:25', matchMinutes: '8' }, 99);
    expect('times' in preview ? preview.times : []).toHaveLength(30);
  });

  it('previewSchedule_crossingMidnight_wrapsAround', () => {
    const kit = createServiceKit('test/event-admin');
    expect(newService(kit).previewSchedule({ startTime: '23:50', matchMinutes: '20' }, 3)).toEqual({ times: ['23:50', '00:10', '00:30'] });
  });

  it('previewSchedule_invalidInput_returnsIssuesPerField', () => {
    const kit = createServiceKit('test/event-admin');
    const preview = newService(kit).previewSchedule({ startTime: 'abc', matchMinutes: '61' }, 3);
    expect('issues' in preview ? preview.issues.map((issue) => issue.field) : []).toEqual(['startTime', 'matchMinutes']);
  });

  it('previewSchedule_neverCallsGateway', () => {
    const kit = createServiceKit('test/event-admin', false);
    newService(kit).previewSchedule({ startTime: '19:25', matchMinutes: '8' }, 3);
    expect(kit.sink.lines).toEqual([]);
  });
});

describe('EventAdminService.listEvents / loadForReview', () => {
  it('listEvents_whenServerUnreachable_throwsCommunicationAndLogsError', async () => {
    const kit = createServiceKit('test/event-admin');
    const error = await errorOf(newService(kit).listEvents(TEAM));
    expect(error.kind).toBe('Communication');
    expect(error.cause).toBeDefined();
    expect(kit.sink.includes('[ERROR]')).toBe(true);
  }, 30_000);

  it('loadForReview_whenServerUnreachable_throwsCommunication', async () => {
    const kit = createServiceKit('test/event-admin');
    expect((await errorOf(newService(kit).loadForReview(TEAM, NEW_EVENT_ID))).kind).toBe('Communication');
  }, 30_000);
});
