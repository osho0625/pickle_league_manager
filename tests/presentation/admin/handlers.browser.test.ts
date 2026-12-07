import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { selectAllParticipants } from '@/presentation/admin/handler-practice-play';
import { bindAdminHandlers, type Unbind } from '@/presentation/admin/handlers';
import { renderAdminApp } from '@/presentation/admin/render-admin-app';
import type { AdminUiState } from '@/presentation/admin/ui-state';
import { renderQrCode } from '@/presentation/admin/render-qr-code';
import { parseAdminHash } from '@/presentation/admin/routing';
import { ADMIN_SESSION_STORAGE_KEY } from '@/infrastructure/admin/local-storage-admin-token-store';
import { createPracticeHandlerKit, type PracticeHandlerKit } from '../../support/practice-handler-kit';
import { disposeServiceKits } from '../../support/admin-service-kit';
import { cleanupAdminDom, mountAdminRoot, pick } from '../../support/admin-browser-dom';

const unbinders: Unbind[] = [];

afterEach(async () => {
  for (const unbind of unbinders.splice(0)) {
    unbind();
  }
  cleanupAdminDom();
  await disposeServiceKits();
});

interface Mounted {
  readonly root: HTMLElement;
  readonly kit: PracticeHandlerKit;
  readonly ui: AdminUiState;
  readonly unbind: Unbind;
}

/** 本番の `main.ts` と同じ形で、実サービス（接続できないホスト向け）・実の描画・実のハンドラをつないで起動する。 */
function mount(options: { loggedIn: boolean }): Mounted {
  window.location.hash = '';
  const kit = createPracticeHandlerKit('test/handlers', { loggedIn: options.loggedIn });
  const root = mountAdminRoot();
  // 再読み込み（復元）のときは前回のモードの画面を開く。ここでは交流戦のモードとして起動する。
  kit.services.mode.restore('match');
  const unbind = bindAdminHandlers({
    root,
    services: kit.practiceCtx.services,
    ui: kit.ui,
    render: (route) =>
      renderAdminApp(root, {
        session: kit.services.session.model(),
        workspace: kit.services.workspace.model(),
        route,
        mode: kit.services.mode.current(),
        now: new Date(),
        pending: kit.services.undo.pending(new Date()),
        ui: kit.ui,
        practice: kit.practice.workspace.model(),
        publicUrl: 'https://example.github.io/pickle_league_manager/',
        previewSchedule: (draft, roundCount) => kit.services.eventAdmin.previewSchedule(draft, roundCount),
        drawQr: renderQrCode,
      }),
  });
  unbinders.push(unbind);
  kit.services.session.restore();
  return { root, kit, ui: kit.ui, unbind };
}

const tick = (ms = 50): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const waitFor = async (condition: () => boolean, limitMs = 3000): Promise<void> => {
  for (let waited = 0; waited < limitMs && !condition(); waited += 20) {
    await tick(20);
  }
};

