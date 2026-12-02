import '@/presentation/styles/base.css';
import '@/presentation/styles/viewer.css';

/** 試験用の描画先を `document.body` に作る。`width` を渡すと、その幅のスマホ画面（既定は360px）として描く。 */
export function mountRoot(width = 360): HTMLElement {
  const root = document.createElement('div');
  root.id = 'app';
  root.className = 'app';
  root.style.width = `${width}px`;
  document.body.append(root);
  return root;
}

/** `mountRoot` で作った描画先と、試験が付けた状態を片付ける。 */
export function cleanupDom(): void {
  document.body.replaceChildren();
  document.body.removeAttribute('style');
  window.scrollTo(0, 0);
  window.location.hash = '';
}

/** 横スクロールが出ていないか（内容の幅が描画先の幅以内か）。 */
export function hasNoHorizontalOverflow(element: HTMLElement): boolean {
  return element.scrollWidth <= element.clientWidth;
}

/** 'rgb(r, g, b)' や 'rgba(r, g, b, a)' の文字列を [r, g, b] にする。 */
function parseRgb(color: string): [number, number, number] {
  const numbers = color.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0];
  return [numbers[0] ?? 0, numbers[1] ?? 0, numbers[2] ?? 0];
}

/** 相対輝度（WCAG 2.x）。 */
function luminance(color: string): number {
  const [r, g, b] = parseRgb(color).map((value) => {
    const channel = value / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** 2色のコントラスト比（WCAG 2.x。1〜21）。 */
export function contrastRatio(foreground: string, background: string): number {
  const [light, dark] = [luminance(foreground), luminance(background)].sort((a, b) => b - a) as [number, number];
  return (light + 0.05) / (dark + 0.05);
}

/** 要素の高さ（px）。 */
export function heightOf(element: Element): number {
  return element.getBoundingClientRect().height;
}

/** 要素から `selector` に一致する要素を1つ取り出す。無ければ試験を失敗させる。 */
export function must<T extends Element = HTMLElement>(parent: ParentNode, selector: string): T {
  const element = parent.querySelector<T>(selector);
  if (element === null) {
    throw new Error(`要素が見つかりません: ${selector}`);
  }
  return element;
}
