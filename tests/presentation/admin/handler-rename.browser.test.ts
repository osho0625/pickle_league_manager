import { afterEach, describe, expect, it } from 'vitest';
import type { EditOutcome } from '@/application/admin/match-table-edit-service';
import { openRenameDialog, openSlotDialog } from '@/presentation/admin/handler-actions';
import { chooseRenameScope, renameNoticeOf, saveRename, type RenameTarget } from '@/presentation/admin/handler-rename';
import { buildRoster, buildSnapshot, SAMPLE_ROSTER_NAMES } from '../../support/domain-builders';
import { createHandlerKit, type HandlerKit } from '../../support/admin-handler-kit';
import { disposeServiceKits } from '../../support/admin-service-kit';
import { cleanupAdminDom } from '../../support/admin-browser-dom';

/**
 * 名前変更の保存・範囲選択（DLG-9）・通知の文言を、実ブラウザ・実サービス（接続できないホスト）で確かめる。
 * 保存の成功・取り消しの登録・「元に戻す」の一部スキップは handlers.integration.browser.test.ts（試験用Supabase。PENDING-001）で確かめる。
 */
afterEach(async () => {
  cleanupAdminDom();
  await disposeServiceKits();
});

const COMMUNICATION_TEXT = '保存できませんでした（通信エラー）。もう一度お試しください';

/** 何も変わらなかった名前変更の結果（各試験で必要な項目だけ上書きする）。 */
const NOTHING: EditOutcome = {
  warnings: [],
  undoAvailable: false,
  openedSlotCount: 0,
  renamedSlotCount: 0,
  rosterAdded: false,
  rosterRemoved: false,
  absenceRecorded: false,
};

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

/** 枠を押して DLG-4 → DLG-5 まで進め、入力欄に `draft` を入れた状態にする。 */
function openDlg5(kit: HandlerKit, round: number, court: string, position: number, draft: string): void {
  openSlotDialog(kit.ctx, button({ action: 'slot-menu', round: String(round), court, position: String(position) }));
  openRenameDialog(kit.ctx);
  const { dialog } = kit.ui;
  if (dialog?.kind !== 'DLG-5') {
    throw new Error('DLG-5 が開いていません');
  }
  kit.ui.dialog = { ...dialog, draft };
}

/** 山田（R1A0・R2A0・R3A0）の R2 の枠で DLG-9 まで進めた状態。 */
async function openDlg9(snapshot = buildSnapshot({ currentRound: 2 }), draft = '小林'): Promise<HandlerKit> {
  const kit = createHandlerKit('test/rename', { snapshot });
  openDlg5(kit, 2, 'A', 0, draft);
  await saveRename(kit.ctx);
  return kit;
}

/** ちょうど100名の名簿。 */
function fullRoster() {
  const fillers = Array.from({ length: 100 - SAMPLE_ROSTER_NAMES.length }, (_unused, index) => `選手${index + 1}`);
  return buildRoster([...SAMPLE_ROSTER_NAMES, ...fillers]);
}

describe('saveRename（DLG-5 の保存）', () => {
  it('saveRename_sameNameAsBefore_closesDialogWithoutSavingOrNotice', async () => {
    const kit = createHandlerKit('test/rename', { snapshot: buildSnapshot() });
    openDlg5(kit, 1, 'A', 0, ' 山田 ');
    await saveRename(kit.ctx);
    expect(kit.ui.dialog).toBeNull();
    expect(kit.notices).toEqual([]);
    expect(kit.renders.busyAtRender).not.toContain(true);
  });

  it('saveRename_nameAppearsInOtherSlots_opensDlg9WithCountsWithoutSaving', async () => {
    const kit = await openDlg9();
    expect(kit.ui.dialog).toEqual({
      kind: 'DLG-9',
      slotLabel: 'R2 コートA ペア1',
      originalName: '山田',
      newName: '小林',
      originRound: 2,
      fromRoundCount: 2,
      allCount: 3,
      busy: false,
    });
    expect(kit.ui.dialogContext).toMatchObject({ kind: 'rename-scope', newName: '小林' });
    expect(kit.notices).toEqual([]);
    expect(kit.renders.busyAtRender).not.toContain(true);
  });

  it('saveRename_fullWidthName_opensDlg9WithNormalizedNewName', async () => {
    const kit = await openDlg9(buildSnapshot(), ' Ｔａｒｏ ');
    expect(kit.ui.dialog).toMatchObject({ kind: 'DLG-9', newName: 'Taro' });
    expect(kit.ui.dialogContext).toMatchObject({ newName: 'Taro' });
  });

  it('saveRename_nameOnlyInThisSlotWhenServerUnreachable_savesDirectlyAndStaysOpenWithRetryMessage', async () => {
    const kit = createHandlerKit('test/rename', { snapshot: buildSnapshot({ specs: [[1, 'A', ['山田', '佐藤'], ['鈴木', '高橋']]] }) });
    openDlg5(kit, 1, 'A', 0, '加藤');
    await saveRename(kit.ctx);
    expect(kit.ui.dialog).toMatchObject({ kind: 'DLG-5', draft: '加藤', error: COMMUNICATION_TEXT });
    expect(kit.renders.busyAtRender).toContain(true);
    expect(kit.ui.busy).toBe(false);
  });

  it.each([
    ['', '入力してください'],
    ['OPEN', 'OPEN は名前に使えません'],
    ['山・田', '使用できない文字が含まれています'],
  ])('saveRename_invalidName_%j_staysOpenWithError_%s', async (draft, message) => {
    const kit = createHandlerKit('test/rename', { snapshot: buildSnapshot() });
    openDlg5(kit, 2, 'A', 0, draft);
    await saveRename(kit.ctx);
    expect(kit.ui.dialog).toMatchObject({ kind: 'DLG-5', error: message });
    expect(kit.notices).toEqual([]);
  });

  it('saveRename_withoutDlg5_doesNothing', async () => {
    const kit = createHandlerKit('test/rename', { snapshot: buildSnapshot() });
    await saveRename(kit.ctx);
    expect(kit.ui.dialog).toBeNull();
    expect(kit.notices).toEqual([]);
  });
});

