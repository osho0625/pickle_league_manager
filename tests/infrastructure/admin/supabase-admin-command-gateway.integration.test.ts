import { beforeAll, describe, expect, it } from 'vitest';
import type { GatewayResult } from '@/application/admin/ports/admin-command-gateway';
import { Roster } from '@/domain/event/roster';
import { EventId } from '@/domain/names/event-id';
import { EventName } from '@/domain/names/event-name';
import { EventSettings } from '@/domain/schedule/event-settings';
import { CurrentRound } from '@/domain/schedule/current-round';
import { TimeOfDay } from '@/domain/schedule/time-of-day';
import { AdminRpcPayloadSerializer } from '@/infrastructure/admin/admin-rpc-payload-serializer';
import { AdminRpcResultMapper } from '@/infrastructure/admin/admin-rpc-result-mapper';
import { SupabaseAdminCommandGateway } from '@/infrastructure/admin/supabase-admin-command-gateway';
import { SupabaseErrorTranslator } from '@/infrastructure/supabase/supabase-error-translator';
import { buildEvent, buildMatchTable, buildRoster, name, ref, SAMPLE_SPECS } from '../../support/domain-builders';
import { createAdminStack } from '../../support/admin-integration';
import { createIntegrationContext, seedEvent } from '../../support/integration-fixture';

/**
 * 運営ゲートウェイの10メソッドを、試験用 Supabase の実RPCで確かめる（`npm run test:integration` でのみ実行）。
 * 事前条件: 試験用DBにマイグレーション6本が適用済みで、試験用PINが登録済み（testing/test-db-pin-registration.md）。
 * 失敗ロックを起こす試験は admin-session.integration.test.ts にあり、ここでは誤PINを1回だけ使う（直後の成功で回数は戻る）。
 */
const context = createIntegrationContext();
const stack = createAdminStack(context);
const { gateway, repository } = stack;
const PIN = context.environment.adminPin;
const WRONG_PIN = 'wrong-pin-for-integration-test';
let eventId = '';
let id: EventId;

function expectOk<T>(result: GatewayResult<T>): T {
  if (!result.ok) {
    throw new Error(`成功を期待しましたが失敗しました: ${result.code}`);
  }
  return result.value;
}

async function reload() {
  const snapshot = await repository.loadById(id);
  expect(snapshot).not.toBeNull();
  return snapshot!;
}

