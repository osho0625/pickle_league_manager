import { afterEach, describe, expect, it } from 'vitest';
import '@/presentation/styles/base.css';
import '@/presentation/styles/viewer.css';
import '@/presentation/styles/admin.css';
import adminHtml from '../../admin/index.html?raw';
import indexHtml from '../../index.html?raw';
import type { SyncState } from '@/application/admin/ports/sync-state';
import type { PracticeRecordWorkspaceModel } from '@/application/admin/practice/practice-record-workspace-model';
import { PlayDate } from '@/domain/practice/play-date';
import type { AdminSessionModel } from '@/application/admin/admin-session-model';
import type { WorkspaceModel } from '@/application/admin/admin-workspace-model';
import { EventAdminService } from '@/application/admin/event-admin-service';
import type { ImportPreview } from '@/application/admin/match-table-import-service';
import { ParticipantSelection } from '@/application/viewer/participant-selection';
import { NO_PINNED_ROUNDS } from '@/application/viewer/round-navigation';
import { ViewerHomeQuery } from '@/application/viewer/viewer-home-query';
import { PracticeViewerService } from '@/application/viewer/practice/practice-viewer-service';
import type { FailureReason, SyncModel } from '@/application/viewer/viewer-sync-service';
import type { EventSummary } from '@/domain/event/event-summary';
import { MatchTableImportReport } from '@/domain/match-table-import/match-table-import-report';
import { EventId } from '@/domain/names/event-id';
import { EventName } from '@/domain/names/event-name';
import { NextMatchFinder } from '@/domain/query/next-match-finder';
import { RoundOverviewBuilder } from '@/domain/query/round-overview-builder';
import { LocalStorageNameStore } from '@/infrastructure/viewer/local-storage-name-store';
import type { PracticeView } from '@/presentation/admin/practice-ui-state';
import type { DialogProps } from '@/presentation/admin/render-dialog';
import { renderAdminApp, renderAdminConfigError, type AdminRenderContext } from '@/presentation/admin/render-admin-app';
import { renderQrCode } from '@/presentation/admin/render-qr-code';
import { settingsValuesOf } from '@/presentation/admin/settings-form';
import type { DisplayMode } from '@/domain/team/display-mode';
import type { AdminRoute } from '@/presentation/admin/routing';
import { createAdminUiState, type AdminUiState } from '@/presentation/admin/ui-state';
import { renderApp, renderConfigError, type RenderDeps } from '@/presentation/viewer/render-app';
import { createLogger } from '@/shared/logger';
import { buildMatchTable, buildRoster, buildSnapshot, EVENT_ID, name, SAMPLE_ROSTER_NAMES } from '../support/domain-builders';
import { createServiceKit, disposeServiceKits } from '../support/admin-service-kit';
import { hasNoHorizontalOverflow } from '../support/browser-dom';
import { TeamId } from '@/domain/team/team-id';
import type { TeamSummary } from '@/domain/ports/team-reader';
import { buildRecord } from '../support/practice-builders';
import { createPracticeServicesKit, PRACTICE_TEST_TODAY } from '../support/practice-services-kit';
import { samplePracticeView } from '../support/practice-view-fixture';
import { VIEWER_TEST_TEAM } from '../support/viewer-sync-fakes';
import { teamOf } from '../support/in-memory-team-choice-reader';
/** 試験用のチームID。 */
const PROVISIONAL_TEAM = TeamId.create('provisional-team');

/**
 * 全画面の白テーマと「今ここ」の不在を、実ブラウザで確かめる（D-066。DB 接続なし）。
 * CSS（base・viewer・admin）は実際のファイルを読み込む。閲覧（V-HOME・V-ROUND・V-PICK・V-STATE）と
 * 運営（A-LOGIN〜A-EVENTS・ヘッダーの切替とログアウト・交流戦と練習の下部タブバー・練習用モーダル・ダイアログ DLG-1〜9・トースト）を描き、文字（隠した文字を含む）と全要素の属性に「今ここ」が無いこと、
 * 暗い配色が残っていないことを走査する。閲覧の V-ROUND・ラウンドカードは、基準・別のラウンド（固定表示）・端のラウンドも描いて走査する。
 */

const PHRASE = '今ここ';
const query = new ViewerHomeQuery(new NextMatchFinder(), new RoundOverviewBuilder());
const logger = createLogger('test/all-screens-theme', { level: 'ERROR' });
const NOW = new Date(2026, 11, 5, 19, 30, 0);
const FETCHED_AT = new Date(2026, 10, 30, 10, 6, 7);
/** 旧ダークテーマの背景色（computed の形）。#0b0f14・#151b23・#222b36・#3b4a00・#4a3500・#0c2a3a・#c6f432。 */
const OLD_DARK_BACKGROUNDS = ['rgb(11, 15, 20)', 'rgb(21, 27, 35)', 'rgb(34, 43, 54)', 'rgb(59, 74, 0)', 'rgb(74, 53, 0)', 'rgb(12, 42, 58)', 'rgb(198, 244, 50)'];
/** 旧ダークテーマの文字色。#c9d1da・#5cc8ff・#4ade80・#ff7a7a・#ffb020・#e599f7・#c6f432。 */
const OLD_LIGHT_TEXTS = ['rgb(201, 209, 218)', 'rgb(92, 200, 255)', 'rgb(74, 222, 128)', 'rgb(255, 122, 122)', 'rgb(255, 176, 32)', 'rgb(229, 153, 247)', 'rgb(198, 244, 50)'];

