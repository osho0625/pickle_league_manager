import { h } from '@/presentation/admin/dom';
import paddleSvg from '@/presentation/admin/paddle-icon.svg?raw';
import { PaddleTapCounter } from '@/presentation/admin/paddle-tap-counter';

/** パドルのアイコンのボタンの `data-action`。 */
export const PADDLE_ACTION = 'paddle-tap';
const PADDLE_LABEL = 'ピックルボール';

/** 同梱の SVG（信頼できる固定の資産）を要素にする。 */
function svgNode(): Node {
  const parsed = new DOMParser().parseFromString(paddleSvg, 'image/svg+xml');
  return document.importNode(parsed.documentElement, true);
}

/**
 * 運営ヘッダーの先頭に置くパドルのアイコン。タップ領域は 48px 以上で、視覚的なフィードバックはない。
 * 押下の処理は `bindPaddle` が行う（公開ページの同名の部品と同じ振る舞い。ページ間で import しないための複製）。
 * @returns ボタン要素（DOMへは挿入しない）
 */
export function renderPaddleIcon(): HTMLElement {
  return h('button', { class: 'paddle-icon', attrs: { type: 'button', 'aria-label': PADDLE_LABEL, 'data-action': PADDLE_ACTION } }, [svgNode()]);
}

/** `bindPaddle` の引数。 */
export interface PaddleOptions {
  /** 開発者ページの URL（必須。環境変数を読む `main.ts` が組み立てて渡す）。 */
  readonly devUrl: string;
  /** 開発者ページへ移動する関数（既定は `location.assign`）。 */
  readonly navigate?: (url: string) => void;
  /** 現在時刻（ミリ秒）。 */
  readonly nowMs?: () => number;
}

/**
 * パドルのタップを数え、5秒以内の10回目で開発者ページへ移動する。
 * 運営の画面は作り直されるため、ルート要素でクリックを委譲して受ける。運営のログイン状態には触れない。
 * @param root クリックを受けるルート要素
 * @param options 開発者ページの URL と、差し替え口（移動・時刻）
 * @returns 登録を解除する関数
 */
export function bindPaddle(root: HTMLElement, options: PaddleOptions): () => void {
  const counter = new PaddleTapCounter();
  const navigate = options.navigate ?? ((url: string): void => window.location.assign(url));
  const nowMs = options.nowMs ?? ((): number => Date.now());
  const onClick = (event: Event): void => {
    const target = event.target instanceof Element ? event.target.closest(`[data-action="${PADDLE_ACTION}"]`) : null;
    if (target !== null && root.contains(target) && counter.tap(nowMs())) {
      navigate(options.devUrl);
    }
  };
  root.addEventListener('click', onClick);
  return () => root.removeEventListener('click', onClick);
}
