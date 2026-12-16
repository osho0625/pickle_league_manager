import { afterEach, describe, expect, it } from 'vitest';
import type { AdminSessionModel } from '@/application/admin/admin-session-model';
import type { WorkspaceModel } from '@/application/admin/admin-workspace-model';
import { EventAdminService } from '@/application/admin/event-admin-service';
import type { PracticeRecordWorkspaceModel } from '@/application/admin/practice/practice-record-workspace-model';
import { buildProgress } from '@/application/admin/practice/practice-progress';
import { MemberId } from '@/domain/practice/member-id';
import { PracticeRecord } from '@/domain/practice/practice-record';
import { findByFocusKey, focusKeyOf } from '@/presentation/admin/focus-memory';
import { renderAdminApp, renderAdminConfigError, renderUndoToast, type AdminRenderContext } from '@/presentation/admin/render-admin-app';
import { createAdminUiState } from '@/presentation/admin/ui-state';
import { renderQrCode } from '@/presentation/admin/render-qr-code';
import { settingsValuesOf } from '@/presentation/admin/settings-form';
import type { AdminRoute } from '@/presentation/admin/routing';
import { buildSnapshot, EVENT_ID } from '../../support/domain-builders';
import { createServiceKit, disposeServiceKits } from '../../support/admin-service-kit';
import { teamOf } from '../../support/in-memory-team-choice-reader';
import { cleanupAdminDom, mountAdminRoot, noHorizontalOverflow, pick, sizeOf } from '../../support/admin-browser-dom';

afterEach(async () => {
  cleanupAdminDom();
  await disposeServiceKits();
});

const NOW = new Date(2026, 11, 5, 19, 30, 0);
const LOGGED_IN: AdminSessionModel = { state: 'LoggedIn', lockedUntil: null, notice: null };
const LOGGED_OUT: AdminSessionModel = { state: 'LoggedOut', lockedUntil: null, notice: null };

function workspaceOf(overrides: Partial<WorkspaceModel> = {}): WorkspaceModel {
  return {
    status: 'Ready',
    targetEventId: EVENT_ID,
    snapshot: buildSnapshot({ currentRound: 2 }),
    summaries: [],
    currentEventId: EVENT_ID,
    lastFetchedAt: NOW,
    connection: 'Connected',
    error: null,
    ...overrides,
  };
}

/** 参加中の選手が8人いる練習の作業場の状態。 */
function practiceModelOf(overrides: Partial<PracticeRecordWorkspaceModel> = {}): PracticeRecordWorkspaceModel {
  let record = PracticeRecord.empty();
  for (let i = 1; i <= 8; i += 1) {
    const added = record.addMember(`選手${String(i)}`, i % 2 === 0 ? 'FEMALE' : 'MALE', MemberId.of(`00000000-0000-4000-9000-${String(i).padStart(12, '0')}`));
    if (!added.ok) {
      throw new Error('setup');
    }
    record = added.value;
  }
  record = record.setAllParticipation(true);
  return { record, syncState: { kind: 'Saved' }, loadStatus: 'Ready', progress: buildProgress(record, null), ...overrides };
}
function contextOf(overrides: Partial<AdminRenderContext> = {}): AdminRenderContext {
  const kit = createServiceKit('test/render-admin-app', true);
  const eventAdmin = new EventAdminService(kit.repository, kit.gateway, kit.executor, kit.logger);
  return {
    session: LOGGED_IN,
    workspace: workspaceOf(),
    route: 'progress',
    mode: 'match',
    now: NOW,
    pending: null,
    ui: createAdminUiState(),
    practice: practiceModelOf(),
    publicUrl: 'https://example.github.io/pickle_league_manager/',
    previewSchedule: (draft, roundCount) => eventAdmin.previewSchedule(draft, roundCount),
    drawQr: renderQrCode,
    ...overrides,
  };
}

function draw(overrides: Partial<AdminRenderContext> = {}, width?: number): HTMLElement {
  const root = mountAdminRoot(width);
  renderAdminApp(root, contextOf(overrides));
  return root;
}

describe('renderAdminApp: 認証', () => {
  it('renderAdminApp_loggedOut_showsOnlyLoginWithoutHeaderOrTabs', () => {
    const root = draw({ session: LOGGED_OUT });
    expect(root.querySelector('form[data-form="login"]')).not.toBeNull();
    expect(root.querySelector('header')).toBeNull();
    expect(root.querySelector('nav.tabbar')).toBeNull();
  });

  it.each(['edit', 'import', 'settings', 'share', 'events', 'progress'] as const)('renderAdminApp_loggedOutOnRoute_%s_stillShowsLoginOnly', (route) => {
    const root = draw({ session: LOGGED_OUT, route });
    expect(root.querySelector('form[data-form="login"]')).not.toBeNull();
    expect(root.querySelector('nav.tabbar')).toBeNull();
  });

  it.each(['Verifying', 'Locked'] as const)('renderAdminApp_state_%s_showsLogin', (state) => {
    const root = draw({ session: { ...LOGGED_OUT, state } });
    expect(root.querySelector('form[data-form="login"]')).not.toBeNull();
  });

  it('renderAdminApp_loggedInOnLoginRoute_showsLogin', () => {
    expect(draw({ route: 'login' }).querySelector('form[data-form="login"]')).not.toBeNull();
  });

  it('renderAdminApp_login_neverShowsPinInDom', () => {
    const ui = createAdminUiState();
    ui.pinInput = 'top-secret-pin';
    const root = draw({ session: LOGGED_OUT, ui });
    expect(root.innerHTML).not.toContain('top-secret-pin');
    expect(pick<HTMLInputElement>(root, '#pin-input').value).toBe('top-secret-pin');
  });
});