afterEach(async () => {
  document.body.replaceChildren();
  document.body.removeAttribute('style');
  window.localStorage.clear();
  window.sessionStorage.clear();
  window.scrollTo(0, 0);
  window.location.hash = '';
  await disposeServiceKits();
});

function mount(width = 360): HTMLElement {
  const root = document.createElement('div');
  root.id = 'app';
  root.className = 'app';
  root.style.width = `${width}px`;
  document.body.append(root);
  return root;
}

/** 画面に表示される文字・隠した文字・全要素の全属性・入力欄の値を集める。 */
function collectTexts(): string[] {
  const texts = [document.body.textContent ?? '', document.body.innerText];
  for (const element of document.body.querySelectorAll('*')) {
    for (const attribute of element.getAttributeNames()) {
      texts.push(element.getAttribute(attribute) ?? '');
    }
    if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
      texts.push(element.value);
    }
  }
  return texts;
}

/** 全要素の computed な色のうち、旧ダークテーマの値が残っているもの。 */
function leftoverDarkColors(): string[] {
  const found: string[] = [];
  for (const element of document.body.querySelectorAll('*')) {
    const style = getComputedStyle(element);
    if (OLD_DARK_BACKGROUNDS.includes(style.backgroundColor)) {
      found.push(`${element.tagName.toLowerCase()}.${element.className} background ${style.backgroundColor}`);
    }
    if (OLD_LIGHT_TEXTS.includes(style.color)) {
      found.push(`${element.tagName.toLowerCase()}.${element.className} color ${style.color}`);
    }
  }
  return found;
}

/** 描画した画面が、白テーマで、「今ここ」を含まないこと。 */
function expectWhiteThemeWithoutPhrase(): void {
  expect(collectTexts().filter((text) => text.includes(PHRASE))).toEqual([]);
  expect(getComputedStyle(document.body).backgroundColor).toBe('rgb(255, 255, 255)');
  expect(getComputedStyle(document.documentElement).colorScheme).toBe('light');
  expect(leftoverDarkColors()).toEqual([]);
}

describe('走査の自己確認（走査が空振りしないこと）', () => {
  it('collectTexts_phraseInTextOrHiddenTextOrAttribute_isFound', () => {
    const root = mount();
    root.innerHTML = `<p>${PHRASE}</p><span class="visually-hidden">${PHRASE}</span><button aria-label="${PHRASE}">a</button><img alt="${PHRASE}"><i title="${PHRASE}"></i>`;
    const found = collectTexts().filter((text) => text.includes(PHRASE));
    expect(found.length).toBeGreaterThanOrEqual(5);
  });

  it('collectTexts_phraseInInputValue_isFound', () => {
    const root = mount();
    const input = document.createElement('input');
    input.value = PHRASE;
    root.append(input);
    expect(collectTexts()).toContain(PHRASE);
  });

  it('leftoverDarkColors_oldDarkBackgroundAndOldTextColor_areFound', () => {
    const root = mount();
    root.innerHTML = '<div style="background-color: #0b0f14">a</div><p style="color: #5cc8ff">b</p>';
    expect(leftoverDarkColors()).toHaveLength(2);
  });

  it('leftoverDarkColors_whiteThemeElements_areNotFound', () => {
    const root = mount();
    root.innerHTML = '<div style="background-color: #f3f5f8; color: #111827">a</div>';
    expect(leftoverDarkColors()).toEqual([]);
  });

  it('expectWhiteThemeWithoutPhrase_emptyPage_isWhiteWithLightColorScheme', () => {
    mount();
    expectWhiteThemeWithoutPhrase();
  });
});

// ---------------------------------------------------------------- 閲覧
const VIEWER_TEAM_SUMMARY: TeamSummary = { id: VIEWER_TEST_TEAM, displayName: '試験チーム', mode: 'match', currentEventId: null, revision: 1, practiceRevision: 1 };
function modelOf(overrides: Partial<SyncModel> = {}): SyncModel {
  return { status: 'Live', snapshot: buildSnapshot({ currentRound: 2 }), team: VIEWER_TEAM_SUMMARY, practice: null, lastFetchedAt: FETCHED_AT, failure: null, consecutiveFailures: 0, connection: 'Connected', ...overrides };
}

const VIEWER_PRACTICE = new PracticeViewerService();

function viewerDeps(overrides: Partial<RenderDeps> & { selected?: string | null } = {}): RenderDeps {
  const selection = new ParticipantSelection(new LocalStorageNameStore(window.localStorage, logger), PROVISIONAL_TEAM);
  if (overrides.selected !== undefined && overrides.selected !== null) {
    selection.select(name(overrides.selected));
  }
  return { query, selection, route: 'home', pickerOpen: false, saveFailed: false, loadingSlow: false, pinned: NO_PINNED_ROUNDS, practice: VIEWER_PRACTICE, ...overrides };
}

