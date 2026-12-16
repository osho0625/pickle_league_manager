import { afterEach, describe, expect, it } from 'vitest';
import { AdminSession } from '@/application/admin/admin-session';
import { AuthorizedCommandExecutor } from '@/application/admin/authorized-command-executor';
import { ModeService } from '@/application/admin/mode-service';
import type { GatewayResult, LoginResult } from '@/application/admin/ports/admin-command-gateway';
import type { AdminToken } from '@/application/admin/ports/admin-login';
import { RestoreRoundOperation } from '@/application/admin/undo/restore-round-operation';
import { EventAdminService } from '@/application/admin/event-admin-service';
import type { EventId } from '@/domain/names/event-id';
import { MemberId } from '@/domain/practice/member-id';
import { PracticeRecord } from '@/domain/practice/practice-record';
import { CurrentRound } from '@/domain/schedule/current-round';
import type { DisplayMode } from '@/domain/team/display-mode';
import { TeamId } from '@/domain/team/team-id';
import { AdminRpcPayloadSerializer } from '@/infrastructure/admin/admin-rpc-payload-serializer';
import { AdminRpcResultMapper } from '@/infrastructure/admin/admin-rpc-result-mapper';
import { SupabaseAdminCommandGateway } from '@/infrastructure/admin/supabase-admin-command-gateway';
import { SupabaseErrorTranslator } from '@/infrastructure/supabase/supabase-error-translator';
import {
  askJumpRound,
  askMakeCurrent,
  assignRestPlayer,
  changeDialogText,
  copyUrl,
  createEvent,
  jumpRound,
  login,
  logout,
  makeCurrent,
  openCreateEventDialog,
  openRenameDialog,
  openSlot,
  openSlotDialog,
  pickCandidate,
  renameSlot,
  reviewEvent,
  rosterWarningOf,
  saveQrImage,
  selectEditRound,
  selectRestPlayer,
  stepRound,
  undoLast,
} from '@/presentation/admin/handler-actions';
import * as handlerActions from '@/presentation/admin/handler-actions';
import { closeDialog, openDialog } from '@/presentation/admin/handler-support';
import { renderDialog } from '@/presentation/admin/render-dialog';
import { renderShare } from '@/presentation/admin/render-share';
import { ADMIN_SESSION_STORAGE_KEY, LocalStorageAdminTokenStore } from '@/infrastructure/admin/local-storage-admin-token-store';
import { Roster } from '@/domain/event/roster';
import { buildRoster, buildSnapshot, EVENT_ID, ref, SAMPLE_ROSTER_NAMES } from '../../support/domain-builders';
import { createHandlerKit } from '../../support/admin-handler-kit';
import { disposeServiceKits } from '../../support/admin-service-kit';
import { cleanupAdminDom, mountAdminRoot } from '../../support/admin-browser-dom';
import { UNREACHABLE_TIMEOUT_MS } from '../../support/admin-unreachable';

afterEach(async () => {
  cleanupAdminDom();
  await disposeServiceKits();
});

const COMMUNICATION_TEXT = '保存できませんでした（通信エラー）。もう一度お試しください';
const ABSENT_TEXT = 'この人は欠席として記録されています';
const NOT_IN_ROSTER_TEXT = '名簿にない名前です。保存すると名簿に加わります';

/** 名簿に欠席者（名前と開始ラウンド）を入れた、現在ラウンド2のスナップショット。 */
function snapshotWithAbsent(...absent: readonly [name: string, fromRound: number][]): ReturnType<typeof buildSnapshot> {
  return buildSnapshot({ currentRound: 2, roster: buildRoster(SAMPLE_ROSTER_NAMES, absent) });
}

function button(dataset: Readonly<Record<string, string | undefined>>): HTMLElement {
  const element = document.createElement('button');
  for (const [key, value] of Object.entries(dataset)) {
    if (value !== undefined) {
      element.dataset[key] = value;
    }
  }
  document.body.append(element);
  return element;
}

function slotButton(round: string, court: string, position: string): HTMLElement {
  return button({ action: 'slot-menu', round, court, position });
}

/** DLG を画面に出して、ハンドラが画面上の文言を差し替えられる状態にする。 */
function showDialogOnScreen(ui: { dialog: Parameters<typeof renderDialog>[0] | null }): void {
  if (ui.dialog === null) {
    throw new Error('ダイアログがありません');
  }
  const dialog = renderDialog(ui.dialog);
  mountAdminRoot().append(dialog);
  dialog.showModal();
}

describe('login', () => {
  it('login_whenServerUnreachable_flagsCommunicationErrorAndStaysLoggedOut', async () => {
    const { ctx, ui, services, renders, hashes, teamChoicesReady } = createHandlerKit('test/actions', { loggedIn: false });
    await teamChoicesReady;
    ui.teamIdInput = 'bay-team';
    ui.pinInput = 'abcdefgh';
    await login(ctx);
    expect(ui.loginCommunicationError).toBe(true);
    expect(ui.loginRejected).toBe(false);
    expect(services.session.model().state).toBe('LoggedOut');
    expect(ui.pinInput).toBe('abcdefgh');
    expect(hashes).toEqual([]);
    expect(renders.count).toBeGreaterThan(0);
    expect(window.localStorage.getItem(ADMIN_SESSION_STORAGE_KEY)).toBeNull();
  });

  it('login_invalidFormat_doesNotCallServerAndDoesNotFlagCommunicationError', async () => {
    const { ctx, ui, services, teamChoicesReady } = createHandlerKit('test/actions', { loggedIn: false });
    await teamChoicesReady;
    ui.teamIdInput = 'bay-team';
    ui.pinInput = 'short';
    await login(ctx);
    expect(ui.loginCommunicationError).toBe(false);
    expect(services.session.model().state).toBe('LoggedOut');
  });

  it('login_retryAfterCommunicationError_resetsFlagBeforeTrying', async () => {
    const { ctx, ui, teamChoicesReady } = createHandlerKit('test/actions', { loggedIn: false });
    await teamChoicesReady;
    ui.teamIdInput = 'bay-team';
    ui.pinInput = 'short';
    ui.loginCommunicationError = true;
    await login(ctx);
    expect(ui.loginCommunicationError).toBe(false);
  });
});