describe('renderAdminApp: ヘッダー・タブバー', () => {
  it('renderAdminApp_loggedIn_headerHasOnlyPaddleTeamNameToggleAndLogoutInThatOrder_AC043_AC032', () => {
    const header = pick(draw({ teamName: 'ベイサイドPC' }), 'header.admin-header');
    expect([...header.children].map((child) => child.className)).toEqual(['paddle-icon', 'team-name', 'mode-toggle', 'icon-btn header-logout']);
  });
  it.each([
    ['progress', 'match'],
    ['edit', 'match'],
    ['practice', 'practice'],
    ['events', 'match'],
  ] as const)('renderAdminApp_route_%s_mode_%s_headerHasNoEventButtonStatusRowOrModeLabel_AC051_052', (route, mode) => {
    const header = pick(draw({ route, mode, teamName: 'ベイサイドPC' }), 'header');
    expect(header.querySelector('.event-button, .status-row, a[href="#/events"], .top-tabs')).toBeNull();
    expect(header.textContent).not.toContain('運営');
    expect(header.textContent).not.toContain('モード切替');
    expect(header.textContent).not.toContain('現在ラウンド');
    expect(header.querySelectorAll('button')).toHaveLength(4);
  });
  it('renderAdminApp_loading_headerStillHasFourParts_AC043_AC032', () => {
    const header = pick(draw({ workspace: workspaceOf({ snapshot: null, status: 'Loading' }), teamName: 'ベイサイドPC' }), 'header');
    expect([...header.children].map((child) => child.className)).toEqual(['paddle-icon', 'team-name', 'mode-toggle', 'icon-btn header-logout']);
  });
  it('renderAdminApp_logout_isIconButtonWithAriaLabelAndNoVisibleText_AC047', () => {
    const logout = pick(draw(), 'header [data-action="logout"]');
    expect(logout.getAttribute('aria-label')).toBe('ログアウト');
    expect(logout.textContent).toBe('');
    expect(logout.querySelector('svg')).not.toBeNull();
    expect(logout.classList.contains('header-logout')).toBe(true);
  });
  it('renderAdminApp_teamName_showsTeamDisplayNameInHeader_AC088', () => {
    const root = draw({ teamName: 'ベイサイドPC' });
    expect(pick(root, 'header .team-name').textContent).toBe('ベイサイドPC');
  });
  it('renderAdminApp_teamName_hasTitleAndAriaLabelWithFullName_AC044', () => {
    const name = 'あ'.repeat(30);
    const element = pick(draw({ teamName: name }), 'header .team-name');
    expect(element.getAttribute('title')).toBe(name);
    expect(element.getAttribute('aria-label')).toBe(name);
    expect(element.textContent).toBe(name);
  });
  it.each([undefined, ''])('renderAdminApp_teamNameMissing_%s_showsNoTeamNameElement', (teamName) => {
    const header = pick(draw({ teamName }), 'header');
    expect(header.querySelector('.team-name')).toBeNull();
    expect([...header.children].map((child) => child.className)).toEqual(['paddle-icon', 'mode-toggle', 'icon-btn header-logout']);
  });
  it('renderAdminApp_teamName_isShownInPracticeAndUnresolvedScreensToo', () => {
    expect(pick(draw({ route: 'practice', mode: 'practice', teamName: 'ベイサイドPC' }), 'header .team-name').textContent).toBe('ベイサイドPC');
    expect(pick(draw({ mode: 'unselected', teamName: 'ベイサイドPC' }), 'header .team-name').textContent).toBe('ベイサイドPC');
  });
  it('renderAdminApp_longTeamName_doesNotOverflowAt320px', () => {
    expect(noHorizontalOverflow(draw({ teamName: 'あ'.repeat(20) }, 320))).toBe(true);
  });

  it.each([
    ['progress', 0],
    ['edit', 1],
    ['import', 2],
    ['settings', 3],
    ['share', 4],
  ] as const)('renderAdminApp_route_%s_marksTabIndex_%i_selected', (route, index) => {
    const root = draw({ route, ui: route === 'settings' ? settingsUi() : createAdminUiState() });
    const tabs = [...root.querySelectorAll<HTMLAnchorElement>('nav.tabbar a')];
    expect(tabs.map((tab) => tab.textContent)).toEqual(['▶進行', '✎編集', '⇪取込', '⚙設定', '▣QR']);
    expect(tabs.map((tab) => tab.getAttribute('aria-selected'))).toEqual(tabs.map((_, tabIndex) => String(tabIndex === index)));
    expect(tabs[index]?.classList.contains('on')).toBe(true);
    expect(tabs.map((tab) => tab.getAttribute('href'))).toEqual(['#/progress', '#/edit', '#/import', '#/settings', '#/share']);
  });

  it('renderAdminApp_eventsRoute_selectsNoTab', () => {
    const root = draw({ route: 'events' });
    expect(root.querySelectorAll('nav.tabbar a[aria-selected="true"]')).toHaveLength(0);
  });

  it('renderAdminApp_tabBar_isTablistFixedToBottomWith56pxTabs', () => {
    const root = draw();
    const bar = pick(root, 'nav.tabbar');
    expect(bar.getAttribute('role')).toBe('tablist');
    expect(getComputedStyle(bar).position).toBe('fixed');
    for (const tab of bar.querySelectorAll('a')) {
      expect(sizeOf(tab).height).toBeGreaterThanOrEqual(56);
      expect(tab.getAttribute('role')).toBe('tab');
    }
  });

  it('renderAdminApp_header_isStickyAtTop', () => {
    expect(getComputedStyle(pick(draw(), 'header.admin-header')).position).toBe('sticky');
  });
});

function settingsUi(): ReturnType<typeof createAdminUiState> {
  const ui = createAdminUiState();
  const { event } = buildSnapshot({ currentRound: 2 });
  ui.settings = { eventId: event.id.value, baseRevision: event.revision, values: settingsValuesOf(event), issues: {}, statusText: '' };
  return ui;
}

