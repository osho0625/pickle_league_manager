import { afterEach, describe, expect, it } from 'vitest';
import { ParticipantSelection } from '@/application/viewer/participant-selection';
import type { PracticeViewerModel } from '@/application/viewer/practice/practice-viewer-model';
import { NO_PINNED_ROUNDS } from '@/application/viewer/round-navigation';
import { ViewerHomeQuery } from '@/application/viewer/viewer-home-query';
import type { FailureReason, SyncModel } from '@/application/viewer/viewer-sync-service';
import { NextMatchFinder } from '@/domain/query/next-match-finder';
import { RoundOverviewBuilder } from '@/domain/query/round-overview-builder';
import { LocalStorageNameStore } from '@/infrastructure/viewer/local-storage-name-store';
import { renderApp, renderConfigError, renderStaleBanner, type RenderDeps } from '@/presentation/viewer/render-app';
import { createLogger } from '@/shared/logger';
import { buildSnapshot, name } from '../../support/domain-builders';
import { cleanupDom, hasNoHorizontalOverflow, mountRoot, must } from '../../support/browser-dom';
import { TeamId } from '@/domain/team/team-id';
/** �b��̃`�[���B�`�[������iTeamResolver�j�ւ̔z���iT-124�j�Œu��������B */
const PROVISIONAL_TEAM = TeamId.create('provisional-team');

const query = new ViewerHomeQuery(new NextMatchFinder(), new RoundOverviewBuilder());
const logger = createLogger('test/render-app', { level: 'ERROR' });
const FETCHED_AT = new Date(2026, 10, 30, 10, 6, 7);

afterEach(() => {
  cleanupDom();
  window.localStorage.clear();
});

/** 同期状態の値（Live・現在ラウンド1の標準スナップショット）。`overrides` で一部を変える。 */
function modelOf(overrides: Partial<SyncModel> = {}): SyncModel {
  return {
    status: 'Live',
    snapshot: buildSnapshot({ currentRound: 1 }),
    team: null,
    practice: null,
    lastFetchedAt: FETCHED_AT,
    failure: null,
    consecutiveFailures: 0,
    connection: 'Connected',
    ...overrides,
  };
}

/** 実際の localStorage を使う選択（`selected` を渡すと選択済みにする）。 */
function selectionOf(selected: string | null = null): ParticipantSelection {
  const selection = new ParticipantSelection(new LocalStorageNameStore(window.localStorage, logger), PROVISIONAL_TEAM);
  if (selected !== null) {
    selection.select(name(selected));
  }
  return selection;
}

/** 練習タブの表示データ（読み込み済み・0件）。 */
const PRACTICE_MODEL: PracticeViewerModel = { status: 'Loaded', sessions: [], standings: [], loadedAt: FETCHED_AT, failure: null, detail: { kind: 'None' } };
function depsOf(overrides: Partial<RenderDeps> = {}): RenderDeps {
  return {
    query,
    selection: selectionOf(),
    route: 'home',
    pickerOpen: false,
    saveFailed: false,
    loadingSlow: false,
    pinned: NO_PINNED_ROUNDS,
    practice: PRACTICE_MODEL,
    practiceView: 'list',
    ...overrides,
  };
}

function draw(model: SyncModel, deps: RenderDeps = depsOf(), width = 360): HTMLElement {
  const root = mountRoot(width);
  renderApp(root, model, deps);
  return root;
}


