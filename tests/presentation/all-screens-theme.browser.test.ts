import { afterEach, describe, expect, it } from 'vitest';
import '@/presentation/styles/base.css';
import '@/presentation/styles/viewer.css';
import '@/presentation/styles/admin.css';
import adminHtml from '../../admin/index.html?raw';
import indexHtml from '../../index.html?raw';
import type { AdminSessionModel } from '@/application/admin/admin-session-model';
import type { WorkspaceModel } from '@/application/admin/admin-workspace-model';
import { EventAdminService } from '@/application/admin/event-admin-service';
import type { ImportPreview } from '@/application/admin/match-table-import-service';
import { ParticipantSelection } from '@/application/viewer/participant-selection';
import { NO_PINNED_ROUNDS } from '@/application/viewer/round-navigation';
import { ViewerHomeQuery } from '@/application/viewer/viewer-home-query';
import type { PracticeViewerModel } from '@/application/viewer/practice/practice-viewer-model';
import type { FailureReason, SyncModel } from '@/application/viewer/viewer-sync-service';
import type { EventSummary } from '@/domain/event/event-summary';
import { MatchTableImportReport } from '@/domain/match-table-import/match-table-import-report';
import { EventId } from '@/domain/names/event-id';
import { EventName } from '@/domain/names/event-name';
import { NextMatchFinder } from '@/domain/query/next-match-finder';
import { PracticeStandings } from '@/domain/practice/practice-standings';
import { RoundOverviewBuilder } from '@/domain/query/round-overview-builder';
import { LocalStorageNameStore } from '@/infrastructure/viewer/local-storage-name-store';
import type { PracticeDialogProps, PracticeView } from '@/presentation/admin/practice-ui-state';
import type { DialogProps } from '@/presentation/admin/render-dialog';
import { renderAdminApp, renderAdminConfigError, type AdminRenderContext } from '@/presentation/admin/render-admin-app';
import { renderQrCode } from '@/presentation/admin/render-qr-code';
import { settingsValuesOf } from '@/presentation/admin/settings-form';
import type { AdminRoute } from '@/presentation/admin/routing';
import { createAdminUiState, type AdminUiState } from '@/presentation/admin/ui-state';
import { renderApp, renderConfigError, type RenderDeps } from '@/presentation/viewer/render-app';
import { createLogger } from '@/shared/logger';
import { buildMatchTable, buildRoster, buildSnapshot, EVENT_ID, name, SAMPLE_ROSTER_NAMES } from '../support/domain-builders';
import { createServiceKit, disposeServiceKits } from '../support/admin-service-kit';
import { buildSession } from '../support/practice-builders';
import { createPracticeServicesKit } from '../support/practice-services-kit';
import { TeamId } from '@/domain/team/team-id';
/** �b��̃`�[���B�`�[������iTeamResolver�j�ւ̔z���iT-124�j�Œu��������B */
const PROVISIONAL_TEAM = TeamId.create('provisional-team');