describe('login（選んだチームが一覧にあることの確認。DD-LG-7）', () => {
  it('login_teamNotSelected_doesNotCallSessionAndOnlyRerenders', async () => {
    const { ctx, ui, services, renders, hashes, teamChoicesReady } = createHandlerKit('test/actions', { loggedIn: false });
    await teamChoicesReady;
    ui.teamIdInput = '';
    ui.pinInput = LOGIN_PIN;
    ui.loginCommunicationError = true;
    await login(ctx);
    expect(renders.count).toBe(1);
    expect(services.session.model().state).toBe('LoggedOut');
    // 送らなかったので、通信エラーの表示は前回のまま（問い合わせをしていない）。
    expect(ui.loginCommunicationError).toBe(true);
    expect(ui.pinInput).toBe(LOGIN_PIN);
    expect(hashes).toEqual([]);
  });

  it('login_teamNotInChoices_doesNotCallSession', async () => {
    const { ctx, ui, services, renders, teamChoicesReady } = createHandlerKit('test/actions', { loggedIn: false });
    await teamChoicesReady;
    ui.teamIdInput = 'deleted-team';
    ui.pinInput = LOGIN_PIN;
    await login(ctx);
    expect(renders.count).toBe(1);
    expect(ui.loginRejected).toBe(false);
    expect(ui.loginCommunicationError).toBe(false);
    expect(services.session.model().state).toBe('LoggedOut');
  });

  it('login_choicesNotLoadedYet_doesNotCallSession', async () => {
    const { ctx, ui, services, renders, teamChoicesReady } = createHandlerKit('test/actions', { loggedIn: false });
    services.teamChoices.invalidate();
    await teamChoicesReady;
    ui.teamIdInput = 'bay-team';
    ui.pinInput = LOGIN_PIN;
    await login(ctx);
    expect(renders.count).toBe(1);
    expect(services.session.model().state).toBe('LoggedOut');
    expect(ui.loginCommunicationError).toBe(false);
  });

  it('login_teamInChoicesWithWrongPin_flagsRejectedAsBefore', async () => {
    const { ctx, ui, gateway } = await loginKit('unselected');
    gateway.loginRejected = true;
    await login(ctx);
    expect(ui.loginRejected).toBe(true);
    expect(ui.loginCommunicationError).toBe(false);
  });
});

const LOGIN_PIN = 'valid-pin-12345';
const LOGIN_TEAM = 'bay-team';
const LOGIN_OK: GatewayResult<void> = { ok: true, value: undefined };
const LOGIN_COMMUNICATION: GatewayResult<void> = { ok: false, code: 'COMMUNICATION' };

/** `login`・`logout`・`setMode` だけを制御できる、本物のゲートウェイ実装（それ以外は接続できないホストへ向かう。成功系の実RPCは integration 試験で確かめる）。 */
class LoginGateway extends SupabaseAdminCommandGateway {
  readonly modeCalls: Array<'practice' | 'match'> = [];
  serverMode: DisplayMode = 'unselected';
  loginRejected = false;
  saveResult: GatewayResult<void> = LOGIN_OK;

  override async login(teamId: string): Promise<GatewayResult<LoginResult>> {
    if (this.loginRejected) {
      return { ok: false, code: 'PIN_INVALID' };
    }
    return { ok: true, value: { token: 'login-fixture-token' as AdminToken, teamId: TeamId.create(teamId), displayName: '湾岸チーム', mode: this.serverMode } };
  }

  override async logout(): Promise<GatewayResult<void>> {
    return LOGIN_OK;
  }

  override async setMode(_token: AdminToken, mode: 'practice' | 'match'): Promise<GatewayResult<void>> {
    this.modeCalls.push(mode);
    return this.saveResult;
  }
}

/** 未ログインの操作部品に、成功を返せるログインゲートウェイの実セッション・実 ModeService を差し込む。 */
async function loginKit(serverMode: DisplayMode): Promise<ReturnType<typeof createHandlerKit> & { readonly gateway: LoginGateway }> {
  const base = createHandlerKit('test/actions-login', { loggedIn: false });
  await base.teamChoicesReady;
  const gateway = new LoginGateway(
    base.kit.client,
    new AdminRpcPayloadSerializer(),
    new AdminRpcResultMapper(),
    new SupabaseErrorTranslator(),
    base.kit.logger,
    { requestTimeoutMs: UNREACHABLE_TIMEOUT_MS },
  );
  gateway.serverMode = serverMode;
  const session = new AdminSession(gateway, new LocalStorageAdminTokenStore(window.localStorage, base.kit.logger), base.kit.logger);
  const mode = new ModeService(gateway, new AuthorizedCommandExecutor(session, base.kit.logger, base.ctx.now), base.kit.logger);
  const services = { ...base.services, session, mode };
  base.ui.teamIdInput = LOGIN_TEAM;
  base.ui.pinInput = LOGIN_PIN;
  return { ...base, services, ctx: { ...base.ctx, services }, gateway };
}

const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 20));

describe('login（成功時の移動先。AC-005・016・018）', () => {
  it('login_serverModeUnselected_selectsPracticeAtOnceAndOpensPracticeWithoutModeScreen', async () => {
    const { ctx, services, hashes, gateway } = await loginKit('unselected');
    await login(ctx);
    expect(services.mode.current()).toBe('practice');
    expect(hashes).toEqual(['#/practice']);
    await services.mode.flush();
    expect(gateway.modeCalls).toEqual(['practice']);
    expect(services.mode.hasUnsynced()).toBe(false);
    expect(hashes).not.toContain('#/mode');
  });

  it('login_serverModeUnselected_clearsPinAndKeepsNoErrorNotice', async () => {
    const { ctx, ui, notices } = await loginKit('unselected');
    await login(ctx);
    await settle();
    expect([ui.pinInput, ui.showPin, ui.loginRejected, ui.loginCommunicationError]).toEqual(['', false, false, false]);
    expect(notices).toEqual([]);
  });

  it('login_serverModeMatch_opensRememberedMatchScreenAndDoesNotSave', async () => {
    const { ctx, services, hashes, gateway } = await loginKit('match');
    services.screenMemory.save(LOGIN_TEAM, 'match', 'edit');
    await login(ctx);
    await settle();
    expect(services.mode.current()).toBe('match');
    expect(hashes).toEqual(['#/edit']);
    expect(gateway.modeCalls).toEqual([]);
  });

  it('login_serverModeMatchWithoutMemory_opensProgress', async () => {
    const { ctx, hashes, gateway } = await loginKit('match');
    await login(ctx);
    expect(hashes).toEqual(['#/progress']);
    expect(gateway.modeCalls).toEqual([]);
  });

  it('login_serverModePractice_opensPracticeAndDoesNotSave', async () => {
    const { ctx, services, hashes, gateway } = await loginKit('practice');
    await login(ctx);
    await settle();
    expect(services.mode.current()).toBe('practice');
    expect(hashes).toEqual(['#/practice']);
    expect(gateway.modeCalls).toEqual([]);
  });

  it('login_firstLoginWhenSaveFails_stillOpensPracticeAndNotifiesUnsynced_AC076', async () => {
    const { ctx, services, hashes, notices, gateway } = await loginKit('unselected');
    gateway.saveResult = LOGIN_COMMUNICATION;
    await login(ctx);
    await settle();
    expect(services.mode.current()).toBe('practice');
    expect(services.mode.hasUnsynced()).toBe(true);
    expect(hashes).toEqual(['#/practice']);
    expect(notices).toEqual([{ text: '通信できないため、参加者の画面への切り替えは通信が戻ってから反映されます', kind: 'info' }]);
  });

  it('login_rejected_selectsNothingAndDoesNotNavigate', async () => {
    const { ctx, ui, services, hashes, gateway } = await loginKit('unselected');
    gateway.loginRejected = true;
    await login(ctx);
    expect(ui.loginRejected).toBe(true);
    expect(services.mode.current()).toBe('unselected');
    expect(hashes).toEqual([]);
    expect(gateway.modeCalls).toEqual([]);
  });

  it('handlerActions_noLongerExportsSelectMode', () => {
    expect('selectMode' in handlerActions).toBe(false);
  });
});