describe('renderAdminApp: 各画面への振り分け', () => {
  it('renderAdminApp_progressRoute_rendersProgress', () => {
    expect(draw({ route: 'progress' }).querySelector('[data-action="next-round"]')).not.toBeNull();
  });

  it('renderAdminApp_editRoute_rendersEditAtCurrentRound', () => {
    const root = draw({ route: 'edit' });
    expect(pick(root, 'h2.round-title').textContent).toBe('R2　19:33');
  });

  it('renderAdminApp_editRouteWithSelectedRound_rendersThatRound', () => {
    const ui = createAdminUiState();
    ui.editRound = 3;
    expect(pick(draw({ route: 'edit', ui }), 'h2.round-title').textContent).toBe('R3　19:41');
  });

  it.each([-5, 0, 99])('renderAdminApp_editRoundOutOfRange_%i_isClamped', (editRound) => {
    const ui = createAdminUiState();
    ui.editRound = editRound;
    const title = pick(draw({ route: 'edit', ui }), 'h2.round-title').textContent;
    expect(['R1　19:25', 'R3　19:41']).toContain(title);
  });

  it('renderAdminApp_editRouteNotStarted_showsRound1', () => {
    const root = draw({ route: 'edit', workspace: workspaceOf({ snapshot: buildSnapshot({ currentRound: 0 }) }) });
    expect(pick(root, 'h2.round-title').textContent).toBe('R1　19:25');
  });

  it('renderAdminApp_importRoute_rendersImport', () => {
    expect(draw({ route: 'import' }).querySelector('[data-input="import-file"]')).not.toBeNull();
  });

  it('renderAdminApp_importRouteDone_passesImportResultToImportScreen', () => {
    const ui = createAdminUiState();
    ui.importState = 'done';
    ui.importResult = { rounds: 7, rosterCount: 41 };
    expect(pick(draw({ route: 'import', ui }), '.done-box .ok').textContent).toContain('取り込みました（7ラウンド・出場者 41名）');
  });

  it('renderAdminApp_importRouteDoneWithoutResult_showsZeroCounts', () => {
    const ui = createAdminUiState();
    ui.importState = 'done';
    expect(pick(draw({ route: 'import', ui }), '.done-box .ok').textContent).toContain('取り込みました（0ラウンド・出場者 0名）');
  });

  it('renderAdminApp_settingsRoute_hasNoRosterInput', () => {
    const root = draw({ route: 'settings', ui: settingsUi() });
    expect(root.querySelector('[data-input="team1Roster"]')).toBeNull();
    expect(root.querySelector('[data-input="team2Roster"]')).toBeNull();
  });

  it('renderAdminApp_settingsRoute_rendersSettingsWithPreview', () => {
    const root = draw({ route: 'settings', ui: settingsUi() });
    expect(pick<HTMLInputElement>(root, '[data-input="eventName"]').value).toBe('交流戦');
    expect(pick(root, '.schedule-preview').textContent).toBe('時刻プレビュー: R1 19:25 / R2 19:33 / R3 19:41');
  });

  it('renderAdminApp_settingsRouteWithoutDraft_showsLoading', () => {
    const root = draw({ route: 'settings' });
    expect(root.querySelector('form[data-form="settings"]')).toBeNull();
    expect(root.querySelector('.skeleton')).not.toBeNull();
  });

  it('renderAdminApp_settingsDraftBasedOnOlderRevision_showsOverwriteWarning', () => {
    const ui = settingsUi();
    const settings = ui.settings;
    if (settings === null) {
      throw new Error('入力状態がありません');
    }
    ui.settings = { ...settings, baseRevision: settings.baseRevision - 1 };
    expect(draw({ route: 'settings', ui }).textContent).toContain('他の運営者が設定を変更しました。保存すると上書きされます');
  });

  it('renderAdminApp_settingsEditedStartTime_updatesPreviewFromDraft', () => {
    const ui = settingsUi();
    const settings = ui.settings;
    if (settings === null) {
      throw new Error('入力状態がありません');
    }
    ui.settings = { ...settings, values: { ...settingsValuesOf(buildSnapshot().event), startTime: '20:00', matchMinutes: '10' } };
    expect(pick(draw({ route: 'settings', ui }), '.schedule-preview').textContent).toBe('時刻プレビュー: R1 20:00 / R2 20:10 / R3 20:20');
  });

  it('renderAdminApp_shareRoute_rendersShareWithGivenUrl', () => {
    expect(pick<HTMLInputElement>(draw({ route: 'share' }), '#public-url').value).toBe('https://example.github.io/pickle_league_manager/');
  });

  it('renderAdminApp_eventsRoute_rendersEventsFromWorkspaceSummaries', () => {
    const root = draw({ route: 'events' });
    expect(root.textContent).toContain('イベント管理');
    expect(root.textContent).toContain('イベントがありません。新規作成してください');
  });
});

describe('renderAdminApp: 取得状態', () => {
  it('renderAdminApp_loading_showsSkeletonAndLoadingText', () => {
    const root = draw({ workspace: workspaceOf({ snapshot: null, status: 'Loading' }) });
    expect(root.querySelectorAll('.skeleton').length).toBeGreaterThan(0);
    expect(root.textContent).toContain('読み込み中…');
  });

  it('renderAdminApp_communicationErrorWithoutSnapshot_showsMessageAndReloadButton', () => {
    const root = draw({ workspace: workspaceOf({ snapshot: null, status: 'Error', error: 'Communication' }) });
    expect(root.textContent).toContain('試合表を取得できませんでした。通信を確認して再読み込みしてください');
    expect(pick(root, '[data-action="reload"]').textContent).toBe('再読み込み');
  });

  it('renderAdminApp_communicationErrorWithSnapshot_keepsContentAndShowsStaleBanner', () => {
    const root = draw({ workspace: workspaceOf({ error: 'Communication', status: 'Error' }) });
    expect(pick(root, 'main .banner').textContent).toBe('最新の情報を取得できていません。自動で再試行しています');
    expect(root.querySelector('[data-action="next-round"]')).not.toBeNull();
  });

  it('renderAdminApp_eventsRoute_worksEvenWithoutSnapshot', () => {
    const root = draw({ route: 'events', workspace: workspaceOf({ snapshot: null, status: 'Error', error: 'NoEvent' }) });
    expect(root.querySelector('[data-action="new-event"]')).not.toBeNull();
  });
});

