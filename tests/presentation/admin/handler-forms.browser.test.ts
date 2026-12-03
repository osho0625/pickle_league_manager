import { afterEach, describe, expect, it } from 'vitest';
import { AdminOperationError } from '@/application/admin/admin-operation-error';
import type { ActionContext } from '@/presentation/admin/handler-support';
import {
  analyzeImport,
  changeSettingsField,
  commitImport,
  downloadTemplate,
  newSettingsState,
  notifyImportValidation,
  startCommitImport,
  submitSettings,
  syncSettingsDraft,
} from '@/presentation/admin/handler-forms';
import { buildTemplateCsv } from '@/presentation/admin/template-csv';
import { settingsValuesOf } from '@/presentation/admin/settings-form';
import { buildEvent, buildRoster, buildSnapshot } from '../../support/domain-builders';
import { createHandlerKit, type HandlerKit } from '../../support/admin-handler-kit';
import { disposeServiceKits } from '../../support/admin-service-kit';
import { cleanupAdminDom } from '../../support/admin-browser-dom';
import { EventSnapshot } from '@/domain/event/event-snapshot';
import { EventId } from '@/domain/names/event-id';

afterEach(async () => {
  cleanupAdminDom();
  await disposeServiceKits();
});

const COMMUNICATION_TEXT = '保存できませんでした（通信エラー）。もう一度お試しください';
const csvFile = (text: string, name = '試合表.csv'): File => new File([text], name, { type: 'text/csv' });

/** `rerender` の都度、取込画面の状態を記録する文脈にする。 */
function recordingImportStates(kit: HandlerKit): { ctx: ActionContext; states: string[] } {
  const states: string[] = [];
  const ctx: ActionContext = {
    ...kit.ctx,
    rerender: () => {
      states.push(`${kit.ui.importState}${kit.ui.busy ? '+busy' : ''}`);
      kit.ctx.rerender();
    },
  };
  return { ctx, states };
}

