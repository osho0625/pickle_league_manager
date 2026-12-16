import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { AdminWorkspace } from '@/application/admin/admin-workspace';
import { EventAdminService } from '@/application/admin/event-admin-service';
import { MatchTableEditService } from '@/application/admin/match-table-edit-service';
import { MatchTableImportService } from '@/application/admin/match-table-import-service';
import { RoundSwitchService } from '@/application/admin/round-switch-service';
import { MatchTableImportValidator } from '@/domain/match-table-import/match-table-import-validator';
import { ImportHeaderResolver } from '@/infrastructure/admin/import-header-resolver';
import { ImportTextDecoder } from '@/infrastructure/admin/import-text-decoder';
import { DEFAULT_MAX_IMPORT_BYTES, loadSheetJsModule, SheetJsMatchTableFileParser } from '@/infrastructure/admin/sheetjs-match-table-file-parser';
import { UndoRegistry } from '@/application/admin/undo/undo-registry';
import { bindAdminHandlers, type Unbind } from '@/presentation/admin/handlers';
import { askMakeCurrent, changeDialogText, createEvent, makeCurrent, openCreateEventDialog, reviewEvent } from '@/presentation/admin/handler-actions';
import { dispatchAction } from '@/presentation/admin/handler-dispatch';
import type { ActionContext, AdminServices } from '@/presentation/admin/handler-support';
import { renderAdminApp } from '@/presentation/admin/render-admin-app';
import { createAdminUiState, type AdminUiState } from '@/presentation/admin/ui-state';
import { renderQrCode } from '@/presentation/admin/render-qr-code';
import { buildTemplateCsv } from '@/presentation/admin/template-csv';
import { ModeService } from '@/application/admin/mode-service';
import { createAdminStack } from '../../support/admin-integration';
import { createPracticeServicesKit } from '../../support/practice-services-kit';
import { readBrowserIntegrationEnvironment } from '../../support/integration-environment-browser';
import { INTEGRATION_DEDICATED_TEAMS, createContext, seedEvent } from '../../support/integration-seed';
import { cleanupAdminDom, mountAdminRoot, pick } from '../../support/admin-browser-dom';
import { ref } from '../../support/domain-builders';
import { sleep, waitUntil } from '../../support/wait-until';
import { TeamId } from '@/domain/team/team-id';
import { ADMIN_SESSION_STORAGE_KEY } from '@/infrastructure/admin/local-storage-admin-token-store';
import { BOTTOM_SCREEN_STORAGE_KEY, LocalStorageBottomScreenMemory } from '@/infrastructure/admin/local-storage-bottom-screen-memory';
import { SupabaseErrorTranslator } from '@/infrastructure/supabase/supabase-error-translator';
import { SupabaseTeamChoiceReader } from '@/infrastructure/supabase/supabase-team-choice-reader';
import { SupabaseTeamReader } from '@/infrastructure/supabase/supabase-team-reader';
import { TeamChoiceService } from '@/application/admin/team-choice-service';
/** 現在イベント・版数を使う試験なので、他のファイルと共有しない専用チームを使う。 */
const TEAM = TeamId.create(INTEGRATION_DEDICATED_TEAMS.adminUi);

/**
 * 運営ページの操作（ログイン・ラウンド切替と取り消し・名前編集・休憩者割当・取込と上書き・設定と名簿・イベント管理・未保存の確認）を、
 * 試験用 Supabase（実サービス）と実ブラウザで確かめる統合試験（`npm run test:integration` でのみ実行）。
 * `main.ts` と同じ組み立てを、描画先と接続先を試験用にして行う。
 * 事前条件: 試験用DBにマイグレーション9本が適用済みで、試験用チーム（INTEGRATION_DEDICATED_TEAMS.adminUi）と運営PINが登録済み（.env.test.local）。
 * PINの誤入力は1回だけ行う（5回連続でロックされるため）。
 */
const environment = readBrowserIntegrationEnvironment();
const context = createContext(environment, TEAM.value);
const WAIT_MS = 20_000;
const unbinders: Unbind[] = [];
let eventId = '';

interface Mounted {
  readonly root: HTMLElement;
  readonly services: AdminServices;
  readonly ui: AdminUiState;
}

