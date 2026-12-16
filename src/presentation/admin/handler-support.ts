import { AdminOperationError } from '@/application/admin/admin-operation-error';
import type { AdminSession } from '@/application/admin/admin-session';
import type { AdminWorkspace } from '@/application/admin/admin-workspace';
import type { EventAdminService } from '@/application/admin/event-admin-service';
import type { BottomScreenMemory } from '@/application/admin/ports/bottom-screen-memory';
import type { MatchTableEditService } from '@/application/admin/match-table-edit-service';
import type { ModeService } from '@/application/admin/mode-service';
import type { MatchTableImportService } from '@/application/admin/match-table-import-service';
import type { PracticeRecordServices } from '@/application/admin/practice/practice-record-services';
import type { RoundSwitchService } from '@/application/admin/round-switch-service';
import type { TeamChoiceService } from '@/application/admin/team-choice-service';
import type { UndoRegistry } from '@/application/admin/undo/undo-registry';
import type { EventSnapshot } from '@/domain/event/event-snapshot';
import { CourtId } from '@/domain/schedule/court-id';
import { RoundNumber } from '@/domain/schedule/round-number';
import { SlotPosition } from '@/domain/match-table/slot-position';
import { SlotRef } from '@/domain/match-table/slot-ref';
import { formatClock } from '@/shared/format-clock';
import { createLogger } from '@/shared/logger';
import { messageOfIssue, messageOfOperationError } from '@/presentation/admin/messages';
import type { AdminNotice, AdminUiState } from '@/presentation/admin/ui-state';
import type { DialogProps } from '@/presentation/admin/render-dialog';

/** 操作ハンドラが呼ぶアプリケーション層のサービス一式。 */
export interface AdminServices {
  readonly mode: ModeService;
  readonly session: AdminSession;
  readonly workspace: AdminWorkspace;
  readonly undo: UndoRegistry;
  readonly importService: MatchTableImportService;
  readonly editService: MatchTableEditService;
  readonly roundSwitch: RoundSwitchService;
  readonly eventAdmin: EventAdminService;
  /** 練習（名簿・ペア決め・点数・アップロード）のサービス一式。 */
  readonly practice: PracticeRecordServices;
  /** 下部画面の記憶（端末だけ。チームごと）。 */
  readonly screenMemory: BottomScreenMemory;
  /** ログイン画面のチーム一覧と読み込み状態。 */
  readonly teamChoices: TeamChoiceService;
}

/** 各操作（アクション）が使う部品。 */
export interface ActionContext {
  readonly services: AdminServices;
  readonly ui: AdminUiState;
  readonly now: () => Date;
  /** 編集対象のスナップショット（まだ取得できていなければ null）。 */
  readonly snapshot: () => EventSnapshot | null;
  /** 画面全体を描き直す。 */
  readonly rerender: () => void;
  /** ハッシュを移動する（例: `#/settings`）。 */
  readonly navigate: (hash: string) => void;
  /** 新規イベントのIDを採番する。 */
  readonly newEventId: () => string;
  /** 操作結果の通知を出す（一定時間で消える）。 */
  readonly notify: (notice: AdminNotice | null) => void;
}

/** 操作の結果。失敗時の `error` は、アプリケーション層の操作エラー（想定外の例外なら null）。 */
export type Attempt<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: AdminOperationError | null };

const logger = createLogger('presentation/admin-handlers');
const UNEXPECTED_TEXT = '保存できませんでした。もう一度お試しください';
const SAVED_STATUS_VISIBLE_MS = 2_000;
let savedStatusTimer: ReturnType<typeof setTimeout> | null = null;

/** 操作エラーを画面に反映する（通知・再ログイン・最新の再取得）。入力欄に出す検証エラーは通知しない。 */
async function reflectError(ctx: ActionContext, error: AdminOperationError): Promise<void> {
  const { message, action } = messageOfOperationError(error);
  if (error.kind !== 'Validation') {
    ctx.notify({ text: message, kind: 'error' });
  }
  if (action === 'relogin') {
    ctx.ui.dialog = null;
    ctx.ui.dialogContext = null;
    ctx.ui.loginCommunicationError = false;
  ctx.ui.loginRejected = false;
  }
  if (action === 'reload' || action === 'retry') {
    await ctx.services.workspace.reload();
  }
}

/**
 * 操作を実行し、失敗を画面に反映する。アプリケーション層の例外は文言に変換し、想定外の例外はログに残す。外へは例外を送出しない。
 * @param ctx 操作の部品
 * @param work 実行する操作
 * @returns 成功した値、または失敗
 */
export async function attempt<T>(ctx: ActionContext, work: () => Promise<T>): Promise<Attempt<T>> {
  try {
    return { ok: true, value: await work() };
  } catch (cause) {
    if (cause instanceof AdminOperationError) {
      await reflectError(ctx, cause);
      return { ok: false, error: cause };
    }
    logger.error('操作の処理で例外が発生しました', cause);
    ctx.notify({ text: UNEXPECTED_TEXT, kind: 'error' });
    return { ok: false, error: null };
  }
}

