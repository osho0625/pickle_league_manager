/** 閲覧ページの画面ID（`home`＝自分の試合、`round`＝現在ラウンド）。 */
export type ViewerRoute = 'home' | 'round';

/** `#/all` は、以前の「全コート」画面のリンクを開いたときに現在ラウンドへ着くための別名。 */
const ROUND_ROUTE_HASHES: readonly string[] = ['#/round', '#/all'];

/**
 * URLのハッシュから画面IDを決める。`#/round`（別名 `#/all`）だけが現在ラウンド画面で、空・`#/`・不明な値は自分の試合。
 * @param hash `location.hash` の値（例: `#/round`）
 * @returns 画面ID
 */
export function parseHash(hash: string): ViewerRoute {
  return ROUND_ROUTE_HASHES.includes(hash) ? 'round' : 'home';
}
