import type { ParticipantSelection } from '@/application/viewer/participant-selection';
import type { ViewerHomeQuery } from '@/application/viewer/viewer-home-query';
import type { ViewerSyncService } from '@/application/viewer/viewer-sync-service';
import { PlayerName } from '@/domain/names/player-name';
import { parseHash } from '@/presentation/viewer/routing';
import { decideAutoScroll } from '@/presentation/viewer/view-text';
import { createLogger } from '@/shared/logger';

/** 画面の状態（名前選択シートの開閉・スクロールなど）。描画の入力になり、操作ハンドラが更新する。 */
export interface ViewerUiState {
  pickerOpen: boolean;
  saveFailed: boolean;
  loadingSlow: boolean;
  /** 利用者が手動でスクロールしたか（読んでいる最中に画面を動かさないために使う）。 */
  userScrolled: boolean;
  /** V-ALL を開いた直後か。 */
  firstRender: boolean;
  /** 前回の描画時の現在ラウンド（変化の検知用）。 */
  lastCurrentRound: number | null;
  /** V-ALL の表の領域のスクロール位置（再描画で領域が作り直されても、読んでいる位置を保つために使う）。 */
  allScroll: { top: number; left: number };
}

/** `bindHandlers` に渡す部品。 */
export interface HandlerContext {
  readonly root: HTMLElement;
  readonly syncService: ViewerSyncService;
  readonly selection: ParticipantSelection;
  readonly query: ViewerHomeQuery;
  /** 画面全体を描き直す（`ui` と `syncService.model()` の現在値で描く）。 */
  readonly rerender: () => void;
  readonly ui: ViewerUiState;
}

/** ハンドラの登録を解除する関数。 */
export type Unbind = () => void;

