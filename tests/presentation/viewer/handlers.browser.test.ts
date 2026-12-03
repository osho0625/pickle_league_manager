import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { ParticipantSelection } from '@/application/viewer/participant-selection';
import { ViewerHomeQuery } from '@/application/viewer/viewer-home-query';
import { ViewerSyncService, type SyncModel } from '@/application/viewer/viewer-sync-service';
import { NextMatchFinder } from '@/domain/query/next-match-finder';
import { RoundOverviewBuilder } from '@/domain/query/round-overview-builder';
import { SnapshotMapper } from '@/infrastructure/supabase/snapshot-mapper';
import { SupabaseClientFactory } from '@/infrastructure/supabase/supabase-client-factory';
import { SupabaseErrorTranslator } from '@/infrastructure/supabase/supabase-error-translator';
import { SupabaseEventChangeNotifier } from '@/infrastructure/supabase/supabase-event-change-notifier';
import { SupabaseEventRepository } from '@/infrastructure/supabase/supabase-event-repository';
import { BrowserVisibilityNotifier } from '@/infrastructure/viewer/browser-visibility-notifier';
import { LocalStorageNameStore } from '@/infrastructure/viewer/local-storage-name-store';
import { bindHandlers, scrollToCurrentRound, type ViewerUiState } from '@/presentation/viewer/handlers';
import { renderApp } from '@/presentation/viewer/render-app';
import { createLogger } from '@/shared/logger';
import { buildSnapshot, SAMPLE_SPECS, type MatchSpec } from '../../support/domain-builders';
import { cleanupDom, mountRoot, must } from '../../support/browser-dom';
import { sleep, waitUntil } from '../../support/wait-until';

/**
 * 操作ハンドラを、実ブラウザ・実の localStorage・実の通信失敗（接続を受け付けないホスト）で確かめる。
 * Supabase には接続しない。取得済みデータを前提にする操作（名前選択・自動スクロール）は
 * handlers.integration.browser.test.ts（試験用Supabase）で確かめる。
 */
const logger = createLogger('test/handlers', { level: 'ERROR' });
const query = new ViewerHomeQuery(new NextMatchFinder(), new RoundOverviewBuilder());
const services: ViewerSyncService[] = [];
const clients: ReturnType<typeof SupabaseClientFactory.create>[] = [];
const unbinders: (() => void)[] = [];

afterEach(async () => {
  unbinders.splice(0).forEach((unbind) => unbind());
  services.splice(0).forEach((service) => service.stop());
  await Promise.all(clients.splice(0).map((client) => client.removeAllChannels()));
  cleanupDom();
  window.localStorage.clear();
});

function createService(): ViewerSyncService {
  const client = SupabaseClientFactory.create({ url: 'https://127.0.0.1:1', publishableKey: 'sb_publishable_unreachable_host_for_tests' });
  clients.push(client);
  const repository = new SupabaseEventRepository(client, new SnapshotMapper(), new SupabaseErrorTranslator(), { requestTimeoutMs: 5_000 });
  const notifier = new SupabaseEventChangeNotifier(client, { channelName: `handlers-test-${crypto.randomUUID()}` });
  const service = new ViewerSyncService(repository, notifier, new BrowserVisibilityNotifier(document, logger), logger, { pollIntervalMs: 600_000 });
  services.push(service);
  return service;
}

function newUi(overrides: Partial<ViewerUiState> = {}): ViewerUiState {
  return {
    pickerOpen: false,
    saveFailed: false,
    loadingSlow: false,
    userScrolled: false,
    firstRender: true,
    lastCurrentRound: null,
    allScroll: { top: 0, left: 0 },
    ...overrides,
  };
}

interface Setup {
  root: HTMLElement;
  service: ViewerSyncService;
  ui: ViewerUiState;
  renders: { count: number };
}