describe('閲覧ページの全画面', () => {
  it('viewerHome_selectedAndNotSelected_hasNoPhraseAndIsWhite', () => {
    for (const selected of [null, '山田']) {
      renderApp(mount(), modelOf(), viewerDeps({ selected }));
      expectWhiteThemeWithoutPhrase();
      document.body.replaceChildren();
    }
  });

  it('viewerHome_notStarted_hasNoPhraseAndIsWhite', () => {
    renderApp(mount(), modelOf({ snapshot: buildSnapshot({ currentRound: 0 }) }), viewerDeps({ selected: '山田' }));
    expectWhiteThemeWithoutPhrase();
  });

  it('viewerRound_currentRound_hasNoPhraseAndIsWhite', () => {
    const root = mount();
    renderApp(root, modelOf(), viewerDeps({ route: 'round', selected: '山田' }));
    expect(root.querySelector('[data-current="true"]')).not.toBeNull();
    expectWhiteThemeWithoutPhrase();
  });

  it('viewerRound_notStarted_hasNoPhraseAndIsWhite', () => {
    const root = mount();
    renderApp(root, modelOf({ snapshot: buildSnapshot({ currentRound: 0 }) }), viewerDeps({ route: 'round' }));
    expect(root.querySelector('.round-view')).not.toBeNull();
    expectWhiteThemeWithoutPhrase();
  });

  it('viewerRound_pinnedToAnotherRound_showsBackButtonAndHasNoPhraseAndIsWhite', () => {
    const root = mount();
    renderApp(root, modelOf(), viewerDeps({ route: 'round', pinned: { home: null, round: 1 } }));
    expect(root.querySelector('.round-view[data-round="1"]')).not.toBeNull();
    expect(root.querySelector('.round-view[data-current="true"]')).toBeNull();
    expect(root.querySelector('#round-nav-back')).not.toBeNull();
    expectWhiteThemeWithoutPhrase();
  });

  it('viewerRound_lastRound_disablesNextButtonAndHasNoPhraseAndIsWhite', () => {
    const root = mount();
    renderApp(root, modelOf({ snapshot: buildSnapshot({ currentRound: 3 }) }), viewerDeps({ route: 'round' }));
    expect(root.querySelector('#round-nav-next')?.getAttribute('aria-disabled')).toBe('true');
    expectWhiteThemeWithoutPhrase();
  });

  it('viewerHomeRoundCard_baseRound_hasNoPhraseAndIsWhite', () => {
    const root = mount();
    renderApp(root, modelOf({ snapshot: buildSnapshot({ currentRound: 1 }) }), viewerDeps({ selected: '山田' }));
    expect(root.querySelector('.round-card')).not.toBeNull();
    expect(root.querySelector('.round-card .round-nav')).not.toBeNull();
    expect(root.querySelector('#round-nav-back')).toBeNull();
    expectWhiteThemeWithoutPhrase();
  });

  it('viewerHomeRoundCard_pinnedToAnotherRound_showsBackButtonAndHasNoPhraseAndIsWhite', () => {
    const root = mount();
    renderApp(root, modelOf({ snapshot: buildSnapshot({ currentRound: 1 }) }), viewerDeps({ selected: '山田', pinned: { home: 3, round: null } }));
    expect(root.querySelector('.round-card[data-round="3"]')).not.toBeNull();
    expect(root.querySelector('.round-card #round-nav-back')?.textContent).toBe('現在のラウンドに戻る');
    expectWhiteThemeWithoutPhrase();
  });

  it('viewerHomeRoundCard_restRound_showsRestBadgeWithNavigationAndHasNoPhraseAndIsWhite', () => {
    const root = mount();
    renderApp(root, modelOf({ snapshot: buildSnapshot({ currentRound: 2 }) }), viewerDeps({ selected: '中村' }));
    expect(root.querySelector('.round-card')?.textContent).toContain('休憩');
    expect(root.querySelector('#round-nav-back')).toBeNull();
    expect(root.querySelector('.round-card .round-nav')).not.toBeNull();
    expectWhiteThemeWithoutPhrase();
  });

  it.each([320, 360])('viewerHomeRoundCardNavigation_at%dpx_fitsInOneRowWithTapTargetsAndNoHorizontalScroll', (width) => {
    const root = mount(width);
    renderApp(root, modelOf({ snapshot: buildSnapshot({ currentRound: 2 }) }), viewerDeps({ selected: '山田', pinned: { home: 3, round: null } }));
    const nav = root.querySelector<HTMLElement>('.round-card .round-nav');
    const prev = root.querySelector<HTMLElement>('#round-nav-prev');
    const next = root.querySelector<HTMLElement>('#round-nav-next');
    const back = root.querySelector<HTMLElement>('#round-nav-back');
    expect(nav).not.toBeNull();
    for (const button of [prev, next, back]) {
      expect(button).not.toBeNull();
      expect(button!.getBoundingClientRect().height).toBeGreaterThanOrEqual(48);
    }
    expect(Math.abs(prev!.getBoundingClientRect().top - next!.getBoundingClientRect().top)).toBeLessThanOrEqual(1);
    expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(document.documentElement.clientWidth);
    // カード内の切替部品の上余白は 8px（viewer.css の `.round-card .round-nav-block`）。
    expect(getComputedStyle(root.querySelector('.round-card .round-nav-block')!).marginTop).toBe('8px');
    expectWhiteThemeWithoutPhrase();
  });

  it('viewerHomeRoundCard_absentRound_showsAbsentBadgeAndHasNoPhraseAndIsWhite', () => {
    const root = mount();
    const snapshot = buildSnapshot({ currentRound: 2, roster: buildRoster(SAMPLE_ROSTER_NAMES, [['中村', 2]]) });
    renderApp(root, modelOf({ snapshot }), viewerDeps({ selected: '中村' }));
    expect(root.querySelector('.round-card')?.textContent).toContain('欠席');
    expectWhiteThemeWithoutPhrase();
  });

  it.each(['home', 'round'] as const)('viewerViewSwitch_on%sRoute_hasNoPhraseAndIsWhiteAndMarksCurrent', (route) => {
    const root = mount();
    renderApp(root, modelOf(), viewerDeps({ route, selected: '山田' }));
    const nav = root.querySelector('nav.view-switch');
    expect(nav).not.toBeNull();
    expect(nav?.querySelectorAll('[aria-current="page"]')).toHaveLength(1);
    expectWhiteThemeWithoutPhrase();
  });

  it.each([320, 360])('viewerViewSwitchAndNameButton_at%dpx_fitInOneRowAndWrapLongNamesWithoutHorizontalScroll', (width) => {
    const longName = '山田花子山田花子山田花子山田花子山田花子';
    const otherLongName = '佐藤太郎佐藤太郎佐藤太郎佐藤太郎佐藤太郎';
    const specs = [[1, 'A', [longName, 'OPEN'], [otherLongName, '高橋']]] as const;
    const roster = buildRoster([longName, '高橋', otherLongName]);
    const snapshot = buildSnapshot({ currentRound: 1, specs, roster });
    for (const route of ['home', 'round'] as const) {
      const root = mount(width);
      renderApp(root, modelOf({ snapshot }), viewerDeps({ route, selected: longName }));
      const items = [...root.querySelectorAll('nav.view-switch a')];
      expect(items).toHaveLength(2);
      expect(items[0]?.getBoundingClientRect().top).toBeCloseTo(items[1]?.getBoundingClientRect().top ?? -1, 0);
      for (const item of items) {
        expect(item.getBoundingClientRect().height).toBeGreaterThanOrEqual(48);
      }
      expect(hasNoHorizontalOverflow(root)).toBe(true);
      if (route === 'home') {
        expect(root.querySelector('#open-picker')?.textContent).toBe(`${longName} さんの試合を表示中`);
        expect(root.querySelectorAll('.match-line')).toHaveLength(3);
      }
      root.remove();
    }
  });

  it('viewerPicker_sheetOpen_hasNoPhraseAndIsWhite', () => {
    const root = mount();
    renderApp(root, modelOf(), viewerDeps({ pickerOpen: true }));
    expect(root.querySelector('dialog[open]')).not.toBeNull();
    expectWhiteThemeWithoutPhrase();
  });

  it.each<FailureReason>(['NoCurrentEvent', 'FetchFailed', 'ServiceSuspected'])('viewerState_failure_%s_hasNoPhraseAndIsWhite', (failure) => {
    renderApp(mount(), modelOf({ status: 'Failed', snapshot: null, failure }), viewerDeps());
    expectWhiteThemeWithoutPhrase();
  });

  it.each([false, true])('viewerLoading_slow_%s_hasNoPhraseAndIsWhite', (loadingSlow) => {
    renderApp(mount(), modelOf({ status: 'Loading', snapshot: null, lastFetchedAt: null }), viewerDeps({ loadingSlow }));
    expectWhiteThemeWithoutPhrase();
  });

  it('viewerStale_banner_hasNoPhraseAndIsWhite', () => {
    renderApp(mount(), modelOf({ status: 'Stale' }), viewerDeps({ selected: '山田' }));
    expectWhiteThemeWithoutPhrase();
  });

  it.each(['config', 'unexpected'] as const)('viewerConfigError_%s_hasNoPhraseAndIsWhite', (kind) => {
    renderConfigError(mount(), kind);
    expectWhiteThemeWithoutPhrase();
  });
});