describe('analyzeImport', () => {
  it('analyzeImport_templateCsvOnEventWithTable_buildsOverwritePreviewThatCanCommit', async () => {
    const kit = createHandlerKit('test/forms', { snapshot: buildSnapshot({ currentRound: 1 }) });
    const { ctx, states } = recordingImportStates(kit);
    await analyzeImport(ctx, csvFile(buildTemplateCsv()));
    const preview = kit.ui.importPreview;
    expect(states).toEqual(['analyzing', 'idle']);
    expect(preview?.canCommit).toBe(true);
    expect(preview?.mode).toBe('Overwrite');
    expect(preview?.existing?.roundCount).toBe(3);
    expect(preview?.fileName).toBe('試合表.csv');
    expect(preview?.report.summary).toEqual({ rowCount: 2, roundCount: 1, usedCourtCount: 2, rosterCount: 6 });
    expect(kit.ui.importResult).toBeNull();
  });

  it('analyzeImport_eventWithoutTable_buildsNewModePreview', async () => {
    const kit = createHandlerKit('test/forms', { snapshot: buildSnapshot({ specs: null }) });
    await analyzeImport(kit.ctx, csvFile(buildTemplateCsv()));
    expect(kit.ui.importPreview).toMatchObject({ mode: 'New', existing: null, canCommit: true });
  });

  it('analyzeImport_namesNotInCurrentRoster_giveNoRosterWarningAndCanCommit', async () => {
    const kit = createHandlerKit('test/forms', { snapshot: buildSnapshot({ currentRound: 1 }) });
    await analyzeImport(kit.ctx, csvFile(buildTemplateCsv()));
    expect(kit.ui.importPreview?.report.warnings).toEqual([]);
    expect(kit.ui.importPreview?.canCommit).toBe(true);
  });

  it('analyzeImport_moreThan100Players_reportsRosterTooLargeAndCannotCommit', async () => {
    const kit = createHandlerKit('test/forms', { snapshot: buildSnapshot() });
    const rows = Array.from({ length: 26 }, (_, index) => {
      const base = index * 4 + 1;
      const names = [0, 1, 2, 3].map((offset) => `選手${String(base + offset).padStart(3, '0')}`);
      return `${Math.floor(index / 2) + 1},${index % 2 === 0 ? 'A' : 'B'},${names[0]}・${names[1]},${names[2]}・${names[3]}`;
    });
    await analyzeImport(kit.ctx, csvFile(`ラウンド,コート,ペア1,ペア2\r\n${rows.join('\r\n')}\r\n`));
    const preview = kit.ui.importPreview;
    expect(preview?.report.errors.map((issue) => issue.code)).toContain('ROSTER_TOO_LARGE');
    expect(preview?.report.summary.rosterCount).toBe(104);
    expect(preview?.canCommit).toBe(false);
  });

  it('analyzeImport_missingColumn_reportsErrorsAndCannotCommit', async () => {
    const kit = createHandlerKit('test/forms', { snapshot: buildSnapshot() });
    await analyzeImport(kit.ctx, csvFile('ラウンド,コート\r\n1,A\r\n'));
    expect(kit.ui.importPreview?.canCommit).toBe(false);
    expect(kit.ui.importPreview?.report.errors.map((issue) => issue.code)).toContain('MISSING_COLUMN');
    expect(kit.ui.importState).toBe('idle');
  });

  it('analyzeImport_invalidCourtRow_reportsRowNumberedError', async () => {
    const kit = createHandlerKit('test/forms', { snapshot: buildSnapshot() });
    await analyzeImport(kit.ctx, csvFile('ラウンド,コート,ペア1,ペア2\r\n1,Z,山田・佐藤,鈴木・高橋\r\n'));
    expect(kit.ui.importPreview?.canCommit).toBe(false);
    expect(kit.ui.importPreview?.report.errors[0]).toMatchObject({ code: 'COURT_INVALID', rowNumber: 2 });
  });

  it('analyzeImport_emptyFile_cannotCommitAndDoesNotThrow', async () => {
    const kit = createHandlerKit('test/forms', { snapshot: buildSnapshot() });
    await analyzeImport(kit.ctx, csvFile(''));
    expect(kit.ui.importPreview?.canCommit).toBe(false);
    expect(kit.ui.importPreview?.report.errors.length).toBeGreaterThan(0);
  });

  it('analyzeImport_binaryGarbage_cannotCommit', async () => {
    const kit = createHandlerKit('test/forms', { snapshot: buildSnapshot() });
    const bytes = new Uint8Array(2000).map((_, index) => (index * 37) % 256);
    await analyzeImport(kit.ctx, new File([bytes], 'ゴミ.xlsx'));
    expect(kit.ui.importPreview?.canCommit).toBe(false);
  });

  it('analyzeImport_fileOverOneMegabyte_isRejectedAsTooLarge', async () => {
    const kit = createHandlerKit('test/forms', { snapshot: buildSnapshot() });
    await analyzeImport(kit.ctx, csvFile(`ラウンド,コート,ペア1,ペア2\r\n${'1,A,山田・佐藤,鈴木・高橋\r\n'.repeat(60_000)}`));
    expect(kit.ui.importPreview?.report.errors.map((issue) => issue.code)).toContain('FILE_TOO_LARGE');
  });

  it('analyzeImport_newFile_replacesPreviousPreviewAndResult', async () => {
    const kit = createHandlerKit('test/forms', { snapshot: buildSnapshot() });
    kit.ui.importResult = { rounds: 5, rosterCount: 38 };
    await analyzeImport(kit.ctx, csvFile(buildTemplateCsv()));
    await analyzeImport(kit.ctx, csvFile('x', 'second.csv'));
    expect(kit.ui.importPreview?.fileName).toBe('second.csv');
    expect(kit.ui.importResult).toBeNull();
  });

  it('analyzeImport_withoutSnapshot_notifiesAndKeepsIdle', async () => {
    const kit = createHandlerKit('test/forms');
    await analyzeImport(kit.ctx, csvFile(buildTemplateCsv()));
    expect(kit.notices).toHaveLength(1);
    expect(kit.ui.importState).toBe('idle');
    expect(kit.ui.importPreview).toBeNull();
  });
});