/** 実サービスと実 localStorage で `bindHandlers` を登録する。`rerender` は呼ばれた回数を数える（描き直しはしない）。 */
function setup(options: { ui?: Partial<ViewerUiState>; rerender?: () => void } = {}): Setup {
  const root = mountRoot();
  const service = createService();
  const ui = newUi(options.ui);
  const renders = { count: 0 };
  const rerender =
    options.rerender ??
    ((): void => {
      renders.count += 1;
    });
  const selection = new ParticipantSelection(new LocalStorageNameStore(window.localStorage, logger));
  unbinders.push(bindHandlers({ root, syncService: service, selection, query, rerender, ui }));
  return { root, service, ui, renders };
}

/** 標準の3ラウンドの試合表を、`rounds` ラウンドまで繰り返した試合の指定（領域がスクロールできる高さにする）。 */
function manyRoundSpecs(rounds: number): MatchSpec[] {
  const cycles = Math.ceil(rounds / 3);
  return Array.from({ length: cycles }, (_, cycle) => SAMPLE_SPECS.map(([round, court, pair1, pair2]): MatchSpec => [cycle * 3 + round, court, pair1, pair2])).flat();
}

/** ラウンド数の多い V-ALL を描く（表の領域が縦にも横にもスクロールできる状況にする）。 */
function drawTallAll(root: HTMLElement, currentRound: number, rounds = 30): HTMLElement {
  const model: SyncModel = {
    status: 'Live',
    snapshot: buildSnapshot({ currentRound, specs: manyRoundSpecs(rounds) }),
    lastFetchedAt: new Date(),
    failure: null,
    consecutiveFailures: 0,
    connection: 'Connected',
  };
  const selection = new ParticipantSelection(new LocalStorageNameStore(window.localStorage, logger));
  renderApp(root, model, { query, selection, route: 'all', pickerOpen: false, saveFailed: false, loadingSlow: false });
  return must(root, '[data-scroll-region]');
}

/** 見出し行（領域の上端に固定される部分）の高さ。 */
function headHeight(region: HTMLElement): number {
  return must(region, 'thead').getBoundingClientRect().height;
}

/** 行の上端が、見出し行の直下からどれだけずれているか（0 なら見出し行の直下に合っている）。 */
function offsetBelowHeader(region: HTMLElement, row: HTMLElement): number {
  return row.getBoundingClientRect().top - region.getBoundingClientRect().top - headHeight(region);
}

describe('scrollToCurrentRound', () => {
  it('scrollToCurrentRound_withCurrentRound_alignsItsRowJustBelowTheStickyHeader', () => {
    const root = mountRoot();
    const region = drawTallAll(root, 20);
    expect(region.scrollTop).toBe(0);
    scrollToCurrentRound(root, false);
    expect(region.scrollTop).toBeGreaterThan(0);
    expect(Math.abs(offsetBelowHeader(region, must(region, '[data-current="true"]')))).toBeLessThanOrEqual(1);
  });

  it('scrollToCurrentRound_whenNotStarted_scrollsRegionBackToFirstRound', () => {
    const root = mountRoot();
    const region = drawTallAll(root, 0);
    expect(root.querySelector('[data-current="true"]')).toBeNull();
    region.scrollTop = 600;
    scrollToCurrentRound(root, false);
    expect(region.scrollTop).toBe(0);
    expect(Math.abs(offsetBelowHeader(region, must(region, '[data-round="1"]')))).toBeLessThanOrEqual(1);
  });

  it('scrollToCurrentRound_keepsTheHorizontalPositionOfTheRegion', () => {
    const root = mountRoot();
    const region = drawTallAll(root, 20);
    expect(region.scrollWidth).toBeGreaterThan(region.clientWidth);
    region.scrollLeft = 40;
    const left = region.scrollLeft;
    expect(left).toBeGreaterThan(0);
    scrollToCurrentRound(root, false);
    expect(region.scrollLeft).toBe(left);
  });

  it('scrollToCurrentRound_scrollsOnlyTheRegionAndNeverThePage', () => {
    const root = mountRoot();
    drawTallAll(root, 20);
    scrollToCurrentRound(root, false);
    expect(window.scrollY).toBe(0);
    expect(document.documentElement.scrollHeight).toBeLessThanOrEqual(window.innerHeight);
  });

  it('scrollToCurrentRound_withoutRegion_doesNothing', () => {
    const root = mountRoot();
    expect(() => scrollToCurrentRound(root, true)).not.toThrow();
    expect(window.scrollY).toBe(0);
  });
});

