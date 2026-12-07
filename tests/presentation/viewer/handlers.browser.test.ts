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
import { InMemoryPracticeSessionRepository } from '../../support/in-memory-practice-session-repository';
import { buildSession } from '../../support/practice-builders';
import { sleep, waitUntil } from '../../support/wait-until';
import { TeamId } from '@/domain/team/team-id';
import { FailingPracticeViewReader, FailingTeamReader, MemoryTeamStore, VIEWER_TEST_TEAM } from '../../support/viewer-sync-fakes';
/** �b��̃`�[���B�`�[������iTeamResolver�j�ւ̔z���iT-124�j�Œu��������B */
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
  return { pickerOpen: false, saveFailed: false, loadingSlow: false, pinned: NO_PINNED_ROUNDS, practiceView: 'list', ...overrides };
}

interface Setup {
  root: HTMLElement;
  service: ViewerSyncService;
  practice: PracticeViewerService;
  repository: InMemoryPracticeSessionRepository;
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
  const repository = new InMemoryPracticeSessionRepository();
  const practice = new PracticeViewerService(repository, logger, () => new Date());
  unbinders.push(bindHandlers({ root, syncService: service, selection, query, practice, rerender, ui }));
  return { root, service, practice, repository, ui, renders };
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

  it('bindHandlers_showRoundOnHomeScreen_pinsOnlyTheHomeKeyAndRerenders', () => {
    const { root, ui, renders } = setup();
    const before = renders.count;
    clickShowRound(root, { round: '3', pin: '3' });
    expect(ui.pinned).toEqual({ home: 3, round: null });
    expect(renders.count).toBe(before + 1);
  });

  it('bindHandlers_showRoundOnRoundScreen_pinsOnlyTheRoundKey', async () => {
    const { root, ui, renders } = setup();
    await gotoRoundScreen(renders);
    clickShowRound(root, { round: '5', pin: '5' });
    expect(ui.pinned).toEqual({ home: null, round: 5 });
  });

  it('bindHandlers_showRoundWithEmptyPin_releasesThePinOfTheCurrentScreen', () => {
    const { root, ui } = setup({ ui: { pinned: { home: 4, round: 6 } } });
    clickShowRound(root, { round: '2', pin: '' });
    expect(ui.pinned).toEqual({ home: null, round: 6 });
  });

