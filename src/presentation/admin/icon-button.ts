import { h } from '@/presentation/admin/dom';

/** アイコンの種類（歯車・鉛筆・ゴミ箱・ログアウト）。 */
export type IconKind = 'gear' | 'pencil' | 'trash' | 'logout';

const SVG_NS = 'http://www.w3.org/2000/svg';

/** 絵を作る部品: 要素名と属性。 */
type Shape = readonly [tag: 'path' | 'circle' | 'line', attrs: Readonly<Record<string, string>>];

/** 線だけの単純な図形（24x24 の座標）。 */
const SHAPES: Readonly<Record<IconKind, readonly Shape[]>> = {
  gear: [
    ['circle', { cx: '12', cy: '12', r: '3' }],
    ['path', { d: 'M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1' }],
  ],
  pencil: [
    ['path', { d: 'M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19z' }],
    ['line', { x1: '14', y1: '7', x2: '17', y2: '10' }],
  ],
  trash: [
    ['path', { d: 'M4 7h16' }],
    ['path', { d: 'M9 7V4h6v3' }],
    ['path', { d: 'M6 7l1 13h10l1-13' }],
    ['line', { x1: '10', y1: '11', x2: '10', y2: '16' }],
    ['line', { x1: '14', y1: '11', x2: '14', y2: '16' }],
  ],
  logout: [
    ['path', { d: 'M9 4H5v16h4' }],
    ['path', { d: 'M16 8l4 4-4 4' }],
    ['line', { x1: '10', y1: '12', x2: '20', y2: '12' }],
  ],
};

/** インライン SVG を作る（HTML 文字列を使わず `createElementNS` で組み立てる）。読み上げの対象外にする。 */
function createIcon(icon: IconKind): SVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  const rootAttrs: Readonly<Record<string, string>> = {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': '2',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': 'true',
    focusable: 'false',
  };
  for (const [name, value] of Object.entries(rootAttrs)) {
    svg.setAttribute(name, value);
  }
  for (const [tag, attrs] of SHAPES[icon]) {
    const shape = document.createElementNS(SVG_NS, tag);
    for (const [name, value] of Object.entries(attrs)) {
      shape.setAttribute(name, value);
    }
    svg.append(shape);
  }
  return svg;
}

/**
 * 見える文字を持たないアイコンボタン。`label` は読み上げ名（`aria-label`）。絵は `aria-hidden` のインライン SVG。
 * `expanded` を指定したときだけ `aria-expanded`、`haspopup` を指定したときだけ `aria-haspopup` を付ける。押下は `data-action`。
 * @param options アイコンの種類・読み上げ名・id・`data-action`・追加の `data-*`・開閉状態・開くポップアップの種類
 */
export function renderIconButton(options: {
  readonly icon: IconKind;
  readonly label: string;
  readonly id: string;
  readonly action: string;
  readonly data: Readonly<Record<string, string>>;
  readonly expanded?: boolean;
  readonly haspopup?: 'dialog';
}): HTMLElement {
  const attrs: Record<string, string> = {
    type: 'button',
    id: options.id,
    'aria-label': options.label,
    'data-action': options.action,
    ...options.data,
  };
  if (options.expanded !== undefined) {
    attrs['aria-expanded'] = String(options.expanded);
  }
  if (options.haspopup !== undefined) {
    attrs['aria-haspopup'] = options.haspopup;
  }
  return h('button', { class: 'icon-btn', attrs }, [createIcon(options.icon)]);
}