describe('renderApp: 固定表示・ラウンド切替・フォーカス', () => {
  const round2 = (): SyncModel => modelOf({ snapshot: buildSnapshot({ currentRound: 2 }) });

  it('renderApp_withRoundPin_showsPinnedRoundWithBackToCurrentRound', () => {
    const root = draw(round2(), depsOf({ route: 'round', pinned: { home: null, round: 1 } }));
    const section = must(root, 'section.round-view');
    expect(section.dataset['round']).toBe('1');
    expect(section.dataset['current']).toBe('false');
    expect(must(root, '#round-nav-back').textContent).toBe('現在ラウンドに戻る');
  });

  it('renderApp_withHomePin_showsRoundCardOfPinnedRound', () => {
    const root = draw(round2(), depsOf({ selection: selectionOf('中村'), pinned: { home: 2, round: null } }));
    const card = must(root, 'section.round-card');
    expect(card.dataset['round']).toBe('2');
    expect(must(card, '.card-title').firstElementChild?.textContent).toBe('ラウンドの予定');
  });

  it('renderApp_withPinOfOtherScreen_doesNotAffectThisScreen', () => {
    const roundRoute = draw(round2(), depsOf({ route: 'round', pinned: { home: 1, round: null } }));
    expect(must(roundRoute, 'section.round-view').dataset['round']).toBe('2');
    cleanupDom();
    const homeRoute = draw(round2(), depsOf({ selection: selectionOf('中村'), pinned: { home: null, round: 1 } }));
    expect(must(homeRoute, 'section.round-card').dataset['round']).toBe('3');
  });

  it('renderApp_whenRouteIsRound_showsCurrentRoundWithNavigation', () => {
    const root = draw(modelOf(), depsOf({ route: 'round' }));
    const section = must(root, 'section.round-view');
    expect(section.dataset['round']).toBe('1');
    expect(section.dataset['current']).toBe('true');
    expect(root.querySelector('.round-nav')).not.toBeNull();
    expect(root.querySelector('.selected-name')).toBeNull();
    expect(root.querySelectorAll('table')).toHaveLength(1);
    expect(root.querySelector('table.round-table')).not.toBeNull();
    expect(root.querySelector('table.all-table')).toBeNull();
  });

  it.each([320, 360])('renderApp_at%dpx_roundRouteRowsHaveEqualHeights', (width) => {
    const root = draw(modelOf(), depsOf({ route: 'round' }), width);
    const heights = [...root.querySelectorAll('tr.round-court')].map((row) => row.getBoundingClientRect().height);
    expect(heights.length).toBeGreaterThan(1);
    for (const height of heights) {
      expect(Math.abs(height - heights[0]!)).toBeLessThanOrEqual(0.5);
    }
    expect(must(root, 'main.viewer-main').contains(must(root, 'table.round-table'))).toBe(true);
    expect(hasNoHorizontalOverflow(root)).toBe(true);
  });

  it.each(['home', 'round'] as const)('renderApp_onRoute%s_doesNotSetDataViewOnRoot', (route) => {
    const root = draw(modelOf(), depsOf({ route }));
    expect(root.dataset['view']).toBeUndefined();
  });

  it('renderApp_whenRerenderedAfterPressingEnabledNavButton_keepsFocusOnSameButton', () => {
    const deps = depsOf({ route: 'round' });
    const root = draw(round2(), deps);
    must<HTMLButtonElement>(root, '#round-nav-next').focus();
    renderApp(root, round2(), deps);
    expect(document.activeElement?.id).toBe('round-nav-next');
  });

  it('renderApp_whenRerenderedWithDisabledNavButtonFocused_keepsFocus', () => {
    const deps = depsOf({ route: 'round' });
    const root = draw(modelOf(), deps);
    const previous = must<HTMLButtonElement>(root, '#round-nav-prev');
    expect(previous.getAttribute('aria-disabled')).toBe('true');
    previous.focus();
    renderApp(root, modelOf(), deps);
    expect(document.activeElement?.id).toBe('round-nav-prev');
  });

  it('renderApp_whenPinnedRoundBecomesBase_rendersWithoutBackButton', () => {
    const root = draw(round2(), depsOf({ route: 'round', pinned: { home: null, round: 2 } }));
    expect(root.querySelector('#round-nav-back')).toBeNull();
  });
});

describe('renderApp: 読み込み中・取得失敗', () => {
  it('renderApp_whenLoading_showsSkeletonAndLoadingMessageOnly', () => {
    const root = draw(modelOf({ status: 'Loading', snapshot: null, lastFetchedAt: null }));
    expect(root.querySelectorAll('.skeleton').length).toBeGreaterThan(0);
    expect(root.textContent).toContain('読み込み中…');
    expect(root.textContent).not.toContain('通信状況を確認しています');
    expect(root.querySelector('[role="tablist"]')).toBeNull();
  });

  it('renderApp_whenLoadingIsSlow_addsConnectionCheckMessage', () => {
    const root = draw(modelOf({ status: 'Loading', snapshot: null, lastFetchedAt: null }), depsOf({ loadingSlow: true }));
    expect(root.textContent).toContain('通信状況を確認しています');
  });

  it.each<[FailureReason, string]>([
    ['NoCurrentEvent', '現在表示できる交流戦がありません'],
    ['FetchFailed', '試合表を取得できませんでした'],
    ['ServiceSuspected', 'サービスが一時停止している可能性があります。'],
  ])('renderApp_whenFailedWith%s_showsStateScreenWithReloadButton', (failure, title) => {
    const root = draw(modelOf({ status: 'Failed', snapshot: null, failure }));
    expect(must(root, '.state-screen h2').textContent).toBe(title);
    expect(must(root, '#reload').dataset['action']).toBe('reload');
    expect(root.querySelector('[role="tablist"]')).toBeNull();
  });

  it('renderApp_whenFailedWithoutReason_fallsBackToFetchFailed', () => {
    const root = draw(modelOf({ status: 'Failed', snapshot: null, failure: null }));
    expect(must(root, '.state-screen h2').textContent).toBe('試合表を取得できませんでした');
  });
});

