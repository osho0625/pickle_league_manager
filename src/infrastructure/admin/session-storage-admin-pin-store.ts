import type { AdminPinStore } from '@/application/admin/ports/admin-pin-store';
import type { Logger } from '@/shared/logger';

/** sessionStorage のキー。版数付きにして、形式を変えるときに旧値を無視できるようにする。 */
export const ADMIN_PIN_STORAGE_KEY = 'pickle.admin.pin.v1';

/** 例外から、PINを含まない理由の種別（`QuotaExceededError` など）を取り出す。 */
function describeReason(cause: unknown): string {
  return cause instanceof Error ? cause.name : 'Unknown';
}

/**
 * `AdminPinStore` の sessionStorage 実装（UR-022・UC-013）。PINはタブ内にのみ保持し、タブを閉じると破棄される。
 * `localStorage` は使わない（端末にPINを残さないため）。保存領域が使えない環境でも例外を出さない。
 * ログには理由の種別だけを出し、PINは出さない。
 */
export class SessionStorageAdminPinStore implements AdminPinStore {
  /**
   * @param storage `window.sessionStorage`。取得時に例外が出る環境では呼び出し側が null を渡す
   * @param logger ロガー
   */
  constructor(
    private readonly storage: Storage | null,
    private readonly logger: Logger,
  ) {}

  /**
   * 保存済みのPINを読む。
   * @returns 未保存・空文字・保存領域なし・読み取り失敗のとき null
   */
  load(): string | null {
    if (this.storage === null) {
      return null;
    }
    try {
      const stored = this.storage.getItem(ADMIN_PIN_STORAGE_KEY);
      return stored === null || stored === '' ? null : stored;
    } catch (cause) {
      this.logger.warning(`PINの読み取りに失敗しました（${describeReason(cause)}）`);
      return null;
    }
  }

  /**
   * PINを保存する。
   * @param pin 保存するPIN
   * @returns 保存できたら true。保存領域なし・容量超過・保存無効のとき false
   */
  save(pin: string): boolean {
    if (this.storage === null) {
      return false;
    }
    try {
      this.storage.setItem(ADMIN_PIN_STORAGE_KEY, pin);
      return true;
    } catch (cause) {
      this.logger.warning(`PINの保存に失敗しました（${describeReason(cause)}）`);
      return false;
    }
  }

  /** 保存済みのPINを削除する。失敗しても例外を出さない。 */
  clear(): void {
    if (this.storage === null) {
      return;
    }
    try {
      this.storage.removeItem(ADMIN_PIN_STORAGE_KEY);
    } catch (cause) {
      this.logger.warning(`PINの削除に失敗しました（${describeReason(cause)}）`);
    }
  }
}