describe('bindAdminHandlers: 起動と認証前', () => {
  it('bindAdminHandlers_atStart_rendersLoginWhenLoggedOut', () => {
    const { root } = mount({ loggedIn: false });
    expect(root.querySelector('form[data-form="login"]')).not.toBeNull();
    expect(root.querySelector('nav.tabbar')).toBeNull();
  });

  it('bindAdminHandlers_atStart_rendersTabsWhenLoginWasKeptInStorage', () => {
    const { root } = mount({ loggedIn: true });
    expect(root.querySelector('nav.tabbar')).not.toBeNull();
    expect(root.querySelector('header .event-button')).not.toBeNull();
  });

  it('bindAdminHandlers_typingPin_enablesSubmitOnlyFromEightCharsWithoutRerender', async () => {
    const { root, ui } = mount({ loggedIn: false });
    const input = pick<HTMLInputElement>(root, '#pin-input');
    const submit = pick<HTMLButtonElement>(root, '#login-submit');
    await userEvent.type(pick(root, '#team-id-input'), 'bay-team');
    expect(ui.teamIdInput).toBe('bay-team');
    await userEvent.type(input, 'abcdefg');
    expect(submit.disabled).toBe(true);
    await userEvent.type(input, 'h');
    expect(submit.disabled).toBe(false);
    expect(ui.pinInput).toBe('abcdefgh');
    expect(root.querySelector('#pin-input')).toBe(input);
  });

  it('bindAdminHandlers_toggleButton_switchesBetweenMaskedAndPlainKeepingInput', async () => {
    const { root } = mount({ loggedIn: false });
    await userEvent.type(pick(root, '#pin-input'), 'abcdefgh');
    await userEvent.click(pick(root, '[data-action="toggle-pin"]'));
    expect(pick<HTMLInputElement>(root, '#pin-input').type).toBe('text');
    expect(pick<HTMLInputElement>(root, '#pin-input').value).toBe('abcdefgh');
    await userEvent.click(pick(root, '[data-action="toggle-pin"]'));
    expect(pick<HTMLInputElement>(root, '#pin-input').type).toBe('password');
  });

  it('bindAdminHandlers_enterWithValidTeamIdAndPinWhenUnreachable_showsConnectionErrorAndKeepsNothingInStorage', async () => {
    const { root } = mount({ loggedIn: false });
    await userEvent.type(pick(root, '#team-id-input'), 'bay-team');
    await userEvent.type(pick(root, '#pin-input'), 'abcdefgh');
    await userEvent.keyboard('{Enter}');
    await waitFor(() => root.textContent?.includes('接続できませんでした') ?? false);
    expect(pick(root, '#login-message').textContent).toBe('接続できませんでした。通信を確認して再試行してください');
    expect(window.localStorage.getItem(ADMIN_SESSION_STORAGE_KEY)).toBeNull();
  });

  it('bindAdminHandlers_hashChangeWhileLoggedOut_keepsLogin', async () => {
    const { root } = mount({ loggedIn: false });
    window.location.hash = '#/edit';
    await tick();
    expect(root.querySelector('form[data-form="login"]')).not.toBeNull();
    expect(root.querySelector('nav.tabbar')).toBeNull();
  });
});

describe('bindAdminHandlers: ログイン後の画面移動', () => {
  it('bindAdminHandlers_hashChange_switchesSelectedTabAndEventsScreen', async () => {
    const { root } = mount({ loggedIn: true });
    for (const [hash, label] of [
      ['#/import', '⇪取込'],
      ['#/share', '▣共有'],
      ['#/settings', '⚙設定'],
    ] as const) {
      window.location.hash = hash;
      await waitFor(() => root.querySelector('nav.tabbar a[aria-selected="true"]')?.textContent === label);
      expect(pick(root, 'nav.tabbar a[aria-selected="true"]').textContent).toBe(label);
    }
    window.location.hash = '#/events';
    await waitFor(() => root.querySelector('[data-action="new-event"]') !== null);
    expect(root.querySelector('[data-action="new-event"]')).not.toBeNull();
    expect(root.querySelector('nav.tabbar a[aria-selected="true"]')).toBeNull();
  });

  it('bindAdminHandlers_dataScreensWithoutSnapshot_showLoadingInsteadOfBlank', async () => {
    const { root } = mount({ loggedIn: true });
    window.location.hash = '#/edit';
    await waitFor(() => root.querySelector('nav.tabbar a[aria-selected="true"]')?.textContent === '✎編集');
    expect(root.querySelector('.skeleton')).not.toBeNull();
  });

  it('bindAdminHandlers_unknownHashWhileLoggedIn_showsProgressTabSelected', async () => {
    const { root } = mount({ loggedIn: true });
    window.location.hash = '#/nonsense';
    await tick();
    expect(pick(root, 'nav.tabbar a[aria-selected="true"]').textContent).toBe('▶進行');
    expect(parseAdminHash(window.location.hash, true)).toBe('progress');
  });

  it('bindAdminHandlers_backButtonOnEvents_returnsToLastTab', async () => {
    const { root } = mount({ loggedIn: true });
    window.location.hash = '#/share';
    await waitFor(() => root.querySelector('#public-url') !== null);
    window.location.hash = '#/events';
    await waitFor(() => root.querySelector('[data-action="back"]') !== null);
    await userEvent.click(pick(root, '[data-action="back"]'));
    await waitFor(() => window.location.hash === '#/share');
    expect(window.location.hash).toBe('#/share');
  });

  it('bindAdminHandlers_logoutButton_returnsToLoginAndClearsStoredLogin', async () => {
    const { root, kit } = mount({ loggedIn: true });
    expect(window.localStorage.getItem(ADMIN_SESSION_STORAGE_KEY)).not.toBeNull();
    await userEvent.click(pick(root, '[data-action="logout"]'));
    expect(root.querySelector('form[data-form="login"]')).not.toBeNull();
    expect(window.localStorage.getItem(ADMIN_SESSION_STORAGE_KEY)).toBeNull();
    expect(kit.services.session.model().state).toBe('LoggedOut');
  });
});