describe('renderApp: 画面の構成（Live・Polling・Stale）', () => {
  it('renderApp_whenLive_showsHeaderBannerTabsBodyAndFooter', () => {
    const root = draw(modelOf(), depsOf({ selection: selectionOf('山田') }));
    const header = must(root, 'header');
    expect(must(header, '.team1').textContent).toBe('赤');
    expect(must(header, '.team2').textContent).toBe('白');
    expect(header.textContent).toContain(' VS ');
    expect(must(header, '.sync-indicator').textContent).toBe('●リアルタイム');
    const banner = must(header, '.now-banner');
    expect(banner.textContent).toMatch(/^現在ラウンド R1　\d{2}:\d{2}$/);
    expect(must(banner, '.visually-hidden').textContent).toBe('現在ラウンド ');
    expect(banner.getAttribute('aria-label')).toBeNull();
    expect(banner.getAttribute('title')).toBeNull();
    expect(banner.textContent).not.toContain('今ここ');
    expect(must(root, '.selected-name').textContent).toContain('山田 さん');
    expect(must(root, 'footer').textContent).toMatch(/^試合表更新 \d{2}:\d{2} ／ 確認 10:06:07$/);
  });

  it('renderApp_whenRoundNotStarted_showsNotStartedInBanner', () => {
    const root = draw(modelOf({ snapshot: buildSnapshot({ currentRound: 0 }) }));
    const banner = must(root, '.now-banner');
    expect(banner.textContent).toBe('現在ラウンド 未開始');
    expect(must(banner, '.visually-hidden').textContent).toBe('現在ラウンド ');
    expect(banner.lastChild?.textContent).toBe('未開始');
  });

  it('renderApp_tabs_areTablistWithSelectedTabMatchingRoute', () => {
    const home = draw(modelOf());
    const tabs = [...must(home, '[role="tablist"]').querySelectorAll<HTMLAnchorElement>('[role="tab"]')];
    expect(tabs.map((tab) => [tab.textContent, tab.getAttribute('href'), tab.getAttribute('aria-selected')])).toEqual([
      ['自分の試合', '#/', 'true'],
      ['現在ラウンド', '#/round', 'false'],
      ['練習', '#/practice', 'false'],
    ]);
    cleanupDom();
    const round = draw(modelOf(), depsOf({ route: 'round' }));
    const selected = [...round.querySelectorAll('[role="tab"]')].filter((tab) => tab.getAttribute('aria-selected') === 'true');
    expect(selected.map((tab) => tab.textContent)).toEqual(['現在ラウンド']);
  });

  it('renderApp_tabs_areAtLeast48pxTall', () => {
    const root = draw(modelOf());
    [...root.querySelectorAll('[role="tab"]')].forEach((tab) => expect(tab.getBoundingClientRect().height).toBeGreaterThanOrEqual(48));
  });

  it('renderApp_whenPolling_showsPollingIndicatorAndAutoUpdateInFooter', () => {
    const root = draw(modelOf({ status: 'Polling', connection: 'Disconnected' }));
    expect(must(root, '.sync-indicator').textContent).toBe('●30秒ごと');
    expect(must(root, 'footer').textContent).toContain('自動更新(30秒)');
  });

  it('renderApp_whenStale_showsWarningBannerAboveBodyKeepingSnapshot', () => {
    const root = draw(modelOf({ status: 'Stale', consecutiveFailures: 2 }), depsOf({ selection: selectionOf('山田') }));
    const banner = must(root, '#viewer-main .banner');
    expect(banner.textContent).toBe('最新の情報を取得できていません（最終取得 10:06:07）。自動で再試行しています');
    expect(banner.getAttribute('role')).toBe('status');
    expect(must(root, '.sync-indicator').textContent).toBe('▲更新できません');
    expect(must(root, '#viewer-main').firstElementChild).toBe(banner);
    expect(root.querySelector('.match-time')).not.toBeNull();
  });

  it('renderApp_whenLive_showsNoStaleBanner', () => {
    expect(draw(modelOf()).querySelector('.banner')).toBeNull();
  });

  it.each([320, 360])('renderApp_at%dpx_hasNoHorizontalScrollInBothRoutes', (width) => {
    const home = draw(modelOf(), depsOf({ selection: selectionOf('山田') }), width);
    expect(hasNoHorizontalOverflow(home)).toBe(true);
    cleanupDom();
    const round = draw(modelOf(), depsOf({ route: 'round' }), width);
    expect(hasNoHorizontalOverflow(round)).toBe(true);
    cleanupDom();
    const pinned = draw(modelOf(), depsOf({ route: 'round', selection: selectionOf('山田'), pinned: { home: null, round: 3 } }), width);
    expect(hasNoHorizontalOverflow(pinned)).toBe(true);
  });
});