describe('bindHandlers: クリックの委譲', () => {
  /** 操作ボタンを root に置いてクリックする（ボタンは各描画関数が作るものと同じ data-action 属性）。 */
  function click(root: HTMLElement, action: string): void {
    const button = document.createElement('button');
    button.dataset['action'] = action;
    button.textContent = action;
    root.append(button);
    button.click();
  }

  it('bindHandlers_clickOpenPicker_opensPickerAndRerenders', () => {
    const { root, ui, renders } = setup();
    const before = renders.count;
    click(root, 'open-picker');
    expect(ui.pickerOpen).toBe(true);
    expect(renders.count).toBe(before + 1);
  });

  it('bindHandlers_clickClosePicker_closesPickerWithoutChangingSelection', () => {
    const { root, ui } = setup({ ui: { pickerOpen: true } });
    click(root, 'close-picker');
    expect(ui.pickerOpen).toBe(false);
    expect(window.localStorage.length).toBe(0);
  });

  it('bindHandlers_clickOnNestedElementInsideButton_isHandledByClosest', () => {
    const { root, ui } = setup();
    const button = document.createElement('button');
    button.dataset['action'] = 'open-picker';
    const inner = document.createElement('span');
    inner.textContent = '名前を選ぶ';
    button.append(inner);
    root.append(button);
    inner.click();
    expect(ui.pickerOpen).toBe(true);
  });

  it('bindHandlers_clickWithoutOrUnknownAction_changesNothing', () => {
    const { root, ui, renders } = setup();
    const before = renders.count;
    root.append(document.createElement('p'));
    must(root, 'p').click();
    click(root, 'unknown-action');
    expect(ui.pickerOpen).toBe(false);
    expect(renders.count).toBe(before);
  });

  it('bindHandlers_clickPickName_withoutSnapshot_ignoresTheName', () => {
    const { root, ui } = setup({ ui: { pickerOpen: true } });
    const button = document.createElement('button');
    button.dataset['action'] = 'pick-name';
    button.dataset['name'] = '山田';
    root.append(button);
    button.click();
    expect(window.localStorage.length).toBe(0);
    expect(ui.pickerOpen).toBe(true);
  });

  it('bindHandlers_whenRerenderThrows_logsAndDoesNotRaiseUncaughtError', () => {
    const errors: Event[] = [];
    const onError = (event: Event): void => {
      errors.push(event);
      event.preventDefault();
    };
    window.addEventListener('error', onError);
    try {
      const { root, ui } = setup({
        rerender: () => {
          throw new Error('描き直しの失敗（試験用）');
        },
      });
      click(root, 'open-picker');
      expect(ui.pickerOpen).toBe(true);
    } finally {
      window.removeEventListener('error', onError);
    }
    expect(errors).toHaveLength(0);
  });
});

describe('bindHandlers: 再読み込み・読み込み中・解除', () => {
  it('bindHandlers_clickReload_whenFailed_retriesFetch', async () => {
    const { root, service } = setup();
    service.start();
    await waitUntil(() => service.model().status === 'Failed', 'Failed への遷移');
    const button = document.createElement('button');
    button.dataset['action'] = 'reload';
    root.append(button);
    button.click();
    await waitUntil(() => service.model().consecutiveFailures === 2, '再読み込みによる再取得');
    expect(service.model().status).toBe('Failed');
  });

  it('bindHandlers_whenStillLoadingAfter2Seconds_setsLoadingSlowAndRerenders', async () => {
    const { ui, renders } = setup();
    expect(ui.loadingSlow).toBe(false);
    await waitUntil(() => ui.loadingSlow, '2秒後の「通信状況を確認」表示', 4_000);
    expect(renders.count).toBeGreaterThanOrEqual(2);
  });

  it('bindHandlers_whenLoadingFinishesBefore2Seconds_neverSetsLoadingSlow', async () => {
    const { service, ui } = setup();
    service.start();
    await waitUntil(() => service.model().status === 'Failed', 'Failed への遷移');
    await sleep(2_300);
    expect(ui.loadingSlow).toBe(false);
  });

  it('bindHandlers_afterUnbind_ignoresClicksAndStateChanges', async () => {
    const root = mountRoot();
    const service = createService();
    const ui = newUi();
    const renders = { count: 0 };
    const selection = new ParticipantSelection(new LocalStorageNameStore(window.localStorage, logger));
    const unbind = bindHandlers({
      root,
      syncService: service,
      selection,
      query,
      rerender: () => {
        renders.count += 1;
      },
      ui,
    });
    unbind();
    const afterUnbind = renders.count;
    const button = document.createElement('button');
    button.dataset['action'] = 'open-picker';
    root.append(button);
    button.click();
    service.start();
    await waitUntil(() => service.model().status === 'Failed', 'Failed への遷移');
    window.dispatchEvent(new Event('wheel'));
    expect(ui.pickerOpen).toBe(false);
    expect(ui.userScrolled).toBe(false);
    expect(renders.count).toBe(afterUnbind);
  });
});

