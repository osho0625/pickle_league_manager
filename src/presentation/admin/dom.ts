/**
 * 運営ページ用の安全な要素生成 `h`（function-spec-admin-page.md 11）。
 * 閲覧ページの `viewer/dom.ts` と同じ仕様。ページ間でコードを共有しない（相互依存の禁止）ため、小さな重複を意図的に許容している。
 */

/** `h` に渡せる要素の内容。 */
export interface HProps {
  /** 表示する文字列。`textContent` に設定する（HTMLとして解釈されない）。 */
  readonly text?: string;
  /** `class` 属性。 */
  readonly class?: string;
  /** 属性。`on` で始まる名前と、`javascript:` で始まる `href` は拒否する。 */
  readonly attrs?: Readonly<Record<string, string>>;
  /** イベントリスナー（イベント名 → 関数）。属性ではなく `addEventListener` で登録する。 */
  readonly on?: Readonly<Record<string, EventListener>>;
}

const EVENT_ATTRIBUTE_PREFIX = 'on';
const JAVASCRIPT_SCHEME = /^javascript:/i;
/** URL の先頭の空白・制御文字（ブラウザは無視してスキームを判定するため、判定前に除く）。 */
const LEADING_IGNORED_CHARS = /^[\u0000-\u0020]+/;
/** URL の途中の改行・タブ（ブラウザは取り除いて解釈するため、判定前に除く）。 */
const EMBEDDED_IGNORED_CHARS = /[\t\n\r]/g;

/** `href` が `javascript:` スキームか（空白・改行を挟んだ迂回も含む）。 */
function isJavascriptUrl(value: string): boolean {
  return JAVASCRIPT_SCHEME.test(value.replace(LEADING_IGNORED_CHARS, '').replace(EMBEDDED_IGNORED_CHARS, ''));
}

/** 属性を安全に設定する。拒否する属性は例外にして、開発時に誤用を見つける。 */
function setAttribute(element: HTMLElement, name: string, value: string): void {
  const lowerName = name.toLowerCase();
  if (lowerName.startsWith(EVENT_ATTRIBUTE_PREFIX)) {
    throw new Error(`イベント属性は設定できません: ${name}（props.on を使ってください）`);
  }
  if (lowerName === 'href' && isJavascriptUrl(value)) {
    throw new Error('javascript: で始まる href は設定できません');
  }
  element.setAttribute(name, value);
}

/**
 * 要素を `textContent`・属性・子要素から安全に作る。`innerHTML` は使わない（XSS対策。UC-033）。
 * 名前・チーム名・イベント名は運営者以外も入力しうる値のため、必ずこの関数でテキストとして扱う。
 * @param tag 要素名（例: `section`）
 * @param props 文字列・class・属性・イベントリスナー
 * @param children 子要素（順に追加する）
 * @returns 作った要素（DOMへは挿入しない）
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
    setAttribute(element, name, value);
  }
  for (const [eventName, listener] of Object.entries(props.on ?? {})) {
    element.addEventListener(eventName, listener);
  }
  for (const child of children) {
    element.append(child);
  }
  return element;
}
