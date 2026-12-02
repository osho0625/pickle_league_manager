const ADMIN_SEGMENT = /\/admin(\/index\.html)?\/?$/;

/**
 * 閲覧ページの固定URLを、運営ページの現在のURLから組み立てる（UR-025）。
 * 運営ページのパスの末尾（`admin/`・`admin/index.html`・`admin`）と、クエリ・ハッシュを除いたルート（末尾は `/`）を返す。
 * @param locationHref 運営ページの現在のURL（例: `https://example.github.io/pickle_league_manager/admin/#/share`）
 * @returns 閲覧ページのURL
 * @throws {TypeError} URLとして解釈できないとき
 */
export function buildPublicViewerUrl(locationHref: string): string {
  const url = new URL(locationHref);
  const path = url.pathname.replace(ADMIN_SEGMENT, '');
  return `${url.origin}${path.endsWith('/') ? path : `${path}/`}`;
}