describe('bindAdminHandlers: ダイアログの操作', () => {
  async function openCreateDialog(): Promise<Mounted> {
    const mounted = mount({ loggedIn: true });
    window.location.hash = '#/events';
    await waitFor(() => mounted.root.querySelector('[data-action="new-event"]') !== null);
    await userEvent.click(pick(mounted.root, '[data-action="new-event"]'));
    return mounted;
  }

  it('bindAdminHandlers_newEventButton_opensModalDialogWithFocusedInput', async () => {
    const { root } = await openCreateDialog();
    const dialog = pick<HTMLDialogElement>(root, 'dialog');
    expect(dialog.open).toBe(true);
    expect(document.activeElement).toBe(pick(root, '#dialog-input'));
  });

  it('bindAdminHandlers_enterWithEmptyName_showsRequiredErrorInsideDialog', async () => {
    const { root } = await openCreateDialog();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => (root.querySelector('#dialog-error')?.textContent ?? '') !== '');
    expect(pick(root, '#dialog-error').textContent).toBe('入力してください');
    expect(pick<HTMLDialogElement>(root, 'dialog').open).toBe(true);
  });

  it('bindAdminHandlers_typingInDialog_updatesDraftWithoutReplacingTheInput', async () => {
    const { root, ui } = await openCreateDialog();
    const input = pick<HTMLInputElement>(root, '#dialog-input');
    await userEvent.type(input, '2027春');
    expect(ui.dialog).toMatchObject({ kind: 'DLG-7', draft: '2027春' });
    expect(root.querySelector('#dialog-input')).toBe(input);
  });

  it('bindAdminHandlers_validNameWhenUnreachable_keepsDialogOpenWithRetryMessage', async () => {
    const { root } = await openCreateDialog();
    await userEvent.type(pick(root, '#dialog-input'), '2027春 交流戦');
    await userEvent.keyboard('{Enter}');
    await waitFor(() => (root.querySelector('#dialog-error')?.textContent ?? '') !== '');
    expect(pick(root, '#dialog-error').textContent).toBe('保存できませんでした（通信エラー）。もう一度お試しください');
    expect(pick<HTMLDialogElement>(root, 'dialog').open).toBe(true);
    expect(pick<HTMLInputElement>(root, '#dialog-input').value).toBe('2027春 交流戦');
  });

  it('bindAdminHandlers_escape_closesDialogAndReturnsFocusToOpenerButton', async () => {
    const { root, ui } = await openCreateDialog();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => root.querySelector('dialog') === null);
    expect(root.querySelector('dialog')).toBeNull();
    expect(ui.dialog).toBeNull();
    expect((document.activeElement as HTMLElement).dataset['action']).toBe('new-event');
  });

  it('bindAdminHandlers_cancelButton_closesDialog', async () => {
    const { root } = await openCreateDialog();
    await userEvent.click(pick(root, '[data-action="dialog-cancel"]'));
    expect(root.querySelector('dialog')).toBeNull();
  });

  it('bindAdminHandlers_reopeningDialog_startsWithEmptyDraft', async () => {
    const { root } = await openCreateDialog();
    await userEvent.type(pick(root, '#dialog-input'), '途中');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => root.querySelector('dialog') === null);
    await userEvent.click(pick(root, '[data-action="new-event"]'));
    expect(pick<HTMLInputElement>(root, '#dialog-input').value).toBe('');
  });
});

describe('bindAdminHandlers: 設定の入力欄の登録', () => {
  function withSettingsDraft(): Mounted {
    const mounted = mount({ loggedIn: true });
    mounted.ui.settings = {
      eventId: 'draft-event',
      baseRevision: 1,
      values: { eventName: '交流戦', team1Name: '赤', team2Name: '白', startTime: '19:00', matchMinutes: '10', courtCount: '2' },
      issues: {},
      statusText: '保存しました',
    };
    return mounted;
  }
  function typeInto(root: HTMLElement, field: string, value: string): void {
    const input = document.createElement('input');
    input.dataset['input'] = field;
    input.value = value;
    root.append(input);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }

  it('bindAdminHandlers_inputOfRegisteredSettingsField_updatesDraftValue', () => {
    const { root, ui } = withSettingsDraft();
    typeInto(root, 'eventName', '春の交流戦');
    expect(ui.settings?.values.eventName).toBe('春の交流戦');
    expect(ui.settings?.statusText).toBe('');
  });

  it.each(['team1Roster', 'team2Roster'])('bindAdminHandlers_inputOfRemovedRosterField_%s_isIgnored', (field) => {
    const { root, ui } = withSettingsDraft();
    typeInto(root, field, '山田');
    expect(ui.settings?.statusText).toBe('保存しました');
    expect(Object.keys(ui.settings?.values ?? {})).not.toContain(field);
  });
});

