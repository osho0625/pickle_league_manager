import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { ParticipantSelection } from '@/application/viewer/participant-selection';
import { PracticeViewerService } from '@/application/viewer/practice/practice-viewer-service';
import { NO_PINNED_ROUNDS } from '@/application/viewer/round-navigation';
import { ViewerHomeQuery } from '@/application/viewer/viewer-home-query';
import { ViewerSyncService } from '@/application/viewer/viewer-sync-service';
import { NextMatchFinder } from '@/domain/query/next-match-finder';
import { RoundOverviewBuilder } from '@/domain/query/round-overview-builder';
import { SnapshotMapper } from '@/infrastructure/supabase/snapshot-mapper';
import { SupabaseClientFactory } from '@/infrastructure/supabase/supabase-client-factory';
import { SupabaseErrorTranslator } from '@/infrastructure/supabase/supabase-error-translator';
import { SupabaseEventChangeNotifier } from '@/infrastructure/supabase/supabase-event-change-notifier';
import { SupabaseEventRepository } from '@/infrastructure/supabase/supabase-event-repository';
import { BrowserVisibilityNotifier } from '@/infrastructure/viewer/browser-visibility-notifier';
import { LocalStorageNameStore } from '@/infrastructure/viewer/local-storage-name-store';
import { bindHandlers, type ViewerUiState } from '@/presentation/viewer/handlers';
import { createLogger } from '@/shared/logger';
import { cleanupDom, mountRoot, must } from '../../support/browser-dom';
import { samplePracticeView } from '../../support/practice-view-fixture';
import { name } from '../../support/domain-builders';
import { sleep, waitUntil } from '../../support/wait-until';
import { TeamId } from '@/domain/team/team-id';
import { FailingPracticeViewReader, FailingTeamReader, FixedModeTeamReader, FixedPracticeViewReader, MemoryTeamStore, VIEWER_TEST_TEAM } from '../../support/viewer-sync-fakes';
/** 試験用のチームID。 */
const PROVISIONAL_TEAM = TeamId.create('provisional-team');