// ---------------------------------------------------------------- 運営
const LOGGED_IN: AdminSessionModel = { state: 'LoggedIn', lockedUntil: null, notice: null };
const LOGGED_OUT: AdminSessionModel = { state: 'LoggedOut', lockedUntil: null, notice: null };
const OTHER_ID = EventId.of('22222222-2222-4222-8222-222222222222');

function summary(id: EventId, eventName: string, isCurrent: boolean): EventSummary {
  return { id, name: EventName.of(eventName), updatedAt: new Date(2026, 10, 30, 19, 12), matchTableUpdatedAt: null, roundCount: 3, isCurrent };
}

function workspaceOf(overrides: Partial<WorkspaceModel> = {}): WorkspaceModel {
  return {
    status: 'Ready',
    targetEventId: EVENT_ID,
    snapshot: buildSnapshot({ currentRound: 2 }),
    summaries: [summary(EVENT_ID, '2026秋 交流戦', true), summary(OTHER_ID, '2025春 交流戦', false)],
    currentEventId: EVENT_ID,
    lastFetchedAt: NOW,
    connection: 'Connected',
    error: null,
    ...overrides,
  };
}

function settingsUi(): AdminUiState {
  const ui = createAdminUiState();
  const { event } = buildSnapshot({ currentRound: 2 });
  ui.settings = { eventId: event.id.value, baseRevision: event.revision, values: settingsValuesOf(event), issues: {}, statusText: '' };
  return ui;
}