/**
 * 全画面の白テーマと「今ここ」の不在を、実ブラウザで確かめる（D-066。DB 接続なし）。
 * CSS（base・viewer・admin）は実際のファイルを読み込む。閲覧（V-HOME・V-ROUND・V-PICK・V-STATE）と
 * 運営（A-LOGIN〜A-EVENTS・ダイアログ DLG-1〜9・トースト）を描き、文字（隠した文字を含む）と全要素の属性に「今ここ」が無いこと、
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

function mount(): HTMLElement {
  const root = document.createElement('div');
  root.id = 'app';
  root.className = 'app';
  root.style.width = '360px';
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
function modelOf(overrides: Partial<SyncModel> = {}): SyncModel {
  return { status: 'Live', snapshot: buildSnapshot({ currentRound: 2 }), team: null, practice: null, lastFetchedAt: FETCHED_AT, failure: null, consecutiveFailures: 0, connection: 'Connected', ...overrides };
}

const IDLE_PRACTICE: PracticeViewerModel = { status: 'Idle', sessions: [], standings: [], loadedAt: null, failure: null, detail: { kind: 'None' } };

function viewerDeps(overrides: Partial<RenderDeps> & { selected?: string | null } = {}): RenderDeps {
  const selection = new ParticipantSelection(new LocalStorageNameStore(window.localStorage, logger), PROVISIONAL_TEAM);
  if (overrides.selected !== undefined && overrides.selected !== null) {
    selection.select(name(overrides.selected));
  }
  return { query, selection, route: 'home', pickerOpen: false, saveFailed: false, loadingSlow: false, pinned: NO_PINNED_ROUNDS, practice: IDLE_PRACTICE, practiceView: 'list', ...overrides };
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
    expect(root.querySelector('#round-nav-back')).toBeNull();
    expectWhiteThemeWithoutPhrase();
  });

  it('viewerHomeRoundCard_restRound_showsRestBadgeAndBackButtonAndHasNoPhraseAndIsWhite', () => {
    const root = mount();
    renderApp(root, modelOf({ snapshot: buildSnapshot({ currentRound: 1 }) }), viewerDeps({ selected: '中村', pinned: { home: 2, round: null } }));
    expect(root.querySelector('.round-card')?.textContent).toContain('休憩');
    expect(root.querySelector('#round-nav-back')).not.toBeNull();
    expectWhiteThemeWithoutPhrase();
  });

  it('viewerHomeRoundCard_absentRound_showsAbsentBadgeAndHasNoPhraseAndIsWhite', () => {
    const root = mount();
    const snapshot = buildSnapshot({ currentRound: 1, roster: buildRoster(SAMPLE_ROSTER_NAMES, [['中村', 2]]) });
    renderApp(root, modelOf({ snapshot }), viewerDeps({ selected: '中村', pinned: { home: 2, round: null } }));
    expect(root.querySelector('.round-card')?.textContent).toContain('欠席');
    expectWhiteThemeWithoutPhrase();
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

  it.each(ROUTES)('adminRoute_%s_hasNoPhraseAndIsWhite', (route) => {
    drawAdmin({ route, ui: route === 'settings' ? settingsUi() : createAdminUiState() });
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
const PRACTICE_ID_2 = '22222222-2222-4222-8222-222222222222';

/** 点数まで入った練習会 2 件（日付違い）と、その通算成績を持つ、読み込み済みの練習タブの状態。 */
function loadedPractice(overrides: Partial<PracticeViewerModel> = {}): PracticeViewerModel {
  const first = buildSession({ members: 8, rounds: 2, scored: true, name: '水曜の練習', date: '2026-12-02' });
  const second = buildSession({ members: 6, rounds: 1, scored: true, id: PRACTICE_ID_2, name: '土曜の練習', date: '2026-12-05' });
  return {
    status: 'Loaded',
    sessions: [second.summarize(new Date(2026, 11, 5, 21, 0)), first.summarize(new Date(2026, 11, 2, 21, 0))],
    standings: PracticeStandings.of([...first.scoredRecords(), ...second.scoredRecords()]).rows,
    loadedAt: FETCHED_AT,
    failure: null,
    detail: { kind: 'None' },
    ...overrides,
  };
}

describe('練習タブの全画面（閲覧）', () => {
  it.each<[string, PracticeViewerModel, 'list' | 'total']>([
    ['初回（未読み込み）', IDLE_PRACTICE, 'list'],
    ['読み込み中', { ...IDLE_PRACTICE, status: 'Loading' }, 'list'],
    ['0件', { ...loadedPractice(), sessions: [], standings: [] }, 'list'],
    ['0件の通算', { ...loadedPractice(), sessions: [], standings: [] }, 'total'],
    ['一覧', loadedPractice(), 'list'],
    ['通算成績', loadedPractice(), 'total'],
    ['読み込み失敗（通信）', { ...IDLE_PRACTICE, status: 'Failed', failure: 'Communication' }, 'list'],
    ['読み込み失敗（想定外）', { ...IDLE_PRACTICE, status: 'Failed', failure: 'Unexpected' }, 'list'],
    ['日別（読み込み中）', loadedPractice({ detail: { kind: 'Loading', id: PRACTICE_ID_2 } }), 'list'],
    ['日別（見つからない）', loadedPractice({ detail: { kind: 'Failed', id: PRACTICE_ID_2, reason: 'NotFound' } }), 'list'],
    ['日別（通信失敗）', loadedPractice({ detail: { kind: 'Failed', id: PRACTICE_ID_2, reason: 'Communication' } }), 'list'],
  ])('viewerPractice_%s_hasNoPhraseAndIsWhite', (_label, practice, practiceView) => {
    const root = mount();
    renderApp(root, modelOf(), viewerDeps({ route: 'practice', practice, practiceView }));
    expect(root.querySelector('a[href="#/practice"]')).not.toBeNull();
    expectWhiteThemeWithoutPhrase();
  });

  it('viewerPractice_dayDetailWithResults_showsTheDayAndHasNoPhraseAndIsWhite', () => {
    const session = buildSession({ members: 8, rounds: 2, scored: true, name: '水曜の練習', date: '2026-12-02' });
    const detail = { kind: 'Loaded', session, standings: PracticeStandings.of(session.scoredRecords()).rows } as const;
    const root = mount();
    renderApp(root, modelOf(), viewerDeps({ route: 'practice', practice: loadedPractice({ detail }) }));
    expect(root.textContent).toContain('水曜の練習');
    expectWhiteThemeWithoutPhrase();
  });

  it.each<FailureReason>(['NoCurrentEvent', 'FetchFailed', 'ServiceSuspected'])('viewerPractice_whenEventSyncFailed_%s_stillOpensAndHasNoPhraseAndIsWhite', (failure) => {
    const root = mount();
    renderApp(root, modelOf({ status: 'Failed', snapshot: null, failure }), viewerDeps({ route: 'practice', practice: loadedPractice() }));
    expect(root.textContent).toContain('土曜の練習');
    expectWhiteThemeWithoutPhrase();
  });
});