describe('chooseRenameScope（DLG-9 の選択）', () => {
  it.each([['BAD'], ['slot'], [undefined]])('chooseRenameScope_invalidScope_%s_isIgnored', async (scope) => {
    const kit = await openDlg9();
    const before = kit.ui.dialog;
    await chooseRenameScope(kit.ctx, button({ action: 'rename-scope', scope }));
    expect(kit.ui.dialog).toBe(before);
    expect(kit.notices).toEqual([]);
  });

  it('chooseRenameScope_fromRoundToNameAlreadyInThoseRounds_closesDialogAndNotifiesRejection', async () => {
    const kit = await openDlg9(buildSnapshot({ currentRound: 2 }), '田中');
    await chooseRenameScope(kit.ctx, button({ action: 'rename-scope', scope: 'FROM_ROUND' }));
    expect(kit.ui.dialog).toBeNull();
    expect(kit.notices).toEqual([{ text: 'R2 にはすでに田中さんがいます（ほか1ラウンド）', kind: 'error' }]);
  });

  it('chooseRenameScope_fromRoundToAbsentName_closesDialogAndNotifiesAbsence', async () => {
    const kit = await openDlg9(buildSnapshot({ roster: buildRoster(SAMPLE_ROSTER_NAMES, [['小林', 3]]) }));
    await chooseRenameScope(kit.ctx, button({ action: 'rename-scope', scope: 'FROM_ROUND' }));
    expect(kit.ui.dialog).toBeNull();
    expect(kit.notices).toEqual([{ text: '小林さんはR3で欠席として記録されています', kind: 'error' }]);
  });

  it('chooseRenameScope_slotToNewNameWhenRosterIsFull_closesDialogAndNotifiesRosterFull', async () => {
    const kit = await openDlg9(buildSnapshot({ roster: fullRoster() }), '新人');
    await chooseRenameScope(kit.ctx, button({ action: 'rename-scope', scope: 'SLOT' }));
    expect(kit.ui.dialog).toBeNull();
    expect(kit.notices).toEqual([
      { text: '名簿がいっぱい（100名）のため、新しい名前に変更できません。試合表・名簿は変わっていません', kind: 'error' },
    ]);
  });

  it.each([['SLOT'], ['FROM_ROUND'], ['ALL']])('chooseRenameScope_%sWhenServerUnreachable_keepsDlg9OpenForRetry', async (scope) => {
    const kit = await openDlg9();
    await chooseRenameScope(kit.ctx, button({ action: 'rename-scope', scope }));
    expect(kit.ui.dialog).toMatchObject({ kind: 'DLG-9', busy: false });
    expect(kit.notices).toEqual([{ text: COMMUNICATION_TEXT, kind: 'error' }]);
    expect(kit.renders.busyAtRender).toContain(true);
  });

  it('chooseRenameScope_whileSaving_isIgnored', async () => {
    const kit = await openDlg9();
    kit.ui.busy = true;
    await chooseRenameScope(kit.ctx, button({ action: 'rename-scope', scope: 'ALL' }));
    expect(kit.ui.dialog).toMatchObject({ kind: 'DLG-9', busy: false });
    expect(kit.notices).toEqual([]);
  });

  it('chooseRenameScope_whileDialogIsBusy_isIgnored', async () => {
    const kit = await openDlg9();
    const { dialog } = kit.ui;
    if (dialog?.kind !== 'DLG-9') {
      throw new Error('DLG-9 が開いていません');
    }
    kit.ui.dialog = { ...dialog, busy: true };
    await chooseRenameScope(kit.ctx, button({ action: 'rename-scope', scope: 'ALL' }));
    expect(kit.notices).toEqual([]);
  });

  it('chooseRenameScope_withoutDlg9_doesNothing', async () => {
    const kit = createHandlerKit('test/rename', { snapshot: buildSnapshot() });
    await chooseRenameScope(kit.ctx, button({ action: 'rename-scope', scope: 'SLOT' }));
    expect(kit.ui.dialog).toBeNull();
    expect(kit.notices).toEqual([]);
  });
});