describe('performLogout（モードの初期化。AC-013）', () => {
  it('logout_afterLogin_resetsModeDropsUnsyncedAndKeepsBottomScreenMemory', async () => {
    const { ctx, ui, services, hashes, gateway } = await loginKit('unselected');
    gateway.saveResult = LOGIN_COMMUNICATION;
    await login(ctx);
    services.screenMemory.save(LOGIN_TEAM, 'practice', 'roster');
    expect(services.mode.hasUnsynced()).toBe(true);
    logout(ctx);
    expect(services.mode.current()).toBe('unselected');
    expect(services.mode.hasUnsynced()).toBe(false);
    expect(services.mode.teamName()).toBe('');
    expect(services.screenMemory.load(LOGIN_TEAM, 'practice')).toBe('roster');
    expect(hashes[hashes.length - 1]).toBe('#/progress');
    expect(ui).not.toHaveProperty('modeSaving');
    expect(ui).not.toHaveProperty('modeError');
    expect(ui.practice).not.toHaveProperty('clearConfirmOpen');
  });
});

describe('logout', () => {
  it('logout_clearsTokenStoreStateAndUiAndNavigatesToProgress', () => {
    const { ctx, ui, services, hashes, kit } = createHandlerKit('test/actions');
    expect(window.localStorage.getItem(ADMIN_SESSION_STORAGE_KEY)).not.toBeNull();
    services.undo.register(new RestoreRoundOperation(kit.executor, kit.gateway, EVENT_ID, CurrentRound.NOT_STARTED), ctx.now());
    ui.pinInput = 'leftover';
    ui.showPin = true;
    ui.importState = 'done';
    ui.notice = { text: 'x', kind: 'ok' };
    ui.dialog = { kind: 'DLG-8' };
    logout(ctx);
    expect(services.session.model().state).toBe('LoggedOut');
    expect(window.localStorage.getItem(ADMIN_SESSION_STORAGE_KEY)).toBeNull();
    expect(services.undo.pending(ctx.now())).toBeNull();
    expect([ui.pinInput, ui.showPin, ui.importState, ui.notice, ui.dialog, ui.settings, ui.reviewing, ui.importPreview]).toEqual(['', false, 'idle', null, null, null, null, null]);
    expect(hashes).toEqual(['#/progress']);
  });

  it('logout_keepsPracticeRecordOnTheDevice', async () => {
    const { ctx, practiceKit } = createHandlerKit('test/actions');
    const added = PracticeRecord.empty().addMember('端末の人', 'UNSET', MemberId.of('00000000-0000-4000-9000-000000000001'));
    if (!added.ok) {
      throw new Error('setup');
    }
    practiceKit.server.state = { record: added.value, standings: [] };
    await practiceKit.practice.workspace.start();
    logout(ctx);
    expect(practiceKit.practice.workspace.model().record.roster.members[0]?.name.value).toBe('端末の人');
  });

  it('logout_withUnsentPracticeChanges_asksFirstAndStaysLoggedIn', () => {
    const { ctx, ui, services, practiceKit, hashes } = createHandlerKit('test/actions');
    practiceKit.pending.push({ id: 'p1', rpc: 'setResult', args: {}, targetKey: 'result:x', queuedAt: '' }, { id: 'p2', rpc: 'setResult', args: {}, targetKey: 'result:y', queuedAt: '' });
    logout(ctx);
    expect(ui.dialog).toEqual({ kind: 'DLG-10', pendingCount: 2 });
    expect(ui.dialogContext).toEqual({ kind: 'logout-pending' });
    expect(services.session.model().state).toBe('LoggedIn');
    expect(hashes).toEqual([]);
    const text = renderDialog(ui.dialog as Parameters<typeof renderDialog>[0]).textContent ?? '';
    expect(text).toContain('未送信の変更が 2 件あります。ログアウトしても端末に残り、同じチームで再ログインすると送られます');
  });

  it('logout_confirmDialogOnUnsentChanges_logsOutAndKeepsTheQueue', async () => {
    const { ctx, ui, services, practiceKit } = createHandlerKit('test/actions');
    practiceKit.pending.push({ id: 'p1', rpc: 'setResult', args: {}, targetKey: 'result:x', queuedAt: '' });
    logout(ctx);
    // handler-dispatch は D-033 で switch-tab へ更新される。それまで読み込みに失敗しても他の試験を巻き込まないよう、この試験の中で読み込む。
    const { confirmDialog } = await import('@/presentation/admin/handler-dispatch');
    await confirmDialog(ctx);
    expect(services.session.model().state).toBe('LoggedOut');
    expect(ui.dialog).toBeNull();
    expect(practiceKit.practice.sync.pendingChanges()).toHaveLength(1);
  });

  it('logout_cancelDialogOnUnsentChanges_staysLoggedIn', () => {
    const { ctx, ui, services, practiceKit } = createHandlerKit('test/actions');
    practiceKit.pending.push({ id: 'p1', rpc: 'setResult', args: {}, targetKey: 'result:x', queuedAt: '' });
    logout(ctx);
    closeDialog(ctx);
    expect(ui.dialog).toBeNull();
    expect(services.session.model().state).toBe('LoggedIn');
  });

  it('logout_leavesPracticeUiAsItWas', () => {
    const { ctx, ui } = createHandlerKit('test/actions');
    ui.practice.view = 'roster';
    logout(ctx);
    expect(ui.practice.view).toBe('roster');
  });
});

describe('stepRound', () => {
  it('stepRound_withoutSnapshot_notifiesAndSendsNothing', async () => {
    const { ctx, notices, renders } = createHandlerKit('test/actions');
    await stepRound(ctx, 'next');
    expect(notices[0]?.kind).toBe('error');
    expect(renders.count).toBe(0);
  });

  it.each(['next', 'previous'] as const)('stepRound_%s_whenServerUnreachable_showsCommunicationErrorAndReleasesBusy', async (direction) => {
    const { ctx, ui, notices, renders } = createHandlerKit('test/actions', { snapshot: buildSnapshot({ currentRound: 2 }) });
    await stepRound(ctx, direction);
    expect(notices).toEqual([{ text: COMMUNICATION_TEXT, kind: 'error' }]);
    expect(renders.busyAtRender[0]).toBe(true);
    expect(ui.busy).toBe(false);
    expect(ui.editStatusText).toBe('');
  });

  it('stepRound_nextAtLastRound_isRejectedAsConflictWithoutSendingRequest', async () => {
    const { ctx, notices } = createHandlerKit('test/actions', { snapshot: buildSnapshot({ currentRound: 3 }) });
    await stepRound(ctx, 'next');
    expect(notices[0]?.text).toBe('他の運営者の変更により操作できませんでした。最新の内容を表示しています');
  });

  it('stepRound_previousAtNotStarted_isRejectedAsConflict', async () => {
    const { ctx, notices } = createHandlerKit('test/actions', { snapshot: buildSnapshot({ currentRound: 0 }) });
    await stepRound(ctx, 'previous');
    expect(notices[0]?.text).toContain('他の運営者の変更');
  });
});