describe('SupabaseAdminCommandGateway（試験用Supabase）', () => {
  beforeAll(async () => {
    eventId = await seedEvent(context, '統合試験 運営ゲートウェイ', true);
    id = EventId.of(eventId);
  }, 60_000);

  describe('verifyPin', () => {
    it('verifyPin_withCorrectPin_returnsOk', async () => {
      expect(await gateway.verifyPin(PIN)).toEqual({ ok: true, value: undefined });
    });

    it('verifyPin_withWrongPin_returnsPinInvalidWithRemainingAttempts', async () => {
      const result = await gateway.verifyPin(WRONG_PIN);
      expect(result).toMatchObject({ ok: false, code: 'PIN_INVALID' });
      if (result.ok) {
        throw new Error('誤PINが成功しました');
      }
      expect(result.remainingAttempts).toBeGreaterThanOrEqual(0);
      expectOk(await gateway.verifyPin(PIN));
    });
  });

  describe('createEvent', () => {
    it('createEvent_withNewId_createsEventWithDefaults', async () => {
      const newId = EventId.of(crypto.randomUUID());
      expectOk(await gateway.createEvent(PIN, newId, EventName.of('統合試験 新規')));
      const created = await repository.loadById(newId);
      expect(created!.event.name.value).toBe('統合試験 新規');
      expect(created!.event.settings.courtCount).toBe(6);
      expect(created!.matchTable).toBeNull();
    });

    it('createEvent_resendWithSameId_succeedsWithoutDuplicate', async () => {
      const newId = EventId.of(crypto.randomUUID());
      expectOk(await gateway.createEvent(PIN, newId, EventName.of('統合試験 冪等')));
      expectOk(await gateway.createEvent(PIN, newId, EventName.of('統合試験 冪等')));
      const summaries = await repository.listSummaries();
      expect(summaries.filter((summary) => summary.id.equals(newId))).toHaveLength(1);
    });

    it('createEvent_withWrongPin_returnsPinInvalidAndCreatesNothing', async () => {
      const newId = EventId.of(crypto.randomUUID());
      const result = await gateway.createEvent(WRONG_PIN, newId, EventName.of('作られない'));
      expect(result).toMatchObject({ ok: false, code: 'PIN_INVALID' });
      expect(await repository.loadById(newId)).toBeNull();
      expectOk(await gateway.verifyPin(PIN));
    });
  });

  describe('setCurrentEvent', () => {
    it('setCurrentEvent_withExistingEvent_makesItCurrent', async () => {
      expectOk(await gateway.setCurrentEvent(PIN, id));
      expect((await repository.loadCurrent())!.event.id.equals(id)).toBe(true);
    });

    it('setCurrentEvent_withUnknownEvent_returnsNotFound', async () => {
      expect(await gateway.setCurrentEvent(PIN, EventId.of(crypto.randomUUID()))).toMatchObject({ ok: false, code: 'NOT_FOUND' });
    });
  });

  describe('updateEventSettings', () => {
    it('updateEventSettings_withValidEvent_savesNameTeamNamesAndSettings', async () => {
      const event = (await reload()).event;
      const changed = event.rename(EventName.of('統合試験 設定変更')).changeSettings(EventSettings.of(TimeOfDay.of(9, 5), 10, 3), null);
      expectOk(await gateway.updateEventSettings(PIN, changed));
      const saved = (await reload()).event;
      expect(saved.name.value).toBe('統合試験 設定変更');
      expect(saved.settings.startTime.format()).toBe('09:05');
      expect(saved.settings.matchMinutes).toBe(10);
      expect(saved.settings.courtCount).toBe(3);
      expect(saved.revision).toBeGreaterThan(event.revision);
    });

    it('updateEventSettings_withCourtCountBelowUsedCourt_returnsCourtInUse', async () => {
      const bypass = buildEvent({ id }).changeSettings(EventSettings.of(TimeOfDay.of(19, 25), 8, 1), null);
      const result = await gateway.updateEventSettings(PIN, bypass);
      expect(result).toMatchObject({ ok: false, code: 'COURT_IN_USE' });
    });

    it('updateEventSettings_withUnknownEvent_returnsNotFound', async () => {
      const unknown = buildEvent({ id: EventId.of(crypto.randomUUID()) });
      expect(await gateway.updateEventSettings(PIN, unknown)).toMatchObject({ ok: false, code: 'NOT_FOUND' });
    });
  });

  describe('replaceRoster', () => {
    it('replaceRoster_withTwoTeams_replacesRosterInOrder', async () => {
      expectOk(await gateway.replaceRoster(PIN, id, buildRoster(['一郎', '二郎'], ['三郎'])));
      const roster = (await reload()).event.roster;
      expect(roster.team1.map((player) => player.value)).toEqual(['一郎', '二郎']);
      expect(roster.team2.map((player) => player.value)).toEqual(['三郎']);
    });

    it('replaceRoster_withEmptyRoster_clearsRoster', async () => {
      expectOk(await gateway.replaceRoster(PIN, id, Roster.EMPTY));
      expect((await reload()).event.roster.isEmpty()).toBe(true);
    });

    it('replaceRoster_sameContentTwice_isIdempotent', async () => {
      const roster = buildRoster(['山田', '佐藤'], ['田中']);
      expectOk(await gateway.replaceRoster(PIN, id, roster));
      expectOk(await gateway.replaceRoster(PIN, id, roster));
      expect((await reload()).event.roster.size()).toBe(3);
    });
  });

  describe('replaceMatchTable', () => {
    it('replaceMatchTable_withSampleTable_returnsRoundCountAndKeepsOpenSlot', async () => {
      const outcome = expectOk(await gateway.replaceMatchTable(PIN, id, buildMatchTable(SAMPLE_SPECS, id)));
      expect(outcome).toEqual({ roundCount: 3, currentRoundReset: false });
      const table = (await reload()).matchTable!;
      expect(table.slotAt(ref(2, 'B', 3)).isOpen()).toBe(true);
      expect(table.slotAt(ref(1, 'A', 0)).name()?.value).toBe('山田');
    });

    it('replaceMatchTable_withFewerRoundsThanCurrentRound_resetsCurrentRound', async () => {
      expectOk(await gateway.setCurrentRound(PIN, id, CurrentRound.of(3, 3)));
      const shorter = buildMatchTable(SAMPLE_SPECS.slice(0, 2), id);
      const outcome = expectOk(await gateway.replaceMatchTable(PIN, id, shorter));
      expect(outcome).toEqual({ roundCount: 1, currentRoundReset: true });
      expect((await reload()).event.currentRound.isNotStarted()).toBe(true);
      expectOk(await gateway.replaceMatchTable(PIN, id, buildMatchTable(SAMPLE_SPECS, id)));
    });

    it('replaceMatchTable_serializedThenLoaded_roundTripsSameTable', async () => {
      const serializer = new AdminRpcPayloadSerializer();
      const original = buildMatchTable(SAMPLE_SPECS, id);
      expectOk(await gateway.replaceMatchTable(PIN, id, original));
      expect(serializer.matches((await reload()).matchTable!)).toEqual(serializer.matches(original));
    });

    it('replaceMatchTable_withCourtBeyondEventCourtCount_returnsValidation', async () => {
      const settingsEvent = (await reload()).event;
      expectOk(await gateway.updateEventSettings(PIN, settingsEvent.changeSettings(EventSettings.of(TimeOfDay.of(19, 25), 8, 2), null)));
      const result = await gateway.replaceMatchTable(PIN, id, buildMatchTable([[1, 'F', ['a', 'b'], ['c', 'd']]], id));
      expect(result).toMatchObject({ ok: false, code: 'VALIDATION' });
    });
  });

  describe('setCurrentRound', () => {
    it('setCurrentRound_withinRange_setsRound', async () => {
      expectOk(await gateway.setCurrentRound(PIN, id, CurrentRound.of(2, 3)));
      expect((await reload()).event.currentRound.toInt()).toBe(2);
    });

    it('setCurrentRound_toNotStarted_setsZero', async () => {
      expectOk(await gateway.setCurrentRound(PIN, id, CurrentRound.NOT_STARTED));
      expect((await reload()).event.currentRound.isNotStarted()).toBe(true);
    });

    it('setCurrentRound_beyondRoundCount_returnsRoundOutOfRange', async () => {
      const result = await gateway.setCurrentRound(PIN, id, CurrentRound.of(9, 9));
      expect(result).toMatchObject({ ok: false, code: 'ROUND_OUT_OF_RANGE' });
    });
  });

  describe('renameSlot / openSlot / assignRestPlayer', () => {
    it('renameSlot_onNamedSlot_changesName', async () => {
      expectOk(await gateway.renameSlot(PIN, id, ref(1, 'A', 0), name('変更後')));
      expect((await reload()).matchTable!.slotAt(ref(1, 'A', 0)).name()?.value).toBe('変更後');
    });

    it('renameSlot_onUnknownSlot_returnsNotFound', async () => {
      expect(await gateway.renameSlot(PIN, id, ref(9, 'A', 0), name('誰か'))).toMatchObject({ ok: false, code: 'NOT_FOUND' });
    });

    it('openSlot_onNamedSlot_makesItOpenAndIsIdempotent', async () => {
      expectOk(await gateway.openSlot(PIN, id, ref(1, 'B', 1)));
      expectOk(await gateway.openSlot(PIN, id, ref(1, 'B', 1)));
      expect((await reload()).matchTable!.slotAt(ref(1, 'B', 1)).isOpen()).toBe(true);
    });

    it('assignRestPlayer_toOpenSlotWithRestPlayer_fillsSlot', async () => {
      expectOk(await gateway.replaceRoster(PIN, id, buildRoster(['山田', '佐藤', '鈴木', '高橋'], ['田中', '伊藤', '渡辺', '中村', '小林'])));
      expectOk(await gateway.replaceMatchTable(PIN, id, buildMatchTable(SAMPLE_SPECS, id)));
      expectOk(await gateway.assignRestPlayer(PIN, id, ref(2, 'B', 3), name('小林')));
      expect((await reload()).matchTable!.slotAt(ref(2, 'B', 3)).name()?.value).toBe('小林');
    });

    it('assignRestPlayer_toFilledSlot_returnsSlotNotOpen', async () => {
      const result = await gateway.assignRestPlayer(PIN, id, ref(2, 'B', 3), name('小林'));
      expect(result).toMatchObject({ ok: false, code: 'SLOT_NOT_OPEN' });
    });

    it('assignRestPlayer_withPlayerAlreadyPlayingInRound_returnsNotRestPlayer', async () => {
      expectOk(await gateway.openSlot(PIN, id, ref(2, 'B', 3)));
      const result = await gateway.assignRestPlayer(PIN, id, ref(2, 'B', 3), name('山田'));
      expect(result).toMatchObject({ ok: false, code: 'NOT_REST_PLAYER' });
    });
  });

  describe('通信失敗', () => {
    it('verifyPin_withTimeoutOfOneMillisecond_returnsTimeoutOrCommunicationWithoutThrowing', async () => {
      const impatient = new SupabaseAdminCommandGateway(
        context.client,
        new AdminRpcPayloadSerializer(),
        new AdminRpcResultMapper(),
        new SupabaseErrorTranslator(),
        stack.logger,
        { requestTimeoutMs: 1 },
      );
      const result = await impatient.verifyPin(PIN);
      if (result.ok) {
        throw new Error('1ミリ秒のタイムアウトで成功しました');
      }
      expect(['TIMEOUT', 'COMMUNICATION']).toContain(result.code);
    });

    it('allCalls_neverLogThePin', () => {
      expect(stack.sink.lines.join('\n')).not.toContain(PIN);
      expect(stack.sink.lines.join('\n')).not.toContain(WRONG_PIN);
    });
  });
});
