import { afterEach, describe, expect, it } from 'vitest';
import { AdminOperationError } from '@/application/admin/admin-operation-error';
import { RoundSwitchService } from '@/application/admin/round-switch-service';
import { createServiceKit, disposeServiceKits, type ServiceKit } from '../../support/admin-service-kit';
import { buildSnapshot } from '../../support/domain-builders';

/**
 * ラウンド切替サービスの、サーバーの応答を要しない部分（端の拒否・値の検証・同じラウンドへの冪等な切替）を実ブラウザで確かめる。
 * ゲートウェイは接続できないホストを向き、RPCに至る切替は実の通信失敗（Communication）になる。
 * 切替の成功と取り消しの登録は *.integration.test.ts（試験用Supabase）で確かめる。
 */
const NOW = new Date('2026-12-03T10:00:00.000Z');

function newService(kit: ServiceKit): RoundSwitchService {
  return new RoundSwitchService(kit.gateway, kit.executor, kit.undo, kit.logger, () => NOW);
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

afterEach(async () => {
  await disposeServiceKits();
});

describe('RoundSwitchService.next', () => {
  it('next_atLastRound_throwsConflictRoundOutOfRangeWithoutRpc', async () => {
    const kit = createServiceKit('test/round-switch');
    const error = await errorOf(newService(kit).next(buildSnapshot({ currentRound: 3 })));
    expect(error).toMatchObject({ kind: 'Conflict', code: 'ROUND_OUT_OF_RANGE' });
    expect(kit.sink.includes('[ERROR]')).toBe(false);
  });

  it('next_withoutMatchTable_throwsConflictRoundOutOfRange', async () => {
    const kit = createServiceKit('test/round-switch');
    const error = await errorOf(newService(kit).next(buildSnapshot({ specs: null })));
    expect(error).toMatchObject({ kind: 'Conflict', code: 'ROUND_OUT_OF_RANGE' });
  });

  it('next_fromNotStarted_reachesGatewayAndFailsWithCommunicationAndRegistersNoUndo', async () => {
    const kit = createServiceKit('test/round-switch');
    const error = await errorOf(newService(kit).next(buildSnapshot({ currentRound: 0 })));
    expect(error.kind).toBe('Communication');
    expect(kit.undo.pending(NOW)).toBeNull();
  }, 30_000);

  it('next_whenLoggedOut_throwsNotLoggedIn', async () => {
    const kit = createServiceKit('test/round-switch', false);
    const error = await errorOf(newService(kit).next(buildSnapshot({ currentRound: 1 })));
    expect(error.kind).toBe('NotLoggedIn');
  });
});

describe('RoundSwitchService.previous', () => {
  it('previous_atNotStarted_throwsConflictRoundOutOfRange', async () => {
    const kit = createServiceKit('test/round-switch');
    const error = await errorOf(newService(kit).previous(buildSnapshot({ currentRound: 0 })));
    expect(error).toMatchObject({ kind: 'Conflict', code: 'ROUND_OUT_OF_RANGE' });
  });

  it('previous_fromRoundOne_reachesGatewayAndFailsWithCommunication', async () => {
    const kit = createServiceKit('test/round-switch');
    const error = await errorOf(newService(kit).previous(buildSnapshot({ currentRound: 1 })));
    expect(error.kind).toBe('Communication');
  }, 30_000);
});

describe('RoundSwitchService.jumpTo', () => {
  it('jumpTo_sameAsCurrent_returnsUnchangedWithoutRpcOrUndo', async () => {
    const kit = createServiceKit('test/round-switch');
    expect(await newService(kit).jumpTo(buildSnapshot({ currentRound: 2 }), 2)).toEqual({ changed: false });
    expect(await newService(kit).jumpTo(buildSnapshot({ currentRound: 0 }), 0)).toEqual({ changed: false });
    expect(kit.sink.includes('[ERROR]')).toBe(false);
    expect(kit.undo.pending(NOW)).toBeNull();
  });

  it('jumpTo_beyondLastRound_throwsConflictRoundOutOfRange', async () => {
    const kit = createServiceKit('test/round-switch');
    const error = await errorOf(newService(kit).jumpTo(buildSnapshot({ currentRound: 1 }), 4));
    expect(error).toMatchObject({ kind: 'Conflict', code: 'ROUND_OUT_OF_RANGE' });
  });

  it.each([-1, 1.5, Number.NaN])('jumpTo_invalidValue_%s_throwsValidation', async (target) => {
    const kit = createServiceKit('test/round-switch');
    const error = await errorOf(newService(kit).jumpTo(buildSnapshot({ currentRound: 1 }), target));
    expect(error.kind).toBe('Validation');
    expect(error.issues?.[0]?.field).toBe('currentRound');
  });

  it.each([0, 3])('jumpTo_boundaryRound_%s_reachesGateway', async (target) => {
    const kit = createServiceKit('test/round-switch');
    const error = await errorOf(newService(kit).jumpTo(buildSnapshot({ currentRound: 1 }), target));
    expect(error.kind).toBe('Communication');
  }, 30_000);
});