describe('askJumpRound・jumpRound', () => {
  it('askJumpRound_differentRound_opensDlg2WithJumpContext', () => {
    const { ctx, ui } = createHandlerKit('test/actions', { snapshot: buildSnapshot({ currentRound: 1 }) });
    const chip = button({ action: 'jump-round', round: '3' });
    askJumpRound(ctx, chip);
    expect(ui.dialog).toEqual({ kind: 'DLG-2', target: 3, busy: false });
    expect(ui.dialogContext).toEqual({ kind: 'jump', target: 3 });
    expect(ui.returnFocusKey).toBe('[data-action="jump-round"][data-round="3"]');
  });

  it('askJumpRound_notStartedTarget_isAllowed', () => {
    const { ctx, ui } = createHandlerKit('test/actions', { snapshot: buildSnapshot({ currentRound: 2 }) });
    askJumpRound(ctx, button({ action: 'jump-round', round: '0' }));
    expect(ui.dialog).toMatchObject({ kind: 'DLG-2', target: 0 });
  });

  it('askJumpRound_sameAsCurrent_doesNothing', () => {
    const { ctx, ui, renders } = createHandlerKit('test/actions', { snapshot: buildSnapshot({ currentRound: 2 }) });
    askJumpRound(ctx, button({ action: 'jump-round', round: '2' }));
    expect(ui.dialog).toBeNull();
    expect(renders.count).toBe(0);
  });

  it.each(['', 'x', '-1', '1.5'])('askJumpRound_invalidRoundAttribute_%j_doesNothing', (round) => {
    const { ctx, ui } = createHandlerKit('test/actions', { snapshot: buildSnapshot({ currentRound: 2 }) });
    askJumpRound(ctx, button({ action: 'jump-round', round }));
    expect(ui.dialog).toBeNull();
  });

  it('askJumpRound_withoutSnapshot_doesNothingButNotifies', () => {
    const { ctx, ui, notices } = createHandlerKit('test/actions');
    askJumpRound(ctx, button({ action: 'jump-round', round: '1' }));
    expect(ui.dialog).toBeNull();
    expect(notices).toHaveLength(1);
  });

  it('jumpRound_confirmed_closesDialogThenReportsCommunicationErrorWhenUnreachable', async () => {
    const { ctx, ui, notices } = createHandlerKit('test/actions', { snapshot: buildSnapshot({ currentRound: 1 }) });
    openDialog(ctx, { kind: 'DLG-2', target: 3, busy: false }, { kind: 'jump', target: 3 }, '');
    await jumpRound(ctx);
    expect(ui.dialog).toBeNull();
    expect(notices).toEqual([{ text: COMMUNICATION_TEXT, kind: 'error' }]);
  });

  it('jumpRound_withoutJumpContext_doesNothing', async () => {
    const { ctx, notices } = createHandlerKit('test/actions', { snapshot: buildSnapshot({ currentRound: 1 }) });
    await jumpRound(ctx);
    expect(notices).toEqual([]);
  });

  it('jumpRound_targetBeyondRoundCount_isRejectedAsConflict', async () => {
    const { ctx, notices } = createHandlerKit('test/actions', { snapshot: buildSnapshot({ currentRound: 1 }) });
    openDialog(ctx, { kind: 'DLG-2', target: 9, busy: false }, { kind: 'jump', target: 9 }, '');
    await jumpRound(ctx);
    expect(notices[0]?.text).toContain('他の運営者の変更');
  });
});

describe('selectEditRound', () => {
  it('selectEditRound_validRound_setsEditRoundAndRerenders', () => {
    const { ctx, ui, renders } = createHandlerKit('test/actions');
    selectEditRound(ctx, button({ round: '3' }));
    expect(ui.editRound).toBe(3);
    expect(renders.count).toBe(1);
  });

  it.each(['', '0', '31', 'a', '-2'])('selectEditRound_invalid_%j_isIgnored', (round) => {
    const { ctx, ui, renders } = createHandlerKit('test/actions');
    selectEditRound(ctx, button({ round }));
    expect(ui.editRound).toBeNull();
    expect(renders.count).toBe(0);
  });
});

describe('openSlotDialog', () => {
  it('openSlotDialog_namedSlot_opensDlg4WithNameAndLabel', () => {
    const { ctx, ui } = createHandlerKit('test/actions', { snapshot: buildSnapshot({ currentRound: 2 }) });
    openSlotDialog(ctx, slotButton('2', 'A', '0'));
    expect(ui.dialog).toEqual({ kind: 'DLG-4', slotLabel: 'R2 コートA ペア1', currentName: '山田', busy: false });
    expect(ui.dialogContext?.kind).toBe('slot');
    expect(ui.returnFocusKey).toBe('[data-action="slot-menu"][data-round="2"][data-court="A"][data-position="0"]');
  });

  it('openSlotDialog_openSlot_opensDlg6WithRestPlayersAsCandidates', () => {
    const { ctx, ui } = createHandlerKit('test/actions', { snapshot: buildSnapshot({ currentRound: 2 }) });
    openSlotDialog(ctx, button({ action: 'assign-slot', round: '2', court: 'B', position: '3' }));
    expect(ui.dialog).toEqual({ kind: 'DLG-6', slotLabel: 'R2 コートB ペア2', candidates: ['中村', '小林'], selected: null, busy: false });
  });

  it('openSlotDialog_openSlotWithAbsentRestPlayer_excludesAbsentFromCandidates', () => {
    const { ctx, ui } = createHandlerKit('test/actions', { snapshot: snapshotWithAbsent(['中村', 2]) });
    openSlotDialog(ctx, button({ action: 'assign-slot', round: '2', court: 'B', position: '3' }));
    expect(ui.dialog).toMatchObject({ kind: 'DLG-6', candidates: ['小林'] });
  });

  it('openSlotDialog_invalidAttributes_doesNothing', () => {
    const { ctx, ui } = createHandlerKit('test/actions', { snapshot: buildSnapshot({ currentRound: 2 }) });
    openSlotDialog(ctx, slotButton('2', 'Z', '0'));
    expect(ui.dialog).toBeNull();
  });

  it('openSlotDialog_slotMissingFromTable_reportsConflictAndOpensNoDialog', () => {
    const { ctx, ui, notices } = createHandlerKit('test/actions', { snapshot: buildSnapshot({ currentRound: 1, specs: [[1, 'A', ['山田', '佐藤'], ['鈴木', '高橋']]] }) });
    expect(() => openSlotDialog(ctx, slotButton('1', 'B', '0'))).not.toThrow();
    expect(ui.dialog).toBeNull();
    expect(notices).toEqual([{ text: '他の運営者の変更により操作できませんでした。最新の内容を表示しています', kind: 'error' }]);
  });

  it('openSlotDialog_withoutMatchTable_doesNothing', () => {
    const { ctx, ui } = createHandlerKit('test/actions', { snapshot: buildSnapshot({ specs: null }) });
    openSlotDialog(ctx, slotButton('1', 'A', '0'));
    expect(ui.dialog).toBeNull();
  });
});