function mountAdmin(): Mounted {
  window.location.hash = '';
  const stack = createAdminStack(context, () => new Date(), window.localStorage);
  const undo = new UndoRegistry();
  const parser = new SheetJsMatchTableFileParser(
    () => loadSheetJsModule(() => import('@vendor/sheetjs/xlsx.mini.min.js')),
    new ImportTextDecoder(),
    new ImportHeaderResolver(),
    { maxBytes: DEFAULT_MAX_IMPORT_BYTES },
    stack.logger,
  );
  const workspace = new AdminWorkspace(stack.repository, stack.notifier, stack.logger, { pollIntervalMs: 600_000 });
  const services: AdminServices = {
    session: stack.session,
    workspace,
    undo,
    importService: new MatchTableImportService(parser, new MatchTableImportValidator(), stack.repository, stack.gateway, stack.executor, undo, stack.logger),
    editService: new MatchTableEditService(stack.gateway, stack.executor, undo, stack.logger),
    roundSwitch: new RoundSwitchService(stack.gateway, stack.executor, undo, stack.logger),
    eventAdmin: new EventAdminService(stack.repository, stack.gateway, stack.executor, stack.logger),
    practice: createPracticeServicesKit(stack.logger).practice,
    mode: new ModeService(stack.gateway, stack.executor, stack.logger),
    screenMemory: new LocalStorageBottomScreenMemory(window.localStorage, stack.logger),
    teamChoices: new TeamChoiceService(new SupabaseTeamChoiceReader(context.client, new SupabaseErrorTranslator(), { requestTimeoutMs: WAIT_MS }), stack.logger),
  };
  const ui = createAdminUiState();
  const root = mountAdminRoot();
  unbinders.push(
    bindAdminHandlers({
      root,
      services,
      ui,
      render: (route) =>
        renderAdminApp(root, {
          session: services.session.model(),
          workspace: workspace.model(),
          route,
          mode: services.mode.current(),
          modeLoadFailed: services.mode.loadFailed(),
          teamName: services.mode.teamName(),
          now: new Date(),
          pending: undo.pending(new Date()),
          ui,
          practice: services.practice.workspace.model(),
          publicUrl: 'https://example.github.io/pickle_league_manager/',
          teamChoices: services.teamChoices.model(),
          previewSchedule: (draft, roundCount) => services.eventAdmin.previewSchedule(draft, roundCount),
          drawQr: renderQrCode,
        }),
    }),
  );
  stack.session.restore();
  workspace.start(TEAM);
  return { root, services, ui };
}

/** 実DBから読み込んだチーム一覧が選べる状態になるのを待ち、チームを選ぶ（空文字は案内の行）。 */
async function chooseTeam(mounted: Mounted, teamId: string): Promise<void> {
  await waitUntil(
    () => {
      const select = mounted.root.querySelector<HTMLSelectElement>('#team-select');
      return select !== null && !select.disabled;
    },
    'チーム一覧の表示',
    WAIT_MS,
  );
  await userEvent.selectOptions(pick(mounted.root, '#team-select'), teamId);
}
async function login(mounted: Mounted): Promise<void> {
  await chooseTeam(mounted, TEAM.value);
  await userEvent.type(pick(mounted.root, '#pin-input'), environment.adminPin);
  await userEvent.keyboard('{Enter}');
  // ログイン直後はモード選択でなく、上部タブのある画面になる（AC-005）。交流戦のタブに切り替えて進行の画面へ進む。
  await waitUntil(() => mounted.root.querySelector('.mode-toggle-option') !== null, 'ログイン後のタブの表示', WAIT_MS);
  await selectMatchTab(mounted);
  await waitUntil(() => mounted.root.querySelector('nav.tabbar a[href="#/progress"]') !== null, 'ログイン完了', WAIT_MS);
  await waitUntil(() => mounted.services.workspace.model().snapshot !== null, 'スナップショットの取得', WAIT_MS);
}
const MATCH_TAB = '.mode-toggle-option[data-mode="match"]';
/** 上部タブの「交流戦」を選んだ状態にし、サーバーへのモードの保存が済むまで待つ。 */
async function selectMatchTab(mounted: Mounted): Promise<void> {
  if (pick(mounted.root, MATCH_TAB).getAttribute('aria-pressed') !== 'true') {
    await userEvent.click(pick(mounted.root, MATCH_TAB));
  }
  await waitUntil(() => pick(mounted.root, MATCH_TAB).getAttribute('aria-pressed') === 'true', '交流戦タブの選択', WAIT_MS);
  await waitUntil(() => !mounted.services.mode.hasUnsynced(), 'モードの保存', WAIT_MS);
}