describe('startCommitImport・commitImport', () => {
  const trigger = (): HTMLElement => document.createElement('button');

  it('startCommitImport_noPreview_doesNothing', async () => {
    const kit = createHandlerKit('test/forms', { snapshot: buildSnapshot() });
    await startCommitImport(kit.ctx, trigger());
    expect(kit.ui.dialog).toBeNull();
    expect(kit.renders.count).toBe(0);
  });

  it('startCommitImport_previewWithErrors_doesNothing', async () => {
    const kit = createHandlerKit('test/forms', { snapshot: buildSnapshot() });
    await analyzeImport(kit.ctx, csvFile('ラウンド,コート\r\n1,A\r\n'));
    kit.renders.count = 0;
    await startCommitImport(kit.ctx, trigger());
    expect(kit.ui.dialog).toBeNull();
    expect(kit.ui.importState).toBe('idle');
  });

  it('startCommitImport_overwrite_opensDlg1WithBothRoundCountsAndSendsNothing', async () => {
    const kit = createHandlerKit('test/forms', { snapshot: buildSnapshot({ currentRound: 1 }) });
    await analyzeImport(kit.ctx, csvFile(buildTemplateCsv()));
    await startCommitImport(kit.ctx, trigger());
    expect(kit.ui.dialog).toMatchObject({ kind: 'DLG-1', incomingRoundCount: 1, existing: { roundCount: 3 } });
    expect(kit.ui.dialogContext?.kind).toBe('import');
    expect(kit.notices).toEqual([]);
  });

  it('startCommitImport_busy_isIgnored', async () => {
    const kit = createHandlerKit('test/forms', { snapshot: buildSnapshot({ currentRound: 1 }) });
    await analyzeImport(kit.ctx, csvFile(buildTemplateCsv()));
    kit.ui.busy = true;
    await startCommitImport(kit.ctx, trigger());
    expect(kit.ui.dialog).toBeNull();
  });

  it('startCommitImport_newMode_savesDirectlyAndReportsCommunicationErrorWhenUnreachable', async () => {
    const kit = createHandlerKit('test/forms', { snapshot: buildSnapshot({ specs: null }) });
    const { ctx, states } = recordingImportStates(kit);
    await analyzeImport(ctx, csvFile(buildTemplateCsv()));
    states.length = 0;
    await startCommitImport(ctx, trigger());
    expect(kit.ui.dialog).toBeNull();
    expect(states).toContain('saving+busy');
    expect(kit.notices).toEqual([{ text: COMMUNICATION_TEXT, kind: 'error' }]);
    expect(kit.ui.importState).toBe('idle');
    expect(kit.ui.busy).toBe(false);
    expect(kit.ui.importPreview).not.toBeNull();
    expect(kit.ui.importResult).toBeNull();
  });

  it('commitImport_confirmedOverwriteWhenUnreachable_closesDialogAndKeepsPreviewForRetry', async () => {
    const kit = createHandlerKit('test/forms', { snapshot: buildSnapshot({ currentRound: 1 }) });
    await analyzeImport(kit.ctx, csvFile(buildTemplateCsv()));
    await startCommitImport(kit.ctx, trigger());
    await commitImport(kit.ctx, true);
    expect(kit.ui.dialog).toBeNull();
    expect(kit.ui.importPreview).not.toBeNull();
    expect(kit.notices).toEqual([{ text: COMMUNICATION_TEXT, kind: 'error' }]);
    expect(kit.ui.busy).toBe(false);
  });

  it('commitImport_withoutPreview_doesNothing', async () => {
    const kit = createHandlerKit('test/forms', { snapshot: buildSnapshot() });
    await commitImport(kit.ctx, true);
    expect(kit.notices).toEqual([]);
    expect(kit.ui.importState).toBe('idle');
  });

  it('commitImport_overwriteWithoutConfirmation_isRefusedByServiceAndKeepsPreview', async () => {
    const kit = createHandlerKit('test/forms', { snapshot: buildSnapshot({ currentRound: 1 }) });
    await analyzeImport(kit.ctx, csvFile(buildTemplateCsv()));
    await commitImport(kit.ctx, false);
    expect(kit.notices[0]?.kind).toBe('error');
    expect(kit.ui.importState).toBe('idle');
    expect(kit.ui.importPreview).not.toBeNull();
  });
});

