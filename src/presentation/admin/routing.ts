import type { DisplayMode } from '@/domain/team/display-mode';

/** 運営ページの画面ID（A-LOGIN・5タブ・A-EVENTS・練習）。 */
export type AdminRoute = 'login' | 'progress' | 'edit' | 'import' | 'settings' | 'share' | 'events' | 'practice';

/** 下部タブバーに並べる画面（表示順。交流戦モードの5タブ。練習は練習モードの専用画面）。 */
export const ADMIN_TAB_ROUTES = ['progress', 'edit', 'import', 'settings', 'share'] as const;

/** 交流戦の下部画面（5タブのどれか）。 */
export type MatchScreenRoute = (typeof ADMIN_TAB_ROUTES)[number];

const ROUTE_OF_HASH: Readonly<Record<string, AdminRoute>> = {
  '#/progress': 'progress',
  '#/edit': 'edit',
  '#/import': 'import',
  '#/settings': 'settings',
  '#/share': 'share',
  '#/practice': 'practice',
};

/** ハッシュ文字列（`#/…`）を作る。`login` は `#/login`、それ以外は `#/<画面ID>`。 */
export function hashOfRoute(route: AdminRoute): string {
  return route === 'login' ? '#/login' : `#/${route}`;
}

/** ハッシュが既知の画面（5タブ・practice）を指しているか（`#/events` は入口を廃止したため既知に含めない）。反対側の画面を指すハッシュの書き換え判定に使う。 */
export function isKnownAdminHash(hash: string): boolean {
  return Object.hasOwn(ROUTE_OF_HASH, hash);
}

/**
 * URLのハッシュ・認証状態・表示モードから、表示する画面を決める（gui-design.md F7・F17）。
 * 規則（上から順に最初に合うもの）:
 * 1. 未認証は常に `login`。
 * 2. モードが未確定（unselected）は、既知のハッシュならその画面、なければ `progress`（描画には使われない）。
 * 3. 練習モードは常に `practice`（`#/events` を含む他のハッシュは練習へ寄せる）。
 * 4. 交流戦モードは 5タブのどれかならその画面。それ以外（`#/practice`・空・不明・旧 `#/events`・旧 `#/mode`・`#/login` を含む）は `matchScreen`。
 * @param hash `location.hash` の値（例: `#/edit`）
 * @param isLoggedIn 認証済みか
 * @param mode 現在の表示モード
 * @param matchScreen 交流戦で記憶した下部画面（既定は進行）
 * @returns 画面ID
 */
export function parseAdminHash(hash: string, isLoggedIn: boolean, mode: DisplayMode, matchScreen: MatchScreenRoute = 'progress'): AdminRoute {
  if (!isLoggedIn) {
    return 'login';
  }
  const known: AdminRoute | null = isKnownAdminHash(hash) ? (ROUTE_OF_HASH[hash] as AdminRoute) : null;
  if (mode === 'unselected') {
    return known ?? 'progress';
  }
  if (mode === 'practice') {
    return 'practice';
  }
  if (known !== null && known !== 'practice') {
    return known;
  }
  return matchScreen;
}
