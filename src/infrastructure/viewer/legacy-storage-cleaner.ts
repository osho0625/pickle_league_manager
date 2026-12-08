import { LEGACY_SELECTED_NAME_STORAGE_KEY } from './local-storage-name-store';
import type { Logger } from '@/shared/logger';
/** 旧練習会データの localStorage 接頭辞（練習会を廃止したため、読まずに削除する。AC-134）。 */
const LEGACY_PRACTICE_PREFIX = 'pickle.practice.';
/**
 * 閲覧ページ起動時に、旧形式の localStorage を削除する（閲覧版。運営版とは別ファイル）。
 * 例外を送出しない。
 */
export class LegacyStorageCleaner {
  /**
   * @param storage `window.localStorage`。使えなければ null
   * @param logger ロガー
   */
  constructor(
    private readonly storage: Storage | null,
    private readonly logger: Logger,
  ) {}
  /** 旧キー（選択名 v1・旧練習会データ）を削除する。 */
  clean(): void {
    if (this.storage === null) {
      return;
    }
    try {
      this.storage.removeItem(LEGACY_SELECTED_NAME_STORAGE_KEY);
      const stale: string[] = [];
      for (let i = 0; i < this.storage.length; i += 1) {
        const key = this.storage.key(i);
        if (key !== null && key.startsWith(LEGACY_PRACTICE_PREFIX)) {
          stale.push(key);
        }
      }
      for (const key of stale) {
        this.storage.removeItem(key);
      }
    } catch (cause) {
      this.logger.warning(`旧データの削除に失敗しました（${cause instanceof Error ? cause.name : 'Unknown'}）`);
    }
  }
}
