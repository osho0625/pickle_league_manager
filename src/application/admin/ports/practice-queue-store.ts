import type { PracticeChange } from '@/application/admin/ports/practice-change';

/** 未送信の変更のキューの端末内保存。全メソッドは例外を送出しない。 */
export interface PracticeQueueStore {
  /** 保存済みのキューを読む。未保存・壊れた内容は空。 */
  load(teamId: string): readonly PracticeChange[];
  /** キューを保存する。容量超過などで保存できなければ false。 */
  save(teamId: string, queue: readonly PracticeChange[]): boolean;
  clear(teamId: string): void;
}
