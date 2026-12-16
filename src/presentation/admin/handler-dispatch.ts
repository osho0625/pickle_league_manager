import {
  askJumpRound,
  askMakeCurrent,
  assignRestPlayer,
  copyUrl,
  createEvent,
  jumpRound,
  logout,
  performLogout,
  makeCurrent,
  openCreateEventDialog,
  openRenameDialog,
  openSlot,
  openSlotDialog,
  pickCandidate,
  renameSlot,
  reviewEvent,
  saveQrImage,
  selectEditRound,
  selectRestPlayer,
  stepRound,
  undoLast,
} from '@/presentation/admin/handler-actions';
import { commitImport, downloadTemplate, startCommitImport } from '@/presentation/admin/handler-forms';
import { reloadTeamChoices } from '@/presentation/admin/handler-login';
import { dispatchPracticeAction } from '@/presentation/admin/handler-practice';
import { chooseRenameScope } from '@/presentation/admin/handler-rename';
import { closeDialog, type ActionContext } from '@/presentation/admin/handler-support';
import { switchTab } from '@/presentation/admin/handler-tabs';

/**
 * ダイアログの確定ボタン（または入力ダイアログの Enter）を、開いているダイアログの種別に応じた操作へ振り分ける。
 * 保存中の二重確定は無視する。
 * @param ctx 操作の部品
 */
export async function confirmDialog(ctx: ActionContext): Promise<void> {
  const { dialog, dialogContext } = ctx.ui;
  if (dialog === null || ctx.ui.busy) {
    return;
  }
  switch (dialog.kind) {
    case 'DLG-1':
      await commitImport(ctx, true);
      return;
    case 'DLG-2':
      await jumpRound(ctx);
      return;
    case 'DLG-3':
      await makeCurrent(ctx);
      return;
    case 'DLG-5':
      await renameSlot(ctx);
      return;
    case 'DLG-6':
      await assignRestPlayer(ctx);
      return;
    case 'DLG-7':
      await createEvent(ctx);
      return;
    case 'DLG-8':
      if (dialogContext?.kind === 'unsaved') {
        ctx.ui.settings = null;
        closeDialog(ctx);
        if (dialogContext.mode !== undefined) {
          // 上部タブ切替の確認（破棄して切り替える）。ハッシュ移動ではなくタブ切替を呼び直す。
          switchTab(ctx, dialogContext.mode);
        } else {
          ctx.navigate(dialogContext.destination);
        }
      }
      return;
    case 'DLG-10':
      // performLogout がダイアログも閉じる。
      performLogout(ctx);
      return;
    case 'DLG-4':
    case 'DLG-9':
      // 選択肢（名前の操作・変更の範囲）はそれぞれの data-action で確定するため、確定ボタン（Enter）では何もしない。
      return;
  }
}

/** 認証・ラウンド・名前編集・ダイアログに関する `data-action`。処理したら true。 */
function dispatchSessionAndEditAction(ctx: ActionContext, element: HTMLElement, action: string | undefined): boolean {
  const name = element.dataset['name'] ?? '';
  switch (action) {
    case 'toggle-pin':
      ctx.ui.showPin = !ctx.ui.showPin;
      ctx.rerender();
      return true;
    case 'team-choices-reload':
      void reloadTeamChoices(ctx);
      return true;
    case 'logout':
      logout(ctx);
      return true;
    case 'switch-tab':
      switchTab(ctx, element.dataset['mode']);
      return true;
    case 'reload':
      void ctx.services.workspace.reload();
      return true;
    case 'next-round':
      void stepRound(ctx, 'next');
      return true;
    case 'previous-round':
      void stepRound(ctx, 'previous');
      return true;
    case 'jump-round':
      askJumpRound(ctx, element);
      return true;
    case 'select-edit-round':
      selectEditRound(ctx, element);
      return true;
    case 'slot-menu':
    case 'assign-slot':
      openSlotDialog(ctx, element);
      return true;
    case 'slot-rename':
      openRenameDialog(ctx);
      return true;
    case 'slot-open':
      void openSlot(ctx);
      return true;
    case 'rename-scope':
      void chooseRenameScope(ctx, element);
      return true;
    case 'pick-candidate':
      pickCandidate(ctx, name);
      return true;
    case 'select-rest':
      selectRestPlayer(ctx, name);
      return true;
    case 'dialog-confirm':
      void confirmDialog(ctx);
      return true;
    case 'dialog-cancel':
      closeDialog(ctx);
      return true;
    case 'undo':
      void undoLast(ctx);
      return true;
    default:
      return false;
  }
}

/** 取込・共有・イベント管理に関する `data-action`。 */
function dispatchPageAction(ctx: ActionContext, element: HTMLElement, action: string | undefined, goBack: () => void): void {
  switch (action) {
    case 'download-template':
      downloadTemplate();
      return;
    case 'commit-import':
      void startCommitImport(ctx, element);
      return;
    case 'copy-url':
      void copyUrl();
      return;
    case 'save-qr':
      saveQrImage(ctx);
      return;
    case 'back':
      goBack();
      return;
    case 'new-event':
      openCreateEventDialog(ctx, element);
      return;
    case 'make-current':
      askMakeCurrent(ctx, element);
      return;
    case 'review-event':
      void reviewEvent(ctx, element);
      return;
    case 'close-review':
      ctx.ui.reviewing = null;
      ctx.rerender();
      return;
    default:
      return;
  }
}

/**
 * クリックされた要素の `data-action` に応じた操作を呼ぶ。`practice-` で始まるものは練習の振り分けへ渡す。未知の `data-action` は無視する。
 * @param ctx 操作の部品
 * @param element `data-action` を持つ要素
 * @param goBack 「戻る」（直前のタブへ）の操作
 */
export function dispatchAction(ctx: ActionContext, element: HTMLElement, goBack: () => void): void {
  if (dispatchPracticeAction(ctx, element)) {
    return;
  }
  const action = element.dataset['action'];
  if (!dispatchSessionAndEditAction(ctx, element, action)) {
    dispatchPageAction(ctx, element, action, goBack);
  }
}