/** 「保存しました」の表示を、一定時間（2秒）後に消す（gui-design.md 2.9）。 */
function scheduleSavedStatusClear(ctx: ActionContext): void {
  if (savedStatusTimer !== null) {
    clearTimeout(savedStatusTimer);
  }
  savedStatusTimer = setTimeout(() => {
    savedStatusTimer = null;
    if (ctx.ui.editStatusText.startsWith('保存しました')) {
      ctx.ui.editStatusText = '';
      ctx.rerender();
    }
  }, SAVED_STATUS_VISIBLE_MS);
}

/**
 * 保存系の操作を、処理中は画面を無効化して実行する（二重送信の防止）。成功したら最新の内容を再取得して反映する。
 * @param ctx 操作の部品
 * @param ref 保存中として示す枠（なければ null）
 * @param work 実行する操作
 * @returns 成功した値、または失敗
 */
export async function withBusy<T>(ctx: ActionContext, ref: SlotRef | null, work: () => Promise<T>): Promise<Attempt<T>> {
  const { ui } = ctx;
  ui.busy = true;
  ui.busyRef = ref;
  ui.editStatusText = '保存中…';
  ctx.rerender();
  const result = await attempt(ctx, work);
  if (result.ok) {
    await ctx.services.workspace.reload();
  }
  ui.editStatusText = result.ok ? `保存しました ${formatClock(ctx.now())}` : '';
  if (result.ok) {
    scheduleSavedStatusClear(ctx);
  }
  ui.busy = false;
  ui.busyRef = null;
  ctx.rerender();
  return result;
}

/** 編集対象のスナップショット。まだ取得できていなければ通知を出して null を返す。 */
export function requireSnapshot(ctx: ActionContext): EventSnapshot | null {
  const snapshot = ctx.snapshot();
  if (snapshot === null) {
    ctx.notify({ text: '試合表を取得できていません。再読み込みしてください', kind: 'error' });
  }
  return snapshot;
}

/** ダイアログを開く。閉じたときに戻すフォーカスの目印を覚える。 */
export function openDialog(ctx: ActionContext, dialog: DialogProps, context: AdminUiState['dialogContext'], returnFocusKey: string): void {
  ctx.ui.dialog = dialog;
  ctx.ui.dialogContext = context;
  ctx.ui.returnFocusKey = returnFocusKey === '' ? null : returnFocusKey;
  ctx.rerender();
}

/** ダイアログを閉じて描き直す（フォーカスは呼び出し元へ戻る）。 */
export function closeDialog(ctx: ActionContext): void {
  ctx.ui.dialog = null;
  ctx.ui.dialogContext = null;
  ctx.rerender();
}

/**
 * 入力ダイアログ（DLG-5・DLG-7）が開いたまま、エラー文言を差し替える。再描画せず画面上の文言だけ更新する。
 * @param ctx 操作の部品
 * @param message エラー文言（空文字で消す）
 */
export function showDialogError(ctx: ActionContext, message: string): void {
  const { dialog } = ctx.ui;
  if (dialog !== null && (dialog.kind === 'DLG-5' || dialog.kind === 'DLG-7')) {
    ctx.ui.dialog = { ...dialog, error: message === '' ? null : message };
    ctx.rerender();
  }
}

/** 入力ダイアログで失敗したときの扱い。検証エラーは入力欄の下、通信などの失敗は再試行できるよう開いたまま、競合は閉じる。 */
export function settleInputDialog(ctx: ActionContext, error: AdminOperationError | null, fieldLabel: string): void {
  if (error === null) {
    showDialogError(ctx, UNEXPECTED_TEXT);
    return;
  }
  const first = error.issues?.[0];
  if (error.kind === 'Validation' && first !== undefined) {
    showDialogError(ctx, messageOfIssue(first, fieldLabel));
    return;
  }
  const { message, action } = messageOfOperationError(error);
  if (action === 'retry') {
    showDialogError(ctx, message);
    return;
  }
  closeDialog(ctx);
}

/** 属性の文字列を0以上の整数にする。空文字・符号・小数・文字は不正（Number('') が 0 になる誤りを避ける）。 */
export function wholeNumberOf(value: string | undefined): number {
  return value !== undefined && /^\d+$/.test(value) ? Number(value) : Number.NaN;
}

/** 画面の属性から枠の指定を作る。属性が不正なら null（ログに残す）。 */
export function slotRefOf(element: HTMLElement): SlotRef | null {
  try {
    const round = RoundNumber.of(wholeNumberOf(element.dataset['round']));
    const court = CourtId.of(element.dataset['court'] ?? '');
    const position = SlotPosition.of(wholeNumberOf(element.dataset['position']));
    return SlotRef.of(round, court, position);
  } catch (cause) {
    logger.error('枠の指定が不正です', cause);
    return null;
  }
}

/** 枠の表示名（「R3 コートA ペア1」）。 */
export function slotLabelOf(ref: SlotRef): string {
  return `R${ref.round.value} コート${ref.court.letter} ペア${ref.position.pairIndex()}`;
}

/**
 * ブラウザのダウンロードを開始する（Blob を一時URLにして `<a download>` を押す）。
 * @param blob 保存する内容
 * @param fileName 保存名
 */
export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.hidden = true;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