describe('notifyImportValidation', () => {
  it('notifyImportValidation_rosterTooLongIssue_notifiesSameTextAsRosterTooLarge', () => {
    const kit = createHandlerKit('test/forms');
    const error = new AdminOperationError('Validation', { issues: [{ field: 'roster', code: 'TOO_LONG', params: { count: 120, max: 100 } }] });
    notifyImportValidation(kit.ctx, error);
    expect(kit.notices).toEqual([{ text: '名簿の上限（100名）を超えています（出場者 120名）。試合表の名前を見直してください', kind: 'error' }]);
  });

  it('notifyImportValidation_unknownFieldIssue_notifiesGenericTextWithoutInternalNames', () => {
    const kit = createHandlerKit('test/forms');
    notifyImportValidation(kit.ctx, new AdminOperationError('Validation', { issues: [{ field: 'slots', code: 'INVALID_FORMAT' }] }));
    expect(kit.notices).toEqual([{ text: '入力内容に誤りがあります（再読み込みしてやり直してください）', kind: 'error' }]);
    expect(kit.notices[0]?.text).not.toContain('slots');
  });

  it('notifyImportValidation_validationWithoutIssues_notifiesGenericOperationText', () => {
    const kit = createHandlerKit('test/forms');
    notifyImportValidation(kit.ctx, new AdminOperationError('Validation'));
    expect(kit.notices).toEqual([{ text: '入力内容を確認してください', kind: 'error' }]);
  });

  it.each([null, new AdminOperationError('Communication')])('notifyImportValidation_nonValidationError_%s_notifiesNothing', (error) => {
    const kit = createHandlerKit('test/forms');
    notifyImportValidation(kit.ctx, error);
    expect(kit.notices).toEqual([]);
  });
});

describe('downloadTemplate', () => {
  it('downloadTemplate_downloadsUtf8BomCsvNamedForTemplate', async () => {
    const seen: { name: string; text: string; type: string }[] = [];
    const listener = (event: Event): void => {
      const anchor = event.target;
      if (anchor instanceof HTMLAnchorElement && anchor.download !== '') {
        event.preventDefault();
        void fetch(anchor.href)
          .then((response) => response.blob())
          .then(async (blob) => seen.push({ name: anchor.download, text: new TextDecoder('utf-8', { ignoreBOM: true }).decode(await blob.arrayBuffer()), type: blob.type }));
      }
    };
    document.addEventListener('click', listener, true);
    try {
      downloadTemplate();
      await new Promise((resolve) => setTimeout(resolve, 200));
    } finally {
      document.removeEventListener('click', listener, true);
    }
    expect(seen).toHaveLength(1);
    expect(seen[0]?.name).toBe('試合表の雛形.csv');
    expect(seen[0]?.type).toBe('text/csv;charset=utf-8');
    expect(seen[0]?.text).toBe(buildTemplateCsv());
    expect(seen[0]?.text.startsWith('\uFEFF')).toBe(true);
  });
});

describe('設定の入力状態', () => {
  it('newSettingsState_snapshot_takesSavedValuesRevisionAndEventId', () => {
    const snapshot = buildSnapshot({ currentRound: 1 });
    const state = newSettingsState(snapshot);
    expect(state).toEqual({
      eventId: snapshot.event.id.value,
      baseRevision: snapshot.event.revision,
      values: settingsValuesOf(snapshot.event),
      issues: {},
      statusText: '',
    });
  });

  it('newSettingsState_withStatusText_keepsStatus', () => {
    expect(newSettingsState(buildSnapshot(), { statusText: '保存しました' }).statusText).toBe('保存しました');
  });

  it('newSettingsState_snapshot_hasNoRosterFields', () => {
    const state = newSettingsState(buildSnapshot());
    expect(Object.keys(state.values).sort()).toEqual(['courtCount', 'eventName', 'matchMinutes', 'startTime', 'team1Name', 'team2Name']);
    expect('rosterWarning' in state).toBe(false);
  });

  it('syncSettingsDraft_settingsRouteWithSnapshot_createsDraftOnce', () => {
    const kit = createHandlerKit('test/forms', { snapshot: buildSnapshot() });
    syncSettingsDraft(kit.ctx, 'settings');
    const first = kit.ui.settings;
    expect(first).not.toBeNull();
    syncSettingsDraft(kit.ctx, 'settings');
    expect(kit.ui.settings).toBe(first);
  });

  it.each(['progress', 'edit', 'import', 'share', 'events', 'login'] as const)('syncSettingsDraft_route_%s_createsNothing', (route) => {
    const kit = createHandlerKit('test/forms', { snapshot: buildSnapshot() });
    syncSettingsDraft(kit.ctx, route);
    expect(kit.ui.settings).toBeNull();
  });

  it('syncSettingsDraft_withoutSnapshot_createsNothing', () => {
    const kit = createHandlerKit('test/forms');
    syncSettingsDraft(kit.ctx, 'settings');
    expect(kit.ui.settings).toBeNull();
  });

  it('syncSettingsDraft_differentEventThanDraft_recreatesDraft', () => {
    const kit = createHandlerKit('test/forms', { snapshot: buildSnapshot() });
    kit.ui.settings = { ...newSettingsState(buildSnapshot()), eventId: '99999999-9999-4999-8999-999999999999' };
    syncSettingsDraft(kit.ctx, 'settings');
    expect(kit.ui.settings?.eventId).toBe(buildSnapshot().event.id.value);
  });

  it('syncSettingsDraft_sameEventNewerRevision_keepsUserInput', () => {
    const kit = createHandlerKit('test/forms', { snapshot: buildSnapshot() });
    syncSettingsDraft(kit.ctx, 'settings');
    changeSettingsField(kit.ctx, 'eventName', '入力中');
    const edited = kit.ui.settings;
    syncSettingsDraft(kit.ctx, 'settings');
    expect(kit.ui.settings).toBe(edited);
    expect(kit.ui.settings?.values.eventName).toBe('入力中');
  });
});