  it('bindHandlers_showRoundWithoutPinAttribute_releasesThePin', () => {
    const { root, ui } = setup({ ui: { pinned: { home: 4, round: null } } });
    clickShowRound(root, { round: '2' });
    expect(ui.pinned.home).toBeNull();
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
    const practice = new PracticeViewerService(new InMemoryPracticeSessionRepository(), logger, () => new Date());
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

describe('bindHandlers: Escape・タブ切替', () => {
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

describe('bindHandlers: 練習タブ', () => {
  const PRACTICE_ID = '2222222a-2222-4222-8222-22222222222b';
  function resetHash(hash: string): void {
    window.history.replaceState(null, '', hash === '' ? window.location.pathname : hash);
  }
  function clickWith(root: HTMLElement, action: string, data: Record<string, string> = {}): void {
    const button = document.createElement('button');
    button.dataset['action'] = action;
    Object.assign(button.dataset, data);
    root.append(button);
    button.click();
  }
  it('bindHandlers_openingPracticeHash_loadsOnceAndStartsFromList_AC103', async () => {
    resetHash('');
    await sleep(100);
    const { repository, ui, renders } = setup({ ui: { practiceView: 'total' } });
    const before = renders.count;
    window.location.hash = '#/practice';
    await waitUntil(() => repository.callCounts.listSessions >= 1, '練習タブを開いたときの読み込み');
    await sleep(300);
    expect(repository.callCounts.listSessions).toBe(1);
    await waitUntil(() => renders.count > before, '描き直し');
    expect(ui.practiceView).toBe('list');
    expect(repository.callCounts).toEqual({ listSessions: 1, loadSession: 0, loadScoredRecords: 1 });
    resetHash('');
  });
  it('bindHandlers_startingOnPracticeHash_loadsAtStart', async () => {
    resetHash('#/practice');
    const { repository } = setup();
    await waitUntil(() => repository.callCounts.listSessions === 1, '起動時の読み込み');
    expect(repository.callCounts.listSessions).toBe(1);
    resetHash('');
  });
  it('bindHandlers_startingOnOtherHash_doesNotLoadPractice', async () => {
    resetHash('#/round');
    const { repository } = setup();
    await sleep(200);
    expect(repository.callCounts).toEqual({ listSessions: 0, loadSession: 0, loadScoredRecords: 0 });
    resetHash('');
  });
  it('bindHandlers_practiceTab_doesNotPollAutomatically_AC103', async () => {
    resetHash('#/practice');
    const { repository } = setup();
    await waitUntil(() => repository.callCounts.listSessions === 1, '起動時の読み込み');
    await sleep(800);
    expect(repository.callCounts.listSessions).toBe(1);
    resetHash('');
  });
  it('bindHandlers_clickPracticeRefresh_loadsAgain_AC103', async () => {
    resetHash('#/practice');
    const { root, repository } = setup();
    await waitUntil(() => repository.callCounts.listSessions === 1, '起動時の読み込み');
    clickWith(root, 'practice-refresh');
    await waitUntil(() => repository.callCounts.listSessions === 2, '更新ボタンの読み込み');
    expect(repository.callCounts.loadScoredRecords).toBe(2);
    resetHash('');
  });
  it('bindHandlers_leavingAndReturningToPracticeTab_loadsEachTimeAndClosesDetail', async () => {
    resetHash('#/practice');
    const { repository, practice } = setup();
    await waitUntil(() => repository.callCounts.listSessions === 1, '1回目');
    await practice.openSession(PRACTICE_ID);
    expect(practice.model().detail.kind).toBe('Failed');
    window.location.hash = '#/round';
    await sleep(100);
    expect(repository.callCounts.listSessions).toBe(1);
    window.location.hash = '#/practice';
    await waitUntil(() => repository.callCounts.listSessions === 2, '戻ったときの読み込み');
    expect(practice.model().detail.kind).toBe('None');
    resetHash('');
  });
  it('bindHandlers_practiceShowToggle_switchesViewAndRerenders', () => {
    resetHash('#/practice');
    const { root, ui, renders } = setup();
    const before = renders.count;
    clickWith(root, 'practice-show', { view: 'total' });
    expect(ui.practiceView).toBe('total');
    expect(renders.count).toBeGreaterThan(before);
    clickWith(root, 'practice-show', { view: 'other' });
    expect(ui.practiceView).toBe('total');
    resetHash('');
  });
  it('bindHandlers_practiceOpenWithTamperedId_isIgnoredAndValidIdLoadsDetail', async () => {
    resetHash('#/practice');
    const { root, repository } = setup();
    await waitUntil(() => repository.callCounts.listSessions === 1, '起動時の読み込み');
    clickWith(root, 'practice-open', { id: 'not-a-uuid' });
    clickWith(root, 'practice-open', { id: PRACTICE_ID.toUpperCase() });
    expect(repository.callCounts.loadSession).toBe(0);
    repository.put(buildSession({ id: PRACTICE_ID, members: 4, rounds: 1 }), new Date(2026, 11, 1));
    clickWith(root, 'practice-open', { id: PRACTICE_ID });
    await waitUntil(() => repository.callCounts.loadSession === 1, '日別の読み込み');
    resetHash('');
  });
  it('bindHandlers_showRoundOnPracticeRoute_doesNotCreatePinnedRound', () => {
    resetHash('#/practice');
    const { root, ui } = setup();
    clickWith(root, 'show-round', { round: '2', pin: '2' });
    expect(ui.pinned).toEqual(NO_PINNED_ROUNDS);
    resetHash('');
  });
  it('bindHandlers_showRoundOnRoundRoute_stillPinsThatScreenOnly', () => {
    resetHash('#/round');
    const { root, ui } = setup();
    clickWith(root, 'show-round', { round: '2', pin: '2' });
    expect(ui.pinned).toEqual({ home: null, round: 2 });
    resetHash('');
  });
  it('bindHandlers_practiceChange_rerenders', async () => {
    resetHash('#/practice');
    const { repository, practice, renders } = setup();
    await waitUntil(() => repository.callCounts.listSessions === 1, '起動時の読み込み');
    await waitUntil(() => practice.model().status === 'Loaded', '読み込み完了');
    const before = renders.count;
    await practice.load();
    expect(renders.count).toBeGreaterThan(before);
    resetHash('');
  });
  it('bindHandlers_afterUnbind_practiceChangesDoNotRerender', async () => {
    resetHash('');
    const root = mountRoot();
    const repository = new InMemoryPracticeSessionRepository();
    const practice = new PracticeViewerService(repository, logger, () => new Date());
    const renders = { count: 0 };
    const unbind = bindHandlers({
      root,
      syncService: createService(),
      selection: new ParticipantSelection(new LocalStorageNameStore(window.localStorage, logger), PROVISIONAL_TEAM),
      query,
      practice,
      rerender: () => {
        renders.count += 1;
      },
      ui: newUi(),
    });
    unbind();
    const after = renders.count;
    await practice.load();
    expect(renders.count).toBe(after);
  });
});