const click = (root: HTMLElement, selector: string): Promise<void> => userEvent.click(pick(root, selector));
const goto = async (root: HTMLElement, hash: string, selector: string): Promise<void> => {
  window.location.hash = hash;
  await waitUntil(() => root.querySelector(selector) !== null, `${hash} の表示`, WAIT_MS);
};
/** イベント管理の操作を、入口の画面が無くても handler-actions の関数から直接呼ぶための ActionContext（移動先のハッシュは navigated に記録する）。 */
function actionContextOf(mounted: Mounted, navigated: string[]): ActionContext {
  return {
    services: mounted.services,
    ui: mounted.ui,
    now: () => new Date(),
    snapshot: () => mounted.services.workspace.model().snapshot,
    rerender: () => undefined,
    navigate: (hash) => {
      navigated.push(hash);
    },
    newEventId: () => crypto.randomUUID(),
    notify: (notice) => {
      mounted.ui.notice = notice;
    },
  };
}
/** data-* を持つ操作ボタン（描画せず、操作関数へ渡す要素として使う）。 */
function actionButton(data: Readonly<Record<string, string>>): HTMLElement {
  const button = document.createElement('button');
  for (const [key, value] of Object.entries(data)) {
    button.dataset[key] = value;
  }
  return button;
}
const currentRoundOf = (mounted: Mounted): number => mounted.services.workspace.model().snapshot?.event.currentRound.toInt() ?? -1;

beforeAll(async () => {
  eventId = await seedEvent(context, '統合試験 運営操作', true);
  await context.seeder.setCurrentEvent(eventId);
}, 60_000);

afterEach(async () => {
  for (const unbind of unbinders.splice(0)) {
    unbind();
  }
  cleanupAdminDom();
  // 保存済みのトークンが残ると、次の試験の mountAdmin() が復元してログイン済みで始まり、ログイン欄が出ない
  window.localStorage.removeItem(ADMIN_SESSION_STORAGE_KEY);
  window.localStorage.removeItem(BOTTOM_SCREEN_STORAGE_KEY);
  await context.client.removeAllChannels();
});

afterAll(async () => {
  await context.client.removeAllChannels();
});

describe('運営ページ（実Supabase）: ログイン', () => {
  it('login_wrongPinOnce_showsTeamIdOrPinMessageAndThenCorrectPinSucceeds', async () => {
    const mounted = mountAdmin();
    await chooseTeam(mounted, TEAM.value);
    await userEvent.type(pick(mounted.root, '#pin-input'), 'wrong-pin-value');
    await userEvent.keyboard('{Enter}');
    await waitUntil(() => (mounted.root.querySelector('#login-message')?.textContent ?? '').includes('チームIDまたはPINが正しくありません'), '誤PINの表示', WAIT_MS);
    expect(pick(mounted.root, '#login-message').textContent).toBe('チームIDまたはPINが正しくありません');
    expect(mounted.root.querySelector('nav.tabbar')).toBeNull();
    const input = pick<HTMLInputElement>(mounted.root, '#pin-input');
    await userEvent.clear(input);
    await chooseTeam(mounted, '');
    await login(mounted);
    expect(window.localStorage.getItem('pickle.admin.session.v1')).not.toBeNull();
    expect(mounted.root.innerHTML).not.toContain(environment.adminPin);
  });
  it('login_success_showsTopTabsInsteadOfModeSelect', async () => {
    const mounted = mountAdmin();
    await chooseTeam(mounted, TEAM.value);
    await userEvent.type(pick(mounted.root, '#pin-input'), environment.adminPin);
    await userEvent.keyboard('{Enter}');
    await waitUntil(() => mounted.root.querySelector('.mode-toggle-option') !== null, 'ログイン後のタブの表示', WAIT_MS);
    expect(mounted.root.querySelectorAll('.mode-toggle-option')).toHaveLength(2);
    expect(mounted.root.querySelector('[data-action="select-mode"]')).toBeNull();
    expect(mounted.root.querySelector('.mode-select')).toBeNull();
    expect(mounted.root.querySelector('nav.tabbar')).not.toBeNull();
  });
  it('reload_restoresServerModeAndRememberedMatchScreen', async () => {
    const first = mountAdmin();
    await login(first);
    await goto(first.root, '#/share', '#public-url');
    await waitUntil(() => first.services.screenMemory.load(TEAM.value, 'match') === 'share', '共有の画面の記憶', WAIT_MS);
    for (const unbind of unbinders.splice(0)) {
      unbind();
    }
    cleanupAdminDom();
    // 再読み込み相当: 保存済みのトークンでログイン状態を復元し、サーバーのモードを取得し直して開く（main.ts の onTeamLoggedIn と同じ流れ）。
    const reloaded = mountAdmin();
    await waitUntil(() => reloaded.services.session.model().state === 'LoggedIn', 'ログイン状態の復元', WAIT_MS);
    const reader = new SupabaseTeamReader(context.client, new SupabaseErrorTranslator(), { requestTimeoutMs: WAIT_MS });
    expect(await reloaded.services.mode.restoreFromServer(reader, TEAM)).toBe('Restored');
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await waitUntil(() => reloaded.root.querySelector('#public-url') !== null, '記憶した共有の画面の表示', WAIT_MS);
    expect(pick(reloaded.root, MATCH_TAB).getAttribute('aria-pressed')).toBe('true');
    // mountAdmin はハッシュを空にして起動する。空のハッシュは書き換えない（delta-design D-T5）ので、画面だけが記憶へ戻る。
    expect(window.location.hash).toBe('');
  });
});