describe('renderAdminApp: 通知・トースト・ダイアログ', () => {
  it('renderAdminApp_noNotice_hasHiddenNoticeArea', () => {
    expect(pick(draw(), 'p.notice').hidden).toBe(true);
  });

  it.each([
    ['error', 'alert'],
    ['ok', 'status'],
    ['info', 'status'],
  ] as const)('renderAdminApp_notice_%s_hasRole_%s', (kind, role) => {
    const ui = createAdminUiState();
    ui.notice = { text: '通知の文言', kind };
    const notice = pick(draw({ ui }), 'p.notice');
    expect(notice.hidden).toBe(false);
    expect(notice.textContent).toBe('通知の文言');
    expect(notice.getAttribute('role')).toBe(role);
    expect(notice.classList.contains(kind)).toBe(true);
  });

  it('renderAdminApp_pendingUndo_showsToastAboveTabBar', () => {
    const root = draw({ pending: { label: 'ラウンド切替', remainingMs: 4200 } });
    const toast = pick(root, '.toast');
    expect(toast.textContent).toContain('「ラウンド切替」を取り消せます（あと5秒）');
    expect(pick(toast, '[data-action="undo"]').textContent).toBe('元に戻す');
    expect(toast.getBoundingClientRect().bottom).toBeLessThanOrEqual(pick(root, 'nav.tabbar').getBoundingClientRect().top + 1);
  });

  it('renderAdminApp_noPendingUndo_hasNoToast', () => {
    expect(draw().querySelector('.toast')).toBeNull();
  });

  it('renderUndoToast_null_returnsNull', () => {
    expect(renderUndoToast(null)).toBeNull();
  });

  it('renderUndoToast_remainingUnderOneSecond_roundsUpToOneSecond', () => {
    expect(renderUndoToast({ label: '枠のOPEN化', remainingMs: 1 })?.textContent).toContain('あと1秒');
  });

  it('renderUndoToast_isStatusRegionWithTextButton', () => {
    const toast = renderUndoToast({ label: '試合表の取込', remainingMs: 10_000 });
    expect(toast?.getAttribute('role')).toBe('status');
    expect(toast?.textContent).toContain('あと10秒');
  });

  it('renderAdminApp_dialogInUi_isOpenedAsModalInsideRoot', () => {
    const ui = createAdminUiState();
    ui.dialog = { kind: 'DLG-2', target: 3, busy: false };
    const root = draw({ ui });
    const dialog = pick<HTMLDialogElement>(root, 'dialog');
    expect(dialog.open).toBe(true);
    expect(dialog.matches(':modal')).toBe(true);
  });

  it('renderAdminApp_scopeDialogDlg9_isOpenedAsModalWithCancelFocusedAndThreeChoices', () => {
    const ui = createAdminUiState();
    ui.dialog = { kind: 'DLG-9', slotLabel: 'R2 コートA ペア1', originalName: '山田', newName: '小林', originRound: 2, fromRoundCount: 2, allCount: 3, busy: false };
    const root = draw({ ui });
    const dialog = pick<HTMLDialogElement>(root, 'dialog');
    expect(dialog.matches(':modal')).toBe(true);
    expect(dialog.querySelectorAll('[data-action="rename-scope"]')).toHaveLength(3);
    expect((document.activeElement as HTMLElement).dataset['action']).toBe('dialog-cancel');
  });

  it('renderAdminApp_dialogWhileLoggedOut_isNotShown', () => {
    const ui = createAdminUiState();
    ui.dialog = { kind: 'DLG-8' };
    expect(draw({ session: LOGGED_OUT, ui }).querySelector('dialog')).toBeNull();
  });
});