function importPreview(): ImportPreview {
  return {
    fileName: '試合表.csv',
    report: MatchTableImportReport.of({ errors: [], warnings: [], summary: { rowCount: 6, roundCount: 3, usedCourtCount: 2, rosterCount: 8 }, matchTable: buildMatchTable() }),
    mode: 'Overwrite',
    existing: { roundCount: 3, updatedAt: new Date(2026, 10, 30, 19, 5) },
    canCommit: true,
  };
}

function adminContext(overrides: Partial<AdminRenderContext> = {}): AdminRenderContext {
  const kit = createServiceKit('test/all-screens-theme', true);
  const eventAdmin = new EventAdminService(kit.repository, kit.gateway, kit.executor, kit.logger);
  return {
    session: LOGGED_IN,
    workspace: workspaceOf(),
    route: 'progress',
    mode: 'match',
    now: NOW,
    pending: null,
    ui: createAdminUiState(),
    practice: createPracticeServicesKit(kit.logger).practice.workspace.model(),
    publicUrl: 'https://example.github.io/pickle_league_manager/',
    previewSchedule: (draft, roundCount) => eventAdmin.previewSchedule(draft, roundCount),
    drawQr: renderQrCode,
    ...overrides,
  };
}

function drawAdmin(overrides: Partial<AdminRenderContext> = {}): HTMLElement {
  const root = mount();
  renderAdminApp(root, adminContext(overrides));
  return root;
}

const ROUTES: readonly AdminRoute[] = ['progress', 'edit', 'import', 'settings', 'share', 'events', 'practice'];

