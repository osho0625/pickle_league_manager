import '@/presentation/styles/base.css';
import '@/presentation/styles/admin.css';

/**
 * 運営ページの実ブラウザ試験の補助。閲覧ページ用の `browser-dom.ts` は viewer.css を読み込むため、
 * 運営ページのCSSだけを検証できるよう、同じ働きの小関数をここに置く（ページ間でCSSを混ぜない）。
 */

/** 試験用の描画先を `document.body` に作る。`width` を渡すと、その幅のスマホ画面（既定は360px）として描く。 */
export function mountAdminRoot(width = 360): HTMLElement {
  const root = document.createElement('div');
  root.id = 'app';
  root.className = 'app';
  root.style.width = `${width}px`;
  document.body.append(root);
  return root;
}

/** `mountAdminRoot` で作った描画先と、試験が付けた状態を片付ける。 */
export function cleanupAdminDom(): void {
  document.body.replaceChildren();
  document.body.removeAttribute('style');
  window.sessionStorage.clear();
  window.scrollTo(0, 0);
  window.location.hash = '';
}

/** 横スクロールが出ていないか（内容の幅が描画先の幅以内か）。 */
export function noHorizontalOverflow(element: HTMLElement): boolean {
  return element.scrollWidth <= element.clientWidth;
}

/** 要素から `selector` に一致する要素を1つ取り出す。無ければ試験を失敗させる。 */
export function pick<T extends Element = HTMLElement>(parent: ParentNode, selector: string): T {
  const element = parent.querySelector<T>(selector);
  if (element === null) {
    throw new Error(`要素が見つかりません: ${selector}`);
  }
  return element;
}

/** 要素の幅・高さ（px）。 */
export function sizeOf(element: Element): { width: number; height: number } {
  const rect = element.getBoundingClientRect();
  return { width: rect.width, height: rect.height };
}
