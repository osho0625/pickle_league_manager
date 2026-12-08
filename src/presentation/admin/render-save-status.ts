import type { SyncState } from '@/application/admin/ports/sync-state';
import type { PracticeLoadStatus } from '@/application/admin/practice/practice-record-workspace-model';
import { h } from '@/presentation/admin/dom';
import { messageOfPending, messageOfRejected, SAVE_TEXT } from '@/presentation/admin/practice-messages';
/** 保存状態バーに渡す値。 */
export interface SaveStatusInput {
  readonly syncState: SyncState;
  readonly loadStatus: PracticeLoadStatus;
  /** 全消去に失敗したか。 */
  readonly clearFailed?: boolean;
}
function button(text: string, action: string, id: string): HTMLElement {
  return h('button', { class: 'btn secondary', text, attrs: { type: 'button', id, 'data-action': action } });
}
/**
 * 同期の状態を表示する保存状態バーを作る（AC-038〜041）。
 * 拒否された変更があるときは `role="alert"` で、破棄・読み込み直しの操作を出す。
 * @param input 同期の状態・読み込みの状態
 */
export function renderSaveStatus(input: SaveStatusInput): HTMLElement {
  const { syncState, loadStatus } = input;
  const base = { id: 'practice-save-status', class: 'save-status' };
  if (loadStatus === 'Failed') {
    return h('div', { class: `${base.class} error`, attrs: { id: base.id, role: 'alert' } }, [
      h('span', { text: SAVE_TEXT.loadFailed }),
      button('サーバーの状態を読み込み直す', 'practice-reload', 'practice-reload'),
    ]);
  }
  if (syncState.kind === 'Rejected') {
    return h('div', { class: `${base.class} error`, attrs: { id: base.id, role: 'alert' } }, [
      h('span', { text: messageOfRejected(syncState.rejected) }),
      button('破棄', 'practice-discard-rejected', 'practice-discard-rejected'),
      button('サーバーの状態を読み込み直す', 'practice-reload', 'practice-reload'),
    ]);
  }
  if (input.clearFailed === true) {
    return h('div', { class: `${base.class} error`, attrs: { id: base.id, role: 'alert' } }, [h('span', { text: SAVE_TEXT.clearFailed })]);
  }
  const status = (text: string, extra: HTMLElement[] = []): HTMLElement =>
    h('div', { class: base.class, attrs: { id: base.id, role: 'status' } }, [h('span', { text }), ...extra]);
  switch (syncState.kind) {
    case 'Pending':
      return status(messageOfPending(syncState.count), [button('再送する', 'practice-sync-retry', 'practice-sync-retry')]);
    case 'AwaitingLogin':
      return status(SAVE_TEXT.awaitingLogin);
    case 'Sending':
      return status(SAVE_TEXT.sending);
    case 'Saved':
      return status(loadStatus === 'Loading' ? SAVE_TEXT.loading : SAVE_TEXT.saved);
  }
}