describe('運営ページの全画面', () => {
  it('adminLogin_loggedOut_hasNoPhraseAndIsWhite', () => {
    drawAdmin({ session: LOGGED_OUT });
    expectWhiteThemeWithoutPhrase();
  });

  it.each(['Idle', 'Loaded', 'Failed'] as const)('adminLogin_teamChoices_%s_hasNoPhraseAndIsWhite', (status) => {
    const choices = status === 'Loaded' ? [teamOf('bay-team', 'ベイチーム')] : [];
    const root = drawAdmin({ session: LOGGED_OUT, teamChoices: { status, choices } });
    expect(root.querySelector('#team-select')).not.toBeNull();
    expectWhiteThemeWithoutPhrase();
  });

  it.each(ROUTES)('adminRoute_%s_hasNoPhraseAndIsWhite', (route) => {
    const root = drawAdmin({ route, mode: route === 'practice' ? 'practice' : 'match', ui: route === 'settings' ? settingsUi() : createAdminUiState() });
    expect(root.querySelector('.admin-header .mode-toggle-option[aria-pressed="true"]')).not.toBeNull();
    if (route !== 'events') {
      expect(root.querySelector('.tabbar')).not.toBeNull();
    }
    expectWhiteThemeWithoutPhrase();
  });

  it.each<[string, DisplayMode, number]>([
    ['練習', 'practice', 1],
    ['交流戦', 'match', 1],
    ['未選択', 'unselected', 0],
  ])('adminModeToggle_mode_%s_showsBothOptionsAndHasNoPhraseAndIsWhite', (_label, mode, selectedCount) => {
    const root = drawAdmin({ mode });
    expect(root.querySelectorAll('.admin-header .mode-toggle .mode-toggle-option')).toHaveLength(2);
    expect(root.querySelectorAll('.admin-header .mode-toggle .mode-toggle-option[aria-pressed="true"]')).toHaveLength(selectedCount);
    expect(root.querySelector('.top-tabs')).toBeNull();
    expectWhiteThemeWithoutPhrase();
  });

  it('adminHeader_teamNameToggleAndLogoutIcon_hasNoPhraseAndIsWhite_AC043_AC047_AC062', () => {
    const root = drawAdmin({ teamName: '試験チーム' });
    const header = root.querySelector('.admin-header');
    expect(Array.from(header?.children ?? []).map((child) => child.className.split(' ')[0])).toEqual(['paddle-icon', 'team-name', 'mode-toggle', 'icon-btn']);
    const logout = header?.querySelector('.header-logout');
    expect(logout?.getAttribute('aria-label')).toBe('ログアウト');
    expect(logout?.textContent).toBe('');
    expect(getComputedStyle(header as Element).backgroundColor).toBe('rgb(255, 255, 255)');
    expectWhiteThemeWithoutPhrase();
  });

  it('adminHeader_longTeamName_isEllipsizedAndIsWhite_AC044', () => {
    const root = drawAdmin({ teamName: 'とても長いチーム名'.repeat(8) });
    const name = root.querySelector<HTMLElement>('.admin-header .team-name');
    expect(getComputedStyle(name as Element).textOverflow).toBe('ellipsis');
    expect(name?.getAttribute('title')).toBe('とても長いチーム名'.repeat(8));
    expectWhiteThemeWithoutPhrase();
  });

  it('adminMatchTabbar_fiveItemsWithSelectedOne_hasNoPhraseAndIsWhite', () => {
    const root = drawAdmin({ route: 'share' });
    expect(root.querySelectorAll('.tabbar a')).toHaveLength(5);
    expect(root.querySelectorAll('.tabbar a.on')).toHaveLength(1);
    expectWhiteThemeWithoutPhrase();
  });

  it('adminImport_previewAndDone_hasNoPhraseAndIsWhite', () => {
    const ui = createAdminUiState();
    ui.importPreview = importPreview();
    ui.importState = 'idle';
    drawAdmin({ route: 'import', ui });
    expectWhiteThemeWithoutPhrase();
    document.body.replaceChildren();
    const done = createAdminUiState();
    done.importState = 'done';
    done.importResult = { rounds: 3, rosterCount: 8 };
    drawAdmin({ route: 'import', ui: done });
    expectWhiteThemeWithoutPhrase();
  });

  it('adminProgress_notStarted_hasNoPhraseAndIsWhite', () => {
    drawAdmin({ workspace: workspaceOf({ snapshot: buildSnapshot({ currentRound: 0 }) }) });
    expectWhiteThemeWithoutPhrase();
  });

  it.each([
    ['読み込み中', { snapshot: null, status: 'Loading' }],
    ['イベントなし', { snapshot: null, status: 'Error', error: 'NoEvent' }],
    ['取得失敗', { snapshot: null, status: 'Error', error: 'Communication' }],
    ['通信エラーで古い内容を表示', { status: 'Error', error: 'Communication' }],
  ] as const)('adminWorkspace_%s_hasNoPhraseAndIsWhite', (_label, overrides) => {
    drawAdmin({ workspace: workspaceOf(overrides) });
    expectWhiteThemeWithoutPhrase();
  });

  it.each(['ok', 'error', 'info'] as const)('adminNotice_%s_hasNoPhraseAndIsWhite', (kind) => {
    const ui = createAdminUiState();
    ui.notice = { text: '通知の文言', kind };
    drawAdmin({ ui });
    expectWhiteThemeWithoutPhrase();
  });

  it('adminToast_pendingUndo_hasNoPhraseAndIsWhite', () => {
    const root = drawAdmin({ pending: { label: 'ラウンド切替', remainingMs: 4200 } });
    expect(root.querySelector('.toast')).not.toBeNull();
    expectWhiteThemeWithoutPhrase();
  });

  it.each<[string, DialogProps]>([
    ['DLG-1', { kind: 'DLG-1', existing: { roundCount: 3, updatedAt: new Date(2026, 10, 30, 19, 5) }, incomingRoundCount: 4, busy: false }],
    ['DLG-2', { kind: 'DLG-2', target: 3, busy: false }],
    ['DLG-2（未開始へ）', { kind: 'DLG-2', target: 0, busy: false }],
    ['DLG-3', { kind: 'DLG-3', eventName: '2026秋 交流戦', busy: false }],
    ['DLG-4', { kind: 'DLG-4', slotLabel: 'R2 コートA ペア1', currentName: '山田', busy: false }],
    ['DLG-5', { kind: 'DLG-5', currentName: '山田', draft: '山田', rosterNames: ['田中', '佐藤'], warning: 'R2 以降の欠席者です', error: null, busy: false }],
    ['DLG-6', { kind: 'DLG-6', slotLabel: 'R2 コートA ペア1', candidates: ['小林', '渡辺'], selected: '小林', busy: false }],
    ['DLG-6（候補なし）', { kind: 'DLG-6', slotLabel: 'R2 コートA ペア1', candidates: [], selected: null, busy: false }],
    ['DLG-7', { kind: 'DLG-7', draft: '', error: '入力してください', busy: false }],
    ['DLG-8', { kind: 'DLG-8' }],
    ['DLG-9', { kind: 'DLG-9', slotLabel: 'R2 コートA ペア1', originalName: '山田', newName: '佐々木', originRound: 2, fromRoundCount: 2, allCount: 3, busy: false }],
  ])('adminDialog_%s_hasNoPhraseAndIsWhite', (_label, dialog) => {
    const ui = createAdminUiState();
    ui.dialog = dialog;
    const root = drawAdmin({ ui });
    expect(root.querySelector('dialog[open]')).not.toBeNull();
    expectWhiteThemeWithoutPhrase();
  });

  it.each(['config', 'unexpected'] as const)('adminConfigError_%s_hasNoPhraseAndIsWhite', (kind) => {
    renderAdminConfigError(mount(), kind);
    expectWhiteThemeWithoutPhrase();
  });
});

