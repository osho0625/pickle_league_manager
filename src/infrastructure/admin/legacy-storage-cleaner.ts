import type { Logger } from '@/shared/logger';

/** 旧方式の運営PINを保存していた sessionStorage のキー。 */
const LEGACY_PIN_KEY = 'pickle.admin.pin.v1';

/** 旧練習会（端末保存方式）が使っていた localStorage のキーの接頭辞。 */
const LEGACY_PRACTICE_PREFIX = 'pickle.practice.';

/**
 * 旧方式の保存キーを削除する（AC-134）。`AdminSession.restore()` より前に1回呼ぶ。
 * 保存領域が使えなくても例外を出さない。
 */
export class LegacyStorageCleaner {
  /**
   * @param local `window.localStorage`（使えなければ null）
   * @param session `window.sessionStorage`（使えなければ null）
   * @param logger ロガー
   */
  constructor(
    private readonly local: Storage | null,
    private readonly session: Storage | null,
    private readonly logger: Logger,
  ) {}

  /** 旧キーをすべて削除する。 */
  clean(): void {
    try {
      this.session?.removeItem(LEGACY_PIN_KEY);
      if (this.local !== null) {
        const keys = Array.from({ length: this.local.length }, (_, index) => this.local?.key(index) ?? null);
        keys.filter((key): key is string => key !== null && key.startsWith(LEGACY_PRACTICE_PREFIX)).forEach((key) => this.local?.removeItem(key));
      }
    } catch (cause) {
      this.logger.warning(`旧方式の保存データの削除に失敗しました（${cause instanceof Error ? cause.name : 'Unknown'}）`);
    }
  }
}
