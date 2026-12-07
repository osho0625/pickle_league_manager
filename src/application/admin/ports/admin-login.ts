import type { TeamId } from '@/domain/team/team-id';

declare const adminTokenBrand: unique symbol;

/** 運営のログイントークン。ログ出力時は `redactSecrets` の対象。PIN は保持しない。 */
export type AdminToken = string & { readonly [adminTokenBrand]: true };

/** 端末が保持するログイン状態（トークンとチームID）。 */
export interface AdminLogin {
  readonly token: AdminToken;
  readonly teamId: TeamId;
}