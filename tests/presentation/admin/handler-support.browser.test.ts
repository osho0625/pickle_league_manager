import { afterEach, describe, expect, it } from 'vitest';
import { AdminOperationError } from '@/application/admin/admin-operation-error';
import {
  attempt,
  closeDialog,
  downloadBlob,
  openDialog,
  requireSnapshot,
  settleInputDialog,
  showDialogError,
  slotLabelOf,
  slotRefOf,
  withBusy,
} from '@/presentation/admin/handler-support';
import { buildSnapshot, ref } from '../../support/domain-builders';
import { createHandlerKit } from '../../support/admin-handler-kit';
import { disposeServiceKits } from '../../support/admin-service-kit';
import { cleanupAdminDom } from '../../support/admin-browser-dom';

afterEach(async () => {
  cleanupAdminDom();
  await disposeServiceKits();
});

function slotElement(round: string, court: string, position: string): HTMLElement {
  const element = document.createElement('button');
  element.dataset['round'] = round;
  element.dataset['court'] = court;
  element.dataset['position'] = position;
  return element;
}

describe('slotRefOf・slotLabelOf', () => {
  it('slotRefOf_validAttributes_returnsSlotRef', () => {
    const result = slotRefOf(slotElement('2', 'B', '3'));
    expect(result?.round.value).toBe(2);
    expect(result?.court.letter).toBe('B');
    expect(result?.position.index).toBe(3);
  });

  it.each([
    ['0', 'A', '0'],
    ['31', 'A', '0'],
    ['x', 'A', '0'],
    ['1', 'Z', '0'],
    ['1', '', '0'],
    ['1', 'A', '4'],
    ['1', 'A', '-1'],
    ['1', 'A', ''],
  ])('slotRefOf_invalidAttributes_%s_%s_%s_returnsNull', (round, court, position) => {
    expect(slotRefOf(slotElement(round, court, position))).toBeNull();
  });

  it('slotRefOf_missingAttributes_returnsNull', () => {
    expect(slotRefOf(document.createElement('button'))).toBeNull();
  });

  it.each([
    [ref(1, 'A', 0), 'R1 コートA ペア1'],
    [ref(1, 'A', 1), 'R1 コートA ペア1'],
    [ref(2, 'B', 2), 'R2 コートB ペア2'],
    [ref(30, 'F', 3), 'R30 コートF ペア2'],
  ])('slotLabelOf_%#_returnsLabel', (slot, expected) => {
    expect(slotLabelOf(slot)).toBe(expected);
  });
});

describe('requireSnapshot', () => {
  it('requireSnapshot_available_returnsItWithoutNotice', () => {
    const snapshot = buildSnapshot();
    const { ctx, notices } = createHandlerKit('test/support', { snapshot });
    expect(requireSnapshot(ctx)).toBe(snapshot);
    expect(notices).toEqual([]);
  });

  it('requireSnapshot_missing_notifiesErrorAndReturnsNull', () => {
    const { ctx, notices } = createHandlerKit('test/support');
    expect(requireSnapshot(ctx)).toBeNull();
    expect(notices).toEqual([{ text: '試合表を取得できていません。再読み込みしてください', kind: 'error' }]);
  });
});

describe('openDialog・closeDialog・showDialogError', () => {
  it('openDialog_setsDialogContextAndFocusKeyThenRerenders', () => {
    const { ctx, ui, renders } = createHandlerKit('test/support');
    openDialog(ctx, { kind: 'DLG-8' }, { kind: 'unsaved', destination: '#/edit' }, '[data-action="x"]');
    expect(ui.dialog).toEqual({ kind: 'DLG-8' });
    expect(ui.dialogContext).toEqual({ kind: 'unsaved', destination: '#/edit' });
    expect(ui.returnFocusKey).toBe('[data-action="x"]');
    expect(renders.count).toBe(1);
  });

  it('openDialog_withRenameScopeContext_keepsOriginSlotAndNewNameUntilClosed', () => {
    const { ctx, ui } = createHandlerKit('test/support');
    const origin = ref(2, 'B', 1);
    openDialog(ctx, { kind: 'DLG-8' }, { kind: 'rename-scope', ref: origin, newName: '佐々木' }, '[data-action="slot-rename"]');
    expect(ui.dialogContext).toEqual({ kind: 'rename-scope', ref: origin, newName: '佐々木' });
    closeDialog(ctx);
    expect(ui.dialogContext).toBeNull();
  });

  it('openDialog_withEmptyFocusKey_storesNull', () => {
    const { ctx, ui } = createHandlerKit('test/support');
    openDialog(ctx, { kind: 'DLG-8' }, null, '');
    expect(ui.returnFocusKey).toBeNull();
  });

  it('closeDialog_clearsDialogAndContextAndRerenders', () => {
    const { ctx, ui, renders } = createHandlerKit('test/support');
    openDialog(ctx, { kind: 'DLG-8' }, null, '');
    closeDialog(ctx);
    expect([ui.dialog, ui.dialogContext]).toEqual([null, null]);
    expect(renders.count).toBe(2);
  });

  it.each([
    [{ kind: 'DLG-7', draft: '', error: null, busy: false }],
    [{ kind: 'DLG-5', currentName: 'a', draft: 'a', rosterNames: [], warning: null, error: null, busy: false }],
  ] as const)('showDialogError_inputDialog_%#_setsAndClearsError', (dialog) => {
    const { ctx, ui } = createHandlerKit('test/support');
    ui.dialog = dialog;
    showDialogError(ctx, '入力してください');
    expect(ui.dialog).toMatchObject({ error: '入力してください' });
    showDialogError(ctx, '');
    expect(ui.dialog).toMatchObject({ error: null });
  });

  it('showDialogError_nonInputDialog_doesNothing', () => {
    const { ctx, ui, renders } = createHandlerKit('test/support');
    ui.dialog = { kind: 'DLG-8' };
    showDialogError(ctx, '入力してください');
    expect(ui.dialog).toEqual({ kind: 'DLG-8' });
    expect(renders.count).toBe(0);
  });

  it('showDialogError_noDialog_doesNothing', () => {
    const { ctx, ui } = createHandlerKit('test/support');
    showDialogError(ctx, 'x');
    expect(ui.dialog).toBeNull();
  });
});

