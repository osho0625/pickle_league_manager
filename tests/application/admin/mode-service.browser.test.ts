import { afterEach, describe, expect, it } from 'vitest';
import { ModeService } from '@/application/admin/mode-service';
import type { GatewayResult } from '@/application/admin/ports/admin-command-gateway';
import type { AdminToken } from '@/application/admin/ports/admin-login';
import type { TeamReader, TeamSummary } from '@/domain/ports/team-reader';
import type { DisplayMode } from '@/domain/team/display-mode';
import { TeamId } from '@/domain/team/team-id';
import { AdminRpcPayloadSerializer } from '@/infrastructure/admin/admin-rpc-payload-serializer';
import { AdminRpcResultMapper } from '@/infrastructure/admin/admin-rpc-result-mapper';
import { SupabaseAdminCommandGateway } from '@/infrastructure/admin/supabase-admin-command-gateway';
import { SupabaseErrorTranslator } from '@/infrastructure/supabase/supabase-error-translator';
import { UNREACHABLE_TIMEOUT_MS } from '../../support/admin-unreachable';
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
  it.each(['practice', 'match'] as const)('select_%s_whenServerUnreachable_returnsCommunicationErrorButKeepsTheNewCurrent', async (mode) => {
    const { service, kit } = newService(true);
    service.restore('unselected');
    const outcome = await service.select(mode);
    expect(outcome.ok).toBe(false);
    if (outcome.ok) {
      throw new Error('失敗を期待しました');
    }
    expect(outcome.error.kind).toBe('Communication');
    expect(service.current()).toBe(mode);
    expect(service.hasUnsynced()).toBe(true);
    expect(kit.sink.includes('admin_set_mode')).toBe(true);
  });
  it('select_whenFailing_keepsTheNewModeAndLogsWarningWithoutToken', async () => {
    const { service, kit } = newService(true);
    service.restore('practice');
    await service.select('match');
    expect(service.current()).toBe('match');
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

/** `setMode` だけを成功・失敗・遅延させられる、本物のゲートウェイ実装（それ以外は接続できないホストへ向かう）。 */
class ControllableModeGateway extends SupabaseAdminCommandGateway {
  readonly calls: Array<'practice' | 'match'> = [];
  private readonly steps: Array<{ gate: Promise<void>; result: GatewayResult<void> }> = [];

  /** 次の `setMode` を、`release` を呼ぶまで待たせて `result` で終わらせる。 */
  plan(result: GatewayResult<void>, delayed = false): () => void {
    let release: () => void = () => undefined;
    const gate = delayed
      ? new Promise<void>((resolve) => {
          release = resolve;
        })
      : Promise.resolve();
    this.steps.push({ gate, result });
    return release;
  }

  override async setMode(_token: AdminToken, mode: 'practice' | 'match'): Promise<GatewayResult<void>> {
    this.calls.push(mode);
    const step = this.steps.shift() ?? { gate: Promise.resolve(), result: OK };
    await step.gate;
    return step.result;
  }
}

const OK: GatewayResult<void> = { ok: true, value: undefined };
const COMMUNICATION: GatewayResult<void> = { ok: false, code: 'COMMUNICATION' };

function newControllable(): { service: ModeService; gateway: ControllableModeGateway; kit: ReturnType<typeof createServiceKit> } {
  const kit = createServiceKit('test/mode-service-controllable', true);
  const translator = new SupabaseErrorTranslator();
  const gateway = new ControllableModeGateway(
    kit.client,
    new AdminRpcPayloadSerializer(),
    new AdminRpcResultMapper(),
    translator,
    kit.logger,
    { requestTimeoutMs: UNREACHABLE_TIMEOUT_MS },
  );
  return { service: new ModeService(gateway, kit.executor, kit.logger), gateway, kit };
}

describe('ModeService.select（先行切替・保存待ち。AC-076）', () => {
  it('select_beforeSaveCompletes_changesCurrentAndHasUnsyncedUntilSaved', async () => {
    const { service, gateway } = newControllable();
    const release = gateway.plan(OK, true);
    const pending = service.select('match');
    expect(service.current()).toBe('match');
    expect(service.hasUnsynced()).toBe(true);
    release();
    expect(await pending).toEqual({ ok: true, mode: 'match' });
    expect(service.hasUnsynced()).toBe(false);
    expect(gateway.calls).toEqual(['match']);
  });
  it('select_whenSaveFails_keepsCurrentAndHasUnsyncedAndFlushSavesAgain', async () => {
    const { service, gateway } = newControllable();
    gateway.plan(COMMUNICATION);
    const failed = await service.select('practice');
    expect(failed.ok).toBe(false);
    if (failed.ok) {
      throw new Error('失敗を期待しました');
    }
    expect(failed.error.kind).toBe('Communication');
    expect(service.current()).toBe('practice');
    expect(service.hasUnsynced()).toBe(true);
    expect(await service.flush()).toEqual({ ok: true, mode: 'practice' });
    expect(service.hasUnsynced()).toBe(false);
    expect(gateway.calls).toEqual(['practice', 'practice']);
  });
  it('flush_whenNothingPending_returnsOkWithoutCallingServer', async () => {
    const { service, gateway } = newControllable();
    service.restore('match');
    expect(await service.flush()).toEqual({ ok: true, mode: 'match' });
    expect(gateway.calls).toEqual([]);
    expect(service.hasUnsynced()).toBe(false);
  });
  it('select_whileSaving_savesOnlyTheLastChoiceAfterTheFirst', async () => {
    const { service, gateway } = newControllable();
    const release = gateway.plan(OK, true);
    const first = service.select('match');
    const second = service.select('practice');
    expect(service.current()).toBe('practice');
    release();
    expect(await first).toEqual({ ok: true, mode: 'practice' });
    expect(await second).toEqual({ ok: true, mode: 'practice' });
    expect(gateway.calls).toEqual(['match', 'practice']);
    expect(service.current()).toBe('practice');
    expect(service.hasUnsynced()).toBe(false);
  });
  it('select_sameModeChosenAgainWhileSaving_isSavedOnce', async () => {
    const { service, gateway } = newControllable();
    const release = gateway.plan(OK, true);
    const first = service.select('match');
    const second = service.select('match');
    release();
    await Promise.all([first, second]);
    expect(gateway.calls).toEqual(['match']);
    expect(service.hasUnsynced()).toBe(false);
  });
  it('select_afterAFailedSave_startsANewSave', async () => {
    const { service, gateway } = newControllable();
    gateway.plan(COMMUNICATION);
    await service.select('match');
    expect(await service.select('practice')).toEqual({ ok: true, mode: 'practice' });
    expect(gateway.calls).toEqual(['match', 'practice']);
    expect(service.hasUnsynced()).toBe(false);
  });
  it('select_whenTokenRejected_returnsFailureWithoutThrowingAndKeepsCurrent', async () => {
    const { service, gateway } = newControllable();
    gateway.plan({ ok: false, code: 'TOKEN_INVALID' });
    const outcome = await service.select('match');
    expect(outcome.ok).toBe(false);
    if (outcome.ok) {
      throw new Error('失敗を期待しました');
    }
    expect(outcome.error.kind).toBe('TokenRejected');
    expect(service.current()).toBe('match');
  });
  it('select_clearsLoadFailed', async () => {
    const { service, gateway } = newControllable();
    await service.restoreFromServer(readerOf(new Error('boom')), RESTORE_TEAM);
    expect(service.loadFailed()).toBe(true);
    const pending = service.select('practice');
    expect(service.loadFailed()).toBe(false);
    await pending;
    expect(gateway.calls).toEqual(['practice']);
  });
  it('reset_whileSaving_discardsThePendingSaveAndIgnoresItsLateResult', async () => {
    const { service, gateway } = newControllable();
    const release = gateway.plan(OK, true);
    const pending = service.select('match');
    service.reset();
    expect(service.current()).toBe('unselected');
    expect(service.hasUnsynced()).toBe(false);
    release();
    expect((await pending).ok).toBe(false);
    expect(service.current()).toBe('unselected');
    expect(service.hasUnsynced()).toBe(false);
  });
  it('restore_whileSaving_discardsThePendingSaveAndKeepsTheRestoredMode', async () => {
    const { service, gateway } = newControllable();
    const release = gateway.plan(COMMUNICATION, true);
    const pending = service.select('match');
    service.restore('practice', '再ログイン');
    release();
    await pending;
    expect(service.current()).toBe('practice');
    expect(service.hasUnsynced()).toBe(false);
    expect(service.teamName()).toBe('再ログイン');
  });
  it('select_afterResetWhileOldSaveRuns_isNotInterruptedByTheOldSave', async () => {
    const { service, gateway } = newControllable();
    const releaseOld = gateway.plan(COMMUNICATION, true);
    const old = service.select('match');
    service.reset();
    const fresh = service.select('practice');
    releaseOld();
    expect((await old).ok).toBe(false);
    expect(await fresh).toEqual({ ok: true, mode: 'practice' });
    expect(service.current()).toBe('practice');
    expect(service.hasUnsynced()).toBe(false);
    expect(gateway.calls).toEqual(['match', 'practice']);
  });
});

describe('ModeService.selectInitial（初回の自動選択。AC-016）', () => {
  it('selectInitial_whenUnselected_choosesPracticeSynchronouslyAndSaves', async () => {
    const { service, gateway } = newControllable();
    const release = gateway.plan(OK, true);
    const pending = service.selectInitial();
    expect(service.current()).toBe('practice');
    release();
    expect(await pending).toEqual({ ok: true, mode: 'practice' });
    expect(gateway.calls).toEqual(['practice']);
  });
  it.each(['practice', 'match'] as const)('selectInitial_whenAlready_%s_returnsNullWithoutSaving', async (mode) => {
    const { service, gateway } = newControllable();
    service.restore(mode);
    expect(await service.selectInitial()).toBeNull();
    expect(service.current()).toBe(mode);
    expect(gateway.calls).toEqual([]);
  });
});

const RESTORE_TEAM = TeamId.create('restore-team');
function readerOf(result: DisplayMode | null | Error): TeamReader {
  return {
    find: async (): Promise<TeamSummary | null> => {
      if (result instanceof Error) {
        throw result;
      }
      return result === null ? null : { id: RESTORE_TEAM, displayName: '試験', mode: result, currentEventId: null, revision: 1, practiceRevision: 1 };
    },
  };
}
describe('ModeService.teamName（共通ヘッダーのチーム表示名。AC-088）', () => {
  it('teamName_beforeRestore_isEmpty', () => {
    expect(newService(true).service.teamName()).toBe('');
  });
  it('restore_withDisplayName_keepsNameAndRestoreWithoutNameClearsIt', () => {
    const { service } = newService(true);
    service.restore('match', 'ベイサイドPC');
    expect(service.teamName()).toBe('ベイサイドPC');
    service.restore('unselected');
    expect(service.teamName()).toBe('');
  });
  it.each(['practice', 'match', 'unselected'] as const)('restoreFromServer_serverMode_%s_loadsDisplayNameFromGetTeam', async (mode) => {
    const { service } = newService(true);
    await service.restoreFromServer(readerOf(mode), RESTORE_TEAM);
    expect(service.teamName()).toBe('試験');
  });
  it('restoreFromServer_modeAlreadyChosen_stillRefreshesDisplayName', async () => {
    const { service } = newService(true);
    service.restore('match', '旧名');
    await service.restoreFromServer(readerOf('practice'), RESTORE_TEAM);
    expect(service.current()).toBe('match');
    expect(service.teamName()).toBe('試験');
  });
  it('restoreFromServer_whenLoggedOutDuringFetch_doesNotAssignTheOldTeamName', async () => {
    const { service } = newService(true);
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const slow: TeamReader = {
      find: async () => {
        await gate;
        return { id: RESTORE_TEAM, displayName: '前のチーム', mode: 'practice', currentEventId: null, revision: 1, practiceRevision: 1 };
      },
    };
    const pending = service.restoreFromServer(slow, RESTORE_TEAM);
    service.restore('unselected');
    release();
    expect(await pending).toBe('Unchanged');
    expect(service.teamName()).toBe('');
    expect(service.current()).toBe('unselected');
  });
  it.each([null, new Error('boom')])('restoreFromServer_teamMissingOrReadFails_keepsCurrentName', async (result) => {
    const { service } = newService(true);
    service.restore('match', 'ログイン時の名前');
    await service.restoreFromServer(readerOf(result), RESTORE_TEAM);
    expect(service.teamName()).toBe('ログイン時の名前');
  });
});
describe('ModeService.restoreFromServer（再読み込み時のモード復元。AC-125）', () => {
  it.each(['practice', 'match'] as const)('restoreFromServer_serverMode_%s_returnsRestoredAndReplacesUnselected', async (mode) => {
    const { service } = newService(true);
    expect(await service.restoreFromServer(readerOf(mode), RESTORE_TEAM)).toBe('Restored');
    expect(service.current()).toBe(mode);
    expect(service.loadFailed()).toBe(false);
  });
  it('restoreFromServer_serverUnselected_returnsConfirmedUnselected', async () => {
    const { service } = newService(true);
    expect(await service.restoreFromServer(readerOf('unselected'), RESTORE_TEAM)).toBe('ConfirmedUnselected');
    expect(service.current()).toBe('unselected');
    expect(service.loadFailed()).toBe(false);
  });
  it('restoreFromServer_teamMissing_returnsUnchangedAndStaysUnselected', async () => {
    const { service } = newService(true);
    expect(await service.restoreFromServer(readerOf(null), RESTORE_TEAM)).toBe('Unchanged');
    expect(service.current()).toBe('unselected');
    expect(service.loadFailed()).toBe(false);
  });
  it('restoreFromServer_alreadyChosenByOperator_returnsUnchangedAndIsNotOverwritten', async () => {
    const { service } = newService(true);
    service.restore('match');
    expect(await service.restoreFromServer(readerOf('practice'), RESTORE_TEAM)).toBe('Unchanged');
    expect(service.current()).toBe('match');
  });
  it('restoreFromServer_alreadyChosenByOperatorAndServerUnselected_returnsUnchanged', async () => {
    const { service } = newService(true);
    service.restore('practice');
    expect(await service.restoreFromServer(readerOf('unselected'), RESTORE_TEAM)).toBe('Unchanged');
  });
  it('restoreFromServer_readFails_returnsFailedStaysUnselectedAndSetsLoadFailed', async () => {
    const { service, kit } = newService(true);
    expect(await service.restoreFromServer(readerOf(new Error('boom')), RESTORE_TEAM)).toBe('Failed');
    expect(service.current()).toBe('unselected');
    expect(service.loadFailed()).toBe(true);
    expect(kit.sink.includes('[WARNING]')).toBe(true);
  });
  it('restoreFromServer_readFailsAfterModeChosen_returnsFailedWithoutLoadFailed', async () => {
    const { service } = newService(true);
    service.restore('match');
    expect(await service.restoreFromServer(readerOf(new Error('boom')), RESTORE_TEAM)).toBe('Failed');
    expect(service.current()).toBe('match');
    expect(service.loadFailed()).toBe(false);
  });
  it('restoreFromServer_loggedOutDuringFailingFetch_doesNotSetLoadFailed', async () => {
    const { service } = newService(true);
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const slowFailing: TeamReader = {
      find: async () => {
        await gate;
        throw new Error('boom');
      },
    };
    const pending = service.restoreFromServer(slowFailing, RESTORE_TEAM);
    service.reset();
    release();
    expect(await pending).toBe('Failed');
    expect(service.loadFailed()).toBe(false);
  });
});

describe('ModeService.reset / loadFailed', () => {
  it('loadFailed_beforeAnyRestore_isFalse', () => {
    expect(newService(true).service.loadFailed()).toBe(false);
  });
  it('reset_afterRestore_returnsToUnselectedWithoutName', () => {
    const { service } = newService(true);
    service.restore('match', 'ベイサイドPC');
    service.reset();
    expect(service.current()).toBe('unselected');
    expect(service.teamName()).toBe('');
  });
  it('reset_afterLoadFailure_clearsLoadFailed', async () => {
    const { service } = newService(true);
    await service.restoreFromServer(readerOf(new Error('boom')), RESTORE_TEAM);
    expect(service.loadFailed()).toBe(true);
    service.reset();
    expect(service.loadFailed()).toBe(false);
  });
  it('restore_afterLoadFailure_clearsLoadFailed', async () => {
    const { service } = newService(true);
    await service.restoreFromServer(readerOf(new Error('boom')), RESTORE_TEAM);
    service.restore('practice');
    expect(service.loadFailed()).toBe(false);
  });
  it('reset_whileFetching_advancesGenerationSoOldResultIsNotApplied', async () => {
    const { service } = newService(true);
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const slow: TeamReader = {
      find: async () => {
        await gate;
        return { id: RESTORE_TEAM, displayName: '前のチーム', mode: 'match', currentEventId: null, revision: 1, practiceRevision: 1 };
      },
    };
    const pending = service.restoreFromServer(slow, RESTORE_TEAM);
    service.reset();
    release();
    expect(await pending).toBe('Unchanged');
    expect(service.current()).toBe('unselected');
    expect(service.teamName()).toBe('');
  });
});