describe('renderApp: 名前選択シート・フォーカス・代替表示', () => {
  it('renderApp_whenPickerOpen_showsModalDialogWithNames', () => {
    const root = draw(modelOf(), depsOf({ pickerOpen: true }));
    const dialog = must<HTMLDialogElement>(root, 'dialog');
    expect(dialog.open).toBe(true);
    expect(dialog.querySelectorAll('button[data-action="pick-name"]')).toHaveLength(9);
  });

  it('renderApp_whenPickerClosed_hasNoDialog', () => {
    expect(draw(modelOf()).querySelector('dialog')).toBeNull();
  });

  it('renderApp_whenFailedWithPickerOpen_showsNoDialog', () => {
    const root = draw(modelOf({ status: 'Failed', snapshot: null, failure: 'FetchFailed' }), depsOf({ pickerOpen: true }));
    expect(root.querySelector('dialog')).toBeNull();
  });

  it('renderApp_whenRerendered_keepsFocusOnTheSameButton', () => {
    const deps = depsOf({ selection: selectionOf('山田') });
    const root = draw(modelOf(), deps);
    must<HTMLButtonElement>(root, '#open-picker').focus();
    renderApp(root, modelOf(), deps);
    expect(document.activeElement?.id).toBe('open-picker');
  });

  it('renderApp_whenPickerClosed_returnsFocusToOpenButton', () => {
    const selection = selectionOf('山田');
    const root = draw(modelOf(), depsOf({ selection, pickerOpen: true }));
    expect(must(root, 'dialog').contains(document.activeElement)).toBe(true);
    renderApp(root, modelOf(), depsOf({ selection, pickerOpen: false }));
    expect(document.activeElement?.id).toBe('open-picker');
  });

  it('renderApp_whenRerendered_keepsScrollPosition', () => {
    const deps = depsOf({ route: 'round' });
    const root = draw(modelOf(), deps);
    const spacer = document.createElement('div');
    spacer.style.height = '3000px';
    document.body.append(spacer);
    window.scrollTo(0, 120);
    expect(window.scrollY).toBeGreaterThan(0);
    const before = window.scrollY;
    renderApp(root, modelOf(), deps);
    expect(window.scrollY).toBe(before);
  });

  it('renderApp_whenRenderingThrows_showsFetchFailedScreenInsteadOfBlankPage', () => {
    // 画面に載せていない描画先では showModal が実際に例外を出す
    const detached = document.createElement('div');
    renderApp(detached, modelOf(), depsOf({ pickerOpen: true }));
    expect(must(detached, '.state-screen h2').textContent).toBe('試合表を取得できませんでした');
    expect(detached.querySelector('dialog')).toBeNull();
  });

  it('renderApp_withSaveFailedFlag_showsCannotSaveNoticeOnHome', () => {
    const root = draw(modelOf(), depsOf({ selection: selectionOf('山田'), saveFailed: true }));
    expect(root.textContent).toContain('この端末では選択を保存できません');
  });
});

describe('renderStaleBanner', () => {
  it('renderStaleBanner_withTime_showsLastFetchTimeAndRetryNotice', () => {
    const banner = renderStaleBanner(FETCHED_AT);
    expect(banner.textContent).toBe('最新の情報を取得できていません（最終取得 10:06:07）。自動で再試行しています');
    expect(banner.className).toBe('banner');
  });

  it('renderStaleBanner_withoutTime_showsPlaceholder', () => {
    expect(renderStaleBanner(null).textContent).toContain('最終取得 --:--:--');
  });
});

describe('renderConfigError', () => {
  it.each([
    ['config', '設定が不足しています。運営にお知らせください'],
    ['unexpected', '予期しないエラーが発生しました。運営にお知らせください'],
  ] as const)('renderConfigError_with%s_replacesRootWithAlertMessageOnly', (kind, message) => {
    const root = mountRoot();
    root.append(document.createElement('span'));
    renderConfigError(root, kind);
    expect(must(root, '[role="alert"] h2').textContent).toBe(message);
    expect(root.querySelector('span')).toBeNull();
    expect(root.textContent).not.toMatch(/https?:|sb_publishable/);
  });
});