// ---------------------------------------------------------------- 練習（運営）
const PRACTICE_VIEWS: readonly PracticeView[] = ['play', 'roster', 'settings', 'standings', 'sessions'];

/** 練習の作業場（端末の保存先は実クラスの試験用）。結果ありのときは、点数まで入った練習会を開いておく。 */
function practiceModel(withResults: boolean): AdminRenderContext['practice'] {
  const kit = createPracticeServicesKit(createLogger('test/all-screens-theme-practice', { level: 'ERROR' }));
  if (withResults) {
    kit.practice.workspace.importRemote(buildSession({ members: 8, rounds: 2, scored: true, id: PRACTICE_ID_2, name: '土曜の練習', date: '2026-12-05' }));
  }
  return kit.practice.workspace.model();
}

describe('練習の画面の全画面（運営）', () => {
  it.each(PRACTICE_VIEWS.flatMap((view) => [true, false].map((loggedIn) => [view, loggedIn] as const)))(
    'adminPractice_%s_loggedIn_%s_withResults_hasNoPhraseAndIsWhite',
    (view, loggedIn) => {
      const ui = createAdminUiState();
      ui.practice.view = view;
      const root = drawAdmin({ route: 'practice', session: loggedIn ? LOGGED_IN : LOGGED_OUT, practice: practiceModel(true), ui });
      expect(root.querySelector('#practice-panel')).not.toBeNull();
      expect(root.querySelector('nav.tabbar') !== null).toBe(loggedIn);
      expectWhiteThemeWithoutPhrase();
    },
  );

  it.each(PRACTICE_VIEWS)('adminPractice_%s_noMatchesYet_hasNoPhraseAndIsWhite', (view) => {
    const ui = createAdminUiState();
    ui.practice.view = view;
    drawAdmin({ route: 'practice', session: LOGGED_OUT, practice: practiceModel(false), ui });
    expectWhiteThemeWithoutPhrase();
  });

  it.each<[string, PracticeDialogProps]>([
    ['PRACTICE-PIN-UPLOAD', { kind: 'PRACTICE-PIN-UPLOAD' }],
    ['PRACTICE-PIN-DELETE', { kind: 'PRACTICE-PIN-DELETE', sessionName: '水曜の練習', sessionDate: '2026-12-02' }],
    ['PRACTICE-OVERWRITE', { kind: 'PRACTICE-OVERWRITE', sessionName: '水曜の練習' }],
  ])('adminPracticeDialog_%s_beforeLoginAndAfterLogin_hasNoPhraseAndIsWhite', (_label, dialog) => {
    for (const session of [LOGGED_OUT, LOGGED_IN]) {
      const ui = createAdminUiState();
      ui.practice.view = 'sessions';
      ui.practice.dialog = dialog;
      ui.practice.dialogError = '運営PINを入力してください';
      const root = drawAdmin({ route: 'practice', session, practice: practiceModel(true), ui });
      expect(root.querySelector('dialog[open]')).not.toBeNull();
      expectWhiteThemeWithoutPhrase();
      document.body.replaceChildren();
    }
  });

  it('adminPracticeSessions_remoteListLoadedAndFailed_hasNoPhraseAndIsWhite', () => {
    const summaries = [buildSession({ members: 8, rounds: 2, scored: true, name: '水曜の練習', date: '2026-12-02' }).summarize(new Date(2026, 11, 2, 21, 0))];
    const states = [
      { status: 'Loaded', sessions: summaries, failure: null },
      { status: 'Loaded', sessions: [], failure: null },
      { status: 'Loading', sessions: [], failure: null },
      { status: 'Failed', sessions: [], failure: { kind: 'Communication' } },
    ] as const;
    for (const remote of states) {
      const ui = createAdminUiState();
      ui.practice.view = 'sessions';
      ui.practice.remote = { ...remote, sessions: [...remote.sessions] };
      drawAdmin({ route: 'practice', session: LOGGED_OUT, practice: practiceModel(true), ui });
      expectWhiteThemeWithoutPhrase();
      document.body.replaceChildren();
    }
  });

  it('adminPractice_saveFailed_showsAlertAndHasNoPhraseAndIsWhite', () => {
    const base = practiceModel(true);
    const root = drawAdmin({ route: 'practice', session: LOGGED_OUT, practice: { ...base, saveStatus: 'Failed', saveFailure: 'QUOTA' } });
    expect(root.querySelector('#practice-save-status[role="alert"]')).not.toBeNull();
    expectWhiteThemeWithoutPhrase();
  });
});
