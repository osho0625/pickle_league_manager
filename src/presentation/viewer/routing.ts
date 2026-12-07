import type { RoundScreen } from '@/application/viewer/round-navigation';
/** 閲覧ページの画面ID（`home`＝自分の試合、`round`＝現在ラウンド、`practice`＝練習）。 */
export type ViewerRoute = RoundScreen | 'practice';
/** `#/all` は、以前の「全コート」画面のリンクを開いたときに現在ラウンドへ着くための別名。 */
const ROUND_ROUTE_HASHES: readonly string[] = ['#/round', '#/all'];
/** 練習の画面のハッシュ。 */
const PRACTICE_HASH = '#/practice';
/**
 * 画面がラウンドを持つ（固定表示の対象になる）か。練習はラウンドを持たない。
 * @param route 画面ID
 * @returns 自分の試合・現在ラウンドなら true
 */
export function isRoundScreen(route: ViewerRoute): route is RoundScreen {
  return route !== 'practice';
}
/**
 * URLのハッシュから画面IDを決める。`#/practice` が練習、`#/round`（別名 `#/all`）が現在ラウンド画面で、空・`#/`・不明な値は自分の試合。
 * @param hash `location.hash` の値（例: `#/round`）
 * @returns 画面ID
 */
export function parseHash(hash: string): ViewerRoute {
  if (hash === PRACTICE_HASH) {
    return 'practice';
  }
  return ROUND_ROUTE_HASHES.includes(hash) ? 'round' : 'home';
}