/**
 * 操作ハンドラを、実ブラウザ・実の localStorage・実の通信失敗（接続を受け付けないホスト）で確かめる。
 * Supabase には接続しない。取得済みデータを前提にする操作（名前選択・追従による固定表示の整理）は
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
  const service = new ViewerSyncService(new FailingTeamReader(), repository, new FailingPracticeViewReader(), new MemoryTeamStore(), notifier, new BrowserVisibilityNotifier(document, logger), logger, { pollIntervalMs: 600_000 });
  services.push(service);
  return service;
}

function newUi(overrides: Partial<ViewerUiState> = {}): ViewerUiState {
  return { pickerOpen: false, saveFailed: false, loadingSlow: false, pinned: NO_PINNED_ROUNDS, ...overrides };
}

interface Setup {
  root: HTMLElement;
  service: ViewerSyncService;
  practice: PracticeViewerService;
  selection: ParticipantSelection;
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
  const selection = new ParticipantSelection(new LocalStorageNameStore(window.localStorage, logger), PROVISIONAL_TEAM);
  const practice = new PracticeViewerService();
  unbinders.push(bindHandlers({ root, syncService: service, selection, query, practice, rerender, ui }));
  return { root, service, practice, selection, ui, renders };
}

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

  it('bindHandlers_clickPickName_withoutSnapshot_ignoresTheNameAndKeepsPinnedRounds', () => {
    const { root, ui } = setup({ ui: { pickerOpen: true, pinned: { home: 3, round: 4 } } });
    const button = document.createElement('button');
    button.dataset['action'] = 'pick-name';
    button.dataset['name'] = '山田';
    root.append(button);
    button.click();
    expect(window.localStorage.length).toBe(0);
    expect(ui.pickerOpen).toBe(true);
    expect(ui.pinned).toEqual({ home: 3, round: 4 });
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

describe('bindHandlers: ラウンド切替（show-round）', () => {
  /** ラウンド切替ボタンを root に置いてクリックする（renderRoundNav が作るボタンと同じ属性）。 */
  function clickShowRound(root: HTMLElement, attrs: { round?: string; pin?: string }): void {
    const button = document.createElement('button');
    button.dataset['action'] = 'show-round';
    if (attrs.round !== undefined) {
      button.dataset['round'] = attrs.round;
    }
    if (attrs.pin !== undefined) {
      button.dataset['pin'] = attrs.pin;
    }
    root.append(button);
    button.click();
  }

  /** 現在ラウンド画面（#/round）へ移り、hashchange の処理（固定の解除と描き直し）が終わるまで待つ。 */
  async function gotoRoundScreen(renders: { count: number }): Promise<void> {
    const before = renders.count;
    window.location.hash = '#/round';
    await waitUntil(() => renders.count > before, 'hashchange の処理');
  }

  it('bindHandlers_showRoundOnRoundScreen_pinsOnlyTheRoundKeyAndRerenders', async () => {
    const { root, ui, renders } = setup();
    await gotoRoundScreen(renders);
    const before = renders.count;
    clickShowRound(root, { round: '5', pin: '5' });
    expect(ui.pinned).toEqual({ home: null, round: 5 });
    expect(renders.count).toBe(before + 1);
  });

  it('bindHandlers_showRoundWithEmptyPinOnRoundScreen_releasesTheRoundPinOnly', async () => {
    const { root, ui, renders } = setup({ ui: { pinned: { home: 4, round: 6 } } });
    await gotoRoundScreen(renders);
    ui.pinned = { home: 4, round: 6 };
    clickShowRound(root, { round: '2', pin: '' });
    expect(ui.pinned).toEqual({ home: 4, round: null });
  });

  it('bindHandlers_showRoundWithoutPinAttributeOnRoundScreen_releasesTheRoundPin', async () => {
    const { root, ui, renders } = setup();
    await gotoRoundScreen(renders);
    ui.pinned = { home: null, round: 4 };
    clickShowRound(root, { round: '2' });
    expect(ui.pinned.round).toBeNull();
  });

  /** 自分の試合の画面（#/）へ移り、hashchange の処理が終わるまで待つ（すでに #/ なら待たない）。 */
  async function gotoHomeScreen(renders: { count: number }): Promise<void> {
    if (window.location.hash === '#/') {
      return;
    }
    const before = renders.count;
    window.location.hash = '#/';
    await waitUntil(() => renders.count > before, 'hashchange の処理');
  }

  it('bindHandlers_showRoundOnHomeScreen_pinsOnlyTheHomeKeyAndRerenders', async () => {
    const { root, ui, renders } = setup();
    await gotoHomeScreen(renders);
    ui.pinned = { home: null, round: 6 };
    const before = renders.count;
    clickShowRound(root, { round: '3', pin: '3' });
    expect(ui.pinned).toEqual({ home: 3, round: 6 });
    expect(renders.count).toBe(before + 1);
  });

  it('bindHandlers_showRoundWithEmptyPinOnHomeScreen_releasesTheHomePinOnly', async () => {
    const { root, ui, renders } = setup();
    await gotoHomeScreen(renders);
    ui.pinned = { home: 4, round: 6 };
    clickShowRound(root, { round: '2', pin: '' });
    expect(ui.pinned).toEqual({ home: null, round: 6 });
  });

  it('bindHandlers_showRoundOnRoundScreen_doesNotTouchTheHomePin', async () => {
    const { root, ui, renders } = setup();
    await gotoRoundScreen(renders);
    ui.pinned = { home: 3, round: null };
    clickShowRound(root, { round: '5', pin: '5' });
    expect(ui.pinned).toEqual({ home: 3, round: 5 });
  });

  it('bindHandlers_whenMovingFromHomeToRoundScreen_releasesTheHomePin', async () => {
    const { root, ui, renders } = setup();
    await gotoHomeScreen(renders);
    clickShowRound(root, { round: '3', pin: '3' });
    expect(ui.pinned.home).toBe(3);
    await gotoRoundScreen(renders);
    expect(ui.pinned).toEqual(NO_PINNED_ROUNDS);
  });

  it('bindHandlers_afterLeavingRoundScreen_releasesTheDrawPin', async () => {
    const { root, ui, renders } = setup();
    await gotoRoundScreen(renders);
    clickShowRound(root, { round: '5', pin: '5' });
    expect(ui.pinned.round).toBe(5);
    const before = renders.count;
    window.location.hash = '#/';
    await waitUntil(() => renders.count > before, 'hashchange の処理');
    expect(ui.pinned).toEqual(NO_PINNED_ROUNDS);
  });

  it.each([
    ['round が無い', {}],
    ['round が空', { round: '', pin: '' }],
    ['round が 0', { round: '0', pin: '' }],
    ['round が負', { round: '-1', pin: '' }],
    ['round が小数', { round: '1.5', pin: '' }],
    ['round が数字でない', { round: 'abc', pin: '' }],
    ['round が先頭 0', { round: '03', pin: '' }],
    ['pin が round と食い違う', { round: '3', pin: '4' }],
    ['pin が数字でない', { round: '3', pin: 'x' }],
  ])('bindHandlers_showRoundWithInvalidAttributes_%s_isIgnored', (_label, attrs) => {
    const { root, ui, renders } = setup({ ui: { pinned: { home: 2, round: 7 } } });
    const before = renders.count;
    clickShowRound(root, attrs);
    expect(ui.pinned).toEqual({ home: 2, round: 7 });
    expect(renders.count).toBe(before);
  });

  it('bindHandlers_disabledEdgeButtonWithoutDataAction_changesNothing', () => {
    const { root, ui, renders } = setup({ ui: { pinned: { home: 2, round: 7 } } });
    const before = renders.count;
    const button = document.createElement('button');
    button.setAttribute('aria-disabled', 'true');
    button.dataset['round'] = '1';
    root.append(button);
    button.click();
    expect(ui.pinned).toEqual({ home: 2, round: 7 });
    expect(renders.count).toBe(before);
  });
});