describe('運営ページ（実Supabase）: 進行', () => {
  it('nextRound_showsUndoToastAndUndoReturnsToPreviousRound', async () => {
    const mounted = mountAdmin();
    await login(mounted);
    const before = currentRoundOf(mounted);
    await click(mounted.root, '[data-action="next-round"]');
    await waitUntil(() => currentRoundOf(mounted) === before + 1, 'ラウンドが進む', WAIT_MS);
    expect(pick(mounted.root, 'output.big').textContent).toBe(`R${before + 1}`);
    expect(pick(mounted.root, '.toast').textContent).toContain('ラウンド切替');
    await click(mounted.root, '[data-action="undo"]');
    await waitUntil(() => currentRoundOf(mounted) === before, 'ラウンドが戻る', WAIT_MS);
    expect(mounted.root.querySelector('.toast')).toBeNull();
  });

  it('jumpRound_confirmDialogThenSwitches', async () => {
    const mounted = mountAdmin();
    await login(mounted);
    await click(mounted.root, '[data-action="jump-round"][data-round="3"]');
    expect(pick(mounted.root, 'dialog').textContent).toContain('現在ラウンドをR3に切り替えます。全員の画面が変わります');
    await click(mounted.root, '[data-action="dialog-confirm"]');
    await waitUntil(() => currentRoundOf(mounted) === 3, 'R3への切替', WAIT_MS);
    expect(mounted.root.querySelector('dialog')).toBeNull();
  });

  it('previousAtNotStarted_isDisabled', async () => {
    const mounted = mountAdmin();
    await login(mounted);
    await context.seeder.setCurrentRound(eventId, 0);
    await waitUntil(() => currentRoundOf(mounted) === 0, '他端末の未開始への変更の反映', WAIT_MS * 2);
    await waitUntil(() => pick<HTMLButtonElement>(mounted.root, '[data-action="previous-round"]').disabled, '前への無効化', WAIT_MS);
    await context.seeder.setCurrentRound(eventId, 2);
  });
});