describe('renderAdminApp: QRコード', () => {
  const nonBlank = (canvas: HTMLCanvasElement): boolean => {
    const data = (canvas.getContext('2d') as CanvasRenderingContext2D).getImageData(0, 0, canvas.width, canvas.height).data;
    return data.some((value, index) => index % 4 === 0 && value === 0);
  };
  const waitFor = async (condition: () => boolean): Promise<void> => {
    for (let attempt = 0; attempt < 100 && !condition(); attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
  };

  it('renderAdminApp_practiceShareView_drawsQrIntoCanvas_DDQR6', async () => {
    const ui = createAdminUiState();
    ui.practice.view = 'share';
    const root = draw({ route: 'practice', mode: 'practice', ui });
    const canvas = pick<HTMLCanvasElement>(root, '#qr-canvas');
    await waitFor(() => nonBlank(canvas));
    expect(nonBlank(canvas)).toBe(true);
    expect(canvas.hidden).toBe(false);
  });

  it('renderAdminApp_shareRoute_drawsQrIntoCanvas', async () => {
    const root = draw({ route: 'share' });
    const canvas = pick<HTMLCanvasElement>(root, 'canvas.qr-canvas');
    await waitFor(() => nonBlank(canvas));
    expect(nonBlank(canvas)).toBe(true);
    expect(canvas.hidden).toBe(false);
    expect(pick(root, '[data-qr-error]').hidden).toBe(true);
  });

  it('renderAdminApp_qrFailure_showsMessageHidesCanvasAndKeepsUrl', async () => {
    const root = draw({ route: 'share', publicUrl: '' });
    await waitFor(() => !pick(root, '[data-qr-error]').hidden);
    expect(pick(root, '[data-qr-error]').hidden).toBe(false);
    expect(pick(root, '[data-qr-error]').textContent).toBe('QRコードを作成できませんでした。URLをコピーして共有してください');
    expect(pick<HTMLCanvasElement>(root, 'canvas.qr-canvas').hidden).toBe(true);
    expect(root.querySelector('#public-url')).not.toBeNull();
  });

  it('renderAdminApp_otherRoutes_doNotDrawQr', () => {
    expect(draw({ route: 'progress' }).querySelector('canvas')).toBeNull();
  });
});

describe('renderAdminApp: 再描画でのフォーカス維持', () => {
  it('renderAdminApp_rerender_keepsFocusOnSameSlotButton', () => {
    const root = mountAdminRoot();
    const ctx = contextOf({ route: 'edit' });
    renderAdminApp(root, ctx);
    const target = pick<HTMLButtonElement>(root, '[data-action="slot-menu"][data-court="B"][data-position="1"]');
    target.focus();
    renderAdminApp(root, ctx);
    const active = document.activeElement as HTMLElement;
    expect(active).not.toBe(target);
    expect([active.dataset['action'], active.dataset['court'], active.dataset['position']]).toEqual(['slot-menu', 'B', '1']);
  });

  it('renderAdminApp_rerender_keepsFocusAndSelectionInSettingsInput', () => {
    const root = mountAdminRoot();
    const ctx = contextOf({ route: 'settings', ui: settingsUi() });
    renderAdminApp(root, ctx);
    const input = pick<HTMLInputElement>(root, '#field-eventName');
    input.focus();
    input.setSelectionRange(1, 2);
    renderAdminApp(root, ctx);
    const active = document.activeElement as HTMLInputElement;
    expect(active.id).toBe('field-eventName');
    expect([active.selectionStart, active.selectionEnd]).toEqual([1, 2]);
  });

  it('renderAdminApp_dialogClosed_returnsFocusToOpener', () => {
    const root = mountAdminRoot();
    const ui = createAdminUiState();
    const ctx = contextOf({ route: 'progress', ui });
    renderAdminApp(root, ctx);
    const chip = pick<HTMLButtonElement>(root, '[data-action="jump-round"][data-round="3"]');
    ui.returnFocusKey = focusKeyOf(chip);
    ui.dialog = { kind: 'DLG-2', target: 3, busy: false };
    renderAdminApp(root, ctx);
    ui.dialog = null;
    renderAdminApp(root, ctx);
    const active = document.activeElement as HTMLElement;
    expect([active.dataset['action'], active.dataset['round']]).toEqual(['jump-round', '3']);
  });

  it('renderAdminApp_rerender_keepsScrollPosition', () => {
    const root = mountAdminRoot();
    root.style.minHeight = '3000px';
    const ctx = contextOf({ route: 'progress' });
    renderAdminApp(root, ctx);
    window.scrollTo(0, 400);
    renderAdminApp(root, ctx);
    expect(window.scrollY).toBe(400);
  });
});

describe('renderAdminApp: 描画失敗と起動エラー', () => {
  it('renderAdminApp_renderThrows_showsFallbackAlertInsteadOfBlankScreen', () => {
    const root = draw({
      route: 'settings',
      ui: settingsUi(),
      previewSchedule: () => {
        throw new Error('描画中の失敗');
      },
    });
    expect(pick(root, '[role="alert"]').textContent).toContain('画面を表示できませんでした。ページを再読み込みしてください');
    expect(root.textContent).not.toContain('描画中の失敗');
  });

  it('renderAdminConfigError_config_showsMessageWithoutSecrets', () => {
    const root = mountAdminRoot();
    renderAdminConfigError(root, 'config');
    expect(pick(root, '[role="alert"]').textContent).toContain('接続設定が不足しているため、運営ページを開始できません');
    expect(root.textContent).not.toMatch(/https?:|sb_|VITE_/);
  });

  it('renderAdminConfigError_unexpected_showsReloadGuidance', () => {
    const root = mountAdminRoot();
    renderAdminConfigError(root, 'unexpected');
    expect(root.textContent).toContain('運営ページを開始できませんでした。ページを再読み込みしてください');
  });
});

describe('focusKeyOf・findByFocusKey', () => {
  it('focusKeyOf_elementWithId_returnsIdSelector', () => {
    const element = document.createElement('input');
    element.id = 'pin-input';
    expect(focusKeyOf(element)).toBe('#pin-input');
  });

  it('focusKeyOf_actionWithDataAttributes_includesThemInOrder', () => {
    const element = document.createElement('button');
    element.dataset['action'] = 'slot-menu';
    element.dataset['round'] = '2';
    element.dataset['court'] = 'B';
    element.dataset['position'] = '1';
    expect(focusKeyOf(element)).toBe('[data-action="slot-menu"][data-round="2"][data-court="B"][data-position="1"]');
  });

  it('focusKeyOf_eventIdAttribute_usesKebabCaseName', () => {
    const element = document.createElement('button');
    element.dataset['action'] = 'make-current';
    element.dataset['eventId'] = 'abc';
    expect(focusKeyOf(element)).toBe('[data-action="make-current"][data-event-id="abc"]');
  });

  it('focusKeyOf_nullOrPlainElement_returnsEmpty', () => {
    expect(focusKeyOf(null)).toBe('');
    expect(focusKeyOf(document.createElement('div'))).toBe('');
  });

  it('findByFocusKey_emptyKey_returnsNull', () => {
    expect(findByFocusKey(document.body, '')).toBeNull();
  });

  it('findByFocusKey_matchingKey_returnsElement', () => {
    const root = mountAdminRoot();
    const button = document.createElement('button');
    button.dataset['action'] = 'undo';
    root.append(button);
    expect(findByFocusKey(root, focusKeyOf(button))).toBe(button);
  });
});

describe('renderAdminApp: レイアウト', () => {
  it.each(['progress', 'edit', 'import', 'share', 'events'] as const)('renderAdminApp_route_%s_at360px_hasNoHorizontalOverflow', (route: AdminRoute) => {
    expect(noHorizontalOverflow(draw({ route }))).toBe(true);
  });

  it.each(['progress', 'edit', 'import', 'share', 'events'] as const)('renderAdminApp_route_%s_at320px_hasNoHorizontalOverflow', (route: AdminRoute) => {
    expect(noHorizontalOverflow(draw({ route }, 320))).toBe(true);
  });

  it('renderAdminApp_settingsRoute_at320px_hasNoHorizontalOverflow', () => {
    expect(noHorizontalOverflow(draw({ route: 'settings', ui: settingsUi() }, 320))).toBe(true);
  });
});

describe('renderAdminApp: 切替・モード未確定（AC-001・004・006・045）', () => {
  const ROUTES_WITH_MODE = [
    ['progress', 'match'],
    ['edit', 'match'],
    ['import', 'match'],
    ['settings', 'match'],
    ['share', 'match'],
    ['events', 'match'],
    ['practice', 'practice'],
  ] as const;
  it.each(ROUTES_WITH_MODE)('renderAdminApp_route_%s_mode_%s_showsModeToggleInHeader_AC001', (route, mode) => {
    const ui = route === 'settings' ? settingsUi() : createAdminUiState();
    const root = draw({ route, mode, ui });
    const options = [...root.querySelectorAll<HTMLElement>('header .mode-toggle button')];
    expect(options.map((option) => option.textContent)).toEqual(['練習', '交流戦']);
    expect(options.map((option) => option.dataset['mode'])).toEqual(['practice', 'match']);
    expect(options.every((option) => option.dataset['action'] === 'switch-tab')).toBe(true);
    expect(options.map((option) => option.getAttribute('aria-pressed'))).toEqual([String(mode === 'practice'), String(mode === 'match')]);
    expect(pick(root, 'header').querySelector('.mode-toggle')?.getAttribute('aria-label')).toBe('表示の切替');
  });
  it.each([undefined, 'unselected'] as const)('renderAdminApp_modeUnresolved_%s_pressesNeitherToggleOption', (mode) => {
    const root = draw({ mode });
    expect(root.querySelectorAll('.mode-toggle [aria-pressed="true"]')).toHaveLength(0);
    expect(root.querySelectorAll('.mode-toggle button')).toHaveLength(2);
  });
  it.each(ROUTES_WITH_MODE)('renderAdminApp_route_%s_hasNoModeSwitchLinkNorModeScreen_AC004', (route, mode) => {
    const root = draw({ route, mode, ui: route === 'settings' ? settingsUi() : createAdminUiState() });
    expect(root.textContent).not.toContain('モード切替');
    expect(root.querySelector('a[href="#/mode"]')).toBeNull();
    expect(root.querySelector('[data-action="select-mode"]')).toBeNull();
  });
  it.each([undefined, 'unselected'] as const)('renderAdminApp_modeUnresolved_%s_showsLoadingWithoutBottomTabBar', (mode) => {
    const root = draw({ mode });
    expect(root.querySelectorAll('.skeleton').length).toBeGreaterThan(0);
    expect(pick(root, 'main p[role="status"]').textContent).toBe('読み込み中…');
    expect(root.querySelector('nav.tabbar')).toBeNull();
    expect(root.querySelector('[data-action="next-round"]')).toBeNull();
  });
  it('renderAdminApp_modeUnresolvedWithLoadFailed_showsGuidanceMessage', () => {
    const root = draw({ mode: 'unselected', modeLoadFailed: true });
    expect(pick(root, 'main p.warn').textContent).toBe('現在の表示を確認できませんでした。上のタブから「練習」か「交流戦」を選んでください');
    expect(root.querySelector('.skeleton')).toBeNull();
    expect(root.querySelector('nav.tabbar')).toBeNull();
    expect(root.querySelectorAll('.mode-toggle button')).toHaveLength(2);
  });
  it('renderAdminApp_modeResolvedWithLoadFailedFlag_ignoresFlag', () => {
    const root = draw({ mode: 'match', modeLoadFailed: true });
    expect(root.querySelector('[data-action="next-round"]')).not.toBeNull();
  });
  it('renderAdminApp_practiceRouteWithModeUnresolved_showsLoadingNotPractice', () => {
    const root = draw({ route: 'practice', mode: 'unselected' });
    expect(root.querySelector('.practice')).toBeNull();
    expect(root.querySelector('nav.tabbar')).toBeNull();
    expect(root.textContent).toContain('読み込み中…');
  });
  it.each([undefined, 'unselected', 'practice', 'match'] as const)('renderAdminApp_mode_%s_hasNoEventManagementEntry_AC053', (mode) => {
    const root = draw({ mode });
    expect(root.querySelector('a.event-button')).toBeNull();
    expect(root.querySelector('header a[href="#/events"]')).toBeNull();
    expect(root.querySelector('a[href="#/events"]')).toBeNull();
  });
  it.each(['progress', 'edit', 'import', 'settings'] as const)('renderAdminApp_noEvent_route_%s_showsCreateEventButtonWithoutEventManagementLink_AC053', (route) => {
    const root = draw({ route, mode: 'match', workspace: workspaceOf({ snapshot: null, status: 'Error', error: 'NoEvent' }) });
    expect(pick(root, 'main p.warn').textContent).toBe('現在のイベントがありません');
    expect(root.querySelector('main a')).toBeNull();
    const buttons = [...root.querySelectorAll<HTMLButtonElement>('main button')];
    expect(buttons).toHaveLength(1);
    expect(buttons[0]?.dataset['action']).toBe('new-event');
    expect(buttons[0]?.textContent).toBe('イベントを作る');
  });
  it('renderAdminApp_noEvent_defaultRoute_showsCreateEventButton', () => {
    const root = draw({ workspace: workspaceOf({ snapshot: null, status: 'Error', error: 'NoEvent' }) });
    expect(root.querySelectorAll('main [data-action="new-event"]')).toHaveLength(1);
    expect(root.querySelector('main a')).toBeNull();
  });
  it('renderAdminApp_communicationError_showsReloadButtonOnlyWithoutCreateEvent', () => {
    const root = draw({ mode: 'match', workspace: workspaceOf({ snapshot: null, status: 'Error', error: 'Communication' }) });
    expect(root.querySelector('main [data-action="reload"]')).not.toBeNull();
    expect(root.querySelector('[data-action="new-event"]')).toBeNull();
  });
  it('renderAdminApp_eventExists_hasNoCreateEventEntry', () => {
    for (const route of ['progress', 'edit', 'import', 'settings', 'share'] as const) {
      expect(draw({ route, mode: 'match' }).querySelector('[data-action="new-event"]')).toBeNull();
    }
    expect(draw({ route: 'practice', mode: 'practice' }).querySelector('[data-action="new-event"]')).toBeNull();
    expect(draw({ mode: 'unselected' }).querySelector('[data-action="new-event"]')).toBeNull();
  });
  it('renderAdminApp_noEventWithModeUnselected_showsNoEventsLink', () => {
    const root = draw({ mode: 'unselected', workspace: workspaceOf({ snapshot: null, status: 'Error', error: 'NoEvent' }) });
    expect(root.querySelector('main a.link-button')).toBeNull();
  });
});
describe('renderAdminApp: 練習（ログイン必須。AC-035）', () => {
  it('renderAdminApp_practiceRouteLoggedIn_showsHeaderToggleAndPracticeScreen', () => {
    const root = draw({ route: 'practice', mode: 'practice' });
    expect(root.querySelector('header [data-action="logout"]')).not.toBeNull();
    expect(root.querySelector('header .mode-toggle')).not.toBeNull();
    expect(root.querySelector('.practice')).not.toBeNull();
  });
  it('renderAdminApp_practiceRoute_hasNoEventManagementEntry_AC033', () => {
    const root = draw({ route: 'practice', mode: 'practice' });
    expect(root.querySelector('a.event-button')).toBeNull();
    expect(root.querySelector('header a[href="#/events"]')).toBeNull();
  });
  it.each(['progress', 'edit', 'events'] as const)('renderAdminApp_matchRoute_%s_hasNoEventManagementEntry_AC053', (route) => {
    expect(draw({ route, mode: 'match' }).querySelector('header a[href="#/events"]')).toBeNull();
  });
  it('renderAdminApp_practiceRoute_showsPracticeBottomTabBarSameLookAsMatch_AC021', () => {
    const root = draw({ route: 'practice', mode: 'practice' });
    const bar = pick(root, 'nav.tabbar');
    expect(bar.getAttribute('role')).toBe('tablist');
    expect(bar.getAttribute('aria-label')).toBe('練習メニュー');
    const tabs = [...bar.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
    expect(tabs.map((tab) => tab.textContent)).toEqual(['▶試合', '☰名簿', '⇄対戦設定', '▣QR']);
    expect(tabs.map((tab) => tab.dataset['view'])).toEqual(['play', 'roster', 'settings', 'share']);
    expect(tabs.every((tab) => tab.dataset['action'] === 'practice-view')).toBe(true);
    expect(getComputedStyle(bar).position).toBe('fixed');
    expect(pick(draw({ route: 'progress', mode: 'match' }), 'nav.tabbar').getAttribute('aria-label')).toBe('運営メニュー');
  });
  it.each(['play', 'roster', 'settings'] as const)('renderAdminApp_practiceView_%s_marksOnlyThatBottomTabSelected', (view) => {
    const ui = createAdminUiState();
    ui.practice.view = view;
    const root = draw({ route: 'practice', mode: 'practice', ui });
    const selected = [...root.querySelectorAll<HTMLElement>('nav.tabbar [aria-selected="true"]')];
    expect(selected.map((tab) => tab.dataset['view'])).toEqual([view]);
    expect(selected[0]?.classList.contains('on')).toBe(true);
  });
  it('renderAdminApp_practiceRoute_isNoLongerShowingClearConfirmDialog', () => {
    const root = draw({ route: 'practice', mode: 'practice' });
    expect(root.querySelector('dialog#practice-clear-dialog')).toBeNull();
    expect(root.querySelector('dialog')).toBeNull();
  });
  it('renderAdminApp_practiceRouteLoggedIn_showsUndoToastAboveBottomTabBar', () => {
    const pending = { label: '名前の変更', remainingMs: 4000 } as unknown as AdminRenderContext['pending'];
    const root = draw({ route: 'practice', mode: 'practice', pending });
    expect(pick(root, '.toast').getBoundingClientRect().bottom).toBeLessThanOrEqual(pick(root, 'nav.tabbar').getBoundingClientRect().top + 1);
  });
  it('renderAdminApp_practiceRouteWithDlg10_isShownAsModal', () => {
    const ui = createAdminUiState();
    ui.dialog = { kind: 'DLG-10' } as unknown as typeof ui.dialog;
    const root = draw({ route: 'practice', mode: 'practice', ui });
    expect(root.querySelectorAll('dialog')).toHaveLength(1);
  });
  it.each(['LoggedOut', 'Verifying', 'Locked'] as const)('renderAdminApp_practiceRouteWithSessionState_%s_showsLoginNotPractice', (state) => {
    const root = draw({ session: { ...LOGGED_OUT, state }, route: 'practice', mode: 'practice' });
    expect(root.querySelector('.practice')).toBeNull();
    expect(root.querySelector('nav.tabbar')).toBeNull();
    expect(root.querySelector('form[data-form="login"]')).not.toBeNull();
  });
  it('renderAdminApp_practiceRoute_rendersSelectedViewFromUiState', () => {
    const ui = createAdminUiState();
    ui.practice.view = 'roster';
    expect(draw({ route: 'practice', mode: 'practice', ui }).querySelector('.practice-roster')).not.toBeNull();
  });
  it('renderAdminApp_practiceRouteSaved_showsNoSaveStatusBar_AC060', () => {
    expect(draw({ route: 'practice', mode: 'practice' }).querySelector('#practice-save-status')).toBeNull();
  });
  it('renderAdminApp_practiceRouteLoggedIn_doesNotDrawQrCanvas', () => {
    expect(draw({ route: 'practice', mode: 'practice' }).querySelector('canvas')).toBeNull();
  });
  it('renderAdminApp_practiceRoute_at320pxHasNoHorizontalOverflow', () => {
    expect(noHorizontalOverflow(draw({ route: 'practice', mode: 'practice' }, 320))).toBe(true);
  });
  it('renderAdminApp_matchRoutes_areUnchangedWhenPracticeStateExists', () => {
    const ui = createAdminUiState();
    ui.practice.view = 'roster';
    const root = draw({ route: 'progress', mode: 'match', ui });
    expect(root.querySelector('.practice')).toBeNull();
    expect(root.querySelectorAll('nav.tabbar a')).toHaveLength(5);
  });
});
describe('renderAdminApp: 練習のモーダル（⚙・✐。AC-011〜014）', () => {
  const MEMBER_ID = '00000000-0000-4000-9000-000000000001';
  const GEAR = `#practice-member-gear-${MEMBER_ID}`;
  const EDIT = `#practice-member-edit-${MEMBER_ID}`;
  type Kind = 'settings' | 'edit' | null;
  function modalUi(kind: Kind, returnFocusKey: string | null = null) {
    const ui = createAdminUiState();
    ui.practice.view = 'roster';
    if (kind === 'settings') {
      ui.practice.settingsMemberId = MEMBER_ID;
    }
    if (kind === 'edit') {
      ui.practice.editingMemberId = MEMBER_ID;
      ui.practice.editNameInput = '選手1';
    }
    ui.returnFocusKey = returnFocusKey;
    return ui;
  }
  function practiceCtx(ui: ReturnType<typeof createAdminUiState>): AdminRenderContext {
    return contextOf({ route: 'practice', mode: 'practice', ui });
  }
  it('renderAdminApp_modalClosed_hasNoPracticeModal', () => {
    const root = draw({ route: 'practice', mode: 'practice', ui: modalUi(null) });
    expect(root.querySelector('dialog#practice-modal')).toBeNull();
  });
  it.each(['settings', 'edit'] as const)('renderAdminApp_modal_%s_isOpenedWithShowModal', (kind) => {
    const root = draw({ route: 'practice', mode: 'practice', ui: modalUi(kind) });
    const dialog = pick<HTMLDialogElement>(root, 'dialog#practice-modal');
    expect(dialog.open).toBe(true);
    expect(dialog.dataset['modalKind']).toBe(kind);
    expect(dialog.matches(':modal')).toBe(true);
    expect(root.querySelectorAll('dialog')).toHaveLength(1);
    expect(pick(dialog, '[data-action="practice-modal-close"]').id).toBe('practice-modal-close');
  });
  it('renderAdminApp_modalOnOtherRoutes_isNotDrawn', () => {
    const root = draw({ route: 'progress', mode: 'match', ui: modalUi('settings') });
    expect(root.querySelector('dialog#practice-modal')).toBeNull();
  });
  it('renderAdminApp_settingsModalOpened_focusMovesToFirstControlInsideModal', () => {
    const root = draw({ route: 'practice', mode: 'practice', ui: modalUi('settings', GEAR) });
    const dialog = pick<HTMLDialogElement>(root, 'dialog#practice-modal');
    expect(dialog.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).toBe(dialog.querySelector('button, input, select, [tabindex]'));
  });
  it('renderAdminApp_editModalOpened_focusMovesToNameInput', () => {
    const root = draw({ route: 'practice', mode: 'practice', ui: modalUi('edit', EDIT) });
    expect((document.activeElement as HTMLElement).id).toBe('practice-edit-name');
    expect(pick(root, 'dialog#practice-modal').contains(document.activeElement)).toBe(true);
  });
  it('renderAdminApp_modalOpen_backgroundControlsCannotTakeFocus', () => {
    const root = draw({ route: 'practice', mode: 'practice', ui: modalUi('settings') });
    const background = pick<HTMLButtonElement>(root, GEAR);
    background.focus();
    expect(document.activeElement).not.toBe(background);
  });
  it.each([
    ['settings', GEAR],
    ['edit', EDIT],
  ] as const)('renderAdminApp_modal_%s_closedReturnsFocusToOpenerOnlyOnce', (kind, openerSelector) => {
    const root = mountAdminRoot();
    const ui = modalUi(kind, openerSelector);
    const ctx = practiceCtx(ui);
    renderAdminApp(root, ctx);
    expect(ui.returnFocusKey).toBe(openerSelector);
    ui.practice.settingsMemberId = null;
    ui.practice.editingMemberId = null;
    renderAdminApp(root, ctx);
    expect(root.querySelector('dialog#practice-modal')).toBeNull();
    expect(document.activeElement).toBe(pick(root, openerSelector));
    expect(ui.returnFocusKey).toBeNull();
    (document.activeElement as HTMLElement).blur();
    renderAdminApp(root, ctx);
    expect(document.activeElement).toBe(document.body);
  });
  it('renderAdminApp_modalReRendered_keepsBodyScrollPosition_AC014', () => {
    const style = document.createElement('style');
    style.textContent = '#practice-modal .practice-modal-body { max-height: 80px; overflow-y: auto; }';
    document.head.append(style);
    try {
      const root = mountAdminRoot();
      const ctx = practiceCtx(modalUi('settings'));
      renderAdminApp(root, ctx);
      const body = pick(root, '.practice-modal-body');
      expect(body.scrollHeight).toBeGreaterThan(body.clientHeight);
      body.scrollTop = 40;
      expect(body.scrollTop).toBe(40);
      renderAdminApp(root, ctx);
      expect(pick(root, '.practice-modal-body').scrollTop).toBe(40);
    } finally {
      style.remove();
    }
  });
  it('renderAdminApp_practiceActionsWithoutOnScore_stillDrawsPracticeScreen', () => {
    const root = draw({ route: 'practice', mode: 'practice', practiceActions: { today: '2026-12-05' } });
    expect(root.querySelector('.practice')).not.toBeNull();
    expect(root.querySelector('nav.tabbar')).not.toBeNull();
    expect(root.querySelector('header .mode-toggle')).not.toBeNull();
  });
});

describe('renderAdminApp: パドル・QR の出し分け・ログインのチーム選択（D-026）', () => {
  const TEAMS = {
    status: 'Loaded',
    choices: [teamOf('bay-team', 'ベイチーム'), teamOf('night-owl', 'ナイトオウル')],
  } as const;

  it('renderAdminApp_header_paddleIsFirstAndHasNameAndAction_AC032', () => {
    const header = pick(draw({ teamName: 'ベイサイドPC' }), 'header.admin-header');
    const paddle = header.children[0];
    expect(paddle?.classList.contains('paddle-icon')).toBe(true);
    expect(paddle?.getAttribute('aria-label')).toBe('ピックルボール');
    expect(paddle?.getAttribute('data-action')).toBe('paddle-tap');
  });

  it('renderAdminApp_practiceHeader_alsoHasPaddleFirst_AC032', () => {
    const header = pick(draw({ route: 'practice', mode: 'practice', teamName: 'ベイサイドPC' }), 'header.admin-header');
    expect(header.children[0]?.classList.contains('paddle-icon')).toBe(true);
  });

  it('renderAdminApp_login_hasNoHeaderAndNoPaddle_AC038', () => {
    const root = draw({ session: LOGGED_OUT });
    expect(root.querySelector('.paddle-icon')).toBeNull();
    expect(root.querySelector('header')).toBeNull();
  });

  it.each([
    ['noEvent', { snapshot: null, status: 'Error', error: 'NoEvent' }],
    ['loading', { snapshot: null, status: 'Loading', error: null }],
    ['communicationError', { snapshot: null, status: 'Error', error: 'Communication' }],
  ] as const)('renderAdminApp_shareRoute_%s_stillShowsQrAndUrl_AC020_AC021', (_label, workspace) => {
    const root = draw({ route: 'share', workspace: workspaceOf(workspace) });
    expect(pick<HTMLInputElement>(root, '#public-url').value).toBe('https://example.github.io/pickle_league_manager/');
    expect(root.querySelector('#qr-canvas')).not.toBeNull();
    expect(root.textContent).not.toContain('現在のイベントがありません');
  });

  it('renderAdminApp_progressRouteWithoutEvent_stillShowsNoEventMessage_AC022', () => {
    const root = draw({ route: 'progress', workspace: workspaceOf({ snapshot: null, status: 'Error', error: 'NoEvent' }) });
    expect(root.textContent).toContain('現在のイベントがありません');
    expect(root.querySelector('#public-url')).toBeNull();
  });

  it('renderAdminApp_practiceShareView_showsQrWithPublicUrlEvenWhileLoading_AC026_AC027', async () => {
    const ui = createAdminUiState();
    ui.practice.view = 'share';
    const root = draw({ route: 'practice', mode: 'practice', ui, practice: practiceModelOf({ loadStatus: 'Loading' }) });
    expect(pick<HTMLInputElement>(root, '#public-url').value).toBe('https://example.github.io/pickle_league_manager/');
    expect(root.querySelector('.skeleton')).toBeNull();
    expect(root.querySelectorAll('main')).toHaveLength(1);
    expect(pick(root, '#practice-tab-share').getAttribute('aria-selected')).toBe('true');
  });

  it('renderAdminApp_loginWithTeamChoices_rendersSelectWithNamesAndSelection', () => {
    const ui = createAdminUiState();
    ui.teamIdInput = 'night-owl';
    const root = draw({ session: LOGGED_OUT, ui, teamChoices: TEAMS });
    const select = pick<HTMLSelectElement>(root, '#team-select');
    expect([...select.options].map((option) => option.textContent)).toEqual(['チームを選んでください', 'ベイチーム', 'ナイトオウル']);
    expect(select.value).toBe('night-owl');
    expect(root.querySelector('#team-id-input')).toBeNull();
    expect(pick<HTMLButtonElement>(root, '#login-submit').disabled).toBe(true);
  });

  it('renderAdminApp_loginSelectedTeamNotInList_fallsBackToPlaceholder', () => {
    const ui = createAdminUiState();
    ui.teamIdInput = 'deleted-team';
    const root = draw({ session: LOGGED_OUT, ui, teamChoices: TEAMS });
    expect(pick<HTMLSelectElement>(root, '#team-select').value).toBe('');
  });

  it('renderAdminApp_loginWithoutTeamChoices_isTreatedAsIdle', () => {
    const root = draw({ session: LOGGED_OUT });
    expect(pick<HTMLSelectElement>(root, '#team-select').disabled).toBe(true);
    expect(pick(root, '#team-choice-status').textContent).toContain('読み込んでいます');
  });

  it('renderAdminApp_loginFailedChoices_showsReloadButton', () => {
    const root = draw({ session: LOGGED_OUT, teamChoices: { status: 'Failed', choices: [] } });
    expect(pick(root, '#team-choice-status').textContent).toBe('チームの一覧を読み込めませんでした');
    expect(pick(root, '#team-choices-reload').getAttribute('data-action')).toBe('team-choices-reload');
  });
});