const logger = createLogger('presentation/viewer-handlers');
const LOADING_SLOW_MS = 2_000;
const CURRENT_ROUND_SELECTOR = '[data-current="true"]';
const SCROLL_REGION_SELECTOR = '[data-scroll-region]';
const SCROLL_KEYS = new Set(['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'PageDown', 'PageUp', 'Home', 'End', ' ']);

/** 表の見出し行の高さ（領域の上端に固定されて、行を隠す部分）。見出し行が無ければ 0。 */
function headerHeight(region: HTMLElement): number {
  return region.querySelector<HTMLElement>('thead')?.offsetHeight ?? 0;
}

/**
 * 現在ラウンドの行までスクロールする（未開始なら先頭のラウンド）。スクロールするのは表の領域だけで、ページは動かさない。
 * 行は固定の見出し行の直下に合わせ、横の位置は今の位置のまま保つ。
 * `prefers-reduced-motion` が有効なら、滑らかな移動を使わず即時に移動する。
 * @param root 描画先（`#app`）
 * @param smooth 滑らかに移動するか
 */
export function scrollToCurrentRound(root: HTMLElement, smooth: boolean): void {
  const region = root.querySelector<HTMLElement>(SCROLL_REGION_SELECTOR);
  if (region === null) {
    return;
  }
  const row = region.querySelector<HTMLElement>(CURRENT_ROUND_SELECTOR) ?? region.querySelector<HTMLElement>('[data-round]');
  if (row === null) {
    return;
  }
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const top = row.getBoundingClientRect().top - region.getBoundingClientRect().top + region.scrollTop - headerHeight(region);
  region.scrollTo({ top, left: region.scrollLeft, behavior: smooth && !reduced ? 'smooth' : 'auto' });
}

/** 現在ラウンドの行が領域の見える範囲（見出し行の下〜領域の下端）の外にあるときだけ「現在ラウンドへ移動」ボタンを出す。 */
function updateMoveButton(root: HTMLElement): void {
  const button = root.querySelector<HTMLElement>('[data-action="scroll-current"]');
  const region = root.querySelector<HTMLElement>(SCROLL_REGION_SELECTOR);
  if (button === null || region === null) {
    return;
  }
  const row = region.querySelector<HTMLElement>(CURRENT_ROUND_SELECTOR);
  if (row === null) {
    return;
  }
  const regionTop = region.getBoundingClientRect().top;
  const visibleTop = regionTop + headerHeight(region);
  const visibleBottom = regionTop + region.clientHeight;
  const rect = row.getBoundingClientRect();
  button.hidden = !(rect.bottom <= visibleTop || rect.top >= visibleBottom);
}

/** 再描画で作り直された領域を、覚えておいたスクロール位置へ戻す。 */
function restoreRegionScroll(root: HTMLElement, position: { top: number; left: number }): void {
  const region = root.querySelector<HTMLElement>(SCROLL_REGION_SELECTOR);
  if (region !== null) {
    region.scrollTop = position.top;
    region.scrollLeft = position.left;
  }
}

/** 名簿にある名前か。画面の属性が書き換えられても、名簿にない名前は選べないようにする。 */
function isRosterName(ctx: HandlerContext, name: PlayerName): boolean {
  const snapshot = ctx.syncService.model().snapshot;
  return snapshot !== null && ctx.query.buildPicker(snapshot, null).names.some((entry) => entry.name.equals(name));
}

/** 名前ボタンの操作。名簿の名前なら選択して端末内に保存し、シートを閉じる。 */
function pickName(ctx: HandlerContext, rawName: string): void {
  const parsed = PlayerName.parse(rawName);
  if (!parsed.ok || !isRosterName(ctx, parsed.value)) {
    return;
  }
  ctx.ui.saveFailed = !ctx.selection.select(parsed.value).persisted;
  ctx.ui.pickerOpen = false;
}

/**
 * 各操作（名前を選ぶ・名前を変更・再読み込み・現在ラウンドへ移動・閉じる・Escape・手動スクロール・タブ切替）のハンドラを登録し、
 * 同期状態が変わるたびに描き直す。クリックは `data-action` 属性で委譲する。ハンドラ内の例外はログに残し、画面を止めない。
 * @param ctx 描画先・同期サービス・選択・描き直し関数・画面の状態
 * @returns 登録を解除する関数
 */
export function bindHandlers(ctx: HandlerContext): Unbind {
  const { root, ui } = ctx;
  let loadingTimer: ReturnType<typeof setTimeout> | null = null;

  const guard = (work: () => void): void => {
    try {
      work();
    } catch (cause) {
      logger.error('操作の処理で例外が発生しました', cause);
    }
  };

  const syncLoadingTimer = (): void => {
    if (ctx.syncService.model().status !== 'Loading') {
      if (loadingTimer !== null) {
        clearTimeout(loadingTimer);
        loadingTimer = null;
      }
      ui.loadingSlow = false;
    } else if (loadingTimer === null) {
      loadingTimer = setTimeout(() => {
        ui.loadingSlow = true;
        refresh();
      }, LOADING_SLOW_MS);
    }
  };

  const applyAutoScroll = (): void => {
    const { status, snapshot } = ctx.syncService.model();
    if (parseHash(location.hash) !== 'all' || snapshot === null || status === 'Loading' || status === 'Failed') {
      return;
    }
    const current = snapshot.event.currentRound.toInt();
    const scroll = decideAutoScroll({ userScrolled: ui.userScrolled, firstRender: ui.firstRender, currentRoundChanged: ui.lastCurrentRound !== current });
    if (scroll) {
      scrollToCurrentRound(root, !ui.firstRender);
    }
    ui.firstRender = false;
    ui.lastCurrentRound = current;
  };

  const refresh = (): void =>
    guard(() => {
      syncLoadingTimer();
      ctx.rerender();
      if (!ui.firstRender) {
        restoreRegionScroll(root, ui.allScroll);
      }
      applyAutoScroll();
      updateMoveButton(root);
    });

  const onClick = (event: Event): void => {
    const element = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-action]') : null;
    if (element === null || !root.contains(element)) {
      return;
    }
    guard(() => {
      switch (element.dataset['action']) {
        case 'open-picker':
          ui.pickerOpen = true;
          break;
        case 'close-picker':
          ui.pickerOpen = false;
          break;
        case 'pick-name':
          pickName(ctx, element.dataset['name'] ?? '');
          break;
        case 'reload':
          void ctx.syncService.retry();
          return;
        case 'scroll-current':
          scrollToCurrentRound(root, true);
          return;
        default:
          return;
      }
      refresh();
    });
  };

  /** Escape で閉じる。選択は変えない。 */
  const onCancel = (event: Event): void => {
    if (event.target instanceof HTMLDialogElement) {
      event.preventDefault();
      ui.pickerOpen = false;
      refresh();
    }
  };

  const onUserScroll = (): void => {
    ui.userScrolled = true;
  };
  const onKeyDown = (event: KeyboardEvent): void => {
    if (SCROLL_KEYS.has(event.key)) {
      ui.userScrolled = true;
    }
  };
  /**
   * 表の領域のスクロールを受ける。`scroll` はバブルしないため、window でキャプチャして受ける。
   * 領域以外（名前選択シートなど）のスクロールでは、位置の記録もボタンの更新もしない。
   * ここでは `userScrolled` を立てない（自動スクロールも `scroll` を起こすため、手動の判定は wheel・touchmove・keydown だけで行う）。
   */
  const onRegionScroll = (event: Event): void => {
    const target = event.target;
    if (!(target instanceof HTMLElement) || !target.matches(SCROLL_REGION_SELECTOR) || !root.contains(target)) {
      return;
    }
    ui.allScroll = { top: target.scrollTop, left: target.scrollLeft };
    updateMoveButton(root);
  };
  const onHashChange = (): void => {
    ui.firstRender = true;
    ui.userScrolled = false;
    ui.allScroll = { top: 0, left: 0 };
    refresh();
  };

  root.addEventListener('click', onClick);
  root.addEventListener('cancel', onCancel, true);
  window.addEventListener('wheel', onUserScroll, { passive: true });
  window.addEventListener('touchmove', onUserScroll, { passive: true });
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('scroll', onRegionScroll, { capture: true, passive: true });
  window.addEventListener('hashchange', onHashChange);
  const unsubscribe = ctx.syncService.subscribe(() => refresh());

  return () => {
    unsubscribe();
    if (loadingTimer !== null) {
      clearTimeout(loadingTimer);
    }
    root.removeEventListener('click', onClick);
    root.removeEventListener('cancel', onCancel, true);
    window.removeEventListener('wheel', onUserScroll);
    window.removeEventListener('touchmove', onUserScroll);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('scroll', onRegionScroll, { capture: true });
    window.removeEventListener('hashchange', onHashChange);
  };
}
