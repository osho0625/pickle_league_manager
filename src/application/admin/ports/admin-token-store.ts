import type { AdminLogin } from '@/application/admin/ports/admin-login';

/**
 * 運営のログイン状態（トークンとチームID）の端末内保持の契約。実装はインフラ層が持つ。
 * 全メソッドは例外を送出しない。PIN は保存しない。
 */
export interface AdminTokenStore {
  /** 保存済みのログイン状態を読む。未保存・保存領域なし・読み取り失敗・壊れた内容のときは null。 */
  load(): AdminLogin | null;
  /** ログイン状態を保存する。保存できたら true、保存領域が使えないときは false。 */
  save(login: AdminLogin): boolean;
  /** 保存済みのログイン状態を削除する。 */
  clear(): void;
}