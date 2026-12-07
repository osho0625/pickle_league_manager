import { afterEach, describe, expect, it } from 'vitest';
import { ModeService } from '@/application/admin/mode-service';
import type { TeamReader, TeamSummary } from '@/domain/ports/team-reader';
import type { DisplayMode } from '@/domain/team/display-mode';
import { TeamId } from '@/domain/team/team-id';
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
    expect(await pending).toBe(false);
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
  it.each(['practice', 'match'] as const)('restoreFromServer_serverMode_%s_replacesUnselected', async (mode) => {
    const { service } = newService(true);
    expect(await service.restoreFromServer(readerOf(mode), RESTORE_TEAM)).toBe(true);
    expect(service.current()).toBe(mode);
  });
  it('restoreFromServer_alreadyChosenByOperator_isNotOverwritten', async () => {
    const { service } = newService(true);
    service.restore('match');
    expect(await service.restoreFromServer(readerOf('practice'), RESTORE_TEAM)).toBe(false);
    expect(service.current()).toBe('match');
  });
  it.each([null, 'unselected'] as const)('restoreFromServer_teamMissingOrUnselected_%s_staysUnselected', async (result) => {
    const { service } = newService(true);
    expect(await service.restoreFromServer(readerOf(result), RESTORE_TEAM)).toBe(false);
    expect(service.current()).toBe('unselected');
  });
  it('restoreFromServer_readFails_staysUnselectedWithoutThrowing', async () => {
    const { service } = newService(true);
    expect(await service.restoreFromServer(readerOf(new Error('boom')), RESTORE_TEAM)).toBe(false);
    expect(service.current()).toBe('unselected');
  });
});