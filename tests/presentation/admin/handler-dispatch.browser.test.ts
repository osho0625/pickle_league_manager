import { afterEach, describe, expect, it, vi } from 'vitest';
import { confirmDialog, dispatchAction } from '@/presentation/admin/handler-dispatch';
import { newSettingsState } from '@/presentation/admin/handler-forms';
import { openDialog } from '@/presentation/admin/handler-support';
import { buildSnapshot, ref } from '../../support/domain-builders';
import { createHandlerKit } from '../../support/admin-handler-kit';
import { disposeServiceKits } from '../../support/admin-service-kit';
import { cleanupAdminDom } from '../../support/admin-browser-dom';
import { createPracticeHandlerKit } from '../../support/practice-handler-kit';

afterEach(async () => {
  cleanupAdminDom();
  await disposeServiceKits();
});

/** DLG-9（山田→小林。R2 以降2件・すべて3件）。 */
const DLG9 = {
  kind: 'DLG-9',
  slotLabel: 'R2 コートA ペア1',
  originalName: '山田',
  newName: '小林',
  originRound: 2,
  fromRoundCount: 2,
  allCount: 3,
  busy: false,
} as const;

function elementOf(dataset: Readonly<Record<string, string>>): HTMLElement {
  const element = document.createElement('button');
  for (const [key, value] of Object.entries(dataset)) {
    element.dataset[key] = value;
  }
  document.body.append(element);
  return element;
}

describe('confirmDialog', () => {
  it('confirmDialog_noDialog_doesNothing', async () => {
    const { ctx, renders, notices } = createHandlerKit('test/dispatch');
    await confirmDialog(ctx);
    expect(renders.count).toBe(0);
    expect(notices).toEqual([]);
  });

  it('confirmDialog_menuDialogDlg4_doesNothing', async () => {
    const { ctx, ui } = createHandlerKit('test/dispatch');
    ui.dialog = { kind: 'DLG-4', slotLabel: 'R1', currentName: '山田', busy: false };
    await confirmDialog(ctx);
    expect(ui.dialog).not.toBeNull();
  });

  it('confirmDialog_scopeDialogDlg9_doesNothingBecauseChoicesUseTheirOwnButtons', async () => {
    const { ctx, ui, notices } = createHandlerKit('test/dispatch', { snapshot: buildSnapshot() });
    openDialog(ctx, DLG9, { kind: 'rename-scope', ref: ref(2, 'A', 0), newName: '小林' }, '');
    await confirmDialog(ctx);
    expect(ui.dialog).toEqual(DLG9);
    expect(ui.busy).toBe(false);
    expect(notices).toEqual([]);
  });

  it('confirmDialog_whileBusy_isIgnoredToPreventDoubleSubmit', async () => {
    const { ctx, ui, hashes } = createHandlerKit('test/dispatch');
    openDialog(ctx, { kind: 'DLG-8' }, { kind: 'unsaved', destination: '#/edit' }, '');
    ui.busy = true;
    await confirmDialog(ctx);
    expect(ui.dialog).not.toBeNull();
    expect(hashes).toEqual([]);
  });

  it('confirmDialog_dlg8_discardsSettingsDraftClosesAndMovesToDestination', async () => {
    const { ctx, ui, hashes } = createHandlerKit('test/dispatch', { snapshot: buildSnapshot() });
    ui.settings = newSettingsState(buildSnapshot());
    openDialog(ctx, { kind: 'DLG-8' }, { kind: 'unsaved', destination: '#/edit' }, '');
    await confirmDialog(ctx);
    expect(ui.settings).toBeNull();
    expect(ui.dialog).toBeNull();
    expect(hashes).toEqual(['#/edit']);
  });

  it('confirmDialog_dlg8WithMode_discardsDraftAndCallsSwitchTab_AC003', async () => {
    const { ctx, ui, hashes, services } = createHandlerKit('test/dispatch', { snapshot: buildSnapshot() });
    services.mode.restore('match', 'kpc');
    ui.settings = newSettingsState(buildSnapshot());
    openDialog(ctx, { kind: 'DLG-8' }, { kind: 'unsaved', destination: '#/practice', mode: 'practice' }, '');
    await confirmDialog(ctx);
    expect(ui.settings).toBeNull();
    expect(ui.dialog).toBeNull();
    expect(services.mode.current()).toBe('practice');
    expect(hashes).toEqual(['#/practice']);
  });
  it('confirmDialog_dlg8WithoutContext_doesNotMove', async () => {
    const { ctx, ui, hashes } = createHandlerKit('test/dispatch');
    ui.dialog = { kind: 'DLG-8' };
    await confirmDialog(ctx);
    expect(hashes).toEqual([]);
  });

  it('confirmDialog_dlg3_delegatesToMakeCurrentAndClosesDialog', async () => {
    const { ctx, ui } = createHandlerKit('test/dispatch');
    openDialog(ctx, { kind: 'DLG-3', eventName: 'x', busy: false }, { kind: 'make-current', eventId: '11111111-1111-4111-8111-111111111111', eventName: 'x' }, '');
    await confirmDialog(ctx);
    expect(ui.dialog).toBeNull();
  });

  it('confirmDialog_dlg2_delegatesToJumpAndClosesDialog', async () => {
    const { ctx, ui } = createHandlerKit('test/dispatch', { snapshot: buildSnapshot({ currentRound: 1 }) });
    openDialog(ctx, { kind: 'DLG-2', target: 2, busy: false }, { kind: 'jump', target: 2 }, '');
    await confirmDialog(ctx);
    expect(ui.dialog).toBeNull();
  });
});