describe('運営ページ（実Supabase）: 試合表の編集', () => {
  it('renameSlot_savesNewNameAndWarnsWhenNotInRoster', async () => {
    const mounted = mountAdmin();
    await login(mounted);
    await goto(mounted.root, '#/edit', 'button.slot');
    await click(mounted.root, '[data-action="slot-menu"][data-round="2"][data-court="A"][data-position="0"]');
    await click(mounted.root, '[data-action="slot-rename"]');
    await userEvent.clear(pick(mounted.root, '#dialog-input'));
    await userEvent.type(pick(mounted.root, '#dialog-input'), '加藤');
    expect(pick(mounted.root, '#dialog-warning').textContent).toBe('名簿にない名前です。保存すると名簿に加わります');
    await userEvent.keyboard('{Enter}');
    await waitUntil(() => (mounted.root.querySelector('dialog')?.textContent ?? '').includes('どこまで変更しますか'), 'DLG-9 の表示', WAIT_MS);
    await click(mounted.root, '[data-action="rename-scope"][data-scope="SLOT"]');
    await waitUntil(() => mounted.services.workspace.model().snapshot?.matchTable?.slotAt(ref(2, 'A', 0)).name()?.value === '加藤', '名前の保存', WAIT_MS);
    expect(pick(mounted.root, '.notice').textContent).toBe('加藤を名簿に加えました');
    expect(pick(mounted.root, '.toast').textContent).toContain('名前の変更');
    await click(mounted.root, '[data-action="undo"]');
    await waitUntil(() => mounted.services.workspace.model().snapshot?.matchTable?.slotAt(ref(2, 'A', 0)).name()?.value !== '加藤', '名前の取り消し', WAIT_MS);
  });

  it('renameSlot_fromRound_renamesLaterSlotsNotifiesCountAndUndoRestores', async () => {
    const mounted = mountAdmin();
    await login(mounted);
    await goto(mounted.root, '#/edit', 'button.slot');
    const before = mounted.services.workspace.model().snapshot!.matchTable!;
    const original = before.slotAt(ref(2, 'A', 0)).name()!.value;
    await click(mounted.root, '[data-action="slot-menu"][data-round="2"][data-court="A"][data-position="0"]');
    await click(mounted.root, '[data-action="slot-rename"]');
    await userEvent.clear(pick(mounted.root, '#dialog-input'));
    await userEvent.type(pick(mounted.root, '#dialog-input'), '新人');
    await userEvent.keyboard('{Enter}');
    await waitUntil(() => mounted.root.querySelector('[data-action="rename-scope"][data-scope="FROM_ROUND"]') !== null, 'DLG-9 の表示', WAIT_MS);
    await click(mounted.root, '[data-action="rename-scope"][data-scope="FROM_ROUND"]');
    await waitUntil(() => (mounted.root.querySelector('.notice')?.textContent ?? '').startsWith(`R2以降の${original}の枠を`), '件数の通知', WAIT_MS);
    expect(mounted.services.workspace.model().snapshot?.matchTable?.slotAt(ref(1, 'A', 0)).name()?.value).toBe(before.slotAt(ref(1, 'A', 0)).name()?.value);
    await click(mounted.root, '[data-action="undo"]');
    await waitUntil(() => mounted.services.workspace.model().snapshot?.matchTable?.slotAt(ref(2, 'A', 0)).name()?.value === original, '取り消し', WAIT_MS);
  });

  it('renameScopeDialog_cancel_savesNothing', async () => {
    const mounted = mountAdmin();
    await login(mounted);
    await goto(mounted.root, '#/edit', 'button.slot');
    const revision = mounted.services.workspace.model().snapshot!.event.revision;
    await click(mounted.root, '[data-action="slot-menu"][data-round="2"][data-court="A"][data-position="0"]');
    await click(mounted.root, '[data-action="slot-rename"]');
    await userEvent.clear(pick(mounted.root, '#dialog-input'));
    await userEvent.type(pick(mounted.root, '#dialog-input'), '新人');
    await userEvent.keyboard('{Enter}');
    await waitUntil(() => mounted.root.querySelector('[data-action="rename-scope"]') !== null, 'DLG-9 の表示', WAIT_MS);
    await click(mounted.root, '[data-action="dialog-cancel"]');
    expect(mounted.root.querySelector('dialog')).toBeNull();
    await sleep(1_000);
    expect(mounted.services.workspace.model().snapshot!.event.revision).toBe(revision);
  });

  it('openSlot_thenUndo_restoresName', async () => {
    const mounted = mountAdmin();
    await login(mounted);
    await goto(mounted.root, '#/edit', 'button.slot');
    await click(mounted.root, '[data-action="slot-menu"][data-round="2"][data-court="A"][data-position="1"]');
    await click(mounted.root, '[data-action="slot-open"]');
    await waitUntil(() => mounted.root.querySelectorAll('button.slot.open').length === 2, 'OPEN化', WAIT_MS);
    await click(mounted.root, '[data-action="undo"]');
    await waitUntil(() => mounted.root.querySelectorAll('button.slot.open').length === 1, 'OPENの取り消し', WAIT_MS);
  });

  it('assignRestPlayer_fillsOpenSlotAndRemovesPlayerFromRestLine', async () => {
    const mounted = mountAdmin();
    await login(mounted);
    await goto(mounted.root, '#/edit', 'button.slot.open');
    await click(mounted.root, 'button.slot.open');
    await click(mounted.root, '[data-action="select-rest"]');
    await click(mounted.root, '[data-action="dialog-confirm"]');
    await waitUntil(() => mounted.root.querySelectorAll('button.slot.open').length === 0, '休憩者の割当', WAIT_MS);
  });
});

