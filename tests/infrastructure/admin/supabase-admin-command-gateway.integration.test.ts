import { beforeAll, describe, expect, it } from 'vitest';
import type { GatewayResult } from '@/application/admin/ports/admin-command-gateway';
import { RosterExtractor } from '@/domain/event/roster-extractor';
import { EventId } from '@/domain/names/event-id';
import { EventName } from '@/domain/names/event-name';
import { EventSettings } from '@/domain/schedule/event-settings';
import { CurrentRound } from '@/domain/schedule/current-round';
import { TimeOfDay } from '@/domain/schedule/time-of-day';
import { AdminRpcPayloadSerializer } from '@/infrastructure/admin/admin-rpc-payload-serializer';
import { AdminRpcResultMapper } from '@/infrastructure/admin/admin-rpc-result-mapper';
import { SupabaseAdminCommandGateway } from '@/infrastructure/admin/supabase-admin-command-gateway';
import { SupabaseErrorTranslator } from '@/infrastructure/supabase/supabase-error-translator';
import { buildEvent, buildMatchTable, buildRoster, name, ref, SAMPLE_SPECS, type MatchSpec } from '../../support/domain-builders';
import type { AdminToken } from '@/application/admin/ports/admin-login';
import { createAdminStack, TEST_TEAM_ID } from '../../support/admin-integration';
import { createIntegrationContext, seedEvent } from '../../support/integration-fixture';
import { TeamId } from '@/domain/team/team-id';
const TEAM = TeamId.create('integration-test');

/**
 * 運営ゲートウェイの全メソッド（login・logout・setMode を含む）（取込・OPEN化・名前変更・取り消しを含む）を、試験用 Supabase の実RPCで確かめる（`npm run test:integration` でのみ実行）。
 * 事前条件: 試験用DBにマイグレーション9本が適用済みで、試験用チーム（TEST_TEAM_ID）と運営PINが登録済み（testing/test-db-pin-registration.md）。
 * 失敗ロックを起こす試験は admin-session.integration.test.ts にあり、ここでは誤PINを1回だけ使う（直後の成功で回数は戻る）。
 */
const context = createIntegrationContext();
const stack = createAdminStack(context);
const { gateway, repository } = stack;
const PIN = context.environment.adminPin;
const WRONG_PIN = 'wrong-pin-for-integration-test';
const WRONG_TOKEN = 'invalid-token-for-integration-test' as AdminToken;
let token = '' as AdminToken;
let eventId = '';
let id: EventId;

function expectOk<T>(result: GatewayResult<T>): T {
  if (!result.ok) {
    throw new Error(`成功を期待しましたが失敗しました: ${result.code}`);
  }
  return result.value;
}

async function reload() {
  const snapshot = await repository.loadById(TEAM, id);
  expect(snapshot).not.toBeNull();
  return snapshot!;
}