describe('名前変更（DLG-4 → DLG-5）', () => {
  function openNamed(): ReturnType<typeof createHandlerKit> {
    const kit = createHandlerKit('test/actions', { snapshot: buildSnapshot({ currentRound: 2 }) });
    openSlotDialog(kit.ctx, slotButton('2', 'A', '0'));
    return kit;
  }

  it('openRenameDialog_fromMenu_opensDlg5WithCurrentNameAndRosterCandidates', () => {
    const { ctx, ui } = openNamed();
    openRenameDialog(ctx);
    expect(ui.dialog).toMatchObject({ kind: 'DLG-5', currentName: '山田', draft: '山田', warning: null, error: null });
    expect(ui.dialog?.kind === 'DLG-5' ? ui.dialog.rosterNames : []).toHaveLength(9);
  });

  it('openRenameDialog_withAbsentMember_excludesThemFromCandidatesOfThatRound', () => {
    const kit = createHandlerKit('test/actions', { snapshot: snapshotWithAbsent(['田中', 2]) });
    openSlotDialog(kit.ctx, slotButton('2', 'A', '0'));
    openRenameDialog(kit.ctx);
    const names = kit.ui.dialog?.kind === 'DLG-5' ? kit.ui.dialog.rosterNames : [];
    expect(names).toHaveLength(8);
    expect(names).not.toContain('田中');
  });

  it('openRenameDialog_absentFromLaterRound_stillListsThemForEarlierRound', () => {
    const kit = createHandlerKit('test/actions', { snapshot: snapshotWithAbsent(['田中', 3]) });
    openSlotDialog(kit.ctx, slotButton('2', 'A', '0'));
    openRenameDialog(kit.ctx);
    expect(kit.ui.dialog?.kind === 'DLG-5' ? kit.ui.dialog.rosterNames : []).toContain('田中');
  });

  it('openRenameDialog_withoutMenuDialog_doesNothing', () => {
    const { ctx, ui } = createHandlerKit('test/actions', { snapshot: buildSnapshot() });
    openRenameDialog(ctx);
    expect(ui.dialog).toBeNull();
  });

  it('rosterWarningOf_nameNotInRoster_warns', () => {
    expect(rosterWarningOf(openNamed().ctx, '加藤')).toBe(NOT_IN_ROSTER_TEXT);
  });

  it.each(['山田', ' 山田 ', '山田\u3000'])('rosterWarningOf_rosterName_%j_isEmpty', (draft) => {
    expect(rosterWarningOf(openNamed().ctx, draft)).toBe('');
  });

  it('rosterWarningOf_nameAbsentAtThatRound_warnsAbsent', () => {
    const kit = createHandlerKit('test/actions', { snapshot: snapshotWithAbsent(['田中', 2]) });
    openSlotDialog(kit.ctx, slotButton('2', 'A', '0'));
    expect(rosterWarningOf(kit.ctx, '田中')).toBe(ABSENT_TEXT);
    expect(rosterWarningOf(kit.ctx, '山田')).toBe('');
  });

  it('rosterWarningOf_nameAbsentFromLaterRound_isEmptyAtEarlierRound', () => {
    const kit = createHandlerKit('test/actions', { snapshot: snapshotWithAbsent(['田中', 3]) });
    openSlotDialog(kit.ctx, slotButton('2', 'A', '0'));
    expect(rosterWarningOf(kit.ctx, '田中')).toBe('');
  });

  it('rosterWarningOf_withoutSlotContext_doesNotWarnAbsent', () => {
    const { ctx } = createHandlerKit('test/actions', { snapshot: snapshotWithAbsent(['田中', 1]) });
    expect(rosterWarningOf(ctx, '田中')).toBe('');
  });

  it.each(['', 'OPEN', '名前は二十文字を超えてはいけないので長い長い長い長い長い名前'])('rosterWarningOf_invalidName_%j_isEmptyBecauseValidationReportsIt', (draft) => {
    expect(rosterWarningOf(openNamed().ctx, draft)).toBe('');
  });

  it('rosterWarningOf_standardRosterWithoutSlotContext_warnsNotInRosterWithNewText', () => {
    const { ctx } = createHandlerKit('test/actions', { snapshot: buildSnapshot({ currentRound: 1, roster: undefined }) });
    expect(rosterWarningOf(ctx, '誰か')).toBe(NOT_IN_ROSTER_TEXT);
  });

  it('rosterWarningOf_emptyRoster_doesNotWarn', () => {
    const { ctx } = createHandlerKit('test/actions', { snapshot: buildSnapshot({ roster: Roster.EMPTY }) });
    expect(rosterWarningOf(ctx, '誰か')).toBe('');
  });

  it('changeDialogText_inRenameDialog_updatesDraftAndWarningInPlaceWithoutRerender', () => {
    const { ctx, ui, renders } = openNamed();
    openRenameDialog(ctx);
    showDialogOnScreen(ui);
    const before = renders.count;
    changeDialogText(ctx, '加藤');
    expect(ui.dialog).toMatchObject({ draft: '加藤', warning: NOT_IN_ROSTER_TEXT, error: null });
    expect(document.getElementById('dialog-warning')?.textContent).toBe(NOT_IN_ROSTER_TEXT);
    changeDialogText(ctx, '佐藤');
    expect(document.getElementById('dialog-warning')?.textContent).toBe('');
    expect(renders.count).toBe(before);
  });

  it('changeDialogText_absentName_showsAbsentWarningInPlace', () => {
    const kit = createHandlerKit('test/actions', { snapshot: snapshotWithAbsent(['田中', 2]) });
    openSlotDialog(kit.ctx, slotButton('2', 'A', '0'));
    openRenameDialog(kit.ctx);
    showDialogOnScreen(kit.ui);
    changeDialogText(kit.ctx, '田中');
    expect(kit.ui.dialog).toMatchObject({ draft: '田中', warning: ABSENT_TEXT });
    expect(document.getElementById('dialog-warning')?.textContent).toBe(ABSENT_TEXT);
  });

  it('changeDialogText_clearsShownError', () => {
    const { ctx, ui } = openNamed();
    openRenameDialog(ctx);
    ui.dialog = { ...(ui.dialog as Extract<NonNullable<typeof ui.dialog>, { kind: 'DLG-5' }>), error: '入力してください' };
    showDialogOnScreen(ui);
    changeDialogText(ctx, 'あ');
    expect(document.getElementById('dialog-error')?.textContent).toBe('');
    expect(ui.dialog).toMatchObject({ error: null });
  });

  it('changeDialogText_inNonInputDialog_isIgnored', () => {
    const { ctx, ui } = createHandlerKit('test/actions');
    ui.dialog = { kind: 'DLG-8' };
    changeDialogText(ctx, 'x');
    expect(ui.dialog).toEqual({ kind: 'DLG-8' });
  });

  it('pickCandidate_setsInputValueAndDraft', () => {
    const { ctx, ui } = openNamed();
    openRenameDialog(ctx);
    showDialogOnScreen(ui);
    pickCandidate(ctx, '佐藤');
    expect((document.getElementById('dialog-input') as HTMLInputElement).value).toBe('佐藤');
    expect(ui.dialog).toMatchObject({ draft: '佐藤' });
  });

  it.each([
    ['', '入力してください'],
    ['   ', '入力してください'],
    ['OPEN', 'OPEN は名前に使えません'],
    ['山・田', '使用できない文字が含まれています'],
    ['あ'.repeat(21), '20文字以内で入力してください'],
  ])('renameSlot_invalidName_%j_staysOpenWithError_%s_andSendsNothing', async (draft, message) => {
    const { ctx, ui, notices } = openNamed();
    openRenameDialog(ctx);
    changeDialogText(ctx, draft);
    await renameSlot(ctx);
    expect(ui.dialog).toMatchObject({ kind: 'DLG-5', error: message });
    expect(notices).toEqual([]);
    expect(ui.busy).toBe(false);
  });

  it('renameSlot_nameUsedInOtherSlots_opensScopeDialogThroughReexportedImport', async () => {
    const { ctx, ui, notices } = openNamed();
    openRenameDialog(ctx);
    changeDialogText(ctx, '加藤');
    await renameSlot(ctx);
    expect(ui.dialog).toMatchObject({ kind: 'DLG-9', originalName: '山田', newName: '加藤', fromRoundCount: 2, allCount: 3 });
    expect(notices).toEqual([]);
  });

  it('renameSlot_validNameWhenServerUnreachable_staysOpenWithRetryMessage', async () => {
    const kit = createHandlerKit('test/actions', { snapshot: buildSnapshot({ specs: [[1, 'A', ['山田', '佐藤'], ['鈴木', '高橋']]] }) });
    openSlotDialog(kit.ctx, slotButton('1', 'A', '0'));
    const { ctx, ui } = kit;
    openRenameDialog(ctx);
    changeDialogText(ctx, '加藤');
    await renameSlot(ctx);
    expect(ui.dialog).toMatchObject({ kind: 'DLG-5', draft: '加藤', error: COMMUNICATION_TEXT });
    expect(ui.busyRef).toBeNull();
  });

  it('renameSlot_withoutDlg5_doesNothing', async () => {
    const { ctx, notices } = openNamed();
    await renameSlot(ctx);
    expect(notices).toEqual([]);
  });
});