describe('bindHandlers: 再読み込み・読み込み中・解除', () => {
  it('bindHandlers_clickReload_whenFailed_retriesFetch', async () => {
    const { root, service } = setup();
    service.start(VIEWER_TEST_TEAM);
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
    service.start(VIEWER_TEST_TEAM);
    await waitUntil(() => service.model().status === 'Failed', 'Failed への遷移');
    await sleep(2_300);
    expect(ui.loadingSlow).toBe(false);
  });

  it('bindHandlers_afterUnbind_ignoresClicksAndStateChanges', async () => {
    const root = mountRoot();
    const service = createService();
    const ui = newUi();
    const renders = { count: 0 };
    const selection = new ParticipantSelection(new LocalStorageNameStore(window.localStorage, logger), PROVISIONAL_TEAM);
    const practice = new PracticeViewerService();
    const unbind = bindHandlers({
      root,
      syncService: service,
      selection,
      query,
      practice,
      rerender: () => {
        renders.count += 1;
      },
      ui,
    });
    unbind();
    const afterUnbind = renders.count;
    const open = document.createElement('button');
    open.dataset['action'] = 'open-picker';
    const show = document.createElement('button');
    show.dataset['action'] = 'show-round';
    show.dataset['round'] = '3';
    show.dataset['pin'] = '3';
    root.append(open, show);
    open.click();
    show.click();
    service.start(VIEWER_TEST_TEAM);
    await waitUntil(() => service.model().status === 'Failed', 'Failed への遷移');
    expect(ui.pickerOpen).toBe(false);
    expect(ui.pinned).toEqual(NO_PINNED_ROUNDS);
    expect(renders.count).toBe(afterUnbind);
  });
});

describe('bindHandlers: Escape・ビュー切替', () => {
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

  it('bindHandlers_onHashChange_releasesBothPinnedRoundsAndRerenders', async () => {
    const { ui, renders } = setup({ ui: { pinned: { home: 3, round: 5 } } });
    const before = renders.count;
    window.location.hash = '#/round';
    await waitUntil(() => renders.count > before, 'hashchange の処理');
    expect(ui.pinned).toEqual({ home: null, round: null });
    expect(renders.count).toBe(before + 1);
  });
});

describe('bindHandlers: 練習モード', () => {
  function practiceSetup(initialName: string | null = null): Setup & { started: Promise<void> } {
    const base = setup();
    const client = SupabaseClientFactory.create({ url: 'https://127.0.0.1:1', publishableKey: 'sb_publishable_unreachable_host_for_tests' });
    clients.push(client);
    const service = new ViewerSyncService(
      new FixedModeTeamReader('practice'),
      new SupabaseEventRepository(client, new SnapshotMapper(), new SupabaseErrorTranslator(), { requestTimeoutMs: 5_000 }),
      new FixedPracticeViewReader(samplePracticeView()),
      new MemoryTeamStore(),
      new SupabaseEventChangeNotifier(client, { channelName: `handlers-test-${crypto.randomUUID()}` }),
      new BrowserVisibilityNotifier(document, logger),
      logger,
      { pollIntervalMs: 600_000 },
    );
    services.push(service);
    const selection = new ParticipantSelection(new LocalStorageNameStore(window.localStorage, logger), VIEWER_TEST_TEAM);
    if (initialName !== null) {
      selection.select(name(initialName));
    }
    const practice = new PracticeViewerService();
    unbinders.push(bindHandlers({ root: base.root, syncService: service, selection, query, practice, rerender: () => undefined, ui: base.ui }));
    service.start(VIEWER_TEST_TEAM);
    return { ...base, service, selection, started: waitUntil(() => service.model().practice !== null, '練習の取得') };
  }
  function pick(root: HTMLElement, value: string): void {
    const button = document.createElement('button');
    button.dataset['action'] = 'pick-name';
    button.dataset['name'] = value;
    root.append(button);
    button.click();
  }
  it('bindHandlers_pickNameInPracticeMode_acceptsRosterMemberIncludingNotParticipating', async () => {
    const { root, selection, ui, started } = practiceSetup();
    await started;
    ui.pickerOpen = true;
    pick(root, '花子');
    expect(selection.current()?.value).toBe('花子');
    expect(ui.pickerOpen).toBe(false);
  });
  it('bindHandlers_pickNameInPracticeMode_ignoresNameNotInPracticeRoster', async () => {
    const { root, selection, started } = practiceSetup();
    await started;
    pick(root, '幽霊');
    expect(selection.current()).toBeNull();
  });
  it('bindHandlers_whenPracticeStartsWithNameNotInRoster_clearsSelection', async () => {
    const { selection, started } = practiceSetup('幽霊');
    await started;
    await waitUntil(() => selection.current() === null, '名簿にいない選択名の解除');
    expect(window.localStorage.length).toBe(0);
  });
  it('bindHandlers_whenPracticeStartsWithRosterName_keepsSelection', async () => {
    const { selection, started } = practiceSetup('太郎');
    await started;
    await sleep(100);
    expect(selection.current()?.value).toBe('太郎');
  });
});