import type { ValidationIssue } from '@/domain/common/validation-issue';
import { normalizeText } from '@/domain/common/text-rules';
import type { EventSnapshot } from '@/domain/event/event-snapshot';
import {
  attempt,
  closeDialog,
  downloadBlob,
  openDialog,
  requireSnapshot,
  withBusy,
  type ActionContext,
} from '@/presentation/admin/handler-support';
import { focusKeyOf } from '@/presentation/admin/focus-memory';
import type { AdminRoute } from '@/presentation/admin/routing';
import { settingsValuesOf, splitRosterText, type SettingsFormValues } from '@/presentation/admin/settings-form';
import { buildTemplateCsv } from '@/presentation/admin/template-csv';
import type { SettingsUiState } from '@/presentation/admin/ui-state';

const TEMPLATE_FILE_NAME = '試合表の雛形.csv';
const SAVED_TEXT = '保存しました';
const SETTING_FIELDS = ['eventName', 'team1Name', 'team2Name', 'startTime', 'matchMinutes', 'courtCount'] as const;
const ISSUE_KEYS: ReadonlySet<string> = new Set([...SETTING_FIELDS, 'team1', 'team2']);
const PREVIEW_FIELDS: ReadonlySet<string> = new Set(['startTime', 'matchMinutes']);

/** 取込ファイルを読み、解析・検証の結果（プレビュー）を表示する。保存はしない。 */
export async function analyzeImport(ctx: ActionContext, file: File): Promise<void> {
  const snapshot = requireSnapshot(ctx);
  if (snapshot === null) {
    return;
  }
  const { ui } = ctx;
  ui.importState = 'analyzing';
  ui.importPreview = null;
  ui.importResultRounds = null;
  ctx.rerender();
  const result = await attempt(ctx, async () => ctx.services.importService.analyze({ fileName: file.name, bytes: await file.arrayBuffer() }, snapshot));
  ui.importState = 'idle';
  ui.importPreview = result.ok ? result.value : null;
  ctx.rerender();
}

/** 「取込を確定」。既存の試合表があるときは確認ダイアログ（DLG-1）を開き、なければそのまま保存する。 */
export async function startCommitImport(ctx: ActionContext, element: HTMLElement): Promise<void> {
  const preview = ctx.ui.importPreview;
  if (preview === null || !preview.canCommit || ctx.ui.busy) {
    return;
  }
  if (preview.mode === 'Overwrite' && preview.existing !== null) {
    const incomingRoundCount = preview.report.summary.roundCount;
    openDialog(ctx, { kind: 'DLG-1', existing: preview.existing, incomingRoundCount, busy: false }, { kind: 'import', preview }, focusKeyOf(element));
    return;
  }
  await commitImport(ctx, false);
}

/** 取込の保存。上書きは DLG-1 で確認済みのとき（`confirmedOverwrite`）だけ許す。 */
export async function commitImport(ctx: ActionContext, confirmedOverwrite: boolean): Promise<void> {
  const { ui } = ctx;
  const { importPreview: preview } = ui;
  if (preview === null) {
    return;
  }
  closeDialog(ctx);
  ui.importState = 'saving';
  ui.busy = true;
  ctx.rerender();
  const result = await attempt(ctx, () => ctx.services.importService.commit(preview, confirmedOverwrite));
  if (result.ok) {
    await ctx.services.workspace.reload();
    ui.importState = 'done';
    ui.importPreview = null;
    ui.importResultRounds = result.value.roundCount;
    if (result.value.currentRoundReset) {
      ctx.notify({ text: '現在ラウンドが新しいラウンド数を超えるため、「未開始」に戻しました', kind: 'info' });
    }
  } else {
    ui.importState = 'idle';
    ui.importPreview = result.error?.kind === 'Conflict' ? null : preview;
  }
  ui.busy = false;
  ctx.rerender();
}

/** 取込専用CSVの雛形をダウンロードする。 */
export function downloadTemplate(): void {
  downloadBlob(new Blob([buildTemplateCsv()], { type: 'text/csv;charset=utf-8' }), TEMPLATE_FILE_NAME);
}

/** 保存済みのイベントから、A-SETTINGS の入力状態を作る。 */
export function newSettingsState(snapshot: EventSnapshot, extras: Partial<Pick<SettingsUiState, 'rosterWarning' | 'statusText'>> = {}): SettingsUiState {
  return {
    eventId: snapshot.event.id.value,
    baseRevision: snapshot.event.revision,
    values: settingsValuesOf(snapshot.event),
    issues: {},
    rosterWarning: extras.rosterWarning ?? null,
    statusText: extras.statusText ?? '',
  };
}