describe('settleInputDialog', () => {
  const dlg7 = { kind: 'DLG-7', draft: '', error: null, busy: false } as const;

  it('settleInputDialog_unexpectedNull_showsGenericMessage', () => {
    const { ctx, ui } = createHandlerKit('test/support');
    ui.dialog = dlg7;
    settleInputDialog(ctx, null, 'イベント名');
    expect(ui.dialog).toMatchObject({ error: '保存できませんでした。もう一度お試しください' });
  });

  it('settleInputDialog_validation_showsFirstIssueMessageUsingLabel', () => {
    const { ctx, ui } = createHandlerKit('test/support');
    ui.dialog = dlg7;
    settleInputDialog(ctx, new AdminOperationError('Validation', { issues: [{ field: 'eventName', code: 'REQUIRED' }] }), 'イベント名');
    expect(ui.dialog).toMatchObject({ error: '入力してください' });
  });

  it('settleInputDialog_communication_keepsDialogOpenWithRetryMessage', () => {
    const { ctx, ui } = createHandlerKit('test/support');
    ui.dialog = dlg7;
    settleInputDialog(ctx, new AdminOperationError('Communication'), 'イベント名');
    expect(ui.dialog).toMatchObject({ kind: 'DLG-7', error: '保存できませんでした（通信エラー）。もう一度お試しください' });
  });

  it('settleInputDialog_conflict_closesDialog', () => {
    const { ctx, ui } = createHandlerKit('test/support');
    ui.dialog = dlg7;
    settleInputDialog(ctx, new AdminOperationError('Conflict', { code: 'SLOT_NOT_OPEN' }), '名前');
    expect(ui.dialog).toBeNull();
  });

  it('settleInputDialog_validationWithoutIssues_fallsBackToKindMessageAndCloses', () => {
    const { ctx, ui } = createHandlerKit('test/support');
    ui.dialog = dlg7;
    settleInputDialog(ctx, new AdminOperationError('Validation'), '名前');
    expect(ui.dialog).toBeNull();
  });
});

describe('attempt', () => {
  it('attempt_success_returnsValueWithoutNotice', async () => {
    const { ctx, notices } = createHandlerKit('test/support');
    expect(await attempt(ctx, () => Promise.resolve(42))).toEqual({ ok: true, value: 42 });
    expect(notices).toEqual([]);
  });

  it('attempt_validationError_returnsFailureWithoutNotice', async () => {
    const { ctx, notices } = createHandlerKit('test/support');
    const error = new AdminOperationError('Validation', { issues: [{ field: 'x', code: 'REQUIRED' }] });
    const result = await attempt(ctx, () => Promise.reject(error));
    expect(result).toEqual({ ok: false, error });
    expect(notices).toEqual([]);
  });

  it.each([
    ['Communication', '保存できませんでした（通信エラー）。もう一度お試しください'],
    ['Conflict', '他の運営者の変更により操作できませんでした。最新の内容を表示しています'],
    ['Unexpected', '保存できませんでした。もう一度お試しください'],
    ['ServiceUnavailable', 'サービスを利用できません。運営の管理者に連絡してください'],
  ] as const)('attempt_%s_notifiesErrorMessage', async (kind, text) => {
    const { ctx, notices } = createHandlerKit('test/support');
    const result = await attempt(ctx, () => Promise.reject(new AdminOperationError(kind)));
    expect(result.ok).toBe(false);
    expect(notices).toEqual([{ text, kind: 'error' }]);
  });

  it('attempt_pinRejected_closesDialogAndClearsLoginCommunicationFlag', async () => {
    const { ctx, ui } = createHandlerKit('test/support');
    ui.dialog = { kind: 'DLG-8' };
    ui.dialogContext = { kind: 'unsaved', destination: '#/edit' };
    ui.loginCommunicationError = true;
    await attempt(ctx, () => Promise.reject(new AdminOperationError('PinRejected')));
    expect([ui.dialog, ui.dialogContext, ui.loginCommunicationError]).toEqual([null, null, false]);
  });

  it('attempt_unexpectedException_notifiesGenericErrorAndReturnsNullError', async () => {
    const { ctx, notices } = createHandlerKit('test/support');
    const result = await attempt(ctx, () => Promise.reject(new TypeError('内部エラーの詳細')));
    expect(result).toEqual({ ok: false, error: null });
    expect(notices).toEqual([{ text: '保存できませんでした。もう一度お試しください', kind: 'error' }]);
    expect(JSON.stringify(notices)).not.toContain('内部エラーの詳細');
  });
});

