import { fromDomainError } from '@/application/admin/admin-operation-error';
import { EventId } from '@/domain/names/event-id';
import { PlayerName } from '@/domain/names/player-name';
import { RoundNumber } from '@/domain/schedule/round-number';
import { createLogger } from '@/shared/logger';
import {
  attempt,
  closeDialog,
  downloadBlob,
  openDialog,
  requireSnapshot,
  settleInputDialog,
  slotLabelOf,
  slotRefOf,
  wholeNumberOf,
  withBusy,
  type ActionContext,
} from '@/presentation/admin/handler-support';
import { focusKeyOf } from '@/presentation/admin/focus-memory';
import { ABSENT_TEXT } from '@/presentation/admin/handler-rename';
import { messageOfIssue, messageOfOperationError } from '@/presentation/admin/messages';
import { stopStandingsRefresh } from '@/presentation/admin/handler-practice';
import { entryHash, reportModeOutcome } from '@/presentation/admin/handler-tabs';
import { DIALOG_ERROR_ID, DIALOG_INPUT_ID, DIALOG_WARNING_ID } from '@/presentation/admin/render-dialog';

const logger = createLogger('presentation/admin-actions');
/** DLG-5 の警告: 名簿に無い名前は、保存すると名簿に加わる（名簿が空のときは照合しないため出さない）。 */
const NOT_IN_ROSTER_TEXT = '名簿にない名前です。保存すると名簿に加わります';
const UNDO_SKIPPED_TEXT = '元に戻しました。一部の枠は他の操作で変わっていたため戻しませんでした';
const UNDO_LABEL_IMPORT = '試合表の取込';

/** ログイン操作（Enter または「ログイン」）。結果は認証状態の変化で画面に反映される。 */
export async function login(ctx: ActionContext): Promise<void> {
  const { ui, services } = ctx;
  if (!services.teamChoices.contains(ui.teamIdInput)) {
    // 選んだチームが一覧にない（未選択・一覧が未読込を含む）ときは送らない（Enter キーでの送信の経路を塞ぐ）。
    ctx.rerender();
    return;
  }
  ui.loginCommunicationError = false;
  ui.loginRejected = false;
  const outcome = await services.session.login(ui.teamIdInput, ui.pinInput, ctx.now());
  if (outcome.kind === 'Success') {
    ui.pinInput = '';
    ui.showPin = false;
    services.mode.restore(outcome.mode, outcome.displayName);
    // ログイン応答のモードが未選択なら初回なので練習を自動選択する（画面のモードは同期で切り替わり、保存の結果は通知で知らせる。AC-016）。
    void services.mode.selectInitial().then((result) => {
      if (result !== null) {
        reportModeOutcome(ctx, result);
      }
    });
    ctx.navigate(entryHash(ctx));
  }
  if (outcome.kind === 'CommunicationError') {
    ui.loginCommunicationError = true;
  }
  if (outcome.kind === 'Rejected') {
    ui.loginRejected = true;
  }
  ctx.rerender();
}

/**
 * ログアウトの操作。未送信の練習の変更があれば、端末に残ることを知らせる確認（DLG-10）を出し、なければそのままログアウトする。
 */
export function logout(ctx: ActionContext): void {
  const pendingCount = ctx.services.practice.sync.pendingChanges().length;
  if (pendingCount > 0) {
    openDialog(ctx, { kind: 'DLG-10', pendingCount }, { kind: 'logout-pending' }, '');
    ctx.rerender();
    return;
  }
  performLogout(ctx);
}

/** ログアウト。トークン・取り消し・入力中の内容をすべて破棄する（端末内の練習の内容は残す）。サーバーのトークン失効は待たずに画面を戻す。 */
export function performLogout(ctx: ActionContext): void {
  const { ui, services } = ctx;
  void services.session.logout();
  services.undo.clear();
  services.mode.reset();
  ui.pinInput = '';
  ui.showPin = false;
  ui.importPreview = null;
  ui.importState = 'idle';
  ui.settings = null;
  ui.reviewing = null;
  ui.dialog = null;
  ui.dialogContext = null;
  stopStandingsRefresh();
  ui.notice = null;
  ctx.navigate('#/progress');
  ctx.rerender();
}

/** 「次へ」「前へ」。確認なしで即時に保存し、取り消しトーストを出す。 */
export async function stepRound(ctx: ActionContext, direction: 'next' | 'previous'): Promise<void> {
  const snapshot = requireSnapshot(ctx);
  if (snapshot === null) {
    return;
  }
  const { roundSwitch } = ctx.services;
  await withBusy(ctx, null, () => (direction === 'next' ? roundSwitch.next(snapshot) : roundSwitch.previous(snapshot)));
}