describe('dispatchAction', () => {
  it('dispatchAction_togglePin_flipsShowPinAndRerenders', () => {
    const { ctx, ui, renders } = createHandlerKit('test/dispatch');
    dispatchAction(ctx, elementOf({ action: 'toggle-pin' }), () => undefined);
    expect(ui.showPin).toBe(true);
    dispatchAction(ctx, elementOf({ action: 'toggle-pin' }), () => undefined);
    expect(ui.showPin).toBe(false);
    expect(renders.count).toBe(2);
  });

  it.each(['practice', 'match'] as const)('dispatchAction_switchTab_%s_passesModeToSwitchTab', (mode) => {
    const { ctx, services, hashes } = createHandlerKit('test/dispatch');
    services.mode.restore(mode === 'practice' ? 'match' : 'practice', 'kpc');
    dispatchAction(ctx, elementOf({ action: 'switch-tab', mode }), () => undefined);
    expect(services.mode.current()).toBe(mode);
    expect(hashes).toHaveLength(1);
  });
  it('dispatchAction_switchTabWithInvalidMode_isIgnored', () => {
    const { ctx, services, hashes } = createHandlerKit('test/dispatch');
    services.mode.restore('match', 'kpc');
    dispatchAction(ctx, elementOf({ action: 'switch-tab', mode: 'admin' }), () => undefined);
    expect(services.mode.current()).toBe('match');
    expect(hashes).toEqual([]);
  });
  it('dispatchAction_selectMode_isIgnoredBecauseModeSelectScreenIsRemoved', () => {
    const { ctx, services, renders, hashes } = createHandlerKit('test/dispatch');
    services.mode.restore('match', 'kpc');
    dispatchAction(ctx, elementOf({ action: 'select-mode', mode: 'practice' }), () => undefined);
    expect(services.mode.current()).toBe('match');
    expect(renders.count).toBe(0);
    expect(hashes).toEqual([]);
  });
  it('dispatchAction_back_callsGoBackOnly', () => {
    const { ctx, renders } = createHandlerKit('test/dispatch');
    let backs = 0;
    dispatchAction(ctx, elementOf({ action: 'back' }), () => {
      backs += 1;
    });
    expect(backs).toBe(1);
    expect(renders.count).toBe(0);
  });

  it('dispatchAction_closeReview_clearsReviewingAndRerenders', () => {
    const { ctx, ui, renders } = createHandlerKit('test/dispatch');
    ui.reviewing = buildSnapshot();
    dispatchAction(ctx, elementOf({ action: 'close-review' }), () => undefined);
    expect(ui.reviewing).toBeNull();
    expect(renders.count).toBe(1);
  });

  it('dispatchAction_dialogCancel_closesDialog', () => {
    const { ctx, ui } = createHandlerKit('test/dispatch');
    ui.dialog = { kind: 'DLG-8' };
    dispatchAction(ctx, elementOf({ action: 'dialog-cancel' }), () => undefined);
    expect(ui.dialog).toBeNull();
  });

  it.each(['unknown-action', '', 'DIALOG-CANCEL'])('dispatchAction_unknownAction_%j_isIgnored', (action) => {
    const { ctx, renders, notices } = createHandlerKit('test/dispatch');
    dispatchAction(ctx, elementOf({ action }), () => undefined);
    expect(renders.count).toBe(0);
    expect(notices).toEqual([]);
  });

  it('dispatchAction_elementWithoutAction_isIgnored', () => {
    const { ctx, renders } = createHandlerKit('test/dispatch');
    dispatchAction(ctx, elementOf({}), () => undefined);
    expect(renders.count).toBe(0);
  });

  it('dispatchAction_jumpRoundAndSelectEditRound_routeToTheirHandlers', () => {
    const { ctx, ui } = createHandlerKit('test/dispatch', { snapshot: buildSnapshot({ currentRound: 1 }) });
    dispatchAction(ctx, elementOf({ action: 'select-edit-round', round: '2' }), () => undefined);
    expect(ui.editRound).toBe(2);
    dispatchAction(ctx, elementOf({ action: 'jump-round', round: '3' }), () => undefined);
    expect(ui.dialog).toMatchObject({ kind: 'DLG-2', target: 3 });
  });

  it('dispatchAction_slotMenuAndAssign_openSlotDialogs', () => {
    const { ctx, ui } = createHandlerKit('test/dispatch', { snapshot: buildSnapshot({ currentRound: 2 }) });
    dispatchAction(ctx, elementOf({ action: 'slot-menu', round: '2', court: 'A', position: '0' }), () => undefined);
    expect(ui.dialog?.kind).toBe('DLG-4');
    dispatchAction(ctx, elementOf({ action: 'assign-slot', round: '2', court: 'B', position: '3' }), () => undefined);
    expect(ui.dialog?.kind).toBe('DLG-6');
  });

  it('dispatchAction_newEventAndMakeCurrent_openTheirDialogs', () => {
    const { ctx, ui } = createHandlerKit('test/dispatch');
    dispatchAction(ctx, elementOf({ action: 'new-event' }), () => undefined);
    expect(ui.dialog?.kind).toBe('DLG-7');
    dispatchAction(ctx, elementOf({ action: 'make-current', eventId: '11111111-1111-4111-8111-111111111111', eventName: '秋' }), () => undefined);
    expect(ui.dialog).toMatchObject({ kind: 'DLG-3', eventName: '秋' });
  });

  it('dispatchAction_renameScope_routesToChooseRenameScopeAndStartsSaving', () => {
    const { ctx, ui } = createHandlerKit('test/dispatch', { snapshot: buildSnapshot() });
    openDialog(ctx, DLG9, { kind: 'rename-scope', ref: ref(2, 'A', 0), newName: '小林' }, '');
    dispatchAction(ctx, elementOf({ action: 'rename-scope', scope: 'ALL' }), () => undefined);
    expect(ui.dialog).toMatchObject({ kind: 'DLG-9', busy: true });
    expect(ui.busy).toBe(true);
  });

  it('dispatchAction_renameScopeWithInvalidScope_isIgnored', () => {
    const { ctx, ui } = createHandlerKit('test/dispatch', { snapshot: buildSnapshot() });
    openDialog(ctx, DLG9, { kind: 'rename-scope', ref: ref(2, 'A', 0), newName: '小林' }, '');
    dispatchAction(ctx, elementOf({ action: 'rename-scope', scope: 'EVERYWHERE' }), () => undefined);
    expect(ui.dialog).toEqual(DLG9);
    expect(ui.busy).toBe(false);
  });

  it('dispatchAction_logout_clearsSession', () => {
    const { ctx, services } = createHandlerKit('test/dispatch');
    dispatchAction(ctx, elementOf({ action: 'logout' }), () => undefined);
    expect(services.session.model().state).toBe('LoggedOut');
  });

  it('dispatchAction_commitImportWithoutPreview_doesNothing', () => {
    const { ctx, ui } = createHandlerKit('test/dispatch', { snapshot: buildSnapshot() });
    dispatchAction(ctx, elementOf({ action: 'commit-import' }), () => undefined);
    expect(ui.dialog).toBeNull();
  });
});
describe('dispatchAction（練習の振り分け。D-084）', () => {
  it('dispatchAction_practiceView_switchesViewAndRerenders', () => {
    const { ctx, renders } = createPracticeHandlerKit('test/dispatch');
    dispatchAction(ctx, elementOf({ action: 'practice-view', view: 'roster' }), () => undefined);
    expect(ctx.ui.practice.view).toBe('roster');
    expect(renders.count).toBe(1);
  });
  it('dispatchAction_practiceActionWhileLoggedOut_stillWorks_AC001', () => {
    const { ctx } = createPracticeHandlerKit('test/dispatch', { loggedIn: false });
    dispatchAction(ctx, elementOf({ action: 'practice-view', view: 'roster' }), () => undefined);
    expect(ctx.ui.practice.view).toBe('roster');
  });
  it.each(['practice-unknown', 'practice-', 'practice-VIEW'])('dispatchAction_unknownPracticeAction_%j_isIgnoredAndNotPassedToExistingActions', (action) => {
    const { ctx, renders, notices } = createPracticeHandlerKit('test/dispatch');
    const before = ctx.ui.practice.view;
    dispatchAction(ctx, elementOf({ action }), () => undefined);
    expect(ctx.ui.practice.view).toBe(before);
    expect(renders.count).toBe(0);
    expect(notices).toEqual([]);
  });
  it('dispatchAction_practiceViewWithInvalidView_isIgnored', () => {
    const { ctx, renders } = createPracticeHandlerKit('test/dispatch');
    const before = ctx.ui.practice.view;
    dispatchAction(ctx, elementOf({ action: 'practice-view', view: 'admin' }), () => undefined);
    expect(ctx.ui.practice.view).toBe(before);
    expect(renders.count).toBe(0);
  });
  it('dispatchAction_practiceMemberRemoveWithTamperedId_isIgnored', () => {
    const { ctx, renders } = createPracticeHandlerKit('test/dispatch');
    dispatchAction(ctx, elementOf({ action: 'practice-member-remove', member: '1; DROP' }), () => undefined);
    expect(renders.count).toBe(0);
  });
  it('dispatchAction_existingActionsWithPracticeKit_keepTheirResult', () => {
    const { ctx, renders } = createPracticeHandlerKit('test/dispatch');
    dispatchAction(ctx, elementOf({ action: 'toggle-pin' }), () => undefined);
    expect(ctx.ui.showPin).toBe(true);
    expect(renders.count).toBe(1);
  });
});

