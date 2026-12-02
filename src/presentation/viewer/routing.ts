/** 閲覧ページの画面ID（`home`＝自分の試合、`all`＝全コート一覧）。 */
export type ViewerRoute = 'home' | 'all';

const ALL_ROUTE_HASH = '#/all';

/**
 * URLのハッシュから画面IDを決める。`#/all` だけが全コート一覧で、空・`#/`・不明な値は自分の試合。
 * @param hash `location.hash` の値（例: `#/all`）
 * @returns 画面ID
 */
export function parseHash(hash: string): ViewerRoute {
  return hash === ALL_ROUTE_HASH ? 'all' : 'home';
}