describe('bindAdminHandlers: 解除', () => {
  it('bindAdminHandlers_afterUnbind_clicksAndInputsDoNothing', async () => {
    const { root, unbind, ui } = mount({ loggedIn: false });
    unbind();
    await userEvent.click(pick(root, '[data-action="toggle-pin"]'));
    await userEvent.type(pick(root, '#pin-input'), 'abc');
    expect(ui.showPin).toBe(false);
    expect(ui.pinInput).toBe('');
  });

  it('bindAdminHandlers_afterUnbind_sessionChangesNoLongerRerender', async () => {
    const { root, unbind, kit } = mount({ loggedIn: true });
    unbind();
    kit.services.session.logout();
    await tick();
    expect(root.querySelector('nav.tabbar')).not.toBeNull();
  });
});

describe('bindAdminHandlers: セッション変化への追従', () => {
  it('bindAdminHandlers_tokenRejectedElsewhere_switchesToLoginWithNotice', async () => {
    const { root, kit } = mount({ loggedIn: true });
    kit.services.session.onTokenRejected();
    await waitFor(() => root.querySelector('form[data-form="login"]') !== null);
    expect(pick(root, '#login-message').textContent).toBe('ログインの有効期限が切れました。もう一度ログインしてください');
  });

  it('bindAdminHandlers_lockedSession_countsDownAndReturnsToLoginForm', async () => {
    const { root, kit } = mount({ loggedIn: true });
    kit.services.session.onLocked(new Date(Date.now() + 1500));
    await waitFor(() => (root.querySelector('#login-message')?.textContent ?? '').includes('秒後に再試行'));
    expect(pick(root, '#login-message').textContent).toMatch(/PINの入力に複数回失敗したため、[12]秒後に再試行してください/);
    await waitFor(() => kit.services.session.model().state === 'LoggedOut', 4000);
    expect(kit.services.session.model().state).toBe('LoggedOut');
    expect(pick<HTMLInputElement>(root, '#pin-input')).toBeTruthy();
  });
});