describe('changeSettingsField', () => {
  function withDraft(): HandlerKit {
    const kit = createHandlerKit('test/forms', { snapshot: buildSnapshot() });
    syncSettingsDraft(kit.ctx, 'settings');
    return kit;
  }

  it('changeSettingsField_withoutDraft_doesNothing', () => {
    const kit = createHandlerKit('test/forms', { snapshot: buildSnapshot() });
    changeSettingsField(kit.ctx, 'eventName', 'x');
    expect(kit.ui.settings).toBeNull();
    expect(kit.renders.count).toBe(0);
  });

  it('changeSettingsField_plainField_keepsValueWithoutRerender', () => {
    const kit = withDraft();
    changeSettingsField(kit.ctx, 'team1Name', '青');
    expect(kit.ui.settings?.values.team1Name).toBe('青');
    expect(kit.renders.count).toBe(0);
  });

  it.each(['startTime', 'matchMinutes'] as const)('changeSettingsField_%s_rerendersForSchedulePreview', (field) => {
    const kit = withDraft();
    changeSettingsField(kit.ctx, field, '10');
    expect(kit.renders.count).toBe(1);
  });

  it('changeSettingsField_fieldWithIssue_clearsOnlyThatIssueAndRerenders', () => {
    const kit = withDraft();
    const state = kit.ui.settings;
    if (state === null) {
      throw new Error('入力状態がありません');
    }
    kit.ui.settings = {
      ...state,
      issues: { eventName: [{ field: 'eventName', code: 'REQUIRED' }], courtCount: [{ field: 'courtCount', code: 'REQUIRED' }] },
    };
    changeSettingsField(kit.ctx, 'eventName', '直した');
    expect(Object.keys(kit.ui.settings?.issues ?? {})).toEqual(['courtCount']);
    expect(kit.renders.count).toBe(1);
  });

  it('changeSettingsField_clearsSavedStatusText', () => {
    const kit = withDraft();
    const state = kit.ui.settings;
    if (state !== null) {
      kit.ui.settings = { ...state, statusText: '保存しました' };
    }
    changeSettingsField(kit.ctx, 'eventName', 'x');
    expect(kit.ui.settings?.statusText).toBe('');
  });
});