describe('openSlot（消してOPENにする）', () => {
  it('openSlot_serverUnreachable_closesDialogAndNotifiesCommunicationError', async () => {
    const { ctx, ui, notices } = createHandlerKit('test/actions', { snapshot: buildSnapshot({ currentRound: 2 }) });
    openSlotDialog(ctx, slotButton('2', 'A', '0'));
    await openSlot(ctx);
    expect(ui.dialog).toBeNull();
    expect(notices).toEqual([{ text: COMMUNICATION_TEXT, kind: 'error' }]);
    expect(ui.busyRef).toBeNull();
  });

  it('openSlot_serverUnreachable_doesNotAnnounceOpenedCountOrRaiseUndoSkippedFlag', async () => {
    const { ctx, ui, notices } = createHandlerKit('test/actions', { snapshot: buildSnapshot({ currentRound: 2 }) });
    openSlotDialog(ctx, slotButton('2', 'A', '0'));
    await openSlot(ctx);
    expect(notices.some((notice) => notice?.kind === 'ok')).toBe(false);
    expect(ui.undoSkipped).toBe(false);
  });

  it('openSlot_alreadyOpenSlotInSnapshot_sendsNothing', async () => {
    const { ctx, ui, notices } = createHandlerKit('test/actions', { snapshot: buildSnapshot({ currentRound: 2 }) });
    ui.dialogContext = { kind: 'slot', ref: ref(2, 'B', 3) };
    await openSlot(ctx);
    expect(notices).toEqual([]);
  });

  it('openSlot_withoutSlotContext_doesNothing', async () => {
    const { ctx, renders } = createHandlerKit('test/actions', { snapshot: buildSnapshot() });
    await openSlot(ctx);
    expect(renders.count).toBe(0);
  });
});

describe('休憩者の割当（DLG-6）', () => {
  function openAssign(): ReturnType<typeof createHandlerKit> {
    const kit = createHandlerKit('test/actions', { snapshot: buildSnapshot({ currentRound: 2 }) });
    openSlotDialog(kit.ctx, button({ action: 'assign-slot', round: '2', court: 'B', position: '3' }));
    return kit;
  }

  it('selectRestPlayer_candidate_marksSelected', () => {
    const { ctx, ui } = openAssign();
    selectRestPlayer(ctx, '小林');
    expect(ui.dialog).toMatchObject({ kind: 'DLG-6', selected: '小林' });
  });

  it('selectRestPlayer_nameNotInCandidates_isIgnored', () => {
    const { ctx, ui } = openAssign();
    selectRestPlayer(ctx, '山田');
    expect(ui.dialog).toMatchObject({ selected: null });
  });

  it('assignRestPlayer_withoutSelection_doesNothing', async () => {
    const { ctx, ui, notices } = openAssign();
    await assignRestPlayer(ctx);
    expect(ui.dialog).not.toBeNull();
    expect(notices).toEqual([]);
  });

  it('assignRestPlayer_selectedWhenServerUnreachable_closesDialogAndNotifies', async () => {
    const { ctx, ui, notices } = openAssign();
    selectRestPlayer(ctx, '中村');
    await assignRestPlayer(ctx);
    expect(ui.dialog).toBeNull();
    expect(notices).toEqual([{ text: COMMUNICATION_TEXT, kind: 'error' }]);
  });

  it('assignRestPlayer_slotNoLongerOpen_isReportedAsConflictWithoutRequest', async () => {
    const { ctx, ui, notices } = openAssign();
    selectRestPlayer(ctx, '中村');
    ui.dialogContext = { kind: 'slot', ref: ref(2, 'A', 0) };
    await assignRestPlayer(ctx);
    expect(notices[0]?.text).toBe('他の運営者の変更により操作できませんでした。最新の内容を表示しています');
  });
});

