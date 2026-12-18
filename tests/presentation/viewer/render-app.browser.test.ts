import { afterEach, describe, expect, it } from 'vitest';
import { ParticipantSelection } from '@/application/viewer/participant-selection';
import { PracticeViewerService } from '@/application/viewer/practice/practice-viewer-service';
import { NO_PINNED_ROUNDS } from '@/application/viewer/round-navigation';
import { ViewerHomeQuery } from '@/application/viewer/viewer-home-query';
import type { FailureReason, SyncModel } from '@/application/viewer/viewer-sync-service';
import { NextMatchFinder } from '@/domain/query/next-match-finder';
import { RoundOverviewBuilder } from '@/domain/query/round-overview-builder';
import { LocalStorageNameStore } from '@/infrastructure/viewer/local-storage-name-store';
import { renderApp, renderConfigError, renderStaleBanner, type RenderDeps } from '@/presentation/viewer/render-app';
import { parseHash } from '@/presentation/viewer/routing';
import { createLogger } from '@/shared/logger';
import { buildSnapshot, name } from '../../support/domain-builders';
import { samplePracticeView } from '../../support/practice-view-fixture';
import { VIEWER_TEST_TEAM } from '../../support/viewer-sync-fakes';
import type { TeamSummary } from '@/domain/ports/team-reader';
import type { DisplayMode } from '@/domain/team/display-mode';
import { cleanupDom, hasNoHorizontalOverflow, mountRoot, must } from '../../support/browser-dom';
import { TeamId } from '@/domain/team/team-id';
/** 試験用のチームID。 */
const PROVISIONAL_TEAM = TeamId.create('provisional-team');

const query = new ViewerHomeQuery(new NextMatchFinder(), new RoundOverviewBuilder());
const logger = createLogger('test/render-app', { level: 'ERROR' });
const FETCHED_AT = new Date(2026, 10, 30, 10, 6, 7);

afterEach(() => {
  cleanupDom();
  window.localStorage.clear();
});

