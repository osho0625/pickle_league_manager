import paddleSvg from '@/presentation/viewer/paddle-icon.svg?raw';
import { PaddleTapCounter } from '@/presentation/viewer/paddle-tap-counter';
import { h } from '@/presentation/viewer/dom';

/** パドルのアイコンのボタンの `data-action`。 */
export const PADDLE_ACTION = 'paddle-tap';
const PADDLE_LABEL = 'ピックルボール';

/** 同梱の SVG（信頼できる固定の資産）を要素にする。 */
function svgNode(): Node {
  const parsed = new DOMParser().parseFromString(paddleSvg, 'image/svg+xml');
  return document.importNode(parsed.documentElement, true);
}

/**
 * 共通ヘッダーの左上に置くパドルのアイコン。タップ領域は 48px 以上で、視覚的なフィードバックはない。
 * 押下の処理は `bindPaddle` が行う。
 * @returns ボタン要素（DOMへは挿入しない）
 */
export function renderPaddleIcon(): HTMLElement {
  return h('button', { class: 'paddle-icon', attrs: { type: 'button', 'aria-label': PADDLE_LABEL, 'data-action': PADDLE_ACTION } }, [svgNode()]);
}

/** `bindPaddle` の差し替え口。 */
export interface PaddleOptions {
  /** 開発者ページへ移動する関数（既定は `location.assign`）。 */
  readonly navigate?: (url: string) => void;
  /** 現在時刻（ミリ秒）。 */
  readonly nowMs?: () => number;
  /** 開発者ページの URL（既定はアプリのベース＋`dev/`）。 */
  readonly devUrl?: string;
}

/**
 * パドルのタップを数え、5秒以内の10回目で開発者ページ（`dev/`）へ移動する。
 * 画面の描き直しに影響されないよう、ルート要素でクリックを委譲して受ける。
 * @returns 登録を解除する関数
 */
export function bindPaddle(root: HTMLElement, options: PaddleOptions = {}): () => void {
  const counter = new PaddleTapCounter();
  const navigate = options.navigate ?? ((url: string): void => window.location.assign(url));
  const nowMs = options.nowMs ?? ((): number => Date.now());
  const devUrl = options.devUrl ?? `${import.meta.env.BASE_URL}dev/`;
  const onClick = (event: Event): void => {
    const target = event.target instanceof Element ? event.target.closest(`[data-action="${PADDLE_ACTION}"]`) : null;
    if (target !== null && root.contains(target) && counter.tap(nowMs())) {
      navigate(devUrl);
    }
  };
  root.addEventListener('click', onClick);
  return () => root.removeEventListener('click', onClick);
}