describe('新規イベント作成（DLG-7）', () => {
  it('openCreateEventDialog_issuesIdOnceAndKeepsItInContext', () => {
    const { ctx, ui } = createHandlerKit('test/actions');
    openCreateEventDialog(ctx, button({ action: 'new-event' }));
    expect(ui.dialog).toEqual({ kind: 'DLG-7', draft: '', error: null, busy: false });
    expect(ui.dialogContext).toEqual({ kind: 'create-event', eventId: '00000000-0000-4000-8000-000000000001' });
    expect(ui.returnFocusKey).toBe('[data-action="new-event"]');
  });

  it('openCreateEventDialog_openedAgain_issuesNewId', () => {
    const { ctx, ui } = createHandlerKit('test/actions');
    openCreateEventDialog(ctx, button({ action: 'new-event' }));
    openCreateEventDialog(ctx, button({ action: 'new-event' }));
    expect(ui.dialogContext).toEqual({ kind: 'create-event', eventId: '00000000-0000-4000-8000-000000000002' });
  });

  it('createEvent_emptyName_showsRequiredErrorAndStaysOpen', async () => {
    const { ctx, ui, hashes } = createHandlerKit('test/actions');
    openCreateEventDialog(ctx, button({ action: 'new-event' }));
    await createEvent(ctx);
    expect(ui.dialog).toMatchObject({ kind: 'DLG-7', error: '入力してください' });
    expect(hashes).toEqual([]);
  });

  it('createEvent_tooLongName_showsLimitMessage', async () => {
    const { ctx, ui } = createHandlerKit('test/actions');
    openCreateEventDialog(ctx, button({ action: 'new-event' }));
    changeDialogText(ctx, 'あ'.repeat(41));
    await createEvent(ctx);
    expect(ui.dialog).toMatchObject({ error: '40文字以内で入力してください' });
  });

  it('createEvent_validNameWhenServerUnreachable_staysOpenForRetryWithSameId', async () => {
    const { ctx, ui, hashes } = createHandlerKit('test/actions');
    openCreateEventDialog(ctx, button({ action: 'new-event' }));
    changeDialogText(ctx, '2027春 交流戦');
    await createEvent(ctx);
    expect(ui.dialog).toMatchObject({ kind: 'DLG-7', draft: '2027春 交流戦', error: COMMUNICATION_TEXT });
    expect(ui.dialogContext).toEqual({ kind: 'create-event', eventId: '00000000-0000-4000-8000-000000000001' });
    expect(hashes).toEqual([]);
  });

  it('createEvent_withoutDlg7_doesNothing', async () => {
    const { ctx, notices } = createHandlerKit('test/actions');
    await createEvent(ctx);
    expect(notices).toEqual([]);
  });
});

/** `createEvent`・`setCurrentEvent` だけを制御できる、本物のゲートウェイ実装。`gate` を渡すと、その解決まで作成の応答を待たせる。 */
class CreateFlowGateway extends SupabaseAdminCommandGateway {
  readonly calls: string[] = [];
  gate: Promise<void> | null = null;
  setCurrentResults: GatewayResult<void>[] = [];

  override async createEvent(_token: AdminToken, eventId: EventId): Promise<GatewayResult<void>> {
    this.calls.push(`create:${eventId.value}`);
    if (this.gate !== null) {
      await this.gate;
    }
    return { ok: true, value: undefined };
  }

  override async setCurrentEvent(_token: AdminToken, eventId: EventId): Promise<GatewayResult<void>> {
    this.calls.push(`setCurrent:${eventId.value}`);
    return this.setCurrentResults.shift() ?? { ok: true, value: undefined };
  }
}

/** 作成→現在化の応答を制御できる実ゲートウェイの `EventAdminService` を差し込んだ操作部品を作り、DLG-7 を名前入力済みで開く。 */
function createFlowKit(name = '2027春 交流戦'): ReturnType<typeof createHandlerKit> & { readonly gateway: CreateFlowGateway; readonly dialogEventId: string } {
  const base = createHandlerKit('test/actions-create');
  const gateway = new CreateFlowGateway(
    base.kit.client,
    new AdminRpcPayloadSerializer(),
    new AdminRpcResultMapper(),
    new SupabaseErrorTranslator(),
    base.kit.logger,
    { requestTimeoutMs: UNREACHABLE_TIMEOUT_MS },
  );
  const services = { ...base.services, eventAdmin: new EventAdminService(base.kit.repository, gateway, base.kit.executor, base.kit.logger) };
  const ctx = { ...base.ctx, services };
  openCreateEventDialog(ctx, button({ action: 'new-event' }));
  changeDialogText(ctx, name);
  const dialogEventId = base.ui.dialogContext?.kind === 'create-event' ? base.ui.dialogContext.eventId : '';
  return { ...base, services, ctx, gateway, dialogEventId };
}

describe('新規イベント作成（DLG-7）: 作成→現在化（NoEvent からの作成）', () => {
  it('createEvent_success_createsThenSetsCurrentThenClosesDialogAndMovesToSettings', async () => {
    const { ctx, ui, hashes, gateway, dialogEventId } = createFlowKit();
    await createEvent(ctx);
    expect(gateway.calls).toEqual([`create:${dialogEventId}`, `setCurrent:${dialogEventId}`]);
    expect(ui.dialog).toBeNull();
    expect(ui.dialogContext).toBeNull();
    expect(hashes).toEqual(['#/settings']);
  }, 30_000);

  it('createEvent_invalidName_doesNotCallAnyRpcAndKeepsDialogOpenWithoutBusy', async () => {
    const { ctx, ui, gateway } = createFlowKit('   ');
    await createEvent(ctx);
    expect(gateway.calls).toEqual([]);
    expect(ui.dialog).toMatchObject({ kind: 'DLG-7', busy: false, error: '入力してください' });
  });

  it('createEvent_setCurrentFails_keepsDialogOpenWithErrorAndNotBusyThenRetryWithSameIdSucceeds', async () => {
    const { ctx, ui, hashes, gateway, dialogEventId } = createFlowKit();
    gateway.setCurrentResults = [{ ok: false, code: 'COMMUNICATION' }];
    await createEvent(ctx);
    expect(ui.dialog).toMatchObject({ kind: 'DLG-7', busy: false, error: COMMUNICATION_TEXT });
    expect(ui.dialogContext).toEqual({ kind: 'create-event', eventId: dialogEventId });
    expect(hashes).toEqual([]);
    await createEvent(ctx);
    expect(gateway.calls).toEqual([`create:${dialogEventId}`, `setCurrent:${dialogEventId}`, `create:${dialogEventId}`, `setCurrent:${dialogEventId}`]);
    expect(ui.dialog).toBeNull();
    expect(hashes).toEqual(['#/settings']);
  }, 30_000);

  it('createEvent_setCurrentConflict_closesDialogWithoutMovingToSettings', async () => {
    const { ctx, ui, hashes, gateway } = createFlowKit();
    gateway.setCurrentResults = [{ ok: false, code: 'NOT_FOUND' }];
    await createEvent(ctx);
    expect(ui.dialog).toBeNull();
    expect(hashes).toEqual([]);
  }, 30_000);

  it('createEvent_whileProcessing_marksDialogBusyAndCallsEachRpcOnce', async () => {
    const { ctx, ui, gateway } = createFlowKit();
    let release: () => void = () => undefined;
    gateway.gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const pending = createEvent(ctx);
    await settle();
    expect(ui.dialog).toMatchObject({ kind: 'DLG-7', busy: true });
    expect(ui.busy).toBe(true);
    release();
    await pending;
    expect(gateway.calls.filter((call) => call.startsWith('create:'))).toHaveLength(1);
    expect(gateway.calls.filter((call) => call.startsWith('setCurrent:'))).toHaveLength(1);
  }, 30_000);

  it('createEvent_cancelledWhileProcessing_doesNotMoveToSettingsOrTouchDialog', async () => {
    const { ctx, ui, hashes, gateway } = createFlowKit();
    let release: () => void = () => undefined;
    gateway.gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const pending = createEvent(ctx);
    await settle();
    closeDialog(ctx);
    release();
    await pending;
    expect(hashes).toEqual([]);
    expect(ui.dialog).toBeNull();
    expect(ui.dialogContext).toBeNull();
  }, 30_000);
});

