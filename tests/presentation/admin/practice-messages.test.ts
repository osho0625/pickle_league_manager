import { describe, expect, it } from 'vitest';
import { messageOfPending, messageOfRejected, SAVE_TEXT } from '@/presentation/admin/practice-messages';

describe('practice-messages の保存状態の文言（D-012）', () => {
  it('SAVE_TEXT_hasOnlyLoadFailedAndAwaitingLogin_AC060', () => {
    expect(Object.keys(SAVE_TEXT).sort()).toEqual(['awaitingLogin', 'loadFailed']);
    expect(SAVE_TEXT.loadFailed).toBe('サーバーの状態を読み込めませんでした');
    expect(SAVE_TEXT.awaitingLogin).toBe('ログインが必要です');
  });

  it('messageOfPending_withCount_includesCount', () => {
    expect(messageOfPending(3)).toBe('未送信 3 件（通信できていません）');
    expect(messageOfPending(0)).toBe('未送信 0 件（通信できていません）');
  });

  it('messageOfRejected_withReasons_listsUniqueReasonsWithCount', () => {
    const text = messageOfRejected([{ reason: 'Validation' }, { reason: 'Validation' }, { reason: 'Conflict' }] as never);
    expect(text).toBe('保存できなかった変更が 3 件あります: 内容が受け付けられませんでした・別の端末の変更と合いませんでした');
  });
});
