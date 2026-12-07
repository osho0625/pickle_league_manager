const DEV_SEGMENT = /\/dev(\/index\.html)?\/?$/;

/**
 * 公開ページのルート URL を、開発者ページの現在の URL から組み立てる（QR・共有リンクの基準）。
 * パス末尾の `dev/`・`dev/index.html`・`dev` と、クエリ・ハッシュを除き、末尾を `/` にする。
 * @param locationHref 開発者ページの現在の URL（例: `https://example.github.io/pickle_league_manager/dev/`）
 * @returns 公開ページの URL（`?team=` を付ける前。末尾は `/`）
 * @throws {TypeError} URL として解釈できないとき
 */
export function buildPublicBaseUrl(locationHref: string): string {
  const url = new URL(locationHref);
  const path = url.pathname.replace(DEV_SEGMENT, '');
  return `${url.origin}${path.endsWith('/') ? path : `${path}/`}`;
}