describe('運営ページ（実Supabase）: 取込', () => {
  it('importOverwrite_confirmsThenShowsDoneAndUndoRestoresPreviousTable', async () => {
    const mounted = mountAdmin();
    await login(mounted);
    await goto(mounted.root, '#/import', '[data-input="import-file"]');
    const input = pick<HTMLInputElement>(mounted.root, '[data-input="import-file"]');
    const transfer = new DataTransfer();
    transfer.items.add(new File([buildTemplateCsv()], '雛形.csv', { type: 'text/csv' }));
    input.files = transfer.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await waitUntil(() => mounted.root.querySelector('table.pv') !== null, '解析結果', WAIT_MS);
    expect(pick(mounted.root, '[data-action="commit-import"]').textContent).toBe('上書きして取り込む');
    await click(mounted.root, '[data-action="commit-import"]');
    expect(pick(mounted.root, 'dialog').textContent).toContain('上書きされます');
    await click(mounted.root, '[data-action="dialog-confirm"]');
    await waitUntil(() => (mounted.root.textContent ?? '').includes('取り込みました（1ラウンド'), '取込完了', WAIT_MS);
    await click(mounted.root, '[data-action="undo"]');
    await waitUntil(() => (mounted.root.textContent ?? '').includes('元の試合表に戻しました'), '取込の取り消し', WAIT_MS);
    expect(mounted.services.workspace.model().snapshot?.roundCount()).toBe(3);
  });
});

describe('運営ページ（実Supabase）: 設定と名簿', () => {
  it('saveSettings_updatesNameAndShowsSavedStatus', async () => {
    const mounted = mountAdmin();
    await login(mounted);
    await goto(mounted.root, '#/settings', '[data-input="eventName"]');
    const input = pick<HTMLInputElement>(mounted.root, '[data-input="eventName"]');
    await userEvent.clear(input);
    await userEvent.type(input, '統合試験 運営操作（改）');
    await userEvent.keyboard('{Enter}');
    await waitUntil(() => (mounted.root.textContent ?? '').includes('保存しました'), '保存の完了表示', WAIT_MS);
    expect(mounted.services.workspace.model().snapshot?.event.name.value).toBe('統合試験 運営操作(改)'); // 名称は保存前に NFKC 正規化される（全角括弧は半角になる）
  });

  it('invalidMinutes_showsFieldErrorAndDisablesSave', async () => {
    const mounted = mountAdmin();
    await login(mounted);
    await goto(mounted.root, '#/settings', '[data-input="matchMinutes"]');
    const input = pick<HTMLInputElement>(mounted.root, '[data-input="matchMinutes"]');
    await userEvent.clear(input);
    await userEvent.type(input, '99');
    await userEvent.keyboard('{Enter}');
    await waitUntil(() => (mounted.root.querySelector('#err-matchMinutes')?.textContent ?? '') !== '', '欄のエラー', WAIT_MS);
    expect(pick(mounted.root, '#err-matchMinutes').textContent).toBe('1〜60分で入力してください');
    expect(pick<HTMLButtonElement>(mounted.root, 'button[type="submit"]').disabled).toBe(true);
  });

  it('unsavedChanges_tabMoveAsksConfirmationAndStayKeepsInput', async () => {
    const mounted = mountAdmin();
    await login(mounted);
    await goto(mounted.root, '#/settings', '[data-input="eventName"]');
    await userEvent.type(pick(mounted.root, '[data-input="eventName"]'), '追記');
    window.location.hash = '#/edit';
    await waitUntil(() => mounted.root.querySelector('dialog') !== null, '未保存の確認', WAIT_MS);
    expect(pick(mounted.root, 'dialog').textContent).toContain('保存していない変更があります');
    expect(window.location.hash).toBe('#/settings');
    await click(mounted.root, '[data-action="dialog-cancel"]');
    expect(pick<HTMLInputElement>(mounted.root, '[data-input="eventName"]').value).toContain('追記');
  });

  it('unsavedChanges_discardMovesToTheRequestedTab', async () => {
    const mounted = mountAdmin();
    await login(mounted);
    await goto(mounted.root, '#/settings', '[data-input="eventName"]');
    await userEvent.type(pick(mounted.root, '[data-input="eventName"]'), '捨てる');
    window.location.hash = '#/share';
    await waitUntil(() => mounted.root.querySelector('dialog') !== null, '未保存の確認', WAIT_MS);
    await click(mounted.root, '[data-action="dialog-confirm"]');
    await waitUntil(() => mounted.root.querySelector('#public-url') !== null, '共有タブへの移動', WAIT_MS);
    expect(window.location.hash).toBe('#/share');
  });
});

