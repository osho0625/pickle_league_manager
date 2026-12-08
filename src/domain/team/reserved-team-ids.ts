/**
 * チームIDとして使えない予約語（34語）。URL・画面・公開物のパスと衝突しうる語、または誤操作を招く語。
 * DB のマイグレーション（teams.id の CHECK）と同じ一覧を持つ。一致は試験で検証する（D-T02）。
 */
export class ReservedTeamIds {
  static readonly LIST: readonly string[] = [
    'admin',
    'administrator',
    'dev',
    'developer',
    'api',
    'app',
    'www',
    'login',
    'logout',
    'signin',
    'signout',
    'team',
    'teams',
    'new',
    'index',
    'public',
    'private',
    'static',
    'assets',
    'null',
    'undefined',
    'test',
    'root',
    'system',
    'supabase',
    'practice',
    'match',
    'event',
    'events',
    'help',
    'status',
    'docs',
    'icons',
    'vendor',
  ];

  private constructor() {}

  /**
   * 予約語か。完全一致で判定する（`kpc-admin` は予約語ではない）。
   * @param id 判定するチームID
   * @returns 予約語なら true
   */
  static isReserved(id: string): boolean {
    return ReservedTeamIds.LIST.includes(id);
  }
}