describe('SupabaseAdminCommandGateway（試験用Supabase）', () => {
  beforeAll(async () => {
    eventId = await seedEvent(context, '統合試験 運営ゲートウェイ', true);
    id = EventId.of(eventId);
    token = expectOk(await gateway.login(TEST_TEAM_ID, PIN)).token;
  }, 60_000);

  describe('login / logout / setMode', () => {
    it('login_withCorrectTeamIdAndPin_returnsTokenTeamIdAndMode', async () => {
      const result = expectOk(await gateway.login(TEST_TEAM_ID, PIN));
      expect(result.token).not.toBe('');
      expect(result.teamId.value).toBe(TEST_TEAM_ID);
      expect(['practice', 'match', 'unselected']).toContain(result.mode);
      expectOk(await gateway.logout(result.token));
    });

    it('login_withWrongPin_returnsPinInvalid', async () => {
      expect(await gateway.login(TEST_TEAM_ID, WRONG_PIN)).toMatchObject({ ok: false, code: 'PIN_INVALID' });
    });

    it('login_withUnknownTeamId_returnsPinInvalidLikeWrongPin', async () => {
      expect(await gateway.login('no-such-team-for-test', PIN)).toMatchObject({ ok: false, code: 'PIN_INVALID' });
    });

    it('logout_thenUseToken_returnsTokenInvalid', async () => {
      const fresh = expectOk(await gateway.login(TEST_TEAM_ID, PIN));
      expectOk(await gateway.logout(fresh.token));
      expect(await gateway.setCurrentEvent(fresh.token, id)).toMatchObject({ ok: false, code: 'TOKEN_INVALID' });
      expectOk(await gateway.logout(fresh.token));
    });

    it('setMode_withValidToken_succeedsAndWithInvalidTokenReturnsTokenInvalid', async () => {
      expectOk(await gateway.setMode(token, 'match'));
      expect(await gateway.setMode(WRONG_TOKEN, 'match')).toMatchObject({ ok: false, code: 'TOKEN_INVALID' });
    });
  });

  describe('createEvent', () => {
    it('createEvent_withNewId_createsEventWithDefaults', async () => {
      const newId = EventId.of(crypto.randomUUID());
      expectOk(await gateway.createEvent(token, newId, EventName.of('統合試験 新規')));
      const created = await repository.loadById(TEAM, newId);
      expect(created!.event.name.value).toBe('統合試験 新規');
      expect(created!.event.settings.courtCount).toBe(6);
      expect(created!.matchTable).toBeNull();
    });

    it('createEvent_resendWithSameId_succeedsWithoutDuplicate', async () => {
      const newId = EventId.of(crypto.randomUUID());
      expectOk(await gateway.createEvent(token, newId, EventName.of('統合試験 冪等')));
      expectOk(await gateway.createEvent(token, newId, EventName.of('統合試験 冪等')));
      const summaries = await repository.listSummaries(TEAM);
      expect(summaries.filter((summary) => summary.id.equals(newId))).toHaveLength(1);
    });

    it('createEvent_withInvalidToken_returnsTokenInvalidAndCreatesNothing', async () => {
      const newId = EventId.of(crypto.randomUUID());
      const result = await gateway.createEvent(WRONG_TOKEN, newId, EventName.of('作られない'));
      expect(result).toMatchObject({ ok: false, code: 'TOKEN_INVALID' });
      expect(await repository.loadById(TEAM, newId)).toBeNull();
    });
  });

  describe('setCurrentEvent', () => {
    it('setCurrentEvent_withExistingEvent_makesItCurrent', async () => {
      expectOk(await gateway.setCurrentEvent(token, id));
      expect((await repository.loadCurrent(TEAM))!.event.id.equals(id)).toBe(true);
    });

    it('setCurrentEvent_withUnknownEvent_returnsNotFound', async () => {
      expect(await gateway.setCurrentEvent(token, EventId.of(crypto.randomUUID()))).toMatchObject({ ok: false, code: 'NOT_FOUND' });
    });
  });

  describe('updateEventSettings', () => {
    it('updateEventSettings_withValidEvent_savesNameTeamNamesAndSettings', async () => {
      const event = (await reload()).event;
      const changed = event.rename(EventName.of('統合試験 設定変更')).changeSettings(EventSettings.of(TimeOfDay.of(9, 5), 10, 3), null);
      expectOk(await gateway.updateEventSettings(token, changed));
      const saved = (await reload()).event;
      expect(saved.name.value).toBe('統合試験 設定変更');
      expect(saved.settings.startTime.format()).toBe('09:05');
      expect(saved.settings.matchMinutes).toBe(10);
      expect(saved.settings.courtCount).toBe(3);
      expect(saved.revision).toBeGreaterThan(event.revision);
    });

    it('updateEventSettings_withCourtCountBelowUsedCourt_returnsCourtInUse', async () => {
      const bypass = buildEvent({ id }).changeSettings(EventSettings.of(TimeOfDay.of(19, 25), 8, 1), null);
      const result = await gateway.updateEventSettings(token, bypass);
      expect(result).toMatchObject({ ok: false, code: 'COURT_IN_USE' });
    });

    it('updateEventSettings_withUnknownEvent_returnsNotFound', async () => {
      const unknown = buildEvent({ id: EventId.of(crypto.randomUUID()) });
      expect(await gateway.updateEventSettings(token, unknown)).toMatchObject({ ok: false, code: 'NOT_FOUND' });
    });
  });

  describe('importMatchTable', () => {
    const NINE = ['山田', '佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '中村', '小林'];

    it('importMatchTable_withSampleTableAndNullRoster_createsRosterFromTableInAppearanceOrder', async () => {
      const table = buildMatchTable(SAMPLE_SPECS, id);
      const outcome = expectOk(await gateway.importMatchTable(token, id, table, null));
      expect(outcome).toEqual({ roundCount: 3, currentRoundReset: false, rosterCount: 8 });
      const snapshot = await reload();
      expect(snapshot.matchTable!.slotAt(ref(2, 'B', 3)).isOpen()).toBe(true);
      expect(snapshot.matchTable!.slotAt(ref(1, 'A', 0)).name()?.value).toBe('山田');
      const members = snapshot.event.roster.members.map((player) => player.value);
      expect(members).toEqual(new RosterExtractor().extract(table.matches).map((player) => player.value));
      expect(members).toEqual(['山田', '佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '中村']);
      expect(snapshot.event.roster.absent).toHaveLength(0);
    });

    it('importMatchTable_sameTableTwice_isIdempotent', async () => {
      const table = buildMatchTable(SAMPLE_SPECS, id);
      expectOk(await gateway.importMatchTable(token, id, table, null));
      expect(expectOk(await gateway.importMatchTable(token, id, table, null))).toEqual({ roundCount: 3, currentRoundReset: false, rosterCount: 8 });
      expect((await reload()).event.roster.size()).toBe(8);
    });

    it('importMatchTable_withFewerRoundsThanCurrentRound_resetsCurrentRound', async () => {
      expectOk(await gateway.setCurrentRound(token, id, CurrentRound.of(3, 3)));
      const shorter = buildMatchTable(SAMPLE_SPECS.slice(0, 2), id);
      const outcome = expectOk(await gateway.importMatchTable(token, id, shorter, null));
      expect(outcome).toEqual({ roundCount: 1, currentRoundReset: true, rosterCount: 8 });
      expect((await reload()).event.currentRound.isNotStarted()).toBe(true);
      expectOk(await gateway.importMatchTable(token, id, buildMatchTable(SAMPLE_SPECS, id), null));
    });

    it('importMatchTable_serializedThenLoaded_roundTripsSameTable', async () => {
      const serializer = new AdminRpcPayloadSerializer();
      const original = buildMatchTable(SAMPLE_SPECS, id);
      expectOk(await gateway.importMatchTable(token, id, original, null));
      expect(serializer.matches((await reload()).matchTable!)).toEqual(serializer.matches(original));
    });

    it('importMatchTable_withRosterAndAbsent_restoresThatRosterInsteadOfCreatingOne', async () => {
      const table = buildMatchTable(SAMPLE_SPECS, id);
      const roster = buildRoster(NINE, [['小林', 2]]);
      expect(expectOk(await gateway.importMatchTable(token, id, table, roster)).rosterCount).toBe(9);
      const saved = (await reload()).event.roster;
      expect(saved.members.map((player) => player.value)).toEqual(NINE);
      expect(saved.absentFromRoundOf(name('小林'))?.value).toBe(2);
      expectOk(await gateway.importMatchTable(token, id, table, null));
      expect((await reload()).event.roster.absent).toHaveLength(0);
    });

    it.each([
      ['100名ちょうど', 100, true],
      ['101名', 101, false],
    ])('importMatchTable_%sOfPlayers_acceptsOrRejectsWithRosterTooLong', async (_label, playerCount, accepted) => {
      const before = (await reload()).matchTable!.roundCount();
      const slots = Array.from({ length: Math.ceil(playerCount / 4) * 4 }, (_unused, index) => (index < playerCount ? `選手${String(index + 1).padStart(3, '0')}` : 'OPEN'));
      const specs: MatchSpec[] = Array.from({ length: slots.length / 4 }, (_unused, round) => [round + 1, 'A', [slots[round * 4]!, slots[round * 4 + 1]!], [slots[round * 4 + 2]!, slots[round * 4 + 3]!]]);
      const result = await gateway.importMatchTable(token, id, buildMatchTable(specs, id), null);
      if (accepted) {
        expect(expectOk(result).rosterCount).toBe(100);
        expectOk(await gateway.importMatchTable(token, id, buildMatchTable(SAMPLE_SPECS, id), null));
        return;
      }
      expect(result).toMatchObject({ ok: false, code: 'VALIDATION' });
      expect(JSON.stringify((result as { issues?: unknown }).issues)).toContain('roster');
      expect((await reload()).matchTable!.roundCount()).toBe(before);
    });

    it('importMatchTable_withCourtBeyondEventCourtCount_returnsValidationAndKeepsTable', async () => {
      const settingsEvent = (await reload()).event;
      expectOk(await gateway.updateEventSettings(token, settingsEvent.changeSettings(EventSettings.of(TimeOfDay.of(19, 25), 8, 2), null)));
      const result = await gateway.importMatchTable(token, id, buildMatchTable([[1, 'F', ['a', 'b'], ['c', 'd']]], id), null);
      expect(result).toMatchObject({ ok: false, code: 'VALIDATION' });
      expect((await reload()).matchTable!.roundCount()).toBe(3);
    });

    it('importMatchTable_withInvalidToken_returnsTokenInvalidAndChangesNothing', async () => {
      const result = await gateway.importMatchTable(WRONG_TOKEN, id, buildMatchTable([[1, 'A', ['x', 'y'], ['z', 'w']]], id), null);
      expect(result).toMatchObject({ ok: false, code: 'TOKEN_INVALID' });
      expect((await reload()).matchTable!.roundCount()).toBe(3);
    });

    it('importMatchTable_withUnknownEvent_returnsNotFound', async () => {
      const unknownId = EventId.of(crypto.randomUUID());
      expect(await gateway.importMatchTable(token, unknownId, buildMatchTable(SAMPLE_SPECS, unknownId), null)).toMatchObject({ ok: false, code: 'NOT_FOUND' });
    });
  });
  describe('setCurrentRound', () => {
    it('setCurrentRound_withinRange_setsRound', async () => {
      expectOk(await gateway.setCurrentRound(token, id, CurrentRound.of(2, 3)));
      expect((await reload()).event.currentRound.toInt()).toBe(2);
    });

    it('setCurrentRound_toNotStarted_setsZero', async () => {
      expectOk(await gateway.setCurrentRound(token, id, CurrentRound.NOT_STARTED));
      expect((await reload()).event.currentRound.isNotStarted()).toBe(true);
    });

    it('setCurrentRound_beyondRoundCount_returnsRoundOutOfRange', async () => {
      const result = await gateway.setCurrentRound(token, id, CurrentRound.of(9, 9));
      expect(result).toMatchObject({ ok: false, code: 'ROUND_OUT_OF_RANGE' });
    });
  });

  describe('renameMember（SLOT範囲）', () => {
    it('renameMemberSlot_onNamedSlot_changesOnlyThatSlot', async () => {
      expectOk(await gateway.importMatchTable(token, id, buildMatchTable(SAMPLE_SPECS, id), null));
      expectOk(await gateway.renameMember(token, id, ref(1, 'A', 0), name('変更後'), 'SLOT'));
      const table = (await reload()).matchTable!;
      expect(table.slotAt(ref(1, 'A', 0)).name()?.value).toBe('変更後');
      expect(table.slotAt(ref(2, 'A', 0)).name()?.value).toBe('山田');
    });

    it('renameMemberSlot_onUnknownSlot_returnsNotFound', async () => {
      expect(await gateway.renameMember(token, id, ref(9, 'A', 0), name('誰か'), 'SLOT')).toMatchObject({ ok: false, code: 'NOT_FOUND' });
    });
  });

  describe('openSlotFromRound / restoreOpenSlots', () => {
    const ORIGIN = ref(2, 'A', 0);
    const LATER = ref(3, 'A', 0);

    async function freshTable(): Promise<void> {
      expectOk(await gateway.importMatchTable(token, id, buildMatchTable(SAMPLE_SPECS, id), null));
    }

    it('openSlotFromRound_onNamedSlot_opensSameNameFromThatRoundOnAndRecordsAbsence', async () => {
      await freshTable();
      const outcome = expectOk(await gateway.openSlotFromRound(token, id, ORIGIN));
      expect(outcome.name?.value).toBe('山田');
      expect(outcome.slots.map((slot) => `${slot.round.value}${slot.court.letter}${slot.position.index}`)).toEqual(['2A0', '3A0']);
      expect(outcome.previousAbsentFromRound).toBeNull();
      const snapshot = await reload();
      expect(snapshot.matchTable!.slotAt(ref(1, 'A', 0)).name()?.value).toBe('山田');
      expect(snapshot.matchTable!.slotAt(ORIGIN).isOpen()).toBe(true);
      expect(snapshot.matchTable!.slotAt(LATER).isOpen()).toBe(true);
      expect(snapshot.event.roster.absentFromRoundOf(name('山田'))?.value).toBe(2);
    });

    it('openSlotFromRound_onAlreadyOpenSlot_returnsNoChangeAndKeepsRevision', async () => {
      await freshTable();
      const before = (await reload()).event.revision;
      const outcome = expectOk(await gateway.openSlotFromRound(token, id, ref(2, 'B', 3)));
      expect(outcome.name).toBeNull();
      expect(outcome.slots).toEqual([]);
      expect(outcome.previousAbsentFromRound).toBeNull();
      expect((await reload()).event.revision).toBe(before);
    });

    it('openSlotFromRound_calledTwiceOnSameOrigin_secondCallIsNoChange', async () => {
      await freshTable();
      expectOk(await gateway.openSlotFromRound(token, id, ORIGIN));
      expect(expectOk(await gateway.openSlotFromRound(token, id, ORIGIN)).name).toBeNull();
    });

    it('openSlotFromRound_afterOpeningLaterRound_keepsTheEarlierAbsentRoundAndReportsPrevious', async () => {
      await freshTable();
      expectOk(await gateway.openSlotFromRound(token, id, LATER));
      expect((await reload()).event.roster.absentFromRoundOf(name('山田'))?.value).toBe(3);
      const outcome = expectOk(await gateway.openSlotFromRound(token, id, ORIGIN));
      expect(outcome.previousAbsentFromRound?.value).toBe(3);
      expect((await reload()).event.roster.absentFromRoundOf(name('山田'))?.value).toBe(2);
    });

    it('openSlotFromRound_onUnknownSlot_returnsNotFound', async () => {
      expect(await gateway.openSlotFromRound(token, id, ref(9, 'A', 0))).toMatchObject({ ok: false, code: 'NOT_FOUND' });
    });

    it('restoreOpenSlots_afterOpening_restoresNamesAndAbsentRecord', async () => {
      await freshTable();
      const opened = expectOk(await gateway.openSlotFromRound(token, id, ORIGIN));
      const restored = expectOk(await gateway.restoreOpenSlots(token, id, opened.name!, opened.slots, opened.previousAbsentFromRound));
      expect(restored).toEqual({ restoredCount: 2, skippedCount: 0 });
      const snapshot = await reload();
      expect(snapshot.matchTable!.slotAt(ORIGIN).name()?.value).toBe('山田');
      expect(snapshot.matchTable!.slotAt(LATER).name()?.value).toBe('山田');
      expect(snapshot.event.roster.absentFromRoundOf(name('山田'))).toBeNull();
    });

    it('restoreOpenSlots_whenOneSlotWasFilledByOtherName_skipsItAndRestoresTheRest', async () => {
      await freshTable();
      const opened = expectOk(await gateway.openSlotFromRound(token, id, ORIGIN));
      expectOk(await gateway.renameMember(token, id, LATER, name('別の人'), 'SLOT'));
      const restored = expectOk(await gateway.restoreOpenSlots(token, id, opened.name!, opened.slots, opened.previousAbsentFromRound));
      expect(restored).toEqual({ restoredCount: 1, skippedCount: 1 });
      const table = (await reload()).matchTable!;
      expect(table.slotAt(ORIGIN).name()?.value).toBe('山田');
      expect(table.slotAt(LATER).name()?.value).toBe('別の人');
    });

    it('restoreOpenSlots_calledTwice_isIdempotent', async () => {
      await freshTable();
      const opened = expectOk(await gateway.openSlotFromRound(token, id, ORIGIN));
      expectOk(await gateway.restoreOpenSlots(token, id, opened.name!, opened.slots, opened.previousAbsentFromRound));
      expect(expectOk(await gateway.restoreOpenSlots(token, id, opened.name!, opened.slots, opened.previousAbsentFromRound))).toEqual({ restoredCount: 2, skippedCount: 0 });
    });

    it('restoreOpenSlots_withInvalidToken_returnsTokenInvalidAndChangesNothing', async () => {
      await freshTable();
      const opened = expectOk(await gateway.openSlotFromRound(token, id, ORIGIN));
      expect(await gateway.restoreOpenSlots(WRONG_TOKEN, id, opened.name!, opened.slots, null)).toMatchObject({ ok: false, code: 'TOKEN_INVALID' });
      expect((await reload()).matchTable!.slotAt(ORIGIN).isOpen()).toBe(true);
    });
  });

  describe('renameMember / restoreRenameMember', () => {
    const ORIGIN = ref(2, 'A', 0);
    const NINE = ['山田', '佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '中村', '小林'];

    async function freshTable(roster: ReturnType<typeof buildRoster> | null = null): Promise<void> {
      expectOk(await gateway.importMatchTable(token, id, buildMatchTable(SAMPLE_SPECS, id), roster));
    }

    it('renameMember_fromRound_renamesLaterSlotsAddsNewNameAndRecordsAbsence', async () => {
      await freshTable();
      const outcome = expectOk(await gateway.renameMember(token, id, ORIGIN, name('新人'), 'FROM_ROUND'));
      expect(outcome.name?.value).toBe('山田');
      expect(outcome.newName.value).toBe('新人');
      expect(outcome.scope).toBe('FROM_ROUND');
      expect(outcome.slots.map((slot) => `${slot.round.value}${slot.court.letter}${slot.position.index}`)).toEqual(['2A0', '3A0']);
      expect(outcome).toMatchObject({ previousAbsentFromRound: null, rosterAdded: true, rosterRemovedIndex: null, absenceRecorded: true });
      const snapshot = await reload();
      expect(snapshot.matchTable!.slotAt(ref(1, 'A', 0)).name()?.value).toBe('山田');
      expect(snapshot.event.roster.absentFromRoundOf(name('山田'))?.value).toBe(2);
      expect(snapshot.event.roster.members.map((player) => player.value).at(-1)).toBe('新人');
    });

    it('renameMember_allThenRestore_putsOldNameBackAtSameRosterPositionAndRemovesAddedName', async () => {
      await freshTable();
      const before = (await reload()).event.roster.members.map((player) => player.value);
      const outcome = expectOk(await gateway.renameMember(token, id, ORIGIN, name('新人'), 'ALL'));
      expect(outcome).toMatchObject({ scope: 'ALL', rosterAdded: true, rosterRemovedIndex: 0, absenceRecorded: false });
      expect(outcome.slots).toHaveLength(3);
      const restored = expectOk(
        await gateway.restoreRenameMember(token, id, {
          oldName: outcome.name!,
          newName: outcome.newName,
          slots: outcome.slots,
          scope: outcome.scope,
          previousAbsentFromRound: outcome.previousAbsentFromRound,
          rosterAdded: outcome.rosterAdded,
          rosterRemovedIndex: outcome.rosterRemovedIndex,
        }),
      );
      expect(restored).toEqual({ restoredCount: 3, skippedCount: 0, rosterRestored: true });
      expect((await reload()).event.roster.members.map((player) => player.value)).toEqual(before);
    });

    it('renameMember_sameName_returnsNoChangeWithNullNameAndEmptySlots', async () => {
      await freshTable();
      const before = (await reload()).event.revision;
      const outcome = expectOk(await gateway.renameMember(token, id, ORIGIN, name('山田'), 'ALL'));
      expect(outcome.name).toBeNull();
      expect(outcome.slots).toEqual([]);
      expect((await reload()).event.revision).toBe(before);
    });

    it('renameMember_fromRoundToNameAlreadyInRound_returnsConflictWithNameAndRounds', async () => {
      await freshTable();
      const result = await gateway.renameMember(token, id, ORIGIN, name('田中'), 'FROM_ROUND');
      expect(result).toEqual({ ok: false, code: 'NAME_ALREADY_IN_ROUND', conflict: { name: '田中', rounds: [2, 3] } });
      expect((await reload()).matchTable!.slotAt(ORIGIN).name()?.value).toBe('山田');
    });

    it('renameMember_fromRoundToAbsentName_returnsAbsentConflict', async () => {
      await freshTable(buildRoster(NINE, [['小林', 3]]));
      const result = await gateway.renameMember(token, id, ORIGIN, name('小林'), 'FROM_ROUND');
      expect(result).toEqual({ ok: false, code: 'NAME_ABSENT_IN_ROUND', conflict: { name: '小林', rounds: [3] } });
    });

    it('renameMember_slotToNewNameWhenRosterHas100_returnsRosterFullWithoutConflict', async () => {
      const members = Array.from({ length: 100 }, (_unused, index) => (index < NINE.length ? NINE[index]! : `選手${index}`));
      await freshTable(buildRoster(members));
      expect(await gateway.renameMember(token, id, ORIGIN, name('新人'), 'SLOT')).toEqual({ ok: false, code: 'ROSTER_FULL' });
    });

    it('renameMember_withInvalidToken_returnsTokenInvalidAndChangesNothing', async () => {
      await freshTable();
      expect(await gateway.renameMember(WRONG_TOKEN, id, ORIGIN, name('新人'), 'SLOT')).toMatchObject({ ok: false, code: 'TOKEN_INVALID' });
      expect((await reload()).matchTable!.slotAt(ORIGIN).name()?.value).toBe('山田');
    });

    it('restoreRenameMember_whenOneSlotWasChanged_skipsItAndReportsCount', async () => {
      await freshTable();
      const outcome = expectOk(await gateway.renameMember(token, id, ORIGIN, name('新人'), 'FROM_ROUND'));
      expectOk(await gateway.renameMember(token, id, ref(3, 'A', 0), name('別の人'), 'SLOT'));
      const restored = expectOk(
        await gateway.restoreRenameMember(token, id, { ...outcome, oldName: outcome.name! }),
      );
      expect(restored).toMatchObject({ restoredCount: 1, skippedCount: 1 });
      expect((await reload()).event.roster.absentFromRoundOf(name('山田'))).toBeNull();
    });
  });

  describe('assignRestPlayer', () => {
    const RESTING_NINE = ['山田', '佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '中村', '小林'];

    async function tableWithKobayashiOnRoster(): Promise<void> {
      expectOk(await gateway.importMatchTable(token, id, buildMatchTable(SAMPLE_SPECS, id), buildRoster(RESTING_NINE)));
    }

    it('assignRestPlayer_toOpenSlotWithRestPlayer_fillsSlot', async () => {
      await tableWithKobayashiOnRoster();
      expectOk(await gateway.assignRestPlayer(token, id, ref(2, 'B', 3), name('小林')));
      expect((await reload()).matchTable!.slotAt(ref(2, 'B', 3)).name()?.value).toBe('小林');
    });

    it('assignRestPlayer_toFilledSlot_returnsSlotNotOpen', async () => {
      await tableWithKobayashiOnRoster();
      expectOk(await gateway.assignRestPlayer(token, id, ref(2, 'B', 3), name('小林')));
      // ラウンド2の休憩者は中村・小林。埋まった枠へ別の休憩者を入れようとすると拒否される
      expect(await gateway.assignRestPlayer(token, id, ref(2, 'B', 3), name('中村'))).toMatchObject({ ok: false, code: 'SLOT_NOT_OPEN' });
      expect((await reload()).matchTable!.slotAt(ref(2, 'B', 3)).name()?.value).toBe('小林');
    });

    it('assignRestPlayer_withSameNameAsFilledSlot_isIdempotentSuccess', async () => {
      await tableWithKobayashiOnRoster();
      expectOk(await gateway.assignRestPlayer(token, id, ref(2, 'B', 3), name('小林')));
      // 再送（同じ人を同じ枠へ）は成功として扱う（交流戦の既存の振る舞い。pgTAP 05 と同じ）
      expectOk(await gateway.assignRestPlayer(token, id, ref(2, 'B', 3), name('小林')));
      expect((await reload()).matchTable!.slotAt(ref(2, 'B', 3)).name()?.value).toBe('小林');
    });

    it('assignRestPlayer_withPlayerAlreadyPlayingInRound_returnsNotRestPlayer', async () => {
      await tableWithKobayashiOnRoster();
      expect(await gateway.assignRestPlayer(token, id, ref(2, 'B', 3), name('山田'))).toMatchObject({ ok: false, code: 'NOT_REST_PLAYER' });
    });

    it('assignRestPlayer_withAbsentPlayer_returnsNotRestPlayerAndKeepsSlotOpen', async () => {
      expectOk(await gateway.importMatchTable(token, id, buildMatchTable(SAMPLE_SPECS, id), buildRoster(RESTING_NINE, [['小林', 2]])));
      expect(await gateway.assignRestPlayer(token, id, ref(2, 'B', 3), name('小林'))).toMatchObject({ ok: false, code: 'NOT_REST_PLAYER' });
      expect((await reload()).matchTable!.slotAt(ref(2, 'B', 3)).isOpen()).toBe(true);
    });

    it('assignRestPlayer_withPlayerAbsentFromLaterRound_stillAllowsEarlierRound', async () => {
      expectOk(await gateway.importMatchTable(token, id, buildMatchTable(SAMPLE_SPECS, id), buildRoster(RESTING_NINE, [['小林', 3]])));
      expectOk(await gateway.assignRestPlayer(token, id, ref(2, 'B', 3), name('小林')));
      expect((await reload()).matchTable!.slotAt(ref(2, 'B', 3)).name()?.value).toBe('小林');
    });
  });
  describe('通信失敗', () => {
    it('login_withTimeoutOfOneMillisecond_returnsTimeoutOrCommunicationWithoutThrowing', async () => {
      const impatient = new SupabaseAdminCommandGateway(
        context.client,
        new AdminRpcPayloadSerializer(),
        new AdminRpcResultMapper(),
        new SupabaseErrorTranslator(),
        stack.logger,
        { requestTimeoutMs: 1 },
      );
      const result = await impatient.login(TEST_TEAM_ID, PIN);
      if (result.ok) {
        throw new Error('1ミリ秒のタイムアウトで成功しました');
      }
      expect(['TIMEOUT', 'COMMUNICATION']).toContain(result.code);
    });

    it('allCalls_neverLogThePinOrToken', () => {
      expect(stack.sink.lines.join('\n')).not.toContain(PIN);
      expect(stack.sink.lines.join('\n')).not.toContain(token);
      expect(stack.sink.lines.join('\n')).not.toContain(WRONG_PIN);
    });
  });
});