describe('運営ページ（実Supabase）: イベント管理（handler-actions を ActionContext 経由で直接呼ぶ）', () => {
  it('createEvent_withName_movesToSettingsAndLoadsTheNewEvent', async () => {
    const mounted = mountAdmin();
    await login(mounted);
    const navigated: string[] = [];
    const ctx = actionContextOf(mounted, navigated);
    const name = `統合試験 新規${Date.now()}`;
    try {
      openCreateEventDialog(ctx, actionButton({}));
      expect(mounted.ui.dialog?.kind).toBe('DLG-7');
      changeDialogText(ctx, name);
      await createEvent(ctx);
      expect(navigated).toEqual(['#/settings']);
      await waitUntil(() => (mounted.services.workspace.model().snapshot?.event.name.value ?? '').startsWith('統合試験 新規'), '新イベントの読込', WAIT_MS);
      // 作成と同時に現在のイベントになる（イベントが無いチームの NoEvent からの作成。参加者の表示も新イベントになる）。
      const model = mounted.services.workspace.model();
      expect(model.currentEventId?.value).toBe(model.snapshot?.event.id.value);
      expect(model.currentEventId?.value).not.toBe(eventId);
      expect(mounted.ui.dialog).toBeNull();
    } finally {
      await context.seeder.setCurrentEvent(eventId);
    }
  });

  it('makeCurrent_confirmedDialog_switchesCurrentEventAndNotifies', async () => {
    const mounted = mountAdmin();
    await login(mounted);
    const ctx = actionContextOf(mounted, []);
    const other = await seedEvent(context, '統合試験 切替先', false);
    try {
      askMakeCurrent(ctx, actionButton({ eventId: other, eventName: '統合試験 切替先' }));
      expect(mounted.ui.dialog?.kind).toBe('DLG-3');
      await makeCurrent(ctx);
      await waitUntil(() => mounted.services.workspace.model().currentEventId?.value === other, '現在イベントの切替', WAIT_MS);
      expect(mounted.ui.notice?.text).toContain('統合試験 切替先');
    } finally {
      await context.seeder.setCurrentEvent(eventId);
    }
  });

  it('reviewEvent_pastEvent_showsReadOnlySnapshotAndCloseReviewClearsIt', async () => {
    const mounted = mountAdmin();
    await login(mounted);
    const ctx = actionContextOf(mounted, []);
    await reviewEvent(ctx, actionButton({ eventId }));
    expect(mounted.ui.reviewing).not.toBeNull();
    expect(mounted.ui.reviewing?.roundCount()).toBeGreaterThan(0);
    await dispatchAction(ctx, actionButton({ action: 'close-review' }), () => undefined);
    expect(mounted.ui.reviewing).toBeNull();
  });
});

describe('運営ページ（実Supabase）: 共有とログアウト', () => {
  it('share_drawsQrAndLogoutClearsToken', async () => {
    const mounted = mountAdmin();
    await login(mounted);
    await goto(mounted.root, '#/share', 'canvas.qr-canvas');
    await sleep(300);
    expect(pick<HTMLCanvasElement>(mounted.root, 'canvas.qr-canvas').hidden).toBe(false);
    await click(mounted.root, '[data-action="logout"]');
    expect(mounted.root.querySelector('form[data-form="login"]')).not.toBeNull();
    expect(window.localStorage.getItem('pickle.admin.session.v1')).toBeNull();
  });
});
