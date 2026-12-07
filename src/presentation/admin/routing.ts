/** 運営ページの画面ID（A-LOGIN・5タブ・A-EVENTS）。 */
export type AdminRoute = 'login' | 'progress' | 'edit' | 'import' | 'settings' | 'share' | 'events' | 'practice';

/** 下部タブバーに並べる画面（表示順）。 */
export const ADMIN_TAB_ROUTES = ['progress', 'edit', 'import', 'settings', 'share', 'practice'] as const;

/** 練習の画面のハッシュ（未認証でも開く）。 */
const PRACTICE_HASH = '#/practice';
const ROUTE_OF_HASH: Readonly<Record<string, AdminRoute>> = {
  '#/progress': 'progress',
  '#/edit': 'edit',
  '#/import': 'import',
  '#/settings': 'settings',
  '#/share': 'share',
  '#/events': 'events',
  '#/practice': 'practice',
};

/**
 * URLのハッシュと認証状態から、表示する画面を決める（gui-design.md F7・F17）。
 * 練習（`#/practice`）は認証状態によらず開ける（AC-001・002）。それ以外は、未認証は常にログイン画面。認証済みで空・不明・`#/login` は進行画面。
 * @param hash `location.hash` の値（例: `#/edit`）
 * @param isLoggedIn 認証済みか
 * @returns 画面ID
 */
export function parseAdminHash(hash: string, isLoggedIn: boolean): AdminRoute {
  if (hash === PRACTICE_HASH) {
    return 'practice';
  }
  if (!isLoggedIn) {
    return 'login';
  }
  return Object.hasOwn(ROUTE_OF_HASH, hash) ? (ROUTE_OF_HASH[hash] as AdminRoute) : 'progress';
}