/** 設定タブを開いているとき、入力状態がなければ（またはイベントが変わっていれば）保存済みの値から作る。 */
export function syncSettingsDraft(ctx: ActionContext, route: AdminRoute): void {
  const snapshot = ctx.snapshot();
  const current = ctx.ui.settings;
  if (route === 'settings' && snapshot !== null && (current === null || current.eventId !== snapshot.event.id.value)) {
    ctx.ui.settings = newSettingsState(snapshot);
  }
}

/** 欄名に対応する指摘のキー（名簿は `team1`・`team2`）。 */
function issueKeyOf(field: keyof SettingsFormValues): string {
  if (field === 'team1Roster') {
    return 'team1';
  }
  return field === 'team2Roster' ? 'team2' : field;
}

/** 設定欄の入力。入力値を保持し、その欄の指摘を消す。時刻プレビューに関わる欄だけ描き直す。 */
export function changeSettingsField(ctx: ActionContext, field: keyof SettingsFormValues, value: string): void {
  const state = ctx.ui.settings;
  if (state === null) {
    return;
  }
  const key = issueKeyOf(field);
  const hadIssue = (state.issues[key]?.length ?? 0) > 0;
  const rest = Object.fromEntries(Object.entries(state.issues).filter(([name]) => name !== key));
  ctx.ui.settings = { ...state, values: { ...state.values, [field]: value }, issues: rest, statusText: '' };
  if (hadIssue || PREVIEW_FIELDS.has(field)) {
    ctx.rerender();
  }
}

function groupIssues(issues: readonly ValidationIssue[] | undefined): Record<string, ValidationIssue[]> {
  const grouped: Record<string, ValidationIssue[]> = {};
  for (const issue of issues ?? []) {
    if (ISSUE_KEYS.has(issue.field)) {
      grouped[issue.field] = [...(grouped[issue.field] ?? []), issue];
    }
  }
  return grouped;
}

function settingsChanged(values: SettingsFormValues, saved: SettingsFormValues): boolean {
  return SETTING_FIELDS.some((field) => normalizeText(values[field]) !== normalizeText(saved[field]));
}

function rosterChanged(values: SettingsFormValues, saved: SettingsFormValues): boolean {
  const join = (text: string): string => splitRosterText(text).map(normalizeText).join('\n');
  return join(values.team1Roster) !== join(saved.team1Roster) || join(values.team2Roster) !== join(saved.team2Roster);
}

function showIssues(ctx: ActionContext, state: SettingsUiState, issues: Record<string, ValidationIssue[]>): void {
  ctx.ui.settings = { ...state, issues, statusText: '' };
  ctx.rerender();
}

/** 設定・名簿の保存。変更した方だけ保存し、検証エラーは欄の直下に表示する。 */
export async function submitSettings(ctx: ActionContext): Promise<void> {
  const state = ctx.ui.settings;
  const snapshot = requireSnapshot(ctx);
  if (state === null || snapshot === null || ctx.ui.busy) {
    return;
  }
  const saved = settingsValuesOf(snapshot.event);
  const { values } = state;
  const needsSettings = settingsChanged(values, saved);
  const needsRoster = rosterChanged(values, saved);
  if (!needsSettings && !needsRoster) {
    ctx.notify({ text: '変更はありません', kind: 'info' });
    return;
  }
  const { eventAdmin, workspace } = ctx.services;
  if (needsSettings) {
    const draft = { eventName: values.eventName, team1Name: values.team1Name, team2Name: values.team2Name, startTime: values.startTime, matchMinutes: values.matchMinutes, courtCount: values.courtCount };
    const result = await withBusy(ctx, null, () => eventAdmin.saveSettings(snapshot, draft));
    if (!result.ok) {
      showIssues(ctx, state, groupIssues(result.error?.issues));
      return;
    }
  }
  let warning: string | null = null;
  if (needsRoster) {
    const latest = workspace.model().snapshot ?? snapshot;
    const result = await withBusy(ctx, null, () => eventAdmin.saveRoster(latest, { team1Lines: splitRosterText(values.team1Roster), team2Lines: splitRosterText(values.team2Roster) }));
    if (!result.ok) {
      showIssues(ctx, state, groupIssues(result.error?.issues));
      return;
    }
    const missing = result.value.missingFromRoster;
    warning = missing.length === 0 ? null : `試合表に登場する名前が名簿にありません: ${missing.map((name) => name.value).join('、')}`;
  }
  const refreshed = workspace.model().snapshot ?? snapshot;
  ctx.ui.settings = newSettingsState(refreshed, { rosterWarning: warning, statusText: SAVED_TEXT });
  ctx.rerender();
}