/** ラウンドチップ。現在と同じなら何もせず、違えば確認ダイアログ（DLG-2）を開く。 */
export function askJumpRound(ctx: ActionContext, element: HTMLElement): void {
  const snapshot = requireSnapshot(ctx);
  const target = wholeNumberOf(element.dataset['round']);
  if (snapshot === null || !Number.isInteger(target) || target === snapshot.event.currentRound.toInt()) {
    return;
  }
  openDialog(ctx, { kind: 'DLG-2', target, busy: false }, { kind: 'jump', target }, focusKeyOf(element));
}

/** 名前枠・OPEN枠をタップしたときのダイアログ（DLG-4 または DLG-6）を開く。 */
export function openSlotDialog(ctx: ActionContext, element: HTMLElement): void {
  const snapshot = requireSnapshot(ctx);
  const ref = slotRefOf(element);
  if (snapshot === null || ref === null || snapshot.matchTable === null) {
    return;
  }
  const key = focusKeyOf(element);
  const slotLabel = slotLabelOf(ref);
  let name: PlayerName | null;
  try {
    name = snapshot.matchTable.slotAt(ref).name();
  } catch (cause) {
    ctx.notify({ text: messageOfOperationError(fromDomainError(cause)).message, kind: 'error' });
    return;
  }
  if (name === null) {
    const candidates = ctx.services.editService.restPlayersOf(snapshot, ref.round).map((player) => player.value);
    openDialog(ctx, { kind: 'DLG-6', slotLabel, candidates, selected: null, busy: false }, { kind: 'slot', ref }, key);
    return;
  }
  openDialog(ctx, { kind: 'DLG-4', slotLabel, currentName: name.value, busy: false }, { kind: 'slot', ref }, key);
}

/** 名前の入力から、名簿にない名前・その枠のラウンドで欠席として記録されている名前かを調べて警告文を返す（名簿が空なら照合しない）。 */
export function rosterWarningOf(ctx: ActionContext, draft: string): string {
  const snapshot = ctx.snapshot();
  const parsed = PlayerName.parse(draft);
  if (snapshot === null || !parsed.ok || snapshot.event.roster.isEmpty()) {
    return '';
  }
  const { roster } = snapshot.event;
  if (!roster.contains(parsed.value)) {
    return NOT_IN_ROSTER_TEXT;
  }
  const { dialogContext } = ctx.ui;
  return dialogContext?.kind === 'slot' && roster.isAbsentAt(parsed.value, dialogContext.ref.round) ? ABSENT_TEXT : '';
}

/** DLG-4 の「名前を変更」。DLG-5（名前変更入力）へ進む。 */
export function openRenameDialog(ctx: ActionContext): void {
  const { dialog, dialogContext } = ctx.ui;
  const snapshot = requireSnapshot(ctx);
  if (dialog?.kind !== 'DLG-4' || dialogContext?.kind !== 'slot' || snapshot === null) {
    return;
  }
  ctx.ui.dialog = {
    kind: 'DLG-5',
    currentName: dialog.currentName,
    draft: dialog.currentName,
    rosterNames: snapshot.event.roster.activeAt(dialogContext.ref.round).map((name) => name.value),
    warning: null,
    error: null,
    busy: false,
  };
  ctx.rerender();
}

/**
 * DLG-4 の「消してOPENにする」。確認なしで保存し、取り消しトーストを出す。
 * 以降のラウンドの同じ名前も OPEN になったときは、件数を通知欄に出す（すでに OPEN の枠では何も出さない）。
 */
export async function openSlot(ctx: ActionContext): Promise<void> {
  const { dialog, dialogContext } = ctx.ui;
  const snapshot = requireSnapshot(ctx);
  if (dialogContext?.kind !== 'slot' || snapshot === null) {
    return;
  }
  const { ref } = dialogContext;
  const openedName = dialog?.kind === 'DLG-4' ? dialog.currentName : null;
  closeDialog(ctx);
  const onUndoSkipped = (): void => {
    ctx.ui.undoSkipped = true;
  };
  const result = await withBusy(ctx, ref, () => ctx.services.editService.openSlot(snapshot, ref, onUndoSkipped));
  if (result.ok && result.value.openedSlotCount > 0 && openedName !== null) {
    ctx.notify({ text: `R${ref.round.value}以降の${openedName}の枠を${result.value.openedSlotCount}件OPENにしました`, kind: 'ok' });
  }
}

/** DLG-5（名前変更）の保存。範囲の選択（DLG-9）を含む実体は handler-rename.ts。従来の import 経路を保つため再エクスポートする。 */
export { saveRename as renameSlot } from '@/presentation/admin/handler-rename';

