/**
 * 開発者ページ用の安全な要素生成 `h`。
 * 運営ページの `admin/dom.ts` と同じ仕様。ページ間でコードを共有しない（相互依存の禁止）ため、小さな重複を許容している。
 */

/** `h` に渡せる要素の内容。 */
export interface HProps {
  /** 表示する文字列。`textContent` に設定する（HTML として解釈されない）。 */
  readonly text?: string;
  /** `class` 属性。 */
  readonly class?: string;
  /** 属性。`on` で始まる名前と、`javascript:` で始まる `href` は拒否する。 */
  readonly attrs?: Readonly<Record<string, string>>;
}

const JAVASCRIPT_SCHEME = /^javascript:/i;
const LEADING_IGNORED_CHARS = /^[\u0000-\u0020]+/;
const EMBEDDED_IGNORED_CHARS = /[\t\n\r]/g;

function isJavascriptUrl(value: string): boolean {
  return JAVASCRIPT_SCHEME.test(value.replace(LEADING_IGNORED_CHARS, '').replace(EMBEDDED_IGNORED_CHARS, ''));
}

/**
 * 要素を `textContent`・属性・子要素から安全に作る。`innerHTML` は使わない。
 * @param tag 要素名
 * @param props 文字列・class・属性
 * @param children 子要素
 * @returns 作った要素（DOM へは挿入しない）
 * @throws {Error} `on*` 属性、または `javascript:` で始まる `href` を渡したとき
 */
export function h(tag: string, props: HProps = {}, children: readonly Node[] = []): HTMLElement {
  const element = document.createElement(tag);
  if (props.text !== undefined) {
    element.textContent = props.text;
  }
  if (props.class !== undefined) {
    element.className = props.class;
  }
  for (const [name, value] of Object.entries(props.attrs ?? {})) {
    const lower = name.toLowerCase();
    if (lower.startsWith('on')) {
      throw new Error(`イベント属性は設定できません: ${name}`);
    }
    if (lower === 'href' && isJavascriptUrl(value)) {
      throw new Error('javascript: で始まる href は設定できません');
    }
    element.setAttribute(name, value);
  }
  for (const child of children) {
    element.append(child);
  }
  return element;
}