describe('現在イベントの切替（DLG-3）・過去イベントの閲覧', () => {
  const eventButton = (): HTMLElement => button({ action: 'make-current', eventId: EVENT_ID.value, eventName: '2026秋 交流戦' });

  it('askMakeCurrent_withIdAndName_opensDlg3', () => {
    const { ctx, ui } = createHandlerKit('test/actions');
    askMakeCurrent(ctx, eventButton());
    expect(ui.dialog).toEqual({ kind: 'DLG-3', eventName: '2026秋 交流戦', busy: false });
    expect(ui.dialogContext).toEqual({ kind: 'make-current', eventId: EVENT_ID.value, eventName: '2026秋 交流戦' });
  });

  it.each([{ action: 'make-current', eventName: 'x' }, { action: 'make-current', eventId: 'x' }, { action: 'make-current' }])('askMakeCurrent_missingAttributes_%#_doesNothing', (dataset) => {
    const { ctx, ui } = createHandlerKit('test/actions');
    askMakeCurrent(ctx, button(dataset));
    expect(ui.dialog).toBeNull();
  });

  it('makeCurrent_serverUnreachable_closesDialogNotifiesAndKeepsSettingsDraft', async () => {
    const { ctx, ui, notices } = createHandlerKit('test/actions');
    askMakeCurrent(ctx, eventButton());
    await makeCurrent(ctx);
    expect(ui.dialog).toBeNull();
    expect(notices).toEqual([{ text: COMMUNICATION_TEXT, kind: 'error' }]);
    expect(notices.some((notice) => notice?.kind === 'ok')).toBe(false);
  });

  it('makeCurrent_withoutContext_doesNothing', async () => {
    const { ctx, notices } = createHandlerKit('test/actions');
    await makeCurrent(ctx);
    expect(notices).toEqual([]);
  });

  it('reviewEvent_serverUnreachable_notifiesAndShowsNothing', async () => {
    const { ctx, ui, notices } = createHandlerKit('test/actions');
    await reviewEvent(ctx, button({ action: 'review-event', eventId: EVENT_ID.value }));
    expect(ui.reviewing).toBeNull();
    expect(notices).toHaveLength(1);
    expect(notices[0]?.kind).toBe('error');
  });

  it('reviewEvent_tamperedEventId_reportsUnexpectedErrorWithoutThrowing', async () => {
    const { ctx, notices } = createHandlerKit('test/actions');
    await expect(reviewEvent(ctx, button({ action: 'review-event', eventId: 'not-a-uuid' }))).resolves.toBeUndefined();
    expect(notices[0]?.kind).toBe('error');
  });
});

describe('undoLast', () => {
  it('undoLast_nothingPending_doesNothingVisible', async () => {
    const { ctx, notices, renders } = createHandlerKit('test/actions');
    await undoLast(ctx);
    expect(notices).toEqual([]);
    expect(renders.count).toBe(1);
  });

  it('undoLast_staleUndoSkippedFlag_isResetBeforeUndoAndNeverShownWithoutSkippedSlots', async () => {
    const { ctx, ui, notices } = createHandlerKit('test/actions');
    ui.undoSkipped = true;
    await undoLast(ctx);
    expect(ui.undoSkipped).toBe(false);
    expect(notices).toEqual([]);
  });

  it('undoLast_whenServerUnreachable_notifiesErrorAndKeepsOperationForRetry', async () => {
    const { ctx, services, kit, notices } = createHandlerKit('test/actions');
    services.undo.register(new RestoreRoundOperation(kit.executor, kit.gateway, EVENT_ID, CurrentRound.NOT_STARTED), ctx.now());
    await undoLast(ctx);
    expect(notices).toEqual([{ text: COMMUNICATION_TEXT, kind: 'error' }]);
    expect(services.undo.pending(ctx.now())?.label).toBe('ラウンド切替');
  });
});

describe('copyUrl・saveQrImage', () => {
  it('copyUrl_withoutShareScreen_doesNothing', async () => {
    await expect(copyUrl()).resolves.toBeUndefined();
  });

  it('copyUrl_showsEitherCopiedOrManualCopyGuidanceAndSelectsUrlOnFailure', async () => {
    const root = mountAdminRoot();
    root.append(renderShare({ publicUrl: 'https://example.github.io/pickle_league_manager/' }));
    await copyUrl();
    const status = document.getElementById('copy-status')?.textContent ?? '';
    const input = document.getElementById('public-url') as HTMLInputElement;
    if (status === 'URLをコピーしました') {
      expect(status).toBe('URLをコピーしました');
    } else {
      expect(status).toContain('自動でコピーできませんでした');
      expect(document.activeElement).toBe(input);
      expect(input.selectionStart).toBe(0);
      expect(input.selectionEnd).toBe(input.value.length);
    }
  });

  it('saveQrImage_withoutCanvas_notifiesError', () => {
    const { ctx, notices } = createHandlerKit('test/actions');
    saveQrImage(ctx);
    expect(notices).toEqual([{ text: 'QRコードがないため保存できません。URLをコピーして共有してください', kind: 'error' }]);
  });

  it('saveQrImage_hiddenCanvasAfterFailure_notifiesError', () => {
    const { ctx, notices } = createHandlerKit('test/actions');
    const root = mountAdminRoot();
    root.append(renderShare({ publicUrl: 'x' }));
    (document.querySelector('canvas.qr-canvas') as HTMLCanvasElement).hidden = true;
    saveQrImage(ctx);
    expect(notices).toHaveLength(1);
  });

  it('saveQrImage_withCanvas_downloadsPngNamedForViewer', async () => {
    const { ctx, notices } = createHandlerKit('test/actions');
    const root = mountAdminRoot();
    root.append(renderShare({ publicUrl: 'x' }));
    const downloads: { name: string; type: string }[] = [];
    const listener = (event: Event): void => {
      const anchor = event.target;
      if (anchor instanceof HTMLAnchorElement && anchor.download !== '') {
        event.preventDefault();
        void fetch(anchor.href)
          .then((response) => response.blob())
          .then((blob) => downloads.push({ name: anchor.download, type: blob.type }));
      }
    };
    document.addEventListener('click', listener, true);
    try {
      saveQrImage(ctx);
      await new Promise((resolve) => setTimeout(resolve, 300));
    } finally {
      document.removeEventListener('click', listener, true);
    }
    expect(notices).toEqual([]);
    expect(downloads).toEqual([{ name: 'pickle-league-viewer-qr.png', type: 'image/png' }]);
  });
});
