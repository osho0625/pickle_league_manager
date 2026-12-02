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
import { buildSnapshot } from '../../support/domain-builders';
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
const SPACER_PX = 3_000;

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
  return { pickerOpen: false, saveFailed: false, loadingSlow: false, userScrolled: false, firstRender: true, lastCurrentRound: null, ...overrides };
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

/** 現在ラウンドのカードの手前に高い空白を置いた V-ALL を描く（スクロールが必要な状況にする）。 */
function drawTallAll(root: HTMLElement, currentRound: number): void {
  const model: SyncModel = {
    status: 'Live',
    snapshot: buildSnapshot({ currentRound }),
    lastFetchedAt: new Date(),
    failure: null,
    consecutiveFailures: 0,
    connection: 'Connected',
  };
  const selection = new ParticipantSelection(new LocalStorageNameStore(window.localStorage, logger));
  renderApp(root, model, { query, selection, route: 'all', pickerOpen: false, saveFailed: false, loadingSlow: false });
  const main = must(root, '#viewer-main');
  const makeSpacer = (): HTMLElement => {
    const spacer = document.createElement('div');
    spacer.style.height = `${SPACER_PX}px`;
    return spacer;
  };
  // 前後に空白を置き、最後のラウンドのカードも画面上部までスクロールできるようにする。
  main.prepend(makeSpacer());
  main.append(makeSpacer());
}

describe('scrollToCurrentRound', () => {
  it('scrollToCurrentRound_withCurrentRound_bringsItsCardIntoView', () => {
    const root = mountRoot();
    drawTallAll(root, 3);
    window.scrollTo(0, 0);
    scrollToCurrentRound(root, false);
    const top = must(root, '[data-current="true"]').getBoundingClientRect().top;
    expect(window.scrollY).toBeGreaterThan(0);
    expect(top).toBeGreaterThanOrEqual(0);
    expect(top).toBeLessThan(window.innerHeight / 2);
  });

  it('scrollToCurrentRound_whenNotStarted_scrollsToFirstRoundCard', () => {
    const root = mountRoot();
    drawTallAll(root, 0);
    window.scrollTo(0, 0);
    expect(root.querySelector('[data-current="true"]')).toBeNull();
    scrollToCurrentRound(root, false);
    const top = must(root, '[data-round="1"]').getBoundingClientRect().top;
    expect(window.scrollY).toBeGreaterThan(0);
    expect(top).toBeGreaterThanOrEqual(0);
    expect(top).toBeLessThan(window.innerHeight / 2);
  });

  it('scrollToCurrentRound_withoutCards_doesNothing', () => {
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

  it.each([
    ['ArrowDown', true],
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
    const { ui, renders } = setup({ ui: { firstRender: false, userScrolled: true } });
    const before = renders.count;
    window.location.hash = '#/all';
    await waitUntil(() => ui.firstRender, 'hashchange の処理');
    expect(ui.userScrolled).toBe(false);
    expect(renders.count).toBe(before + 1);
  });
});

describe('bindHandlers: 「今ここへ移動」ボタン', () => {
  it('bindHandlers_whenCurrentCardIsOffScreen_showsMoveButtonAndHidesItWhenVisible', () => {
    const { root } = setup({ rerender: () => undefined });
    drawTallAll(root, 3);
    window.scrollTo(0, 0);
    const button = must<HTMLButtonElement>(root, '[data-action="scroll-current"]');
    window.dispatchEvent(new Event('scroll'));
    expect(button.hidden).toBe(false);
    scrollToCurrentRound(root, false);
    window.dispatchEvent(new Event('scroll'));
    expect(button.hidden).toBe(true);
  });

  it('bindHandlers_clickMoveButton_scrollsToCurrentRound', async () => {
    const { root } = setup({ rerender: () => undefined });
    drawTallAll(root, 3);
    window.scrollTo(0, 0);
    must<HTMLButtonElement>(root, '[data-action="scroll-current"]').click();
    await waitUntil(() => must(root, '[data-current="true"]').getBoundingClientRect().top < window.innerHeight / 2, '現在ラウンドへのスクロール', 5_000);
    expect(window.scrollY).toBeGreaterThan(0);
  });
});