describe('renameNoticeOf（保存後の通知）', () => {
  const target = (scope: RenameTarget['scope']): RenameTarget => ({ scope, originalName: '山田', newName: '小林', originRound: 2 });

  it('renameNoticeOf_fromRoundWithAbsenceAndRosterAdd_returnsOkWithAllSentences', () => {
    expect(renameNoticeOf(target('FROM_ROUND'), { ...NOTHING, renamedSlotCount: 2, absenceRecorded: true, rosterAdded: true, warnings: ['NOT_IN_ROSTER'] })).toEqual({
      text: 'R2以降の山田の枠を2件、小林に変更しました。山田はR2から欠席になりました。小林を名簿に加えました',
      kind: 'ok',
    });
  });

  it('renameNoticeOf_fromRoundWithoutAbsence_omitsAbsenceSentence', () => {
    expect(renameNoticeOf(target('FROM_ROUND'), { ...NOTHING, renamedSlotCount: 2 })).toEqual({
      text: 'R2以降の山田の枠を2件、小林に変更しました',
      kind: 'ok',
    });
  });

  it('renameNoticeOf_allWithRosterRemoval_returnsOkWithRemovalSentence', () => {
    expect(renameNoticeOf(target('ALL'), { ...NOTHING, renamedSlotCount: 3, rosterRemoved: true })).toEqual({
      text: 'すべてのラウンドの山田の枠を3件、小林に変更しました。山田を名簿から外しました',
      kind: 'ok',
    });
  });

  it('renameNoticeOf_allWithoutRemovalButRosterAdd_appendsRosterAdd', () => {
    expect(renameNoticeOf(target('ALL'), { ...NOTHING, renamedSlotCount: 3, rosterAdded: true })?.text).toBe(
      'すべてのラウンドの山田の枠を3件、小林に変更しました。小林を名簿に加えました',
    );
  });

  it('renameNoticeOf_slotWithRosterAdd_returnsInfoWithoutScopeSentence', () => {
    expect(renameNoticeOf(target('SLOT'), { ...NOTHING, renamedSlotCount: 1, rosterAdded: true, warnings: ['NOT_IN_ROSTER'] })).toEqual({
      text: '小林を名簿に加えました',
      kind: 'info',
    });
  });

  it('renameNoticeOf_slotWithRosterAddAndDuplicate_appendsFirstWarning', () => {
    expect(renameNoticeOf(target('SLOT'), { ...NOTHING, renamedSlotCount: 1, rosterAdded: true, warnings: ['NOT_IN_ROSTER', 'DUPLICATE_IN_ROUND'] })).toEqual({
      text: '小林を名簿に加えました。同じラウンドに同じ名前があります',
      kind: 'info',
    });
  });

  it('renameNoticeOf_slotWithAbsentAndDuplicate_showsOnlyTheFirstWarning', () => {
    expect(renameNoticeOf(target('SLOT'), { ...NOTHING, renamedSlotCount: 1, warnings: ['ABSENT_PLAYER', 'DUPLICATE_IN_ROUND'] })).toEqual({
      text: 'この人は欠席として記録されています',
      kind: 'info',
    });
  });

  it('renameNoticeOf_slotWithNothingToSay_returnsNull', () => {
    expect(renameNoticeOf(target('SLOT'), { ...NOTHING, renamedSlotCount: 1 })).toBeNull();
  });

  it('renameNoticeOf_slotWithOnlyNotInRosterWarning_returnsNullBecauseRosterAddIsNotReported', () => {
    expect(renameNoticeOf(target('SLOT'), { ...NOTHING, renamedSlotCount: 1, warnings: ['NOT_IN_ROSTER'] })).toBeNull();
  });

  it.each([['SLOT'], ['FROM_ROUND'], ['ALL']] as const)('renameNoticeOf_scope%sWithNoRenamedSlot_returnsNull', (scope) => {
    expect(renameNoticeOf(target(scope), { ...NOTHING, rosterAdded: true })).toBeNull();
  });
});
