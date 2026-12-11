import { afterEach, describe, expect, it } from 'vitest';
import { ModeService } from '@/application/admin/mode-service';
import type { GatewayResult } from '@/application/admin/ports/admin-command-gateway';
import type { AdminToken } from '@/application/admin/ports/admin-login';
import { AdminRpcPayloadSerializer } from '@/infrastructure/admin/admin-rpc-payload-serializer';
import { AdminRpcResultMapper } from '@/infrastructure/admin/admin-rpc-result-mapper';
import { SupabaseAdminCommandGateway } from '@/infrastructure/admin/supabase-admin-command-gateway';
import { SupabaseErrorTranslator } from '@/infrastructure/supabase/supabase-error-translator';
import { dispatchPracticeAction } from '@/presentation/admin/handler-practice';
import { entryHash, reportModeOutcome, retryModeSync, switchTab } from '@/presentation/admin/handler-tabs';
import type { ActionContext } from '@/presentation/admin/handler-support';
import { settingsValuesOf } from '@/presentation/admin/settings-form';
import { UNREACHABLE_TIMEOUT_MS } from '../../support/admin-unreachable';
import { clearBottomScreenMemory, createHandlerKit } from '../../support/admin-handler-kit';
import { disposeServiceKits } from '../../support/admin-service-kit';
import { buildSnapshot } from '../../support/domain-builders';
import { sleep, waitUntil } from '../../support/wait-until';

/**
 * 上部タブの操作（handler-tabs.ts）を、実のサービス・実ブラウザの localStorage・実の location.hash で確かめる。
 * モードの保存先だけ、成功・失敗・遅延を設定できる本物のゲートウェイ実装（`setMode` 以外は接続できないホストへ向かう）を使う。
 */
const OK: GatewayResult<void> = { ok: true, value: undefined };
const COMMUNICATION: GatewayResult<void> = { ok: false, code: 'COMMUNICATION' };
const TOKEN_INVALID: GatewayResult<void> = { ok: false, code: 'TOKEN_INVALID' };

