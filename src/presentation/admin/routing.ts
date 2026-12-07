import type { DisplayMode } from '@/domain/team/display-mode';

/** 運営ページの画面ID（A-LOGIN・A-MODE・5タブ・A-EVENTS）。 */
export type AdminRoute = 'login' | 'mode' | 'progress' | 'edit' | 'import' | 'settings' | 'share' | 'events' | 'practice';

/** 下部タブバーに並べる画面（表示順。交流戦モードの5タブ。練習は練習モードの専用画面）。 */
export const ADMIN_TAB_ROUTES = ['progress', 'edit', 'import', 'settings', 'share'] as const;

/** ログイン状態に入った経緯。FreshLogin＝ログイン直後、Restored＝再読み込み・再起動での復元（AdminSession.restore() 由来）。 */
export type RouteEntry = 'FreshLogin' | 'Restored';

const ROUTE_OF_HASH: Readonly<Record<string, AdminRoute>> = {
  '#/mode': 'mode',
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
 * 練習（`#/practice`）も含め、未認証は常にログイン画面（AC-035）。認証済みで空・不明・`#/login` は進行画面。
 * @param hash `location.hash` の値（例: `#/edit`）
 * ログイン直後（FreshLogin）の空・不明なハッシュは常にモード選択（#/mode）。復元（Restored）の空・不明なハッシュは前回のモードの画面（練習→練習、交流戦→進行、未選択→モード選択）。
 * @param isLoggedIn 認証済みか
 * @param entry ログイン状態に入った経緯（既定は復元）
 * @param mode 現在の表示モード（既定は交流戦）
 * @returns 画面ID
 */
export function parseAdminHash(hash: string, isLoggedIn: boolean, entry: RouteEntry = 'Restored', mode: DisplayMode = 'match'): AdminRoute {
  if (!isLoggedIn) {
    return 'login';
  }
  if (Object.hasOwn(ROUTE_OF_HASH, hash)) {
    return ROUTE_OF_HASH[hash] as AdminRoute;
  }
  if (entry === 'FreshLogin' || mode === 'unselected') {
    return 'mode';
  }
  return mode === 'practice' ? 'practice' : 'progress';
}
