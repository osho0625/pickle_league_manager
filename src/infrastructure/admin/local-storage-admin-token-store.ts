import type { AdminLogin, AdminToken } from '@/application/admin/ports/admin-login';
import type { AdminTokenStore } from '@/application/admin/ports/admin-token-store';
import { TeamId } from '@/domain/team/team-id';
import type { Logger } from '@/shared/logger';

/** localStorage のキー。版数付きにして、形式を変えるときに旧値を無視できるようにする。 */
export const ADMIN_SESSION_STORAGE_KEY = 'pickle.admin.session.v1';

/** 例外から、値を含まない理由の種別（`QuotaExceededError` など）を取り出す。 */
function describeReason(cause: unknown): string {
  return cause instanceof Error ? cause.name : 'Unknown';
}

/** 保存内容（JSON）をログイン状態にする。形が違えば null。 */
function parseLogin(raw: string): AdminLogin | null {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const { token, teamId } = value as Record<string, unknown>;
  if (typeof token !== 'string' || token === '' || typeof teamId !== 'string') {
    return null;
  }
  const id = TeamId.tryCreate(teamId);
  return id === null ? null : { token: token as AdminToken, teamId: id };
}

/**
 * `AdminTokenStore` の localStorage 実装（AC-024・AC-025）。`{ token, teamId }` のJSONだけを保存し、PINは保存しない。
 * 壊れた内容・型の違う内容は破棄して null を返す。保存領域が使えない環境でも例外を出さない。
 * ログには理由の種別だけを出し、トークンは出さない。
 */
export class LocalStorageAdminTokenStore implements AdminTokenStore {
  /**
   * @param storage `window.localStorage`。取得時に例外が出る環境では呼び出し側が null を渡す
   * @param logger ロガー
   */
  constructor(
    private readonly storage: Storage | null,
    private readonly logger: Logger,
  ) {}

  /** 保存済みのログイン状態を読む。未保存・保存領域なし・読み取り失敗・壊れた内容のとき null（壊れた内容は削除する）。 */
  load(): AdminLogin | null {
    if (this.storage === null) {
      return null;
    }
    try {
      const raw = this.storage.getItem(ADMIN_SESSION_STORAGE_KEY);
      if (raw === null) {
        return null;
      }
      const login = parseLogin(raw);
      if (login === null) {
        this.storage.removeItem(ADMIN_SESSION_STORAGE_KEY);
      }
      return login;
    } catch (cause) {
      this.logger.warning(`ログイン状態の読み取りに失敗しました（${describeReason(cause)}）`);
      return null;
    }
  }

  /** ログイン状態を保存する。保存できたら true。保存領域なし・容量超過・保存無効のとき false。 */
  save(login: AdminLogin): boolean {
    if (this.storage === null) {
      return false;
    }
    try {
      this.storage.setItem(ADMIN_SESSION_STORAGE_KEY, JSON.stringify({ token: login.token, teamId: login.teamId.value }));
      return true;
    } catch (cause) {
      this.logger.warning(`ログイン状態の保存に失敗しました（${describeReason(cause)}）`);
      return false;
    }
  }

  /** 保存済みのログイン状態を削除する。失敗しても例外を出さない。 */
  clear(): void {
    if (this.storage === null) {
      return;
    }
    try {
      this.storage.removeItem(ADMIN_SESSION_STORAGE_KEY);
    } catch (cause) {
      this.logger.warning(`ログイン状態の削除に失敗しました（${describeReason(cause)}）`);
    }
  }
}
