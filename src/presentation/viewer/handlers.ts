import type { ParticipantSelection } from '@/application/viewer/participant-selection';
import type { PracticeViewerService } from '@/application/viewer/practice/practice-viewer-service';
import { NO_PINNED_ROUNDS, type PinnedRounds } from '@/application/viewer/round-navigation';
import type { ViewerHomeQuery } from '@/application/viewer/viewer-home-query';
import type { ViewerSyncService } from '@/application/viewer/viewer-sync-service';
import { PlayerName } from '@/domain/names/player-name';
import { isRoundScreen, parseHash } from '@/presentation/viewer/routing';
import { createLogger } from '@/shared/logger';

/** 画面の状態（名前選択シートの開閉・固定表示など）。描画の入力になり、操作ハンドラが更新する。 */
export interface ViewerUiState {
  pickerOpen: boolean;
  saveFailed: boolean;
  loadingSlow: boolean;
  /** 画面ごとの固定表示のラウンド。null は固定なし（基準のラウンドに追従）。端末の画面内だけの状態で、保存しない。 */
  pinned: PinnedRounds;
}

/** `bindHandlers` に渡す部品。 */
export interface HandlerContext {
  readonly root: HTMLElement;
  readonly syncService: ViewerSyncService;
  readonly selection: ParticipantSelection;
  readonly query: ViewerHomeQuery;
  /** 練習モードの表示データの変換と、名前の整合（名簿にいなければ選択を外す）。 */
  readonly practice: PracticeViewerService;
  /** 画面全体を描き直す（`ui` と `syncService.model()` の現在値で描く）。 */
  readonly rerender: () => void;
  readonly ui: ViewerUiState;
}

/** ハンドラの登録を解除する関数。 */
export type Unbind = () => void;

const logger = createLogger('presentation/viewer-handlers');
const LOADING_SLOW_MS = 2_000;
const POSITIVE_INTEGER = /^[1-9]\d*$/;

/** 名簿にある名前か。画面の属性が書き換えられても、名簿にない名前は選べないようにする。 */
function isRosterName(ctx: HandlerContext, name: PlayerName): boolean {
  const { snapshot, practice } = ctx.syncService.model();
  if (practice !== null) {
    return practice.members.some((member) => member.name === name.value);
  }
  return snapshot !== null && ctx.query.buildPicker(snapshot, null).names.some((entry) => entry.name.equals(name));
}

/**
 * 名前ボタンの操作。名簿の名前なら選択して端末内に保存し、シートを閉じる。
 * @returns 名前を選択できたか
 */
function pickName(ctx: HandlerContext, rawName: string): boolean {
  const parsed = PlayerName.parse(rawName);
  if (!parsed.ok || !isRosterName(ctx, parsed.value)) {
    return false;
  }
  ctx.ui.saveFailed = !ctx.selection.select(parsed.value).persisted;
  ctx.ui.pickerOpen = false;
  return true;
}

/**
 * ラウンド切替ボタンの属性を検査し、今の画面の固定表示を更新する。
 * `data-round` は1以上の整数、`data-pin` は空か `data-round` と同じ値でなければならない（画面の属性が書き換えられても状態を壊さない）。
 * @returns 固定表示を更新したか
 */
function showRound(ctx: HandlerContext, element: HTMLElement): boolean {
  const round = element.dataset['round'] ?? '';
  const pin = element.dataset['pin'] ?? '';
  if (!POSITIVE_INTEGER.test(round) || (pin !== '' && pin !== round)) {
    return false;
  }
  const route = parseHash(location.hash, 'match');
  if (!isRoundScreen(route)) {
    return false;
  }
  ctx.ui.pinned = { ...ctx.ui.pinned, [route]: pin === '' ? null : Number(pin) };
  return true;
}

/**
 * 各操作（名前を選ぶ・名前を変更・再読み込み・ラウンド切替・閉じる・Escape・画面（ハッシュ）の切替）のハンドラを登録し、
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

  /** 固定表示が基準と同じになった・範囲外になったときに解除する（取得済みのスナップショットがあるときだけ）。 */
  const settlePins = (): void => {
    const { snapshot } = ctx.syncService.model();
    if (snapshot !== null) {
      ui.pinned = ctx.query.settlePins(snapshot, ctx.selection.current(), ui.pinned);
    }
  };

  /** 練習モードで、選んでいた名前が練習の名簿にいなければ選択を外す（交流戦から練習へ切り替えた場合を含む）。 */
  const reconcilePracticeSelection = (): void => {
    const { practice } = ctx.syncService.model();
    if (practice !== null) {
      ctx.practice.reconcileSelection(practice, ctx.selection);
    }
  };
  const refresh = (): void =>
    guard(() => {
      syncLoadingTimer();
      reconcilePracticeSelection();
      settlePins();
      ctx.rerender();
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
          if (pickName(ctx, element.dataset['name'] ?? '')) {
            ui.pinned = { ...ui.pinned, home: null };
          }
          break;
        case 'show-round':
          if (!showRound(ctx, element)) {
            return;
          }
          break;
        case 'reload':
          void ctx.syncService.retry();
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

  /** 画面（ビュー）を移ったら、固定表示を持ち越さず基準の表示に戻す。 */
  const onHashChange = (): void => {
    ui.pinned = NO_PINNED_ROUNDS;
    refresh();
  };

  root.addEventListener('click', onClick);
  root.addEventListener('cancel', onCancel, true);
  window.addEventListener('hashchange', onHashChange);
  const unsubscribe = ctx.syncService.subscribe(() => refresh());

  return () => {
    unsubscribe();
    if (loadingTimer !== null) {
      clearTimeout(loadingTimer);
    }
    root.removeEventListener('click', onClick);
    root.removeEventListener('cancel', onCancel, true);
    window.removeEventListener('hashchange', onHashChange);
  };
}
