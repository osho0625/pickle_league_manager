import { describe, expect, it } from 'vitest';
import { AdminOperationError } from '@/application/admin/admin-operation-error';
import { RosterExtractor } from '@/domain/event/roster-extractor';
import { EventId } from '@/domain/names/event-id';
import { CurrentRound } from '@/domain/schedule/current-round';
import { createAdminStack, loginForTest } from '../../support/admin-integration';
import { createIntegrationContext, seedEvent } from '../../support/integration-fixture';
import { TeamId } from '@/domain/team/team-id';
const TEAM = TeamId.create('integration-test');

/**
 * トークン付き実行器を、試験用 Supabase の実RPCと実の `AdminSession` で確かめる（`npm run test:integration` でのみ実行）。
 * 事前条件: 試験用DBにマイグレーション6本が適用済みで、試験用チームと運営PINが登録済み（testing/test-db-pin-registration.md）。
 * トークン無効（保存済みトークンの失効）は実ブラウザが要るため、authorized-command-executor.integration.browser.test.ts で確かめる。
 */
const context = createIntegrationContext();
const PIN = context.environment.adminPin;

async function errorOf(run: Promise<unknown>): Promise<AdminOperationError> {
  try {
    await run;
  } catch (error) {
    expect(error).toBeInstanceOf(AdminOperationError);
    return error as AdminOperationError;
  }
  throw new Error('例外が送出されませんでした');
}

describe('AuthorizedCommandExecutor.run（試験用Supabase）', () => {
  it('run_withLoggedInSession_executesRpcWithTokenAndReturnsValue', async () => {
    const stack = createAdminStack(context);
    await loginForTest(stack, PIN);
    const eventId = EventId.of(await seedEvent(context, '統合試験 実行器', true));
    const value = await stack.executor.run((token) => stack.gateway.setCurrentRound(token, eventId, CurrentRound.of(3, 3)));
    expect(value).toBeUndefined();
    expect((await stack.repository.loadById(TEAM, eventId))!.event.currentRound.toInt()).toBe(3);
  }, 60_000);

  it('run_withImportMatchTable_returnsOutcomeValue', async () => {
    const stack = createAdminStack(context);
    await loginForTest(stack, PIN);
    const eventId = EventId.of(await seedEvent(context, '統合試験 実行器2', true));
    const table = (await stack.repository.loadById(TEAM, eventId))!.matchTable!;
    const outcome = await stack.executor.run((token) => stack.gateway.importMatchTable(token, eventId, table, null));
    const rosterCount = new RosterExtractor().extract(table.matches).length;
    expect(outcome).toEqual({ roundCount: 3, currentRoundReset: false, rosterCount });
  }, 60_000);

  it('run_withoutLogin_throwsNotLoggedInBeforeAnyRpc', async () => {
    const stack = createAdminStack(context);
    const error = await errorOf(stack.executor.run((token) => stack.gateway.setCurrentRound(token, EventId.of(crypto.randomUUID()), CurrentRound.of(1, 3))));
    expect(error.kind).toBe('NotLoggedIn');
  });

  it('run_withUnknownEvent_throwsConflictAndKeepsLogin', async () => {
    const stack = createAdminStack(context);
    await loginForTest(stack, PIN);
    const error = await errorOf(
      stack.executor.run((token) => stack.gateway.setCurrentEvent(token, EventId.of(crypto.randomUUID()))),
    );
    expect(error.kind).toBe('Conflict');
    expect(error.code).toBe('NOT_FOUND');
    expect(stack.session.model().state).toBe('LoggedIn');
  });

  it('run_withRoundBeyondRange_throwsConflictWithRoundOutOfRange', async () => {
    const stack = createAdminStack(context);
    await loginForTest(stack, PIN);
    const eventId = EventId.of(await seedEvent(context, '統合試験 実行器3', true));
    const error = await errorOf(stack.executor.run((token) => stack.gateway.setCurrentRound(token, eventId, CurrentRound.of(9, 9))));
    expect(error.kind).toBe('Conflict');
    expect(error.code).toBe('ROUND_OUT_OF_RANGE');
  }, 60_000);
});

describe('AuthorizedCommandExecutor（ログ）', () => {
  it('run_onFailure_neverLogsThePinOrToken', async () => {
    const stack = createAdminStack(context);
    await loginForTest(stack, PIN);
    const token = stack.session.requireToken();
    await errorOf(stack.executor.run((value) => stack.gateway.setCurrentEvent(value, EventId.of(crypto.randomUUID()))));
    const logs = stack.sink.lines.join('\n');
    expect(logs).not.toContain(PIN);
    expect(logs).not.toContain(token);
  });
});
