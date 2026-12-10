import type { ActionContext } from '@/presentation/admin/handler-support';
import { cancelEditMember } from '@/presentation/admin/handler-practice-roster';
import { closeMemberSettings } from '@/presentation/admin/handler-practice-settings';
import { activePracticeModal } from '@/presentation/admin/practice-ui-state';

/**
 * 開いている練習のモーダル（⚙の対戦設定・✐の名前の修正）を閉じる（閉じるボタン・Esc・外側タップ。AC-013）。
 * ✐は入力を破棄して閉じ（確認は出さない。AC-015）、⚙は自動保存済みの設定が残る。何も開いていないときは状態も再描画も変えない。
 * フォーカスの復帰先（`returnFocusKey`）は開くときに記録済みのため、ここでは変更しない。
 * @param ctx 操作の部品
 */
export function closePracticeModal(ctx: ActionContext): void {
  const modal = activePracticeModal(ctx.ui.practice);
  if (modal === null) {
    return;
  }
  if (modal.kind === 'edit') {
    cancelEditMember(ctx);
    return;
  }
  closeMemberSettings(ctx);
}