/** DLG-6（休憩者の割当）の確定。 */
export async function assignRestPlayer(ctx: ActionContext): Promise<void> {
  const { dialog, dialogContext } = ctx.ui;
  const snapshot = requireSnapshot(ctx);
  if (dialog?.kind !== 'DLG-6' || dialog.selected === null || dialogContext?.kind !== 'slot' || snapshot === null) {
    return;
  }
  const { ref } = dialogContext;
  const name = PlayerName.parse(dialog.selected);
  closeDialog(ctx);
  if (!name.ok) {
    ctx.notify({ text: messageOfIssue(name.error, '名前'), kind: 'error' });
    return;
  }
  await withBusy(ctx, ref, () => ctx.services.editService.assignRestPlayer(snapshot, ref, name.value));
}

/** DLG-2（ラウンド直接切替）の確定。 */
export async function jumpRound(ctx: ActionContext): Promise<void> {
  const { dialogContext } = ctx.ui;
  const snapshot = requireSnapshot(ctx);
  if (dialogContext?.kind !== 'jump' || snapshot === null) {
    return;
  }
  const { target } = dialogContext;
  closeDialog(ctx);
  await withBusy(ctx, null, () => ctx.services.roundSwitch.jumpTo(snapshot, target));
}

/** DLG-5・DLG-7 の入力欄の変更。再描画せず、保持している入力と警告の文言だけ更新する。 */
export function changeDialogText(ctx: ActionContext, value: string): void {
  const { dialog } = ctx.ui;
  if (dialog?.kind !== 'DLG-5' && dialog?.kind !== 'DLG-7') {
    return;
  }
  const warning = dialog.kind === 'DLG-5' ? rosterWarningOf(ctx, value) : '';
  ctx.ui.dialog = dialog.kind === 'DLG-5' ? { ...dialog, draft: value, error: null, warning: warning === '' ? null : warning } : { ...dialog, draft: value, error: null };
  document.getElementById(DIALOG_ERROR_ID)?.replaceChildren();
  const warningElement = document.getElementById(DIALOG_WARNING_ID);
  if (warningElement !== null) {
    warningElement.textContent = warning;
  }
}

/** DLG-5 の名簿候補ボタン。入力欄へ名前を入れる。 */
export function pickCandidate(ctx: ActionContext, name: string): void {
  const input = document.getElementById(DIALOG_INPUT_ID);
  if (input instanceof HTMLInputElement) {
    input.value = name;
  }
  changeDialogText(ctx, name);
}

/** DLG-6 の候補の選択。 */
export function selectRestPlayer(ctx: ActionContext, name: string): void {
  const { dialog } = ctx.ui;
  if (dialog?.kind === 'DLG-6' && dialog.candidates.includes(name)) {
    ctx.ui.dialog = { ...dialog, selected: name };
    ctx.rerender();
  }
}

/** 新規イベント名ダイアログ（DLG-7）を開く。IDはこのとき1回だけ採番し、再試行でも同じ値を使う。 */
export function openCreateEventDialog(ctx: ActionContext, element: HTMLElement): void {
  const eventId = ctx.newEventId();
  openDialog(ctx, { kind: 'DLG-7', draft: '', error: null, busy: false }, { kind: 'create-event', eventId }, focusKeyOf(element));
}

/** DLG-7 の確定。作成したイベントを編集対象にして設定タブへ進む。 */
export async function createEvent(ctx: ActionContext): Promise<void> {
  const { dialog, dialogContext } = ctx.ui;
  if (dialog?.kind !== 'DLG-7' || dialogContext?.kind !== 'create-event') {
    return;
  }
  const { eventId } = dialogContext;
  // 処理中は確定ボタンを無効にする（二重送信の防止）。
  ctx.ui.dialog = { ...dialog, busy: true };
  const result = await withBusy(ctx, null, () => ctx.services.eventAdmin.createAsCurrentEvent(EventId.of(eventId), dialog.draft));
  // 処理中にキャンセル・別ダイアログへの切替があったときは、ダイアログにも画面遷移にも触れない。
  if (!isSameCreateEventDialog(ctx, eventId)) {
    return;
  }
  if (!result.ok) {
    const current = ctx.ui.dialog;
    if (current?.kind === 'DLG-7') {
      ctx.ui.dialog = { ...current, busy: false };
    }
    settleInputDialog(ctx, result.error, 'イベント名');
    return;
  }
  closeDialog(ctx);
  ctx.ui.settings = null;
  await ctx.services.workspace.openEvent(result.value);
  ctx.navigate('#/settings');
}

/** 画面上のダイアログが、同じ `eventId` の新規イベント名ダイアログ（DLG-7）のままかを返す。 */
function isSameCreateEventDialog(ctx: ActionContext, eventId: string): boolean {
  const { dialog, dialogContext } = ctx.ui;
  return dialog?.kind === 'DLG-7' && dialogContext?.kind === 'create-event' && dialogContext.eventId === eventId;
}