describe('dispatchAction（チーム一覧の再読み込み。D-023）', () => {
  it('dispatchAction_teamChoicesReload_startsLoadRerendersAndEndsLoadedWhenReaderSucceeds', async () => {
    const { ctx, services, teamChoiceReader, teamChoicesReady, renders } = createHandlerKit('test/dispatch');
    await teamChoicesReady;
    expect(services.teamChoices.model().status).toBe('Loaded');
    expect(teamChoiceReader.calls).toBe(1);
    dispatchAction(ctx, elementOf({ action: 'team-choices-reload' }), () => undefined);
    // 同期の時点で読み込みを始め、「読み込み中」を描いている
    expect(services.teamChoices.model().status).toBe('Loading');
    expect(renders.count).toBe(1);
    expect(teamChoiceReader.calls).toBe(2);
    await vi.waitFor(() => expect(services.teamChoices.model().status).toBe('Loaded'));
    expect(services.teamChoices.model().choices).toHaveLength(2);
  });

  it('dispatchAction_teamChoicesReload_afterFailure_recoversToLoaded', async () => {
    const { ctx, services, teamChoiceReader, teamChoicesReady } = createHandlerKit('test/dispatch');
    await teamChoicesReady;
    teamChoiceReader.setFailing(true);
    dispatchAction(ctx, elementOf({ action: 'team-choices-reload' }), () => undefined);
    await vi.waitFor(() => expect(services.teamChoices.model().status).toBe('Failed'));
    teamChoiceReader.setFailing(false);
    dispatchAction(ctx, elementOf({ action: 'team-choices-reload' }), () => undefined);
    await vi.waitFor(() => expect(services.teamChoices.model().status).toBe('Loaded'));
    expect(teamChoiceReader.calls).toBe(3);
  });

  it('dispatchAction_teamChoicesReload_doesNotTouchOtherState', async () => {
    const { ctx, ui, services, hashes, notices, teamChoicesReady } = createHandlerKit('test/dispatch');
    await teamChoicesReady;
    ui.teamIdInput = 'bay-team';
    ui.pinInput = 'x'.repeat(8);
    dispatchAction(ctx, elementOf({ action: 'team-choices-reload' }), () => undefined);
    await vi.waitFor(() => expect(services.teamChoices.model().status).toBe('Loaded'));
    expect(ui.showPin).toBe(false);
    expect(ui.teamIdInput).toBe('bay-team');
    expect(ui.pinInput).toBe('x'.repeat(8));
    expect(hashes).toEqual([]);
    expect(notices).toEqual([]);
  });

  it.each(['team-choices-reloads', 'TEAM-CHOICES-RELOAD', 'team-reload'])('dispatchAction_similarAction_%j_isIgnoredAndDoesNotReload', async (action) => {
    const { ctx, renders, teamChoiceReader, teamChoicesReady } = createHandlerKit('test/dispatch');
    await teamChoicesReady;
    dispatchAction(ctx, elementOf({ action }), () => undefined);
    expect(renders.count).toBe(0);
    expect(teamChoiceReader.calls).toBe(1);
  });

  it('dispatchAction_paddleTap_isIgnoredBecauseBindPaddleOwnsIt', async () => {
    const { ctx, renders, hashes, notices, teamChoicesReady } = createHandlerKit('test/dispatch');
    await teamChoicesReady;
    dispatchAction(ctx, elementOf({ action: 'paddle-tap' }), () => undefined);
    expect(renders.count).toBe(0);
    expect(hashes).toEqual([]);
    expect(notices).toEqual([]);
  });
});