describe('bindHandlers: Escape・スクロール・タブ切替', () => {
  it('bindHandlers_whenEscapePressedOnOpenDialog_closesPickerWithoutChangingSelection', async () => {
    const { root, ui } = setup({ ui: { pickerOpen: true } });
    const dialog = document.createElement('dialog');
    dialog.append(document.createElement('button'));
    root.append(dialog);
    dialog.showModal();
    await userEvent.keyboard('{Escape}');
    expect(ui.pickerOpen).toBe(false);
    expect(window.localStorage.length).toBe(0);
  });

  it('bindHandlers_userScrollEvents_markUserScrolled', () => {
    const { ui } = setup();
    window.dispatchEvent(new Event('wheel'));
    expect(ui.userScrolled).toBe(true);
    ui.userScrolled = false;
    window.dispatchEvent(new Event('touchmove'));
    expect(ui.userScrolled).toBe(true);
  });

  it('bindHandlers_wheelInsideRegion_bubblesToWindowAndMarksUserScrolled', () => {
    const { root, ui } = setup({ rerender: () => undefined });
    const region = drawTallAll(root, 20);
    region.dispatchEvent(new WheelEvent('wheel', { bubbles: true, deltaY: 40 }));
    expect(ui.userScrolled).toBe(true);
  });

  it.each([
    ['ArrowDown', true],
    ['ArrowLeft', true],
    ['ArrowRight', true],
    ['PageUp', true],
    ['End', true],
    [' ', true],
    ['a', false],
    ['Tab', false],
  ])('bindHandlers_keydown_%s_marksUserScrolled=%s', (key, expected) => {
    const { ui } = setup();
    window.dispatchEvent(new KeyboardEvent('keydown', { key }));
    expect(ui.userScrolled).toBe(expected);
  });

  it('bindHandlers_onHashChange_resetsScrollStateAndRerenders', async () => {
    const { ui, renders } = setup({ ui: { firstRender: false, userScrolled: true, allScroll: { top: 300, left: 40 } } });
    const before = renders.count;
    window.location.hash = '#/all';
    await waitUntil(() => ui.firstRender, 'hashchange の処理');
    expect(ui.userScrolled).toBe(false);
    expect(ui.allScroll).toEqual({ top: 0, left: 0 });
    expect(renders.count).toBe(before + 1);
  });
});

