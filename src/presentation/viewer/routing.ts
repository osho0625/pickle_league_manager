import type { RoundScreen } from '@/application/viewer/round-navigation';

/** 閲覧ページの内部ビュー。交流戦は `home`（自分の試合）・`round`（現在ラウンド）、練習は `today`（今日の試合）・`total`（通算成績）。 */
export type ViewerRoute = RoundScreen | 'today' | 'total';

/** 表示モードごとの内部ビューの種類。 */
export type ViewerFamily = 'match' | 'practice';

/** `#/all` は、以前の「全コート」画面のリンクを開いたときに現在ラウンドへ着くための別名。 */
const ROUND_ROUTE_HASHES: readonly string[] = ['#/round', '#/all'];
const TOTAL_HASH = '#/total';
const TODAY_HASH = '#/today';

/**
 * 画面がラウンドを持つ（固定表示の対象になる）か。練習のビューはラウンドを持たない。
 * @param route 画面ID
 */
export function isRoundScreen(route: ViewerRoute): route is RoundScreen {
  return route === 'home' || route === 'round';
}

/**
 * URLのハッシュと表示モードから、内部ビューを決める。ルートはモードに従属し、モードに合わないハッシュは既定のビューにする。
 * 交流戦の既定は `home`、練習の既定は `today`。
 * @param hash `location.hash` の値（例: `#/round`）
 * @param family 表示モードの種類
 */
export function parseHash(hash: string, family: ViewerFamily = 'match'): ViewerRoute {
  if (family === 'practice') {
    return hash === TOTAL_HASH ? 'total' : 'today';
  }
  return ROUND_ROUTE_HASHES.includes(hash) ? 'round' : 'home';
}

/** 練習のビューのハッシュ（リンクに使う）。 */
export const PRACTICE_HASHES = { today: TODAY_HASH, total: TOTAL_HASH } as const;