describe('withBusy', () => {
  it('withBusy_success_disablesWhileRunningThenShowsSavedTime', async () => {
    const { ctx, ui, renders } = createHandlerKit('test/support');
    const result = await withBusy(ctx, ref(1, 'A', 0), () => Promise.resolve('ok'));
    expect(result).toEqual({ ok: true, value: 'ok' });
    expect(renders.busyAtRender).toEqual([true, false]);
    expect(ui.busy).toBe(false);
    expect(ui.busyRef).toBeNull();
    expect(ui.editStatusText).toBe('保存しました 19:30');
  });

  it('withBusy_duringWork_exposesBusyAndSlotRef', async () => {
    const { ctx, ui } = createHandlerKit('test/support');
    const target = ref(2, 'B', 3);
    let seen: { busy: boolean; same: boolean; text: string } | null = null;
    await withBusy(ctx, target, () => {
      seen = { busy: ui.busy, same: ui.busyRef === target, text: ui.editStatusText };
      return Promise.resolve(1);
    });
    expect(seen).toEqual({ busy: true, same: true, text: '保存中…' });
  });

  it('withBusy_failure_resetsBusyAndClearsStatus', async () => {
    const { ctx, ui, notices } = createHandlerKit('test/support');
    const result = await withBusy(ctx, null, () => Promise.reject(new AdminOperationError('Communication')));
    expect(result.ok).toBe(false);
    expect([ui.busy, ui.busyRef, ui.editStatusText]).toEqual([false, null, '']);
    expect(notices).toHaveLength(1);
  });
});

describe('downloadBlob', () => {
  it('downloadBlob_clicksHiddenAnchorWithFileNameAndBlobUrlThenRemovesIt', async () => {
    const seen: { download: string; href: string; text: string }[] = [];
    const listener = (event: Event): void => {
      const anchor = event.target;
      if (anchor instanceof HTMLAnchorElement && anchor.download !== '') {
        event.preventDefault();
        void fetch(anchor.href)
          .then((response) => response.text())
          .then((text) => seen.push({ download: anchor.download, href: anchor.href, text }));
      }
    };
    document.addEventListener('click', listener, true);
    try {
      downloadBlob(new Blob(['こんにちは'], { type: 'text/plain' }), 'メモ.txt');
      await new Promise((resolve) => setTimeout(resolve, 100));
    } finally {
      document.removeEventListener('click', listener, true);
    }
    expect(seen).toHaveLength(1);
    expect(seen[0]?.download).toBe('メモ.txt');
    expect(seen[0]?.href.startsWith('blob:')).toBe(true);
    expect(seen[0]?.text).toBe('こんにちは');
    expect(document.querySelector('a[download]')).toBeNull();
  });
});
describe('AdminServices.teamChoices（D-021）', () => {
  it('createHandlerKit_defaultServices_hasTeamChoicesLoadedWithTwoTeams', async () => {
    const { services, teamChoicesReady } = createHandlerKit('test/handler-support-team-choices');
    await teamChoicesReady;
    const model = services.teamChoices.model();
    expect(model.status).toBe('Loaded');
    expect(model.choices.map((team) => team.id.value)).toEqual(['bay-team', 'night-owl']);
    expect(model.choices.map((team) => team.displayName.value)).toEqual(['ベイチーム', 'ナイトオウル']);
    expect(services.teamChoices.contains('bay-team')).toBe(true);
    expect(services.teamChoices.contains('unknown-team')).toBe(false);
  });

  it('createHandlerKit_teamChoiceReader_isTheOneTheServiceReads', async () => {
    const { services, teamChoiceReader, teamChoicesReady } = createHandlerKit('test/handler-support-team-choices-reader');
    await teamChoicesReady;
    expect(teamChoiceReader.calls).toBe(1);
    teamChoiceReader.setFailing(true);
    await services.teamChoices.load();
    expect(services.teamChoices.model().status).toBe('Failed');
    expect(teamChoiceReader.calls).toBe(2);
  });
});