describe('HTML の color-scheme', () => {
  it.each([
    ['index.html', indexHtml],
    ['admin/index.html', adminHtml],
  ])('colorSchemeMeta_%s_isLight', (_file, html) => {
    expect(html).toContain('<meta name="color-scheme" content="light" />');
    expect(html).not.toContain('content="dark"');
  });
});

// ---------------------------------------------------------------- 練習（閲覧）
describe('練習モードの全画面（閲覧）', () => {
  const practiceModel = (view = samplePracticeView()): SyncModel => modelOf({ snapshot: null, team: { ...VIEWER_TEAM_SUMMARY, mode: 'practice' }, practice: view });
  it.each<[string, SyncModel, 'today' | 'total', string | null]>([
    ['今日の試合', practiceModel(), 'today', null],
    ['今日の試合（自分の試合）', practiceModel(), 'today', '太郎'],
    ['今日の試合（不参加の人を選択）', practiceModel(), 'today', '花子'],
    ['今日の試合（まだ始まっていない）', practiceModel(samplePracticeView({ currentRound: null, todayRounds: [] })), 'today', null],
    ['#/total を指定しても今日の試合', practiceModel(), 'total', null],
    ['#/total を指定しても今日の試合（成績0件）', practiceModel(samplePracticeView({ standings: [] })), 'total', null],
  ])('viewerPractice_%s_hasNoPhraseAndIsWhite', (_label, model, route, selected) => {
    const root = mount();
    renderApp(root, model, viewerDeps({ route, selected }));
    expect(root.querySelector('a[href="#/total"]')).toBeNull();
    expect(root.querySelector('[data-action="practice-show-total"]')).toBeNull();
    expect(root.textContent).not.toContain('通算成績');
    expectWhiteThemeWithoutPhrase();
  });
  it('viewerPractice_pickerOpen_hasNoPhraseAndIsWhite', () => {
    renderApp(mount(), practiceModel(), viewerDeps({ route: 'today', pickerOpen: true }));
    expectWhiteThemeWithoutPhrase();
  });
  it('viewerUnpublishedAndTeamError_hasNoPhraseAndIsWhite', () => {
    renderApp(mount(), modelOf({ snapshot: null, team: { ...VIEWER_TEAM_SUMMARY, mode: 'unselected' } }), viewerDeps());
    expectWhiteThemeWithoutPhrase();
    document.body.replaceChildren();
    renderApp(mount(), modelOf({ status: 'Failed', snapshot: null, team: null, failure: 'TeamNotFound' }), viewerDeps());
    expectWhiteThemeWithoutPhrase();
  });
});
// ---------------------------------------------------------------- 練習（運営）
/** 下部タブバーの3画面。成績（standings）は下部タブから開けないが、画面の状態を直接設定すれば描ける（残したコード）。 */
const TAB_VIEWS: readonly PracticeView[] = ['play', 'roster', 'settings', 'share'];
const PRACTICE_VIEWS: readonly PracticeView[] = [...TAB_VIEWS, 'standings'];

/** 練習の作業場。結果ありのときは、点数まで入った記録（8人・2ラウンド）をサーバーの状態として読み込んでおく。 */
async function practiceModel(withResults: boolean): Promise<PracticeRecordWorkspaceModel> {
  const kit = createPracticeServicesKit(createLogger('test/all-screens-theme-practice', { level: 'ERROR' }));
  if (withResults) {
    kit.server.state = { record: buildRecord({ members: 8, rounds: 2, scored: true, today: PlayDate.of(PRACTICE_TEST_TODAY) }), standings: [] };
  }
  await kit.practice.workspace.start();
  return kit.practice.workspace.model();
}

