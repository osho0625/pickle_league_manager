import { DrumRollModel } from '@/presentation/admin/drum-roll-model';
/** ドラムロールの生成オプション。 */
export interface DrumRollOptions {
  /** 読み上げ名（例: 「ペアAの得点」）。 */
  readonly label: string;
  /** 現在の値。`null` は未操作（表示は 0）。 */
  readonly value: number | null;
  /** 確定した値（操作が止まって 400ms 後。値が実際に変わったときだけ）。 */
  readonly onCommit: (value: number) => void;
  /** 動きを減らす設定。true なら慣性・アニメーションを省く。 */
  readonly reducedMotion: boolean;
}
/** 作ったドラムロール。 */
export interface DrumRoll {
  readonly element: HTMLElement;
  /** 値を外から差し替える（`null` は未操作に戻す）。操作中の確定待ちは取り消す。 */
  setValue(value: number | null): void;
  /** 確定待ちのタイマーを止める。 */
  destroy(): void;
}
/** 操作が止まってから確定するまでの時間（ミリ秒。デバウンス）。 */
export const DRUM_COMMIT_DELAY_MS = 400;
const ITEM_HEIGHT = DrumRollModel.ITEM_HEIGHT;
function element(tag: string, className: string): HTMLElement {
  const created = document.createElement(tag);
  created.className = className;
  return created;
}
/**
 * 0〜30 の点数を、上下スワイプ・ホイール・ドラッグ・矢印キーで選ぶドラムロールを作る（AC-066〜074・099・104）。
 * 数字は上が小さく下が大きい。値を実際に変えたときだけ `onCommit` を呼ぶ（触れただけでは結果ありにしない）。
 * @param options 読み上げ名・現在値・確定時の処理・動きを減らすか
 */
export function createDrumRoll(options: DrumRollOptions): DrumRoll {
  let committed = options.value === null ? DrumRollModel.MIN : DrumRollModel.clamp(options.value);
  let shown = committed;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let drag: { pointerId: number; startY: number; startOffset: number; lastY: number; lastTime: number; velocity: number } | null = null;
  const root = element('div', 'drum-roll');
  root.tabIndex = 0;
  root.setAttribute('role', 'spinbutton');
  root.setAttribute('aria-label', options.label);
  root.setAttribute('aria-valuemin', String(DrumRollModel.MIN));
  root.setAttribute('aria-valuemax', String(DrumRollModel.MAX));
  root.style.touchAction = 'none';
  const windowElement = element('div', 'drum-roll__window');
  windowElement.style.height = `${ITEM_HEIGHT * 3}px`;
  windowElement.style.overflow = 'hidden';
  windowElement.style.position = 'relative';
  const strip = element('div', 'drum-roll__strip');
  strip.style.position = 'absolute';
  strip.style.left = '0';
  strip.style.right = '0';
  strip.style.top = `${ITEM_HEIGHT}px`;
  if (!options.reducedMotion) {
    strip.style.transition = 'transform 120ms ease-out';
  }
  for (let value = DrumRollModel.MIN; value <= DrumRollModel.MAX; value += 1) {
    const item = element('div', 'drum-roll__item');
    item.dataset['value'] = String(value);
    item.style.height = `${ITEM_HEIGHT}px`;
    item.style.lineHeight = `${ITEM_HEIGHT}px`;
    item.textContent = String(value);
    strip.append(item);
  }
  const marker = element('div', 'drum-roll__marker');
  marker.setAttribute('aria-hidden', 'true');
  marker.style.position = 'absolute';
  marker.style.left = '0';
  marker.style.right = '0';
  marker.style.top = `${ITEM_HEIGHT}px`;
  marker.style.height = `${ITEM_HEIGHT}px`;
  marker.style.pointerEvents = 'none';
  const live = element('span', 'sr-only');
  live.setAttribute('aria-live', 'polite');
  windowElement.append(strip, marker);
  root.append(windowElement, live);
  function render(offsetPx: number | null): void {
    strip.style.transform = `translateY(${-(offsetPx ?? DrumRollModel.snapOffset(shown, ITEM_HEIGHT))}px)`;
    root.setAttribute('aria-valuenow', String(shown));
    for (const item of strip.children) {
      item.classList.toggle('selected', (item as HTMLElement).dataset['value'] === String(shown));
    }
  }
  function cancelTimer(): void {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  }
  function schedule(): void {
    cancelTimer();
    timer = setTimeout(() => {
      timer = null;
      if (shown !== committed) {
        committed = shown;
        live.textContent = String(shown);
        options.onCommit(shown);
      }
    }, DRUM_COMMIT_DELAY_MS);
  }
  function move(next: number): void {
    shown = DrumRollModel.clamp(next);
    render(null);
    schedule();
  }
  root.addEventListener('wheel', (event: WheelEvent) => {
    event.preventDefault();
    if (event.deltaY === 0) {
      return;
    }
    move(DrumRollModel.stepBy(shown, event.deltaY > 0 ? 1 : -1));
  }, { passive: false });
  root.addEventListener('keydown', (event: KeyboardEvent) => {
    const next = DrumRollModel.keyToValue(event.key, shown);
    if (next === null) {
      return;
    }
    event.preventDefault();
    move(next);
  });
  root.addEventListener('pointerdown', (event: PointerEvent) => {
    cancelTimer();
    drag = { pointerId: event.pointerId, startY: event.clientY, startOffset: DrumRollModel.snapOffset(shown, ITEM_HEIGHT), lastY: event.clientY, lastTime: event.timeStamp, velocity: 0 };
    root.setPointerCapture?.(event.pointerId);
    strip.style.transition = 'none';
  });
  root.addEventListener('pointermove', (event: PointerEvent) => {
    if (drag === null || drag.pointerId !== event.pointerId) {
      return;
    }
    const elapsed = Math.max(1, event.timeStamp - drag.lastTime);
    drag.velocity = -(event.clientY - drag.lastY) / elapsed;
    drag.lastY = event.clientY;
    drag.lastTime = event.timeStamp;
    const offset = drag.startOffset - (event.clientY - drag.startY);
    const bounded = Math.min(DrumRollModel.snapOffset(DrumRollModel.MAX, ITEM_HEIGHT), Math.max(0, offset));
    shown = DrumRollModel.fromOffset(bounded, ITEM_HEIGHT);
    render(bounded);
  });
  function endDrag(event: PointerEvent): void {
    if (drag === null || drag.pointerId !== event.pointerId) {
      return;
    }
    const offset = drag.startOffset - (event.clientY - drag.startY);
    const velocity = options.reducedMotion ? 0 : drag.velocity;
    drag = null;
    strip.style.transition = options.reducedMotion ? '' : 'transform 120ms ease-out';
    move(DrumRollModel.settle(Math.min(DrumRollModel.snapOffset(DrumRollModel.MAX, ITEM_HEIGHT), Math.max(0, offset)), velocity, ITEM_HEIGHT));
  }
  root.addEventListener('pointerup', endDrag);
  root.addEventListener('pointercancel', endDrag);
  render(null);
  return {
    element: root,
    setValue(value: number | null): void {
      cancelTimer();
      committed = value === null ? DrumRollModel.MIN : DrumRollModel.clamp(value);
      shown = committed;
      render(null);
    },
    destroy(): void {
      cancelTimer();
    },
  };
}