/** 試験用のチームの公開情報。 */
function teamOf(mode: DisplayMode): TeamSummary {
  return { id: VIEWER_TEST_TEAM, displayName: '試験チーム', mode, currentEventId: null, revision: 1, practiceRevision: 1 };
}
/** 同期状態の値（Live・現在ラウンド1の標準スナップショット）。`overrides` で一部を変える。 */
function modelOf(overrides: Partial<SyncModel> = {}): SyncModel {
  return {
    status: 'Live',
    snapshot: buildSnapshot({ currentRound: 1 }),
    team: teamOf('match'),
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

const PRACTICE = new PracticeViewerService();
function depsOf(overrides: Partial<RenderDeps> = {}): RenderDeps {
  return {
    query,
    selection: selectionOf(),
    route: 'home',
    pickerOpen: false,
    saveFailed: false,
    loadingSlow: false,
    pinned: NO_PINNED_ROUNDS,
    practice: PRACTICE,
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

  it('renderApp_withHomePin_showsPinnedRoundCardWithBackToCurrentRound', () => {
    const root = draw(round2(), depsOf({ selection: selectionOf('中村'), pinned: { home: 3, round: null } }));
    const card = must(root, 'section.round-card');
    expect(card.dataset['round']).toBe('3');
    expect(must(card, '.round-nav-block')).not.toBeNull();
    expect(must(root, '#round-nav-back').textContent).toBe('現在のラウンドに戻る');
    expect(must(root, '.round-nav-position').textContent).toBe('ラウンド 3 / 3');
  });

  it('renderApp_withoutHomePin_showsBaseRoundCardWithNavigationAndNoBack', () => {
    const root = draw(round2(), depsOf({ selection: selectionOf('中村') }));
    expect(must(root, 'section.round-card').dataset['round']).toBe('2');
    expect(root.querySelector('.round-nav')).not.toBeNull();
    expect(root.querySelector('#round-nav-back')).toBeNull();
  });

  it('renderApp_withHomePin_keepsUpcomingCardUnchanged', () => {
    const free = draw(round2(), depsOf({ selection: selectionOf('山田') }));
    const freeItems = [...free.querySelectorAll('.upcoming li')].map((item) => item.textContent);
    cleanupDom();
    const pinned = draw(round2(), depsOf({ selection: selectionOf('山田'), pinned: { home: 1, round: null } }));
    expect([...pinned.querySelectorAll('.upcoming li')].map((item) => item.textContent)).toEqual(freeItems);
    expect(freeItems).toHaveLength(1);
  });

  it('renderApp_withPinOfOtherScreen_doesNotAffectThisScreen', () => {
    const roundRoute = draw(round2(), depsOf({ route: 'round', pinned: { home: 1, round: null } }));
    expect(must(roundRoute, 'section.round-view').dataset['round']).toBe('2');
    cleanupDom();
    const homeRoute = draw(round2(), depsOf({ selection: selectionOf('中村'), pinned: { home: null, round: 1 } }));
    expect(must(homeRoute, 'section.round-card').dataset['round']).toBe('2');
  });

  it('renderApp_withBothPins_showsEachScreenWithItsOwnPin', () => {
    const pinned = { home: 3, round: 1 };
    const home = draw(round2(), depsOf({ selection: selectionOf('中村'), pinned }));
    expect(must(home, 'section.round-card').dataset['round']).toBe('3');
    cleanupDom();
    const round = draw(round2(), depsOf({ route: 'round', pinned }));
    expect(must(round, 'section.round-view').dataset['round']).toBe('1');
  });

  it('renderApp_whenRouteIsRound_showsCurrentRoundWithNavigation', () => {
    const root = draw(modelOf(), depsOf({ route: 'round' }));
    const section = must(root, 'section.round-view');
    expect(section.dataset['round']).toBe('1');
    expect(section.dataset['current']).toBe('true');
    expect(root.querySelector('.round-nav')).not.toBeNull();
    expect(root.querySelector('.selected-name-button')).toBeNull();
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

describe('renderApp: 2画面の切替（AC-001〜AC-005）', () => {
  const switchOf = (root: HTMLElement): HTMLElement => must(root, 'nav.view-switch');
  const hrefsOf = (root: HTMLElement): string[] => [...switchOf(root).querySelectorAll('a')].map((a) => a.getAttribute('href') ?? '');

  it('renderApp_matchMode_showsSwitchBetweenBannerAndBody', () => {
    const root = draw(modelOf(), depsOf({ selection: selectionOf('山田') }));
    const children = [...root.children];
    const header = must(root, 'header.viewer-header');
    const nav = switchOf(root);
    const main = must(root, 'main.viewer-main');
    expect(children.indexOf(nav)).toBe(children.indexOf(header) + 1);
    expect(children.indexOf(main)).toBe(children.indexOf(nav) + 1);
    expect(nav.getAttribute('aria-label')).toBe('表示の切り替え');
    expect([...nav.querySelectorAll('a')].map((a) => a.textContent)).toEqual(['自分の試合', 'ドロー表']);
    expect(hrefsOf(root)).toEqual(['#/', '#/round']);
  });

  it('renderApp_onHomeRoute_marksOnlyMyMatchAsCurrent', () => {
    const root = draw(modelOf(), depsOf({ route: 'home' }));
    const current = [...switchOf(root).querySelectorAll('[aria-current="page"]')];
    expect(current.map((a) => a.textContent)).toEqual(['自分の試合']);
  });

  it('renderApp_onRoundRoute_marksOnlyDrawAsCurrent', () => {
    const root = draw(modelOf(), depsOf({ route: 'round' }));
    const current = [...switchOf(root).querySelectorAll('[aria-current="page"]')];
    expect(current.map((a) => a.textContent)).toEqual(['ドロー表']);
  });

  it.each([
    ['#/round', 'ドロー表'],
    ['#/all', 'ドロー表'],
    ['', '自分の試合'],
    ['#/', '自分の試合'],
    ['#/unknown', '自分の試合'],
  ])('renderApp_withHash%s_marks%sAsCurrent', (hash, label) => {
    const root = draw(modelOf(), depsOf({ route: parseHash(hash) }));
    expect(must(switchOf(root), '[aria-current="page"]').textContent).toBe(label);
  });

  it('renderApp_withoutMatchTable_stillShowsSwitch', () => {
    const root = draw(modelOf({ snapshot: buildSnapshot({ specs: null }) }), depsOf({ selection: selectionOf('山田') }));
    expect(root.querySelector('nav.view-switch')).not.toBeNull();
    expect(root.textContent).toContain('試合表はまだ登録されていません');
  });

  it('renderApp_withoutSelection_stillShowsSwitch', () => {
    expect(draw(modelOf()).querySelector('nav.view-switch')).not.toBeNull();
  });

  it('renderApp_roundRouteHasNoPlayerSpecificBlock', () => {
    const root = draw(modelOf(), depsOf({ route: 'round', selection: selectionOf('山田') }));
    expect(root.querySelector('#open-picker')).toBeNull();
    expect(root.querySelector('.round-card')).toBeNull();
  });

  it.each([
    ['practice', (): SyncModel => modelOf({ snapshot: null, team: teamOf('practice'), practice: samplePracticeView() }), 'today' as const],
    ['unpublished', (): SyncModel => modelOf({ snapshot: null, team: teamOf('unselected') }), 'home' as const],
    ['teamError', (): SyncModel => modelOf({ status: 'Failed', snapshot: null, team: null, failure: 'TeamNotFound' }), 'home' as const],
    ['loading', (): SyncModel => modelOf({ status: 'Loading', snapshot: null, lastFetchedAt: null }), 'home' as const],
    ['failed', (): SyncModel => modelOf({ status: 'Failed', snapshot: null, failure: 'FetchFailed' }), 'home' as const],
  ])('renderApp_in%sState_hasNoSwitch', (_label, model, route) => {
    expect(draw(model(), depsOf({ route })).querySelector('nav.view-switch')).toBeNull();
  });

  it.each([320, 360])('renderApp_at%dpx_switchItemsAreOneRowAtLeast48pxHigh', (width) => {
    const root = draw(modelOf(), depsOf({ route: 'round' }), width);
    const items = [...switchOf(root).querySelectorAll('a')];
    expect(items).toHaveLength(2);
    expect(items[0]?.getBoundingClientRect().top).toBeCloseTo(items[1]?.getBoundingClientRect().top ?? -1, 0);
    for (const item of items) {
      expect(item.getBoundingClientRect().height).toBeGreaterThanOrEqual(48);
    }
    expect(hasNoHorizontalOverflow(root)).toBe(true);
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
  it('renderApp_whenLive_showsHeaderBannerBodyAndFooter', () => {
    const root = draw(modelOf(), depsOf({ selection: selectionOf('山田') }));
    const header = must(root, 'header.viewer-header');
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
    expect(must(root, '#open-picker').textContent).toBe('山田 さんの試合を表示中');
    expect(must(root, 'footer').textContent).toMatch(/^試合表更新 \d{2}:\d{2} ／ 確認 10:06:07$/);
  });

  it('renderApp_whenRoundNotStarted_showsNotStartedInBanner', () => {
    const root = draw(modelOf({ snapshot: buildSnapshot({ currentRound: 0 }) }));
    const banner = must(root, '.now-banner');
    expect(banner.textContent).toBe('現在ラウンド 未開始');
    expect(must(banner, '.visually-hidden').textContent).toBe('現在ラウンド ');
    expect(banner.lastChild?.textContent).toBe('未開始');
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
    expect(root.querySelector('span:not(.team-title)')).toBeNull();
    expect(root.textContent).not.toMatch(/https?:|sb_publishable/);
  });
});

describe('renderApp: 共通ヘッダー・モード別の画面', () => {
  const practiceModel = (overrides: Partial<SyncModel> = {}): SyncModel =>
    modelOf({ snapshot: null, team: teamOf('practice'), practice: samplePracticeView(), ...overrides });
  it('renderApp_matchMode_hasNoTabsAndHasPaddleIconFirst', () => {
    const root = draw(modelOf());
    expect(root.querySelector('nav.tabs, [role="tab"], [role="tablist"]')).toBeNull();
    expect(root.firstElementChild?.querySelector('button[aria-label="ピックルボール"]')).not.toBeNull();
    expect(must(root, '.team-title').textContent).toBe('試験チーム');
  });
  it('renderApp_practiceMode_showsTodayViewByDefault', () => {
    const root = draw(practiceModel(), depsOf({ route: 'today' }));
    expect(root.querySelector('section.round-view, section.round-card')).toBeNull();
    expect(must(root, '.practice-round-title').textContent).toBe('ラウンド 2');
    expect(root.querySelector('#practice-refresh')).toBeNull();
    expect(root.querySelector('#practice-show-today, #practice-show-total, table.practice-standings')).toBeNull();
  });
  it('renderApp_practiceModeTotalRoute_showsTodayWithoutStandingsOrToggle_AC063', () => {
    const root = draw(practiceModel(), depsOf({ route: 'total' }));
    expect(must(root, '.practice-round-title').textContent).toBe('ラウンド 2');
    expect(root.querySelector('table.practice-standings, .practice-total, [id^="practice-show-"]')).toBeNull();
    expect(root.querySelector('#open-picker')).not.toBeNull();
  });
  it('renderApp_unselectedMode_showsUnpublishedWithStatusRole', () => {
    const root = draw(modelOf({ snapshot: null, team: teamOf('unselected') }));
    expect(must(root, '[role="status"] h2').textContent).toBe('まだ公開されていません');
    expect(root.querySelector('button[aria-label="ピックルボール"]')).not.toBeNull();
  });
  it('renderApp_teamNotFound_showsTeamErrorWithAlertAndNoTeamId', () => {
    const root = draw(modelOf({ status: 'Failed', snapshot: null, team: null, failure: 'TeamNotFound' }));
    expect(must(root, '[role="alert"] h2').textContent).toBe('チームが見つかりません');
    expect(root.textContent).not.toContain('viewer-test');
    expect(root.querySelector('button[aria-label="ピックルボール"]')).not.toBeNull();
  });
  it('renderApp_matchModeFailedSync_showsStateScreenWithPaddleIcon', () => {
    const root = draw(modelOf({ status: 'Failed', snapshot: null, failure: 'FetchFailed' }));
    expect(root.querySelector('.state-screen')).not.toBeNull();
    expect(root.querySelector('button[aria-label="ピックルボール"]')).not.toBeNull();
  });
  it('renderApp_practiceModeWithPickerOpen_listsAllRosterMembersMarkingNotParticipating', () => {
    const root = draw(practiceModel(), depsOf({ route: 'today', pickerOpen: true }));
    const buttons = [...root.querySelectorAll<HTMLButtonElement>('dialog[open] button[data-action="pick-name"]')];
    expect(buttons.map((b) => b.dataset['name'])).toEqual(['太郎', '次郎', '三郎', '一郎', '花子']);
    expect(buttons.find((b) => b.dataset['name'] === '花子')?.textContent).toContain('不参加');
  });
  it('renderApp_matchModeWithPickerOpen_opensNameSheet', () => {
    expect(draw(modelOf(), depsOf({ route: 'home', pickerOpen: true })).querySelector('dialog[open]')).not.toBeNull();
  });
  it('renderApp_practiceMode_fitsAt320pxWithoutHorizontalOverflow', () => {
    expect(hasNoHorizontalOverflow(draw(practiceModel(), depsOf({ route: 'today' }), 320))).toBe(true);
  });
});