describe('練習の画面の全画面（運営）', () => {
  it.each(PRACTICE_VIEWS)('adminPractice_%s_withResults_hasNoPhraseAndIsWhite', async (view) => {
    const ui = createAdminUiState();
    ui.practice.view = view;
    const root = drawAdmin({ route: 'practice', mode: 'practice', session: LOGGED_IN, practice: await practiceModel(true), ui });
    expect(root.querySelector('.practice')).not.toBeNull();
    expect(root.querySelector('#practice-save-status')).toBeNull();
    expect(root.querySelector('.admin-header .mode-toggle-option[aria-pressed="true"]')).not.toBeNull();
    expect(root.querySelectorAll('.tabbar button')).toHaveLength(TAB_VIEWS.length);
    if (view === 'standings') {
      expect(root.querySelector('.tabbar button.on')).toBeNull();
    } else {
      expect(root.querySelector(`.tabbar button.on[data-view="${view}"]`)).not.toBeNull();
    }
    expect(root.querySelector('dialog#practice-modal')).toBeNull();
    expectWhiteThemeWithoutPhrase();
  });

  it.each(PRACTICE_VIEWS)('adminPractice_%s_noMatchesYet_hasNoPhraseAndIsWhite', async (view) => {
    const ui = createAdminUiState();
    ui.practice.view = view;
    drawAdmin({ route: 'practice', mode: 'practice', session: LOGGED_IN, practice: await practiceModel(false), ui });
    expectWhiteThemeWithoutPhrase();
  });

  it('adminPractice_beforeLoading_showsSkeletonAndIsWhite', () => {
    const kit = createPracticeServicesKit(createLogger('test/all-screens-theme-practice', { level: 'ERROR' }));
    const root = drawAdmin({ route: 'practice', mode: 'practice', session: LOGGED_IN, practice: kit.practice.workspace.model() });
    expect(root.querySelector('.practice-skeleton')).not.toBeNull();
    expectWhiteThemeWithoutPhrase();
  });

  it.each<[string, SyncState, PracticeRecordWorkspaceModel['loadStatus'], string | null]>([
    ['Saved（バーは出さない）', { kind: 'Saved' }, 'Ready', null],
    ['Sending（バーは出さない）', { kind: 'Sending' }, 'Ready', null],
    ['Pending', { kind: 'Pending', count: 3 }, 'Ready', 'status'],
    ['AwaitingLogin', { kind: 'AwaitingLogin', count: 2 }, 'Ready', 'status'],
    ['Rejected', { kind: 'Rejected', rejected: [{ changeId: 'c1', rpc: 'practice_set_result', reason: 'Validation' }] }, 'Ready', 'alert'],
    ['LoadFailed', { kind: 'Saved' }, 'Failed', 'alert'],
  ])('adminPracticeSaveStatus_%s_hasNoPhraseAndIsWhite', async (_label, syncState, loadStatus, role) => {
    const base = await practiceModel(true);
    const root = drawAdmin({ route: 'practice', mode: 'practice', session: LOGGED_IN, practice: { ...base, syncState, loadStatus } });
    const bar = root.querySelector('#practice-save-status');
    if (loadStatus === 'Ready') {
      expect(bar?.getAttribute('role') ?? null).toBe(role);
    }
    expectWhiteThemeWithoutPhrase();
  });

  it('adminPracticeSettingsModal_open_hasNoPhraseAndIsWhite_AC016', async () => {
    const ui = createAdminUiState();
    ui.practice.view = 'roster';
    const practice = await practiceModel(true);
    ui.practice.settingsMemberId = practice.record.roster.members[0]?.id.value ?? null;
    const root = drawAdmin({ route: 'practice', mode: 'practice', session: LOGGED_IN, practice, ui });
    const modal = root.querySelector<HTMLDialogElement>('dialog#practice-modal');
    expect(modal?.open).toBe(true);
    expect(modal?.getAttribute('data-modal-kind')).toBe('settings');
    expect(getComputedStyle(modal as Element).backgroundColor).toBe('rgb(255, 255, 255)');
    expect(root.querySelector('.practice-member-setting')?.closest('dialog')).toBe(modal);
    expect(root.querySelector('.icon-btn[aria-haspopup="dialog"]')).not.toBeNull();
    expect(root.querySelector('.icon-btn[aria-expanded]')).toBeNull();
    expect(root.querySelector('.toggle')).not.toBeNull();
    expectWhiteThemeWithoutPhrase();
  });

  it('adminPracticeEditModal_open_hasNoPhraseAndIsWhite_AC016', async () => {
    const ui = createAdminUiState();
    ui.practice.view = 'roster';
    const practice = await practiceModel(true);
    const member = practice.record.roster.members[0];
    ui.practice.editingMemberId = member?.id.value ?? null;
    ui.practice.editNameInput = member?.name.value ?? '';
    const root = drawAdmin({ route: 'practice', mode: 'practice', session: LOGGED_IN, practice, ui });
    const modal = root.querySelector<HTMLDialogElement>('dialog#practice-modal');
    expect(modal?.open).toBe(true);
    expect(modal?.getAttribute('data-modal-kind')).toBe('edit');
    expect(getComputedStyle(modal as Element).backgroundColor).toBe('rgb(255, 255, 255)');
    expect(modal?.querySelector('#practice-edit-name')).not.toBeNull();
    expectWhiteThemeWithoutPhrase();
  });

  it('adminPracticePlay_nameButtons_selectedAndUnselected_hasNoPhraseAndIsWhite_AC033', async () => {
    const ui = createAdminUiState();
    ui.practice.view = 'play';
    const practice = await practiceModel(true);
    const rounds = practice.record.rounds;
    ui.practice.swapFirst = rounds[rounds.length - 1]?.matches[0]?.pairA[0]?.value ?? null;
    const root = drawAdmin({ route: 'practice', mode: 'practice', session: LOGGED_IN, practice, ui });
    expect(root.querySelectorAll('.name-button[aria-pressed="true"]')).toHaveLength(1);
    expect(root.querySelectorAll('.name-button[aria-pressed="false"]').length).toBeGreaterThan(0);
    expect(root.querySelector('.drum-roll')).toBeNull();
    expectWhiteThemeWithoutPhrase();
  });

  it('adminPractice_loggedOut_showsLoginAndIsWhite', async () => {
    drawAdmin({ route: 'practice', mode: 'practice', session: LOGGED_OUT, practice: await practiceModel(false) });
    expectWhiteThemeWithoutPhrase();
  });
});
