import { describe, expect, it } from 'vitest';
import type { SyncState } from '@/application/admin/ports/sync-state';
import type { PracticeLoadStatus } from '@/application/admin/practice/practice-record-workspace-model';
import { SAVE_TEXT } from '@/presentation/admin/practice-messages';
import { renderSaveStatus } from '@/presentation/admin/render-save-status';
const REJECTED: SyncState = { kind: 'Rejected', rejected: [{ changeId: 'c1', rpc: 'setResult', reason: 'Validation' }] };
describe('renderSaveStatus: 何も出さない（AC-060・064）', () => {
  it('renderSaveStatus_saved_returnsNull', () => {
    expect(renderSaveStatus({ syncState: { kind: 'Saved' }, loadStatus: 'Ready' })).toBeNull();
  });
  it('renderSaveStatus_sending_returnsNull', () => {
    expect(renderSaveStatus({ syncState: { kind: 'Sending' }, loadStatus: 'Ready' })).toBeNull();
  });
  it.each<PracticeLoadStatus>(['Loading', 'Idle', 'Ready'])('renderSaveStatus_savedWithLoad%s_returnsNull', (loadStatus) => {
    expect(renderSaveStatus({ syncState: { kind: 'Saved' }, loadStatus })).toBeNull();
  });
  it('renderSaveStatus_sendingWhileLoading_returnsNull', () => {
    expect(renderSaveStatus({ syncState: { kind: 'Sending' }, loadStatus: 'Loading' })).toBeNull();
  });
});
describe('renderSaveStatus: 未送信（AC-061）', () => {
  it('renderSaveStatus_pending_showsCountAndRetryButtonAsStatus', () => {
    const node = renderSaveStatus({ syncState: { kind: 'Pending', count: 3 }, loadStatus: 'Ready' });
    expect(node).not.toBeNull();
    expect(node?.id).toBe('practice-save-status');
    expect(node?.getAttribute('role')).toBe('status');
    expect(node?.textContent).toContain('未送信 3 件（通信できていません）');
    const retry = node?.querySelector('[data-action="practice-sync-retry"]');
    expect(retry?.textContent).toBe('再送する');
    expect(retry?.id).toBe('practice-sync-retry');
  });
});
describe('renderSaveStatus: 拒否（AC-062）', () => {
  it('renderSaveStatus_rejected_showsAlertWithDiscardAndReload', () => {
    const node = renderSaveStatus({ syncState: REJECTED, loadStatus: 'Ready' });
    expect(node?.getAttribute('role')).toBe('alert');
    expect(node?.classList.contains('error')).toBe(true);
    expect(node?.textContent).toContain('保存できなかった変更が 1 件あります: 内容が受け付けられませんでした');
    expect(node?.querySelector('[data-action="practice-discard-rejected"]')?.textContent).toBe('破棄');
    expect(node?.querySelector('[data-action="practice-reload"]')?.textContent).toBe('サーバーの状態を読み込み直す');
  });
});
describe('renderSaveStatus: ログイン待ち・読み込み失敗（AC-063）', () => {
  it('renderSaveStatus_awaitingLogin_showsLoginText', () => {
    const node = renderSaveStatus({ syncState: { kind: 'AwaitingLogin', count: 1 }, loadStatus: 'Ready' });
    expect(node?.getAttribute('role')).toBe('status');
    expect(node?.textContent).toBe(SAVE_TEXT.awaitingLogin);
    expect(node?.textContent).toBe('ログインが必要です');
  });
  it('renderSaveStatus_loadFailed_showsAlertAndReload', () => {
    const node = renderSaveStatus({ syncState: { kind: 'Saved' }, loadStatus: 'Failed' });
    expect(node?.getAttribute('role')).toBe('alert');
    expect(node?.textContent).toContain(SAVE_TEXT.loadFailed);
    expect(node?.querySelector('[data-action="practice-reload"]')).not.toBeNull();
  });
  it('renderSaveStatus_loadFailedAndRejected_loadFailedWins', () => {
    const node = renderSaveStatus({ syncState: REJECTED, loadStatus: 'Failed' });
    expect(node?.textContent).toContain(SAVE_TEXT.loadFailed);
    expect(node?.querySelector('[data-action="practice-discard-rejected"]')).toBeNull();
  });
});
