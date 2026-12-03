import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { bindAdminHandlers, type Unbind } from '@/presentation/admin/handlers';
import { renderAdminApp } from '@/presentation/admin/render-admin-app';
import type { AdminUiState } from '@/presentation/admin/ui-state';
import { renderQrCode } from '@/presentation/admin/render-qr-code';
import { parseAdminHash } from '@/presentation/admin/routing';
import { ADMIN_PIN_STORAGE_KEY } from '@/infrastructure/admin/session-storage-admin-pin-store';
import { createHandlerKit, type HandlerKit } from '../../support/admin-handler-kit';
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
  readonly kit: HandlerKit;
  readonly ui: AdminUiState;
  readonly unbind: Unbind;
}

/** 本番の `main.ts` と同じ形で、実サービス（接続できないホスト向け）・実の描画・実のハンドラをつないで起動する。 */
function mount(options: { loggedIn: boolean }): Mounted {
  window.location.hash = '';
  const kit = createHandlerKit('test/handlers', { loggedIn: options.loggedIn });
  const root = mountAdminRoot();
  const unbind = bindAdminHandlers({
    root,
    services: kit.services,
    ui: kit.ui,
    render: (route) =>
      renderAdminApp(root, {
        session: kit.services.session.model(),
        workspace: kit.services.workspace.model(),
        route,
        now: new Date(),
        pending: kit.services.undo.pending(new Date()),
        ui: kit.ui,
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

  it('bindAdminHandlers_atStart_rendersTabsWhenPinWasKeptInTab', () => {
    const { root } = mount({ loggedIn: true });
    expect(root.querySelector('nav.tabbar')).not.toBeNull();
    expect(root.querySelector('header .event-button')).not.toBeNull();
  });

  it('bindAdminHandlers_typingPin_enablesSubmitOnlyFromEightCharsWithoutRerender', async () => {
    const { root, ui } = mount({ loggedIn: false });
    const input = pick<HTMLInputElement>(root, '#pin-input');
    const submit = pick<HTMLButtonElement>(root, '#login-submit');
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

  it('bindAdminHandlers_enterWithValidPinWhenUnreachable_showsConnectionErrorAndKeepsPinOutOfStorage', async () => {
    const { root } = mount({ loggedIn: false });
    await userEvent.type(pick(root, '#pin-input'), 'abcdefgh');
    await userEvent.keyboard('{Enter}');
    await waitFor(() => root.textContent?.includes('接続できませんでした') ?? false);
    expect(pick(root, '#login-message').textContent).toBe('接続できませんでした。通信を確認して再試行してください');
    expect(window.sessionStorage.getItem(ADMIN_PIN_STORAGE_KEY)).toBeNull();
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

  it('bindAdminHandlers_logoutButton_returnsToLoginAndClearsStoredPin', async () => {
    const { root, kit } = mount({ loggedIn: true });
    expect(window.sessionStorage.getItem(ADMIN_PIN_STORAGE_KEY)).not.toBeNull();
    await userEvent.click(pick(root, '[data-action="logout"]'));
    expect(root.querySelector('form[data-form="login"]')).not.toBeNull();
    expect(window.sessionStorage.getItem(ADMIN_PIN_STORAGE_KEY)).toBeNull();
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
  it('bindAdminHandlers_pinRejectedElsewhere_switchesToLoginWithNotice', async () => {
    const { root, kit } = mount({ loggedIn: true });
    kit.services.session.onPinRejected();
    await waitFor(() => root.querySelector('form[data-form="login"]') !== null);
    expect(pick(root, '#login-message').textContent).toBe('PINが確認できませんでした。再度入力してください');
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