describe('bindHandlers: 表の領域のスクロール位置', () => {
  it('bindHandlers_regionScroll_recordsPositionWithoutMarkingUserScrolled', () => {
    const { root, ui } = setup({ rerender: () => undefined });
    const region = drawTallAll(root, 20);
    region.scrollTop = 300;
    region.scrollLeft = 30;
    region.dispatchEvent(new Event('scroll'));
    expect(ui.allScroll).toEqual({ top: region.scrollTop, left: region.scrollLeft });
    expect(ui.allScroll.top).toBeGreaterThan(0);
    expect(ui.userScrolled).toBe(false);
  });

  it('bindHandlers_autoScroll_doesNotMarkUserScrolled', async () => {
    const { root, ui } = setup({ rerender: () => undefined });
    // 直前の試験の後片付け（hash を空に戻す）による hashchange が、この試験の登録後に届くことがある。先に流しておく。
    await sleep(100);
    const region = drawTallAll(root, 20);
    scrollToCurrentRound(root, false);
    await waitUntil(() => ui.allScroll.top === region.scrollTop && region.scrollTop > 0, '領域のスクロール通知（実際の scroll イベント）');
    expect(ui.userScrolled).toBe(false);
  });

  it('bindHandlers_scrollOfOtherElement_doesNotChangeRecordedPosition', () => {
    const { root, ui } = setup({ rerender: () => undefined });
    drawTallAll(root, 20);
    const other = document.createElement('div');
    other.style.cssText = 'height:50px;overflow:auto';
    const filler = document.createElement('div');
    filler.style.height = '500px';
    other.append(filler);
    root.append(other);
    other.scrollTop = 100;
    other.dispatchEvent(new Event('scroll'));
    expect(ui.allScroll).toEqual({ top: 0, left: 0 });
  });

  it('bindHandlers_rerender_restoresRegionPositionVerticallyAndHorizontally', () => {
    const rerender = (): void => {
      drawTallAll(must(document.body, '#app'), 20);
    };
    const { root, ui } = setup({ rerender, ui: { firstRender: false, allScroll: { top: 400, left: 30 } } });
    drawTallAll(root, 20);
    root.append(document.createElement('button'));
    const button = must<HTMLElement>(root, 'button');
    button.dataset['action'] = 'open-picker';
    button.click();
    const region = must(root, '[data-scroll-region]');
    expect(region.scrollTop).toBe(400);
    expect(region.scrollLeft).toBe(30);
    expect(ui.pickerOpen).toBe(true);
  });

  it('bindHandlers_rerender_whenFirstRender_doesNotRestoreOldPosition', () => {
    const rerender = (): void => {
      drawTallAll(must(document.body, '#app'), 20);
    };
    const { root } = setup({ rerender, ui: { firstRender: true, allScroll: { top: 400, left: 30 } } });
    drawTallAll(root, 20);
    root.append(document.createElement('button'));
    const button = must<HTMLElement>(root, 'button');
    button.dataset['action'] = 'open-picker';
    button.click();
    expect(must(root, '[data-scroll-region]').scrollTop).toBe(0);
  });
});

describe('bindHandlers: 「現在ラウンドへ移動」ボタン', () => {
  it('bindHandlers_whenCurrentRowIsOutsideRegion_showsMoveButtonAndHidesItWhenVisible', () => {
    const { root } = setup({ rerender: () => undefined });
    const region = drawTallAll(root, 20);
    const button = must<HTMLButtonElement>(root, '[data-action="scroll-current"]');
    region.dispatchEvent(new Event('scroll'));
    expect(button.hidden).toBe(false);
    scrollToCurrentRound(root, false);
    region.dispatchEvent(new Event('scroll'));
    expect(button.hidden).toBe(true);
  });

  it('bindHandlers_whenCurrentRowIsAboveVisibleRange_alsoShowsMoveButton', () => {
    const { root } = setup({ rerender: () => undefined });
    const region = drawTallAll(root, 2);
    const button = must<HTMLButtonElement>(root, '[data-action="scroll-current"]');
    region.scrollTop = region.scrollHeight;
    region.dispatchEvent(new Event('scroll'));
    expect(button.hidden).toBe(false);
  });

  it('bindHandlers_clickMoveButton_scrollsRegionToCurrentRound', async () => {
    const { root } = setup({ rerender: () => undefined });
    const region = drawTallAll(root, 20);
    must<HTMLButtonElement>(root, '[data-action="scroll-current"]').click();
    await waitUntil(() => Math.abs(offsetBelowHeader(region, must(region, '[data-current="true"]'))) <= 1, '現在ラウンドへのスクロール', 5_000);
    expect(region.scrollTop).toBeGreaterThan(0);
    expect(window.scrollY).toBe(0);
  });
});