/** 「現在イベントにする」。確認ダイアログ（DLG-3）を開く。 */
export function askMakeCurrent(ctx: ActionContext, element: HTMLElement): void {
  const eventId = element.dataset['eventId'] ?? '';
  const eventName = element.dataset['eventName'] ?? '';
  if (eventId === '' || eventName === '') {
    return;
  }
  openDialog(ctx, { kind: 'DLG-3', eventName, busy: false }, { kind: 'make-current', eventId, eventName }, focusKeyOf(element));
}

/** DLG-3 の確定。参加者の表示イベントを切り替え、編集対象もそのイベントにする。 */
export async function makeCurrent(ctx: ActionContext): Promise<void> {
  const { dialogContext } = ctx.ui;
  if (dialogContext?.kind !== 'make-current') {
    return;
  }
  const { eventId, eventName } = dialogContext;
  closeDialog(ctx);
  const id = EventId.of(eventId);
  const result = await withBusy(ctx, null, () => ctx.services.eventAdmin.setCurrentEvent(id));
  if (result.ok) {
    ctx.ui.settings = null;
    await ctx.services.workspace.openEvent(id);
    ctx.notify({ text: `参加者の画面を『${eventName}』に切り替えました`, kind: 'ok' });
  }
}

/** 過去イベントの閲覧（読み取り専用）。 */
export async function reviewEvent(ctx: ActionContext, element: HTMLElement): Promise<void> {
  const raw = element.dataset['eventId'] ?? '';
  const team = ctx.services.session.current()?.teamId;
  if (team === undefined) {
    return;
  }
  const result = await attempt(ctx, () => ctx.services.eventAdmin.loadForReview(team, EventId.of(raw)));
  if (!result.ok) {
    return;
  }
  if (result.value === null) {
    ctx.notify({ text: 'イベントを取得できませんでした。一覧を再読み込みしてください', kind: 'error' });
  }
  ctx.ui.reviewing = result.value;
  ctx.rerender();
}

/** 直前の取り消し可能な操作を元に戻す（ラウンド切替・OPEN化・取込）。 */
export async function undoLast(ctx: ActionContext): Promise<void> {
  const { undo } = ctx.services;
  const label = undo.pending(ctx.now())?.label ?? null;
  ctx.ui.undoSkipped = false;
  const result = await attempt(ctx, () => undo.undoLast(ctx.now()));
  if (!result.ok) {
    ctx.rerender();
    return;
  }
  if (result.value === 'Undone') {
    await ctx.services.workspace.reload();
    if (label === UNDO_LABEL_IMPORT) {
      ctx.ui.importState = 'undone';
      ctx.ui.importPreview = null;
    }
    if (ctx.ui.undoSkipped) {
      ctx.notify({ text: UNDO_SKIPPED_TEXT, kind: 'info' });
      ctx.ui.undoSkipped = false;
    } else {
      ctx.notify({ text: label === UNDO_LABEL_IMPORT ? '元の試合表に戻しました' : '元に戻しました', kind: 'ok' });
    }
  } else if (result.value === 'Expired') {
    ctx.notify({ text: '元に戻せる時間が過ぎました', kind: 'info' });
  }
  ctx.rerender();
}

/** URLのコピー。自動でコピーできない環境では、URLを選択状態にして手動コピーを促す。 */
export async function copyUrl(): Promise<void> {
  const input = document.getElementById('public-url');
  const status = document.getElementById('copy-status');
  if (!(input instanceof HTMLInputElement) || status === null) {
    return;
  }
  try {
    await navigator.clipboard.writeText(input.value);
    status.textContent = 'URLをコピーしました';
  } catch {
    logger.warning('クリップボードへ書き込めませんでした');
    input.focus();
    input.select();
    status.textContent = '自動でコピーできませんでした。選択されたURLを長押し（または Ctrl+C）でコピーしてください';
  }
}

/** QR画像（PNG）の保存。 */
export function saveQrImage(ctx: ActionContext): void {
  const canvas = document.querySelector<HTMLCanvasElement>('canvas.qr-canvas');
  if (canvas === null || canvas.hidden) {
    ctx.notify({ text: 'QRコードがないため保存できません。URLをコピーして共有してください', kind: 'error' });
    return;
  }
  canvas.toBlob((blob) => {
    if (blob === null) {
      ctx.notify({ text: 'QR画像を作成できませんでした', kind: 'error' });
      return;
    }
    downloadBlob(blob, 'pickle-league-viewer-qr.png');
  }, 'image/png');
}

/** ラウンド番号の範囲を確かめる（画面の属性から来た値のため）。 */
export function selectEditRound(ctx: ActionContext, element: HTMLElement): void {
  const parsed = RoundNumber.parse(wholeNumberOf(element.dataset['round']));
  if (parsed.ok) {
    ctx.ui.editRound = parsed.value.value;
    ctx.rerender();
  }
}
