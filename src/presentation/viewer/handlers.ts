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
const SCROLL_KEYS = new Set(['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' ']);

/**
 * 現在ラウンドのカードまでスクロールする（未開始なら先頭のラウンド）。
 * `prefers-reduced-motion` が有効なら、滑らかな移動を使わず即時に移動する。
 * @param root 描画先（`#app`）
 * @param smooth 滑らかに移動するか
 */
export function scrollToCurrentRound(root: HTMLElement, smooth: boolean): void {
  const target = root.querySelector<HTMLElement>(CURRENT_ROUND_SELECTOR) ?? root.querySelector<HTMLElement>('[data-round]');
  if (target === null) {
    return;
  }
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  target.scrollIntoView({ block: 'start', behavior: smooth && !reduced ? 'smooth' : 'auto' });
}

/** 現在ラウンドのカードが画面外のときだけ「今ここへ移動」ボタンを出す。 */
function updateMoveButton(root: HTMLElement): void {
  const button = root.querySelector<HTMLElement>('[data-action="scroll-current"]');
  const card = root.querySelector<HTMLElement>(CURRENT_ROUND_SELECTOR);
  if (button === null || card === null) {
    return;
  }
  const rect = card.getBoundingClientRect();
  button.hidden = !(rect.bottom <= 0 || rect.top >= window.innerHeight);
}

/** 名簿にある名前か。画面の属性が書き換えられても、名簿にない名前は選べないようにする。 */
function isRosterName(ctx: HandlerContext, name: PlayerName): boolean {
  const snapshot = ctx.syncService.model().snapshot;
  return snapshot !== null && ctx.query.buildPicker(snapshot, null).teams.some((team) => team.names.some((entry) => entry.name.equals(name)));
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
 * 各操作（名前を選ぶ・名前を変更・再読み込み・今ここへ移動・閉じる・Escape・手動スクロール・タブ切替）のハンドラを登録し、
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
  const onScroll = (): void => updateMoveButton(root);
  const onHashChange = (): void => {
    ui.firstRender = true;
    ui.userScrolled = false;
    refresh();
  };

  root.addEventListener('click', onClick);
  root.addEventListener('cancel', onCancel, true);
  window.addEventListener('wheel', onUserScroll, { passive: true });
  window.addEventListener('touchmove', onUserScroll, { passive: true });
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('scroll', onScroll, { passive: true });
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
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('hashchange', onHashChange);
  };
}