describe('renderApp: 練習タブ', () => {
  const failedModel = (): SyncModel => modelOf({ status: 'Failed', snapshot: null, failure: 'FetchFailed' });
  const loadingModel = (): SyncModel => modelOf({ status: 'Loading', snapshot: null });
  const practiceOf = (overrides: Partial<PracticeViewerModel> = {}): PracticeViewerModel => ({ ...PRACTICE_MODEL, ...overrides });
  it('renderApp_anyRoute_showsThreeTabsWithPracticeLast', () => {
    const root = draw(modelOf(), depsOf({ route: 'home' }));
    const tabs = [...root.querySelectorAll<HTMLAnchorElement>('nav.tabs a')];
    expect(tabs.map((tab) => tab.textContent)).toEqual(['自分の試合', '現在ラウンド', '練習']);
    expect(tabs.map((tab) => tab.getAttribute('href'))).toEqual(['#/', '#/round', '#/practice']);
    expect(tabs.map((tab) => tab.getAttribute('aria-selected'))).toEqual(['true', 'false', 'false']);
  });
  it('renderApp_practiceRoute_marksPracticeTabSelectedAndShowsPracticeScreen', () => {
    const root = draw(modelOf(), depsOf({ route: 'practice' }));
    const tabs = [...root.querySelectorAll<HTMLAnchorElement>('nav.tabs a')];
    expect(tabs.map((tab) => tab.getAttribute('aria-selected'))).toEqual(['false', 'false', 'true']);
    expect(root.querySelector('.practice-title')?.textContent).toBe('練習');
    expect(root.querySelector('#practice-refresh')).not.toBeNull();
    expect(root.querySelector('section.round-view, section.round-card')).toBeNull();
  });
  it.each([
    ['Failed', failedModel],
    ['Loading', loadingModel],
    ['snapshot が無い Live', () => modelOf({ snapshot: null })],
  ])('renderApp_practiceRouteWithSyncState%s_stillRendersPracticeTabs', (_label, makeModel) => {
    const root = draw(makeModel(), depsOf({ route: 'practice' }));
    expect(root.querySelector('nav.tabs')).not.toBeNull();
    expect(root.querySelector('.practice-title')).not.toBeNull();
    expect(root.querySelector('.state-screen')).toBeNull();
  });
  it('renderApp_otherRouteWithFailedSync_stillShowsStateScreenWithoutTabs', () => {
    const root = draw(failedModel(), depsOf({ route: 'home' }));
    expect(root.querySelector('.state-screen')).not.toBeNull();
    expect(root.querySelector('nav.tabs')).toBeNull();
  });
  it('renderApp_practiceRoute_passesModelAndViewToPracticeScreen', () => {
    const loading = draw(modelOf(), depsOf({ route: 'practice', practice: practiceOf({ status: 'Loading' }) }));
    expect(loading.querySelector('.skeleton')).not.toBeNull();
    const failed = draw(modelOf(), depsOf({ route: 'practice', practice: practiceOf({ status: 'Failed', failure: 'Communication' }) }));
    expect(failed.querySelector('[role="alert"]')?.textContent).toBe('読み込めませんでした。通信を確認して、もう一度お試しください');
    const total = draw(modelOf(), depsOf({ route: 'practice', practiceView: 'total' }));
    expect(total.querySelector('#practice-show-total')?.getAttribute('aria-pressed')).toBe('true');
    expect(total.querySelector('#practice-show-list')?.getAttribute('aria-pressed')).toBe('false');
  });
  it('renderApp_practiceRouteWithPickerOpen_doesNotOpenNameSheet', () => {
    const root = draw(modelOf(), depsOf({ route: 'practice', pickerOpen: true }));
    expect(root.querySelector('dialog')).toBeNull();
  });
  it('renderApp_homeRouteWithPickerOpen_stillOpensNameSheet', () => {
    const root = draw(modelOf(), depsOf({ route: 'home', pickerOpen: true }));
    expect(root.querySelector('dialog[open]')).not.toBeNull();
  });
  it('renderApp_practiceRoute_fitsAt320pxWithoutHorizontalOverflow', () => {
    expect(hasNoHorizontalOverflow(draw(modelOf(), depsOf({ route: 'practice' }), 320))).toBe(true);
  });
  it('renderApp_existingRoutes_areUnchangedByPracticeDeps', () => {
    const home = draw(modelOf(), depsOf({ route: 'home', selection: selectionOf('中村') }));
    expect(home.querySelector('section.round-card')).not.toBeNull();
    const round = draw(modelOf(), depsOf({ route: 'round' }));
    expect(round.querySelector('section.round-view')).not.toBeNull();
  });
});