/** 練習の作業場を変えずに通知だけ出して、本物の描き直しを起こす。 */
function redraw(kit: PracticeHandlerKit): void {
  kit.practice.workspace.update((session) => ({ ok: true, value: session }));
}
/** 練習の画面（指定の切り替え）を開いた状態で起動する。 */
async function mountPractice(view: 'play' | 'roster' | 'settings' | 'standings' | 'sessions', options: { loggedIn: boolean } = { loggedIn: false }): Promise<Mounted> {
  const mounted = mount(options);
  mounted.ui.practice.view = view;
  window.location.hash = '#/practice';
  await waitFor(() => mounted.root.querySelector('.practice') !== null);
  redraw(mounted.kit);
  return mounted;
}
describe('bindAdminHandlers: 練習の入力・フォーム・購読', () => {
  it('bindAdminHandlers_practiceHashWithoutLogin_rendersPracticeScreen_AC001', async () => {
    const { root } = await mountPractice('play');
    expect(root.querySelector('.practice')).not.toBeNull();
    expect(root.querySelector('form[data-form="login"]')).toBeNull();
    expect(root.querySelector('nav.tabbar')).toBeNull();
  });
  it('bindAdminHandlers_typingMemberName_updatesUiWithoutRerenderingTheField', async () => {
    const { root, ui } = await mountPractice('roster');
    const input = pick<HTMLInputElement>(root, '#practice-member-name');
    await userEvent.type(input, '山口');
    expect(ui.practice.memberNameInput).toBe('山口');
    expect(root.querySelector('#practice-member-name')).toBe(input);
  });
  it('bindAdminHandlers_enterInMemberForm_addsMemberThroughSubmitBranch', async () => {
    const { root, kit } = await mountPractice('roster');
    await userEvent.type(pick(root, '#practice-member-name'), '山口{Enter}');
    await waitFor(() => kit.practice.workspace.model().session!.roster.active().length === 1);
    expect(kit.practice.workspace.model().session!.roster.active()[0]!.name.value).toBe('山口');
    await waitFor(() => root.querySelector('.practice-member') !== null);
    expect(pick<HTMLInputElement>(root, '#practice-member-name').value).toBe('');
  });
  it('bindAdminHandlers_changingGenderSelect_updatesUiThroughChangeBranch', async () => {
    const { root, ui } = await mountPractice('roster');
    const select = pick<HTMLSelectElement>(root, '#practice-member-gender');
    select.value = 'FEMALE';
    select.dispatchEvent(new Event('change', { bubbles: true }));
    expect(ui.practice.memberGenderInput).toBe('FEMALE');
  });
  it('bindAdminHandlers_changingCourtCount_appliesToSession_AC011', async () => {
    const { root, kit } = await mountPractice('play');
    const input = pick<HTMLInputElement>(root, '#practice-court-count');
    input.value = '4';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await waitFor(() => kit.practice.workspace.model().session!.courtCount === 4);
    expect(kit.practice.workspace.model().session!.courtCount).toBe(4);
  });
  it('bindAdminHandlers_courtCountEnteredThenStartButtonClickedDirectly_createsRoundOnFirstClick_SG05', async () => {
    const { root, kit } = await mountPractice('play');
    kit.practice.workspace.update((session) => ({ ok: true, value: session.addMembers(Array.from({ length: 8 }, (_, i) => ({ name: `P${i + 1}`, gender: 'UNSET' as const }))).session }));
    selectAllParticipants(kit.practiceCtx);
    await waitFor(() => root.querySelectorAll('.practice-participants .name-button').length === 8);
    // 欄に入力したまま、欄を離れずに直接ボタンを押す（押した瞬間に欄の change が起きる）。
    await userEvent.fill(pick(root, '#practice-court-count'), '4');
    await userEvent.click(pick(root, '#practice-round-start'));
    await waitFor(() => kit.practice.workspace.model().session!.rounds.length > 0);
    expect(kit.practice.workspace.model().session!.courtCount).toBe(4);
    expect(kit.practice.workspace.model().session!.rounds.length).toBe(1);
  });
  it('bindAdminHandlers_redrawWhilePointerIsDown_keepsPressedButtonAndRedrawsAfterRelease_SG05', async () => {
    const { root, kit } = await mountPractice('play');
    const button = pick<HTMLButtonElement>(root, '#practice-round-start');
    button.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    redraw(kit);
    await tick(30);
    expect(button.isConnected).toBe(true);
    expect(root.querySelector('#practice-round-start')).toBe(button);
    button.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    button.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
    await waitFor(() => root.querySelector('#practice-round-start') !== button);
    expect(root.querySelector('#practice-round-start')).not.toBe(button);
  });
  it('bindAdminHandlers_courtCountOutOfRange_showsReasonAndKeepsValue', async () => {
    const { root, kit } = await mountPractice('play');
    const input = pick<HTMLInputElement>(root, '#practice-court-count');
    input.value = '30';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await waitFor(() => root.querySelector('#practice-round-error') !== null);
    expect(pick(root, '#practice-round-error').textContent).toBe('コート数は1〜25の整数で指定してください');
    expect(kit.practice.workspace.model().session!.courtCount).toBe(2);
  });
  it('bindAdminHandlers_choosingCsvFile_importsRosterAndClearsFileInput_AC073', async () => {
    const { root, kit, ui } = await mountPractice('roster');
    const file = pick<HTMLInputElement>(root, '#practice-csv-file');
    await userEvent.upload(file, new File([new TextEncoder().encode('山口,男\n田中,女\n')], 'roster.csv', { type: 'text/csv' }));
    await waitFor(() => ui.practice.importSummary !== null);
    expect(ui.practice.importSummary).toEqual({ added: 2, skipped: 0 });
    expect(kit.practice.workspace.model().session!.roster.active().length).toBe(2);
    await waitFor(() => root.querySelector('.practice-import [role="status"]') !== null);
    expect(pick(root, '.practice-import [role="status"]').textContent).toBe('追加 2 件・飛ばした 0 件');
  });
  it('bindAdminHandlers_changingCarryRosterCheckbox_updatesUi_AC111', async () => {
    const { root, ui } = await mountPractice('sessions');
    const box = pick<HTMLInputElement>(root, '#practice-carry-roster');
    box.checked = false;
    box.dispatchEvent(new Event('input', { bubbles: true }));
    expect(ui.practice.carryRoster).toBe(false);
    box.checked = true;
    box.dispatchEvent(new Event('change', { bubbles: true }));
    expect(ui.practice.carryRoster).toBe(true);
  });
  it('bindAdminHandlers_changingSessionDate_savesSessionInfo_AC107', async () => {
    const { root, kit } = await mountPractice('sessions');
    const date = pick<HTMLInputElement>(root, '#practice-session-date');
    date.value = '2026-12-06';
    date.dispatchEvent(new Event('input', { bubbles: true }));
    date.dispatchEvent(new Event('change', { bubbles: true }));
    await waitFor(() => kit.practice.workspace.model().session!.date.value === '2026-12-06');
    expect(kit.practice.workspace.model().session!.date.value).toBe('2026-12-06');
  });
  it('bindAdminHandlers_enterInPracticeDialogPin_confirmsAndEmptiesPin_AC050', async () => {
    const { root, kit, ui } = await mountPractice('sessions');
    ui.practice.dialog = { kind: 'PRACTICE-PIN-UPLOAD' };
    ui.practice.dialogContext = { kind: 'upload' };
    redraw(kit);
    await waitFor(() => root.querySelector('dialog#practice-dialog') !== null);
    await userEvent.type(pick(root, '#practice-dialog-pin'), '246810{Enter}');
    await waitFor(() => kit.gateway.calls.length === 1);
    expect(kit.gateway.calls[0]).toMatchObject({ kind: 'upload', pin: '246810' });
    expect(ui.practice.dialogPin).toBe('');
    await waitFor(() => ui.practice.dialog === null);
    expect(root.querySelector('dialog')).toBeNull();
  });
  it('bindAdminHandlers_escapeOnPracticeDialog_closesItAndKeepsExistingDialogState', async () => {
    const { root, kit, ui } = await mountPractice('sessions');
    ui.practice.dialog = { kind: 'PRACTICE-PIN-UPLOAD' };
    ui.practice.dialogContext = { kind: 'upload' };
    redraw(kit);
    await waitFor(() => root.querySelector('dialog#practice-dialog') !== null);
    await userEvent.keyboard('{Escape}');
    await waitFor(() => ui.practice.dialog === null);
    expect(ui.practice.dialog).toBeNull();
    expect(ui.dialog).toBeNull();
    expect(root.querySelector('dialog')).toBeNull();
  });
  it('bindAdminHandlers_unknownFormAndUnknownInput_areIgnored', async () => {
    const { root, ui } = await mountPractice('roster');
    const before = JSON.stringify(ui.practice);
    const form = document.createElement('form');
    form.dataset['form'] = 'unknown-form';
    root.append(form);
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    const input = document.createElement('input');
    input.dataset['input'] = 'other-field';
    root.append(input);
    input.value = 'x';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    expect(JSON.stringify(ui.practice)).toBe(before);
  });
  it('bindAdminHandlers_practiceWorkspaceChange_redrawsScreen', async () => {
    const { root, kit } = await mountPractice('roster');
    kit.practice.workspace.update((session) => session.addMember('追加された人', 'UNSET'));
    await waitFor(() => (root.querySelector('.practice-member-list')?.textContent ?? '').includes('追加された人'));
    expect(pick(root, '.practice-member-list').textContent).toContain('追加された人');
  });
  it('bindAdminHandlers_afterUnbind_practiceWorkspaceChangeDoesNotRedraw', async () => {
    const { root, kit, unbind } = await mountPractice('roster');
    unbind();
    kit.practice.workspace.update((session) => session.addMember('解除後の人', 'UNSET'));
    await tick(100);
    expect(root.textContent).not.toContain('解除後の人');
  });
  it('bindAdminHandlers_existingSettingsAndLoginBranches_stillWorkWithPracticeState', async () => {
    const { root, ui } = mount({ loggedIn: false });
    await userEvent.type(pick(root, '#pin-input'), 'abcdefgh');
    expect(ui.pinInput).toBe('abcdefgh');
    expect(ui.practice.memberNameInput).toBe('');
  });
});
