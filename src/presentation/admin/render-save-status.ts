import type { SyncState } from '@/application/admin/ports/sync-state';
import type { PracticeLoadStatus } from '@/application/admin/practice/practice-record-workspace-model';
import { h } from '@/presentation/admin/dom';
import { messageOfPending, messageOfRejected, SAVE_TEXT } from '@/presentation/admin/practice-messages';
/** 保存状態バーに渡す値。 */
export interface SaveStatusInput {
  readonly syncState: SyncState;
  readonly loadStatus: PracticeLoadStatus;
}
function button(text: string, action: string, id: string): HTMLElement {
  return h('button', { class: 'btn secondary', text, attrs: { type: 'button', id, 'data-action': action } });
}
/**
 * 同期の状態を表示する保存状態バーを作る（AC-060〜064）。
 * うまくいっているとき（保存済み・送信中・読み込み中・初期）は何も出さず null を返す。
 * 読み込み失敗・拒否された変更は `role="alert"` で、破棄・読み込み直しの操作を出す。
 * 未送信・ログイン待ちは `role="status"` で出す。
 * @param input 同期の状態・読み込みの状態
 * @returns バー。出すものがなければ null
 */
export function renderSaveStatus(input: SaveStatusInput): HTMLElement | null {
  const { syncState, loadStatus } = input;
  const base = { id: 'practice-save-status', class: 'save-status' };
  if (loadStatus === 'Failed') {
    return h('div', { class: `${base.class} error`, attrs: { id: base.id, role: 'alert' } }, [
      h('span', { text: SAVE_TEXT.loadFailed }),
      button('サーバーの状態を読み込み直す', 'practice-reload', 'practice-reload'),
    ]);
  }
  const status = (text: string, extra: HTMLElement[] = []): HTMLElement =>
    h('div', { class: base.class, attrs: { id: base.id, role: 'status' } }, [h('span', { text }), ...extra]);
  switch (syncState.kind) {
    case 'Rejected':
      return h('div', { class: `${base.class} error`, attrs: { id: base.id, role: 'alert' } }, [
        h('span', { text: messageOfRejected(syncState.rejected) }),
        button('破棄', 'practice-discard-rejected', 'practice-discard-rejected'),
        button('サーバーの状態を読み込み直す', 'practice-reload', 'practice-reload'),
      ]);
    case 'Pending':
      return status(messageOfPending(syncState.count), [button('再送する', 'practice-sync-retry', 'practice-sync-retry')]);
    case 'AwaitingLogin':
      return status(SAVE_TEXT.awaitingLogin);
    case 'Sending':
    case 'Saved':
      return null;
  }
}