class ControllableModeGateway extends SupabaseAdminCommandGateway {
  readonly calls: Array<'practice' | 'match'> = [];
  private readonly steps: Array<{ gate: Promise<void>; result: GatewayResult<void> }> = [];
  /** 次の `setMode` を、返された関数を呼ぶまで待たせて（`delayed` のとき）`result` で終わらせる。 */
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

interface TabsKit {
  readonly ctx: ActionContext;
  readonly gateway: ControllableModeGateway;
  readonly mode: ModeService;
  readonly ui: ReturnType<typeof createHandlerKit>['ui'];
  readonly notices: ReturnType<typeof createHandlerKit>['notices'];
  readonly hashes: string[];
  readonly hashChanges: { count: number };
  readonly teamId: string;
}

let removeHashListener: (() => void) | null = null;

/**
 * 実のサービス一式のうち、モードだけ制御できるゲートウェイに差し替えた部品を作る。
 * `navigate` は実の `location.hash` を書き換え、実の `hashchange` で通知を消す（handlers.ts の `onHashChange` と同じ動き）。
 */
function createTabsKit(options: { snapshot?: ReturnType<typeof buildSnapshot> | null } = {}): TabsKit {
  const base = createHandlerKit('test/handler-tabs', { snapshot: options.snapshot ?? null });
  const gateway = new ControllableModeGateway(
    base.kit.client,
    new AdminRpcPayloadSerializer(),
    new AdminRpcResultMapper(),
    new SupabaseErrorTranslator(),
    base.kit.logger,
    { requestTimeoutMs: UNREACHABLE_TIMEOUT_MS },
  );
  const mode = new ModeService(gateway, base.kit.executor, base.kit.logger);
  const hashes: string[] = [];
  const hashChanges = { count: 0 };
  const onHashChange = (): void => {
    hashChanges.count += 1;
    base.ui.notice = null;
  };
  window.addEventListener('hashchange', onHashChange);
  removeHashListener = () => window.removeEventListener('hashchange', onHashChange);
  const ctx: ActionContext = {
    ...base.ctx,
    services: { ...base.services, mode },
    navigate: (hash) => {
      hashes.push(hash);
      location.hash = hash;
    },
  };
  const teamId = base.services.session.current()?.teamId.value ?? '';
  return { ctx, gateway, mode, ui: base.ui, notices: base.notices, hashes, hashChanges, teamId };
}

afterEach(async () => {
  removeHashListener?.();
  removeHashListener = null;
  location.hash = '';
  clearBottomScreenMemory();
  await disposeServiceKits();
});

function button(data: Record<string, string>): HTMLElement {
  const element = document.createElement('button');
  for (const [key, value] of Object.entries(data)) {
    element.dataset[key] = value;
  }
  return element;
}

describe('switchTab（モードの切り替えと保存）', () => {
  it('switchTab_practiceToMatch_changesModeBeforeSaveAndSavesOnceAndOpensProgress_AC003_AC006_AC007_AC011', async () => {
    const kit = createTabsKit();
    kit.mode.restore('practice');
    const release = kit.gateway.plan(OK, true);
    switchTab(kit.ctx, 'match');
    expect(kit.mode.current()).toBe('match');
    expect(kit.hashes).toEqual(['#/progress']);
    await waitUntil(() => kit.gateway.calls.length === 1, '保存の呼び出し');
    expect(kit.mode.hasUnsynced()).toBe(true);
    release();
    await waitUntil(() => !kit.mode.hasUnsynced(), '保存の完了');
    expect(kit.gateway.calls).toEqual(['match']);
    expect(kit.notices).toEqual([]);
  });

  it('switchTab_matchToPractice_opensPracticeAndSavesOnce_AC003_AC011', async () => {
    const kit = createTabsKit();
    kit.mode.restore('match');
    switchTab(kit.ctx, 'practice');
    expect(kit.mode.current()).toBe('practice');
    expect(kit.hashes).toEqual(['#/practice']);
    await waitUntil(() => !kit.mode.hasUnsynced(), '保存の完了');
    expect(kit.gateway.calls).toEqual(['practice']);
  });

  it('switchTab_backToMatch_opensTheRememberedBottomScreen_AC011_AC014', async () => {
    const kit = createTabsKit();
    kit.ctx.services.screenMemory.save(kit.teamId, 'match', 'edit');
    kit.mode.restore('practice');
    switchTab(kit.ctx, 'match');
    expect(kit.hashes).toEqual(['#/edit']);
    await waitUntil(() => !kit.mode.hasUnsynced(), '保存の完了');
  });

  it('switchTab_rememberedScreenOfAnotherTeamOrNotAllowed_isIgnored_AC014', async () => {
    const kit = createTabsKit();
    kit.ctx.services.screenMemory.save('another-team', 'match', 'share');
    kit.mode.restore('practice');
    switchTab(kit.ctx, 'match');
    expect(kit.hashes).toEqual(['#/progress']);
    await waitUntil(() => !kit.mode.hasUnsynced(), '保存の完了');
    kit.ctx.services.screenMemory.save(kit.teamId, 'match', 'events');
    kit.mode.restore('practice');
    switchTab(kit.ctx, 'match');
    expect(kit.hashes).toEqual(['#/progress', '#/progress']);
    await waitUntil(() => !kit.mode.hasUnsynced(), '2回目の保存の完了');
  });

  it('switchTab_pressedWhileSaving_savesOnlyTheLastChoiceAfterTheFirst', async () => {
    const kit = createTabsKit();
    kit.mode.restore('practice');
    const release = kit.gateway.plan(OK, true);
    switchTab(kit.ctx, 'match');
    switchTab(kit.ctx, 'practice');
    expect(kit.mode.current()).toBe('practice');
    expect(kit.hashes).toEqual(['#/progress', '#/practice']);
    release();
    await waitUntil(() => !kit.mode.hasUnsynced(), '保存の完了');
    expect(kit.gateway.calls).toEqual(['match', 'practice']);
  });

  it('switchTab_sameTabPressedAgain_doesNotSaveOrMove', async () => {
    const kit = createTabsKit();
    kit.mode.restore('match');
    switchTab(kit.ctx, 'match');
    kit.mode.restore('practice');
    switchTab(kit.ctx, 'practice');
    await sleep(30);
    expect(kit.gateway.calls).toEqual([]);
    expect(kit.hashes).toEqual([]);
  });

  it('switchTab_sameTabPressedWhileHashIsEvents_doesNothing_AC046_AC053', async () => {
    const kit = createTabsKit();
    kit.ctx.services.screenMemory.save(kit.teamId, 'match', 'import');
    kit.mode.restore('match');
    location.hash = '#/events';
    await waitUntil(() => kit.hashChanges.count >= 1, 'hashchange');
    switchTab(kit.ctx, 'match');
    await sleep(30);
    expect(kit.hashes).toEqual([]);
    expect(kit.gateway.calls).toEqual([]);
    expect(kit.mode.current()).toBe('match');
  });

  it.each([undefined, '', 'unselected', 'toString', 'PRACTICE', '__proto__'])('switchTab_invalidMode_%s_isIgnored', async (raw) => {
    const kit = createTabsKit();
    kit.mode.restore('match');
    switchTab(kit.ctx, raw);
    await sleep(30);
    expect(kit.mode.current()).toBe('match');
    expect(kit.hashes).toEqual([]);
    expect(kit.gateway.calls).toEqual([]);
  });

  it('bottomScreenSwitch_practiceView_doesNotSaveTheMode_AC009', async () => {
    const kit = createTabsKit();
    kit.mode.restore('practice');
    expect(dispatchPracticeAction(kit.ctx, button({ action: 'practice-view', view: 'roster' }))).toBe(true);
    expect(kit.ui.practice.view).toBe('roster');
    await sleep(30);
    expect(kit.gateway.calls).toEqual([]);
    expect(kit.mode.hasUnsynced()).toBe(false);
  });
});

describe('switchTab（通信できないとき。AC-076）', () => {
  it('switchTab_whenSaveFails_stillSwitchesAndShowsInfoNoticeThatSurvivesHashchange_AC076', async () => {
    const kit = createTabsKit();
    kit.mode.restore('practice');
    kit.gateway.plan(COMMUNICATION);
    switchTab(kit.ctx, 'match');
    expect(kit.mode.current()).toBe('match');
    expect(kit.hashes).toEqual(['#/progress']);
    await waitUntil(() => kit.notices.length === 1, '通知');
    await waitUntil(() => kit.hashChanges.count >= 1, 'hashchange');
    await sleep(30);
    expect(kit.notices[0]?.kind).toBe('info');
    expect(kit.notices[0]?.text).toContain('通信が戻ってから');
    expect(kit.ui.notice).toEqual(kit.notices[0]);
    expect(kit.mode.current()).toBe('match');
    expect(kit.mode.hasUnsynced()).toBe(true);
  });

  it('switchTab_whenTokenRejected_showsNoModeNotice', async () => {
    const kit = createTabsKit();
    kit.mode.restore('practice');
    kit.gateway.plan(TOKEN_INVALID);
    switchTab(kit.ctx, 'match');
    await waitUntil(() => kit.gateway.calls.length === 1, '保存の呼び出し');
    await sleep(60);
    expect(kit.notices).toEqual([]);
  });

  it('retryModeSync_whenUnsynced_savesAgainWithoutNotice_AC076', async () => {
    const kit = createTabsKit();
    kit.mode.restore('practice');
    kit.gateway.plan(COMMUNICATION);
    switchTab(kit.ctx, 'match');
    await waitUntil(() => kit.notices.length === 1, '通知');
    retryModeSync(kit.ctx);
    await waitUntil(() => !kit.mode.hasUnsynced(), '再保存の完了');
    expect(kit.gateway.calls).toEqual(['match', 'match']);
    expect(kit.notices).toHaveLength(1);
  });

  it('retryModeSync_whenNothingUnsynced_doesNotCallTheServer', async () => {
    const kit = createTabsKit();
    kit.mode.restore('match');
    retryModeSync(kit.ctx);
    await sleep(30);
    expect(kit.gateway.calls).toEqual([]);
  });

  it('retryModeSync_whenStillFailing_keepsUnsyncedAndStaysSilent', async () => {
    const kit = createTabsKit();
    kit.mode.restore('practice');
    kit.gateway.plan(COMMUNICATION);
    switchTab(kit.ctx, 'match');
    await waitUntil(() => kit.notices.length === 1, '通知');
    kit.gateway.plan(COMMUNICATION);
    retryModeSync(kit.ctx);
    await waitUntil(() => kit.gateway.calls.length === 2, '2回目の保存の呼び出し');
    await sleep(60);
    expect(kit.mode.hasUnsynced()).toBe(true);
    expect(kit.notices).toHaveLength(1);
  });
});

describe('reportModeOutcome', () => {
  it('reportModeOutcome_success_showsNothing', async () => {
    const kit = createTabsKit();
    reportModeOutcome(kit.ctx, { ok: true, mode: 'match' });
    await sleep(30);
    expect(kit.notices).toEqual([]);
  });

  it('reportModeOutcome_communicationFailure_showsInfoNoticeAfterTheNextTask', async () => {
    const kit = createTabsKit();
    kit.mode.restore('practice');
    kit.gateway.plan(COMMUNICATION);
    const outcome = await kit.mode.select('match');
    reportModeOutcome(kit.ctx, outcome);
    expect(kit.notices).toEqual([]);
    await waitUntil(() => kit.notices.length === 1, '通知');
    expect(kit.notices[0]?.kind).toBe('info');
  });
});

describe('switchTab（設定タブの未保存。DLG-8）', () => {
  function dirtyKit(): TabsKit {
    const snapshot = buildSnapshot();
    const kit = createTabsKit({ snapshot });
    kit.ui.settings = {
      eventId: snapshot.event.id.value,
      baseRevision: 0,
      values: { ...settingsValuesOf(snapshot.event), eventName: '書き換えた名前' },
      issues: {},
      statusText: '',
    };
    return kit;
  }

  it('switchTab_matchWithUnsavedSettings_opensDlg8WithoutChangingModeOrScreen', async () => {
    const kit = dirtyKit();
    kit.mode.restore('match');
    switchTab(kit.ctx, 'practice');
    await sleep(30);
    expect(kit.mode.current()).toBe('match');
    expect(kit.hashes).toEqual([]);
    expect(kit.gateway.calls).toEqual([]);
    expect(kit.ui.dialog).toEqual({ kind: 'DLG-8' });
    expect(kit.ui.dialogContext).toEqual({ kind: 'unsaved', destination: '#/practice', mode: 'practice' });
  });

  it('switchTab_afterDiscardingTheDraft_switchesAndSaves', async () => {
    const kit = dirtyKit();
    kit.mode.restore('match');
    switchTab(kit.ctx, 'practice');
    // 確認（DLG-8）で破棄を選んだときの状態: 入力状態を捨てて、同じ操作をやり直す。
    kit.ui.settings = null;
    kit.ui.dialog = null;
    kit.ui.dialogContext = null;
    switchTab(kit.ctx, 'practice');
    expect(kit.mode.current()).toBe('practice');
    expect(kit.hashes).toEqual(['#/practice']);
    await waitUntil(() => !kit.mode.hasUnsynced(), '保存の完了');
    expect(kit.gateway.calls).toEqual(['practice']);
  });

  it('switchTab_matchWithUnchangedSettings_switchesWithoutDialog', async () => {
    const kit = dirtyKit();
    const snapshot = buildSnapshot();
    kit.ui.settings = { ...(kit.ui.settings as NonNullable<typeof kit.ui.settings>), values: settingsValuesOf(snapshot.event) };
    kit.mode.restore('match');
    switchTab(kit.ctx, 'practice');
    expect(kit.ui.dialog).toBeNull();
    expect(kit.mode.current()).toBe('practice');
    await waitUntil(() => !kit.mode.hasUnsynced(), '保存の完了');
  });

  it('switchTab_practiceToMatchWithLeftoverSettings_doesNotAsk', async () => {
    const kit = dirtyKit();
    kit.mode.restore('practice');
    switchTab(kit.ctx, 'match');
    expect(kit.ui.dialog).toBeNull();
    expect(kit.mode.current()).toBe('match');
    await waitUntil(() => !kit.mode.hasUnsynced(), '保存の完了');
  });
});

describe('entryHash（ログイン直後の移動先。AC-005・016〜019）', () => {
  it('entryHash_afterSelectInitialOnUnselected_isPractice_AC016', async () => {
    const kit = createTabsKit();
    kit.mode.restore('unselected', '新しいチーム');
    const initial = kit.mode.selectInitial();
    expect(entryHash(kit.ctx)).toBe('#/practice');
    expect(await initial).toEqual({ ok: true, mode: 'practice' });
    expect(kit.gateway.calls).toEqual(['practice']);
  });

  it('entryHash_matchTeamWithoutMemory_isProgressAndDoesNotSave_AC018', async () => {
    const kit = createTabsKit();
    kit.mode.restore('match', 'kpc-yokohama');
    expect(await kit.mode.selectInitial()).toBeNull();
    expect(entryHash(kit.ctx)).toBe('#/progress');
    expect(kit.gateway.calls).toEqual([]);
  });

  it('entryHash_matchTeamWithMemory_isTheRememberedScreen_AC013', () => {
    const kit = createTabsKit();
    kit.ctx.services.screenMemory.save(kit.teamId, 'match', 'share');
    kit.mode.restore('match');
    expect(entryHash(kit.ctx)).toBe('#/share');
  });

  it('entryHash_practiceMode_isPracticeRegardlessOfMatchMemory', () => {
    const kit = createTabsKit();
    kit.ctx.services.screenMemory.save(kit.teamId, 'match', 'share');
    kit.mode.restore('practice');
    expect(entryHash(kit.ctx)).toBe('#/practice');
  });

  it('entryHash_whenModeNotDecided_isTheMatchDefaultWithoutChangingMode', () => {
    const kit = createTabsKit();
    kit.mode.restore('unselected');
    expect(entryHash(kit.ctx)).toBe('#/progress');
    expect(kit.mode.current()).toBe('unselected');
  });

  it('entryHash_withBrokenMemory_fallsBackToProgress_AC075', () => {
    const kit = createTabsKit();
    kit.ctx.services.screenMemory.save(kit.teamId, 'match', 'bogus');
    kit.mode.restore('match');
    expect(entryHash(kit.ctx)).toBe('#/progress');
  });
});