describe('submitSettings', () => {
  function withDraft(snapshot = buildSnapshot({ currentRound: 1 })): HandlerKit {
    const kit = createHandlerKit('test/forms', { snapshot });
    syncSettingsDraft(kit.ctx, 'settings');
    return kit;
  }
  const issuesOf = (kit: HandlerKit): Record<string, readonly { code: string; params?: Record<string, unknown> }[]> =>
    (kit.ui.settings?.issues ?? {}) as Record<string, readonly { code: string; params?: Record<string, unknown> }[]>;

  it('submitSettings_withoutDraft_doesNothing', async () => {
    const kit = createHandlerKit('test/forms', { snapshot: buildSnapshot() });
    await submitSettings(kit.ctx);
    expect(kit.notices).toEqual([]);
  });

  it('submitSettings_withoutSnapshot_notifies', async () => {
    const kit = createHandlerKit('test/forms');
    kit.ui.settings = newSettingsState(buildSnapshot());
    await submitSettings(kit.ctx);
    expect(kit.notices).toHaveLength(1);
  });

  it('submitSettings_whileBusy_isIgnored', async () => {
    const kit = withDraft();
    changeSettingsField(kit.ctx, 'eventName', '別名');
    kit.ui.busy = true;
    await submitSettings(kit.ctx);
    expect(kit.notices).toEqual([]);
  });

  it('submitSettings_noChange_notifiesNothingToSave', async () => {
    const kit = withDraft();
    await submitSettings(kit.ctx);
    expect(kit.notices).toEqual([{ text: '変更はありません', kind: 'info' }]);
  });

  it('submitSettings_onlySpacingChanged_countsAsNoChange', async () => {
    const kit = withDraft();
    changeSettingsField(kit.ctx, 'eventName', '  交流戦 ');
    await submitSettings(kit.ctx);
    expect(kit.notices).toEqual([{ text: '変更はありません', kind: 'info' }]);
  });

  it('submitSettings_minutesOutOfRange_showsFieldIssueWithoutSendingOrNotifying', async () => {
    const kit = withDraft();
    changeSettingsField(kit.ctx, 'matchMinutes', '99');
    await submitSettings(kit.ctx);
    expect(issuesOf(kit)['matchMinutes']).toEqual([{ field: 'matchMinutes', code: 'OUT_OF_RANGE', params: { min: 1, max: 60 } }]);
    expect(kit.notices).toEqual([]);
    expect(kit.ui.busy).toBe(false);
  });

  it('submitSettings_severalInvalidFields_showsAllIssuesAtOnce', async () => {
    const kit = withDraft();
    changeSettingsField(kit.ctx, 'eventName', '');
    changeSettingsField(kit.ctx, 'startTime', '');
    changeSettingsField(kit.ctx, 'courtCount', '9');
    await submitSettings(kit.ctx);
    expect(Object.keys(issuesOf(kit)).sort()).toEqual(['courtCount', 'eventName', 'startTime']);
  });

  it('submitSettings_courtCountBelowUsedCourts_reportsUsedCourtMinimum', async () => {
    const kit = withDraft();
    changeSettingsField(kit.ctx, 'courtCount', '1');
    await submitSettings(kit.ctx);
    expect(issuesOf(kit)['courtCount']).toEqual([{ field: 'courtCount', code: 'OUT_OF_RANGE', params: { min: 2, max: 6 } }]);
  });

  it('submitSettings_validChangeWhenUnreachable_notifiesCommunicationErrorAndKeepsInput', async () => {
    const kit = withDraft();
    changeSettingsField(kit.ctx, 'eventName', '2027春 交流戦');
    await submitSettings(kit.ctx);
    expect(kit.notices).toEqual([{ text: COMMUNICATION_TEXT, kind: 'error' }]);
    expect(kit.ui.settings?.values.eventName).toBe('2027春 交流戦');
    expect(issuesOf(kit)).toEqual({});
    expect(kit.ui.busy).toBe(false);
  });

  it('submitSettings_eventWithoutMatchTable_stillValidatesSettings', async () => {
    const event = buildEvent({ roster: buildRoster(['山田', '田中']) });
    const kit = createHandlerKit('test/forms', { snapshot: EventSnapshot.of(event, null) });
    syncSettingsDraft(kit.ctx, 'settings');
    changeSettingsField(kit.ctx, 'courtCount', '0');
    await submitSettings(kit.ctx);
    expect(issuesOf(kit)['courtCount']?.[0]?.code).toBe('OUT_OF_RANGE');
  });

  it('submitSettings_eventIdOfDraft_matchesSnapshotEvent', () => {
    const kit = withDraft();
    expect(EventId.of(kit.ui.settings?.eventId ?? '').value).toBe(buildSnapshot().event.id.value);
  });
});
